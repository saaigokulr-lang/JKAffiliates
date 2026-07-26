/**
 * Amazon adapter.
 *
 * Amazon ships no JSON-LD Product block, so everything comes from known DOM
 * anchors. These IDs (#productTitle, #acrCustomerReviewText, .a-price) have been
 * stable for years; the classes around them churn constantly, which is why the
 * regexes below key off ids and `a-offscreen` (the screen-reader price, always
 * the full formatted value) rather than layout classes.
 *
 * Heads up: Amazon aggressively blocks datacenter IPs. Expect this to work from
 * a local dev machine and fail intermittently from Vercel. `fetchHtml` throws a
 * FetchError with a hint when that happens.
 */

import {
  clean,
  parsePrice,
  parseRating,
  safeJsonParse,
  stripTags,
  toShortTitle,
  uniqueUrls,
} from '../html';
import type { ScrapedProduct } from '../types';
import { baseExtract, noteMissing } from './shared';

const ASIN_PATTERNS = [
  /\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})(?:[/?]|$)/i,
  /[?&]asin=([A-Z0-9]{10})/i,
  /\/([A-Z0-9]{10})(?:\/ref=|\?|$)/,
];

export function extractAsin(url: string): string | null {
  for (const pattern of ASIN_PATTERNS) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1].toUpperCase();
  }
  return null;
}

/** Rebuilds the shortest canonical form: https://www.amazon.in/dp/ASIN */
function canonicalAmazonUrl(url: string, asin: string | null): string {
  if (!asin) return url;
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}/dp/${asin}`;
  } catch {
    return url;
  }
}

export function parseAmazon(url: string, html: string): ScrapedProduct {
  const product = baseExtract(url, html, 'amazon');
  const asin = extractAsin(url) || extractAsin(product.canonicalUrl);

  product.sku = asin ?? product.sku;
  product.canonicalUrl = canonicalAmazonUrl(url, asin);

  // ---- title ---------------------------------------------------------
  const domTitle = matchOne(html, /<span[^>]+id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
  if (domTitle) product.title = clean(stripTags(domTitle));
  if (!product.title) noteMissing(product, 'the product title');
  product.shortTitle = toShortTitle(product.title);

  // ---- brand ---------------------------------------------------------
  product.brand =
    clean(stripTags(matchOne(html, /<a[^>]+id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/a>/i) ?? ''))
      .replace(/^(?:Visit the|Brand:)\s*/i, '')
      .replace(/\s*Store$/i, '') || product.brand;

  // ---- price ---------------------------------------------------------
  product.price = product.price ?? readSellingPrice(html);
  if (product.price == null) noteMissing(product, 'the price');

  // ---- MRP / struck-through price ------------------------------------
  product.priceAnchor = product.priceAnchor ?? readListPrice(html);
  if (product.priceAnchor != null && product.price != null && product.priceAnchor <= product.price) {
    product.priceAnchor = null;
  }

  // ---- rating & reviews ----------------------------------------------
  product.rating =
    product.rating ??
    parseRating(
      matchOne(html, /<span[^>]*class=["'][^"']*a-icon-alt[^"']*["'][^>]*>\s*([\d.]+)\s*out of 5/i) ??
        matchOne(html, /["']ratingValue["']\s*:\s*["']?([\d.]+)/i)
    );

  const reviewText =
    matchOne(html, /<span[^>]+id=["']acrCustomerReviewText["'][^>]*>([\s\S]*?)<\/span>/i) ??
    matchOne(html, /data-hook=["']total-review-count["'][^>]*>([\s\S]*?)</i);
  if (reviewText) {
    const digits = clean(stripTags(reviewText)).replace(/[^\d,]/g, '');
    if (digits) product.reviewsCount = digits;
  }

  // ---- images --------------------------------------------------------
  product.images = uniqueUrls([...readImages(html), ...product.images]);
  product.thumbnail = product.images[0] ?? product.thumbnail;
  if (product.images.length === 0) noteMissing(product, 'any product images');

  // ---- description ---------------------------------------------------
  const bullets = readFeatureBullets(html);
  if (bullets.length > 0) {
    product.description = bullets.join('\n');
  } else if (!product.description) {
    const bookDescription = matchOne(
      html,
      /<div[^>]+id=["']productDescription["'][^>]*>([\s\S]*?)<\/div>/i
    );
    if (bookDescription) product.description = stripTags(bookDescription);
  }
  if (!product.description) noteMissing(product, 'a description');

  // ---- availability --------------------------------------------------
  const availabilityBlock = matchOne(
    html,
    /<div[^>]+id=["']availability["'][^>]*>([\s\S]*?)<\/div>/i
  );
  if (availabilityBlock) {
    const text = clean(stripTags(availabilityBlock)).toLowerCase();
    if (text) product.inStock = !/currently unavailable|out of stock/.test(text);
  }

  // ---- category (breadcrumb) -----------------------------------------
  product.category = product.category ?? readBreadcrumbCategory(html);
  product.currency = product.currency || 'INR';

  return product;
}

/**
 * Amazon renders the live price several ways depending on the layout test the
 * visitor got. `.a-offscreen` inside the core price block is the most reliable,
 * followed by the whole/fraction split, then the legacy priceblock ids.
 */
function readSellingPrice(html: string): number | null {
  const corePriceBlock =
    matchOne(html, /<div[^>]+id=["'](?:corePrice_feature_div|corePriceDisplay_desktop_feature_div|corePrice_desktop)["'][^>]*>([\s\S]{0,4000}?)<\/div>/i) ??
    html;

  const offscreen = parsePrice(
    matchOne(corePriceBlock, /<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]+)<\/span>/i)
  );
  if (offscreen) return offscreen;

  const whole = matchOne(
    corePriceBlock,
    /<span[^>]*class=["'][^"']*a-price-whole[^"']*["'][^>]*>([\s\S]*?)<\/span>/i
  );
  if (whole) {
    const fraction = matchOne(
      corePriceBlock,
      /<span[^>]*class=["'][^"']*a-price-fraction[^"']*["'][^>]*>([\s\S]*?)<\/span>/i
    );
    const combined = `${clean(stripTags(whole)).replace(/[.,]\s*$/, '')}${
      fraction ? `.${clean(stripTags(fraction))}` : ''
    }`;
    const parsed = parsePrice(combined);
    if (parsed) return parsed;
  }

  for (const id of ['priceblock_ourprice', 'priceblock_dealprice', 'priceblock_saleprice', 'price_inside_buybox']) {
    const value = parsePrice(
      matchOne(html, new RegExp(`id=["']${id}["'][^>]*>([^<]+)<`, 'i'))
    );
    if (value) return value;
  }

  // Last resort: the JS pricing payload.
  return parsePrice(matchOne(html, /["'](?:priceAmount|displayPrice)["']\s*:\s*["']?([\d.,]+)/i));
}

/** The struck-through "M.R.P." value. */
function readListPrice(html: string): number | null {
  const basis = matchOne(
    html,
    /class=["'][^"']*(?:basisPrice|a-text-price)[^"']*["'][^>]*>[\s\S]{0,400}?<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]+)<\/span>/i
  );
  const parsed = parsePrice(basis);
  if (parsed) return parsed;

  const labelled = matchOne(html, /M\.?R\.?P\.?[^₹\d]{0,40}([₹]?[\d.,]+)/i);
  return parsePrice(labelled);
}

/**
 * The image gallery lives in a JS blob as `"hiRes":"https://..."`, with
 * `data-a-dynamic-image` on the main <img> as a fallback.
 */
function readImages(html: string): string[] {
  const out: string[] = [];

  const hiRes = html.matchAll(/"hiRes"\s*:\s*"(https:\\?\/\\?\/[^"]+?)"/g);
  for (const match of hiRes) out.push(match[1].replace(/\\\//g, '/'));

  if (out.length === 0) {
    const large = html.matchAll(/"large"\s*:\s*"(https:\\?\/\\?\/[^"]+?)"/g);
    for (const match of large) out.push(match[1].replace(/\\\//g, '/'));
  }

  if (out.length === 0) {
    const dynamic = matchOne(html, /data-a-dynamic-image\s*=\s*["'](\{[^"']+\})["']/i);
    const parsed = dynamic ? safeJsonParse(clean(dynamic).replace(/&quot;/g, '"')) : null;
    if (parsed && typeof parsed === 'object') out.push(...Object.keys(parsed as object));
  }

  if (out.length === 0) {
    const landing = matchOne(html, /id=["']landingImage["'][^>]*src=["']([^"']+)["']/i);
    if (landing) out.push(landing);
  }

  // Amazon thumbnails carry a size suffix like `._SX38_SY50_CR,0,0,38,50_.jpg`.
  // Stripping it yields the full-resolution original.
  return uniqueUrls(out.map((url) => url.replace(/\._[A-Z0-9_,]+_\./i, '.')));
}

function readFeatureBullets(html: string): string[] {
  const block = matchOne(html, /<div[^>]+id=["']feature-bullets["'][^>]*>([\s\S]*?)<\/div>/i);
  if (!block) return [];

  const bullets: string[] = [];
  for (const match of block.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
    const text = clean(stripTags(match[1]));
    if (text && !/see more product details|make sure this fits/i.test(text)) bullets.push(text);
  }
  return bullets.slice(0, 8);
}

function readBreadcrumbCategory(html: string): string | null {
  const block = matchOne(
    html,
    /<div[^>]+id=["']wayfinding-breadcrumbs_feature_div["'][^>]*>([\s\S]*?)<\/div>/i
  );
  if (!block) return null;

  const links = [...block.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)]
    .map((match) => clean(stripTags(match[1])))
    .filter(Boolean);
  return links.length > 0 ? links[links.length - 1] : null;
}

function matchOne(source: string, pattern: RegExp): string | null {
  const match = source.match(pattern);
  return match?.[1] ?? null;
}
