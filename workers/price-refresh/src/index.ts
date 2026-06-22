/**
 * JK Affiliates — price/rating refresh worker.
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { detectPlatform, resolveFinalUrl, extractAsin, type Platform } from './platform.js';
import { fetchPage, fetchAmazonStructured } from './fetchPage.js';
import { extract, extractAmazonStructured } from './extract.js';
import type { ScrapeResult } from './parse.js';

const SUPABASE_URL = required('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = required('SUPABASE_SERVICE_ROLE_KEY');
const SCRAPER_API_KEY = process.env.SCRAPER_API_KEY || '';

const AMAZON_MIN_AGE_HOURS = num('AMAZON_MIN_AGE_HOURS', 60);
const OTHER_MIN_AGE_HOURS = num('OTHER_MIN_AGE_HOURS', 20);
const FAIL_RETRY_HOURS = num('FAIL_RETRY_HOURS', 6);
const MAX_PER_RUN = num('MAX_PER_RUN', 20);
const MAX_SCRAPER_CALLS = num('MAX_SCRAPER_CALLS', 25);
const REQUEST_DELAY_MS = num('REQUEST_DELAY_MS', 1500);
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
  last_check_status: string | null;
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
    .select('id, amazon_link, source_platform, price, price_anchor, rating, review_count, price_checked_at, last_check_status')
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
  let unavailable = 0;
  let failed = 0;

  for (const p of products) {
    if (processed >= MAX_PER_RUN) break;
    if (!p.amazon_link) continue;

    const platform = (p.source_platform as Platform) || detectPlatform(p.amazon_link);
    const baseAge = platform === 'amazon' ? AMAZON_MIN_AGE_HOURS : OTHER_MIN_AGE_HOURS;
    const minAge = p.last_check_status === 'ok' ? baseAge : Math.min(baseAge, FAIL_RETRY_HOURS);
    if (hoursSince(p.price_checked_at) < minAge) continue;

    processed++;
    const label = `[${platform}] ${p.id.slice(0, 8)}`;

    try {
      const finalUrl = await resolveFinalUrl(p.amazon_link);
      const scraperBudgetLeft = scraperCalls < MAX_SCRAPER_CALLS && !!SCRAPER_API_KEY;
      let result: ScrapeResult | null = null;
      let amazonStructuredAnswered = false;

      // Amazon: structured endpoint is the source of truth. If it answers we
      // trust it completely (price if in stock, "unavailable" if not) and do
      // NOT fall back to HTML — that HTML fallback was fabricating the ₹500.
      if (platform === 'amazon' && scraperBudgetLeft) {
        const asin = extractAsin(finalUrl);
        if (asin) {
          const json = await fetchAmazonStructured(asin, SCRAPER_API_KEY);
          scraperCalls++;
          if (json && Object.keys(json).length > 0) {
            result = extractAmazonStructured(json);
            amazonStructuredAnswered = true;
          }
        }
      }

      // HTML path: for non-amazon always; for amazon only if structured did NOT answer.
      let usedScraper = false;
      if (!amazonStructuredAnswered && (!result || result.price == null)) {
        const first = await fetchPage(finalUrl, {
          scraperApiKey: SCRAPER_API_KEY,
          useScraper: platform === 'amazon' && scraperBudgetLeft,
          render: false,
        });
        usedScraper = first.usedScraper;
        if (first.usedScraper) scraperCalls++;
        if (first.html) result = extract(first.html, platform);
      }

      // Retry once via ScraperAPI (rendered) for non-amazon sites that need JS.
      if (!amazonStructuredAnswered && (!result || result.price == null) && !usedScraper && scraperBudgetLeft) {
        const retry = await fetchPage(finalUrl, {
          scraperApiKey: SCRAPER_API_KEY,
          useScraper: true,
          render: platform !== 'amazon',
        });
        if (retry.usedScraper) scraperCalls++;
        if (retry.html) result = extract(retry.html, platform);
      }

      const hasPrice = !!result && result.price != null;
      const hasAnyData = !!result && (result.price != null || result.rating != null);

      if (hasPrice) {
        const status = result!.inStock ? 'ok' : 'unavailable';
        if (status === 'ok') ok++;
        else unavailable++;
        console.log(
          `${label}  ✓ ₹${result!.price}` +
            (result!.mrp ? ` (mrp ₹${result!.mrp})` : '') +
            (result!.rating != null ? ` · ${result!.rating}★` : '') +
            (result!.reviewCount != null ? ` · ${result!.reviewCount} reviews` : '') +
            (result!.inStock ? '' : ' · OUT OF STOCK'),
        );
        await writeBack(p, result!, status);
      } else if (amazonStructuredAnswered && hasAnyData) {
        unavailable++;
        console.log(`${label}  ⊘ unavailable (no price on Amazon)` + (result!.rating != null ? ` · ${result!.rating}★` : ''));
        await writeBack(p, result!, 'unavailable');
      } else {
        failed++;
        console.log(`${label}  ✗ no price found`);
        await writeBack(p, null, 'failed');
      }
    } catch (e) {
      failed++;
      console.log(`${label}  ✗ error: ${(e as Error).message}`);
      await writeBack(p, null, 'failed');
    }

    await sleep(REQUEST_DELAY_MS);
  }

  console.log(`\nDone. processed=${processed} ok=${ok} unavailable=${unavailable} failed=${failed} scraperCalls=${scraperCalls}/${MAX_SCRAPER_CALLS}\n`);
}

async function writeBack(p: ProductRow, result: ScrapeResult | null, status: string) {
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { price_checked_at: now, last_check_status: status };

  if (result) {
    update.in_stock = result.inStock;
    if (result.rating != null) update.rating = result.rating;
    if (result.reviewCount != null) {
      update.review_count = result.reviewCount;
      update.reviews_count = String(result.reviewCount);
    }
    if (result.price != null) {
      update.price = result.price;
      if (result.mrp != null && result.mrp > result.price) update.price_anchor = result.mrp;
    }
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
