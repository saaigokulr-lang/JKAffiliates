/**
 * Entry point: give it a product URL, get back normalised product data.
 *
 *   const result = await scrapeProduct('https://www.amazon.in/dp/B0XXXXXXXX');
 *   if (result.ok) console.log(result.product.title, result.product.price);
 *
 * Adding a site means writing an adapter under ./sites and registering its
 * hostname below. Anything unregistered falls through to the generic JSON-LD +
 * OpenGraph reader, which already works on most Shopify/WooCommerce stores.
 */

import { applyAffiliate } from './affiliate';
import { FetchError, fetchHtml, stripTracking, toShortTitle } from './html';
import { parseAmazon } from './sites/amazon';
import { parseMarketplace } from './sites/flipkart';
import { parseMeesho } from './sites/meesho';
import { parseNykaa } from './sites/nykaa';
import { baseExtract, noteMissing } from './sites/shared';
import type { ScrapeResult, ScrapedProduct, SourceSite } from './types';

export type { ScrapeResult, ScrapedProduct, SourceSite } from './types';

/** Hostname fragment -> adapter key. Order matters: first match wins. */
const SITE_MATCHERS: { test: RegExp; source: SourceSite }[] = [
  { test: /(^|\.)amazon\.(in|com|co\.uk|ae|de|sg)$/i, source: 'amazon' },
  { test: /(^|\.)amzn\.(to|in|eu)$/i, source: 'amazon' },
  { test: /(^|\.)meesho\.com$/i, source: 'meesho' },
  { test: /(^|\.)nykaa(fashion)?\.com$/i, source: 'nykaa' },
  { test: /(^|\.)flipkart\.com$/i, source: 'flipkart' },
  { test: /(^|\.)fkrt\.(it|co)$/i, source: 'flipkart' },
  { test: /(^|\.)dl\.flipkart\.com$/i, source: 'flipkart' },
  { test: /(^|\.)myntra\.com$/i, source: 'myntra' },
  { test: /(^|\.)ajio\.com$/i, source: 'ajio' },
];

export function detectSource(url: string): SourceSite {
  try {
    const { hostname } = new URL(url);
    const match = SITE_MATCHERS.find((entry) => entry.test.test(hostname));
    return match?.source ?? 'generic';
  } catch {
    return 'generic';
  }
}

export function isSupportedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function scrapeProduct(rawUrl: string, timeoutMs = 15000): Promise<ScrapeResult> {
  const url = normaliseInput(rawUrl);

  if (!isSupportedUrl(url)) {
    return {
      ok: false,
      error: 'That does not look like a product URL',
      source: 'generic',
      hint: 'Paste the full link including https://',
    };
  }

  const source = detectSource(url);

  try {
    const page = await fetchHtml(url, timeoutMs);
    // Short links (amzn.to, fkrt.it) resolve to the real host on redirect, so
    // re-detect using the final URL before picking an adapter.
    const finalSource = detectSource(page.finalUrl) === 'generic' ? source : detectSource(page.finalUrl);
    const product = runAdapter(page.finalUrl, page.html, finalSource);

    product.sourceUrl = rawUrl;
    product.canonicalUrl = stripTracking(product.canonicalUrl || page.finalUrl);
    product.affiliateUrl = applyAffiliate(product.canonicalUrl, finalSource);
    if (!product.shortTitle) product.shortTitle = toShortTitle(product.title);

    if (!product.title) {
      return {
        ok: false,
        error: 'Fetched the page but found no product on it',
        source: finalSource,
        hint: 'The link may point to a category or search page rather than a single product.',
      };
    }

    return { ok: true, product };
  } catch (error) {
    if (error instanceof FetchError) {
      return { ok: false, error: error.message, source, status: error.status, hint: error.hint };
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Scrape failed',
      source,
    };
  }
}

function runAdapter(url: string, html: string, source: SourceSite): ScrapedProduct {
  switch (source) {
    case 'amazon':
      return parseAmazon(url, html);
    case 'meesho':
      return parseMeesho(url, html);
    case 'nykaa':
      return parseNykaa(url, html);
    case 'flipkart':
    case 'myntra':
    case 'ajio':
      return parseMarketplace(url, html, source);
    default: {
      const product = baseExtract(url, html, 'generic');
      if (!product.title) noteMissing(product, 'the product title');
      if (product.price == null) noteMissing(product, 'the price');
      if (product.images.length === 0) noteMissing(product, 'any product images');
      return product;
    }
  }
}

/** Users paste links with whitespace, trailing punctuation and no scheme. */
function normaliseInput(input: string): string {
  let value = String(input ?? '').trim().replace(/[)\],.;]+$/, '');
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = `https://${value.replace(/^\/+/, '')}`;
  return value;
}

/** Runs several URLs with limited concurrency so we don't get rate-limited. */
export async function scrapeMany(
  urls: string[],
  concurrency = 3,
  timeoutMs = 15000
): Promise<{ url: string; result: ScrapeResult }[]> {
  const queue = [...urls];
  const output: { url: string; result: ScrapeResult }[] = [];

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (;;) {
      const url = queue.shift();
      if (!url) return;
      output.push({ url, result: await scrapeProduct(url, timeoutMs) });
    }
  });

  await Promise.all(workers);
  return output;
}
