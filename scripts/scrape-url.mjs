/**
 * Scrape a real product URL from the terminal and print what came back.
 *
 * The fastest way to answer "does this actually work on this link?" — no dev
 * server, no admin login, no database write.
 *
 *   npm run scrape -- "https://www.meesho.com/x/p/abc123"
 *   npm run scrape -- "https://www.amazon.in/dp/B08TVGZ4YT" --json
 *
 * Loads .env.local first, so affiliate tags are applied exactly as they would
 * be in the app.
 */

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildScrapers } from './build-scrapers.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

loadEnvLocal();

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const urls = args.filter((arg) => !arg.startsWith('--'));

if (urls.length === 0) {
  console.error('\nUsage: npm run scrape -- "<product-url>" [--json]\n');
  process.exit(1);
}

const { load, cleanup } = buildScrapers({ quiet: true });
const { scrapeProduct, detectSource } = load('index.js');

let anyFailed = false;

for (const url of urls) {
  console.log(`\n${'─'.repeat(64)}`);
  console.log(`${detectSource(url).toUpperCase()}  ${url}`);
  console.log('─'.repeat(64));

  const started = Date.now();
  const result = await scrapeProduct(url);
  const elapsed = Date.now() - started;

  if (!result.ok) {
    anyFailed = true;
    console.log(`\n  FAILED after ${elapsed}ms`);
    console.log(`  ${result.error}`);
    if (result.status) console.log(`  HTTP ${result.status}`);
    if (result.hint) console.log(`\n  ${result.hint}`);
    continue;
  }

  const p = result.product;

  if (asJson) {
    console.log(JSON.stringify(p, null, 2));
    continue;
  }

  const row = (label, value) => console.log(`  ${label.padEnd(14)} ${value}`);

  console.log(`\n  fetched in ${elapsed}ms\n`);
  row('title', p.title || '—');
  row('short title', p.shortTitle || '—');
  row('brand', p.brand ?? '—');
  row('price', p.price != null ? `${p.currency} ${p.price}` : '— MISSING');
  row('mrp', p.priceAnchor != null ? `${p.currency} ${p.priceAnchor}` : '—');
  row('rating', p.rating != null ? `${p.rating} (${p.reviewsCount ?? '?'} reviews)` : '—');
  row('in stock', p.inStock == null ? 'unknown' : p.inStock ? 'yes' : 'no');
  row('category', p.category ?? '—');
  row('sku', p.sku ?? '—');
  row('images', p.images.length === 0 ? '— MISSING' : String(p.images.length));
  p.images.slice(0, 4).forEach((image) => console.log(`                 ${image}`));
  if (p.images.length > 4) console.log(`                 …and ${p.images.length - 4} more`);
  row('affiliate url', p.affiliateUrl);

  console.log(`\n  description:`);
  const description = p.description || '— MISSING';
  console.log(
    description
      .split('\n')
      .slice(0, 6)
      .map((line) => `    ${line.slice(0, 90)}`)
      .join('\n')
  );

  if (p.warnings.length > 0) {
    console.log(`\n  warnings:`);
    p.warnings.forEach((warning) => console.log(`    - ${warning}`));
  }

  if (p.affiliateUrl === p.canonicalUrl) {
    console.log(
      `\n  note: no affiliate tag applied — set AMAZON_ASSOCIATE_TAG /\n` +
        `        AFFILIATE_REDIRECT_TEMPLATE in .env.local to monetise this link.`
    );
  }
}

console.log('');
cleanup();
process.exit(anyFailed ? 1 : 0);

/** Minimal .env.local reader — avoids pulling in dotenv for one script. */
function loadEnvLocal() {
  try {
    const contents = readFileSync(resolve(projectRoot, '.env.local'), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/i);
      if (!match) continue;
      const value = match[2].trim().replace(/^["']|["']$/g, '');
      if (process.env[match[1]] === undefined) process.env[match[1]] = value;
    }
  } catch {
    // No .env.local — fine, affiliate tagging just stays off.
  }
}
