/**
 * JK Affiliates — price/rating refresh worker.
 *
 * Run order for each product:
 *   1. resolve the (short) affiliate link to the real product URL
 *   2. fetch the page HTML (direct, or via ScraperAPI for tough sites)
 *   3. extract price / rating / reviews / stock
 *   4. write back to Supabase + log a price_history row
 *
 * Throttling keeps us inside free limits:
 *   - each product is only re-checked once it's "stale" (per-platform age)
 *   - a hard cap on products per run and on paid ScraperAPI calls per run
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { detectPlatform, resolveFinalUrl, type Platform } from './platform.js';
import { fetchPage } from './fetchPage.js';
import { extract } from './extract.js';
import type { ScrapeResult } from './parse.js';

// ---- Config (override via env / GitHub secrets) -------------------------------
const SUPABASE_URL = required('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = required('SUPABASE_SERVICE_ROLE_KEY');
const SCRAPER_API_KEY = process.env.SCRAPER_API_KEY || '';

const AMAZON_MIN_AGE_HOURS = num('AMAZON_MIN_AGE_HOURS', 60);
const OTHER_MIN_AGE_HOURS = num('OTHER_MIN_AGE_HOURS', 20);
const MAX_PER_RUN = num('MAX_PER_RUN', 20);
const MAX_SCRAPER_CALLS = num('MAX_SCRAPER_CALLS', 25);
const REQUEST_DELAY_MS = num('REQUEST_DELAY_MS', 4000);
const DRY_RUN = process.argv.includes('--dry-run');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

interface ProductRow {
  id: string;
  amazon_link: string | null;
  source_platform: Platform | null;
  price: number | null;
  price_anchor: number | null;
  rating: number | null;
  review_count: number | null;
  price_checked_at: string | null;
}

function required(key: string): string {
  const v = process.env[key];
  if (!v) {
    console.error(`Missing required env var: ${key}`);
    process.exit(1);
  }
  return v;
}
function num(key: string, fallback: number): number {
  const v = Number(process.env[key]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}
function hoursSince(iso: string | null): number {
  if (!iso) return Infinity;
  return (Date.now() - new Date(iso).getTime()) / 36e5;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`\n=== price-refresh ${new Date().toISOString()} ${DRY_RUN ? '(DRY RUN)' : ''} ===`);
  if (!SCRAPER_API_KEY) console.log('No SCRAPER_API_KEY set — using free direct fetch only (Amazon may fail).');

  const { data, error } = await supabase
    .from('products')
    .select('id, amazon_link, source_platform, price, price_anchor, rating, review_count, price_checked_at')
    .eq('is_active', true)
    .order('price_checked_at', { ascending: true, nullsFirst: true });

  if (error) {
    console.error('Failed to load products:', error.message);
    process.exit(1);
  }
  const products = (data || []) as ProductRow[];
  console.log(`Loaded ${products.length} active products.`);

  let processed = 0;
  let scraperCalls = 0;
  let ok = 0;
  let failed = 0;

  for (const p of products) {
    if (processed >= MAX_PER_RUN) break;
    if (!p.amazon_link) continue;

    const platform = (p.source_platform as Platform) || detectPlatform(p.amazon_link);
    const minAge = platform === 'amazon' ? AMAZON_MIN_AGE_HOURS : OTHER_MIN_AGE_HOURS;
    if (hoursSince(p.price_checked_at) < minAge) continue; // still fresh — skip

    processed++;
    const label = `[${platform}] ${p.id.slice(0, 8)}`;

    try {
      const finalUrl = await resolveFinalUrl(p.amazon_link);

      // Decide whether this fetch may spend a paid ScraperAPI credit.
      // Amazon needs it most; others try free first.
      const scraperBudgetLeft = scraperCalls < MAX_SCRAPER_CALLS && !!SCRAPER_API_KEY;
      let useScraper = platform === 'amazon' && scraperBudgetLeft;

      let { html, usedScraper } = await fetchPage(finalUrl, {
        scraperApiKey: SCRAPER_API_KEY,
        useScraper,
        render: false,
      });
      if (usedScraper) scraperCalls++;

      let result: ScrapeResult | null = html ? extract(html, platform) : null;

      // If free fetch found no price and we still have scraper budget, retry via ScraperAPI.
      if ((!result || result.price == null) && !usedScraper && scraperBudgetLeft) {
        const retry = await fetchPage(finalUrl, {
          scraperApiKey: SCRAPER_API_KEY,
          useScraper: true,
          render: platform !== 'amazon', // JS-render for non-amazon sites
        });
        if (retry.usedScraper) scraperCalls++;
        if (retry.html) result = extract(retry.html, platform);
      }

      if (!result || result.price == null) {
        failed++;
        console.log(`${label}  ✗ no price found`);
        await writeBack(p, null, 'failed');
      } else {
        ok++;
        console.log(
          `${label}  ✓ ₹${result.price}` +
            (result.mrp ? ` (mrp ₹${result.mrp})` : '') +
            (result.rating != null ? ` · ${result.rating}★` : '') +
            (result.reviewCount != null ? ` · ${result.reviewCount} reviews` : '') +
            (result.inStock ? '' : ' · OUT OF STOCK'),
        );
        await writeBack(p, result, result.inStock ? 'ok' : 'unavailable');
      }
    } catch (e) {
      failed++;
      console.log(`${label}  ✗ error: ${(e as Error).message}`);
      await writeBack(p, null, 'failed');
    }

    await sleep(REQUEST_DELAY_MS);
  }

  console.log(
    `\nDone. processed=${processed} ok=${ok} failed=${failed} scraperCalls=${scraperCalls}/${MAX_SCRAPER_CALLS}\n`,
  );
}

/** Update the product row, and log history on success. Respects --dry-run. */
async function writeBack(p: ProductRow, result: ScrapeResult | null, status: string) {
  const now = new Date().toISOString();

  const update: Record<string, unknown> = {
    price_checked_at: now,
    last_check_status: status,
  };

  if (result && result.price != null) {
    update.price = result.price;
    if (result.mrp != null && result.mrp > result.price) {
      update.price_anchor = result.mrp;
    }
    if (result.rating != null) update.rating = result.rating;
    if (result.reviewCount != null) {
      update.review_count = result.reviewCount;       // canonical integer column
      update.reviews_count = String(result.reviewCount); // legacy text column kept in sync
    }
    update.in_stock = result.inStock;
  }

  if (DRY_RUN) {
    console.log(`   (dry-run) would update`, update);
    return;
  }

  const { error: upErr } = await supabase.from('products').update(update).eq('id', p.id);
  if (upErr) console.log(`   update error: ${upErr.message}`);

  if (result && result.price != null) {
    const { error: histErr } = await supabase.from('price_history').insert({
      product_id: p.id,
      price: result.price,
      discount_price: result.mrp && result.mrp > result.price ? result.price : null,
      rating: result.rating,
      review_count: result.reviewCount,
      in_stock: result.inStock,
      source: 'worker',
      checked_at: now,
    });
    if (histErr) console.log(`   history error: ${histErr.message}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});