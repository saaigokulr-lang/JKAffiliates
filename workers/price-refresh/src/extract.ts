/**
 * Turns a page's HTML into a ScrapeResult.
 * Strategy: JSON-LD -> meta/itemprop -> site selectors -> generic (non-amazon).
 */
import * as cheerio from 'cheerio';
import type { Platform } from './platform.js';
import { parseMoney, parseCount, parseRating, parseInStock, type ScrapeResult } from './parse.js';

function empty(): ScrapeResult {
  return { price: null, mrp: null, rating: null, reviewCount: null, inStock: true };
}

/** 1. Structured JSON-LD Product block. */
function fromJsonLd($: cheerio.CheerioAPI): Partial<ScrapeResult> {
  const out: Partial<ScrapeResult> = {};
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    if (!raw) return;
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    const nodes = Array.isArray(data) ? data : [data];
    for (const node of nodes) {
      const items =
        node && typeof node === 'object' && '@graph' in node
          ? (node as { '@graph': unknown[] })['@graph']
          : [node];
      for (const it of items as Record<string, unknown>[]) {
        if (!it || typeof it !== 'object') continue;
        const type = String(it['@type'] ?? '').toLowerCase();
        if (!type.includes('product')) continue;
        const offers = (Array.isArray((it as { offers?: unknown }).offers)
          ? (it as { offers?: unknown[] }).offers?.[0]
          : (it as { offers?: unknown }).offers) as Record<string, unknown> | undefined;
        if (offers) {
          out.price = out.price ?? parseMoney(String(offers.price ?? offers.lowPrice ?? ''));
          const avail = String(offers.availability ?? '').toLowerCase();
          if (avail) out.inStock = avail.includes('instock') || avail.includes('preorder');
        }
        const agg = it.aggregateRating as Record<string, unknown> | undefined;
        if (agg) {
          out.rating = out.rating ?? parseRating(String(agg.ratingValue ?? ''));
          out.reviewCount = out.reviewCount ?? parseCount(String(agg.reviewCount ?? agg.ratingCount ?? ''));
        }
      }
    }
  });
  return out;
}

/** 2. Meta tags / microdata — reliable on React sites (Ajio, Nykaa). */
function fromMeta($: cheerio.CheerioAPI): Partial<ScrapeResult> {
  const attr = (sel: string, a: string) => {
    const v = $(sel).first().attr(a);
    return v ? v.trim() : null;
  };
  return {
    price: parseMoney(
      attr('meta[property="product:price:amount"]', 'content') ??
        attr('meta[property="og:price:amount"]', 'content') ??
        attr('meta[itemprop="price"]', 'content') ??
        attr('[itemprop="price"]', 'content') ??
        attr('[itemprop="price"]', 'data-price'),
    ),
    rating: parseRating(
      attr('meta[itemprop="ratingValue"]', 'content') ?? attr('[itemprop="ratingValue"]', 'content'),
    ),
    reviewCount: parseCount(
      attr('meta[itemprop="reviewCount"]', 'content') ??
        attr('[itemprop="reviewCount"]', 'content') ??
        attr('[itemprop="ratingCount"]', 'content'),
    ),
  };
}

/** 3. Site-specific selectors. */
function fromSelectors($: cheerio.CheerioAPI, platform: Platform): Partial<ScrapeResult> {
  const out: Partial<ScrapeResult> = {};
  const text = (sel: string) => $(sel).first().text().trim() || null;

  if (platform === 'amazon') {
    out.price =
      parseMoney(text('#corePriceDisplay_desktop_feature_div .a-price[data-a-color="base"] .a-offscreen')) ??
      parseMoney(text('#corePriceDisplay_desktop_feature_div .a-price .a-offscreen')) ??
      parseMoney(text('#corePrice_feature_div .a-price .a-offscreen')) ??
      parseMoney(text('#priceblock_ourprice')) ??
      parseMoney(text('#priceblock_dealprice'));
    out.mrp = parseMoney(text('.a-price.a-text-price .a-offscreen'));
    out.rating = parseRating(text('#acrPopover .a-icon-alt') ?? text('span[data-hook="rating-out-of-text"]'));
    out.reviewCount = parseCount(text('#acrCustomerReviewText'));
    out.inStock = parseInStock(text('#availability'));
  } else if (platform === 'flipkart') {
    out.price = parseMoney(text('.Nx9bqj') ?? text('._30jeq3') ?? text('div._16Jk6d'));
    out.mrp = parseMoney(text('.yRaY8j') ?? text('._3I9_wc'));
    out.rating = parseRating(text('.XQDdHH') ?? text('._3LWZlK'));
    out.reviewCount = parseCount(text('.Wphh3N') ?? text('span._2_R_DZ'));
  } else if (platform === 'myntra') {
    out.price = parseMoney(text('.pdp-price strong') ?? text('.pdp-price'));
    out.mrp = parseMoney(text('.pdp-mrp s'));
    out.rating = parseRating(text('.index-overallRating'));
    out.reviewCount = parseCount(text('.index-ratingsCount'));
  } else if (platform === 'ajio') {
    out.price = parseMoney(text('.prod-sp') ?? text('[class*="prod-sp"]') ?? text('.price'));
    out.mrp = parseMoney(text('.prod-cp') ?? text('[class*="prod-cp"]'));
  } else if (platform === 'nykaa') {
    out.price = parseMoney(text('span.css-1jczs19'));
    out.mrp = parseMoney(text('span.css-1d0jf8e'));
    out.rating = parseRating(text('.css-m6n3ou'));
  } else if (platform === 'meesho') {
    out.price = parseMoney(text('h4'));
  }
  return out;
}

/** 4. Generic last-resort: first Rs amount on the page. */
function fromGeneric($: cheerio.CheerioAPI): Partial<ScrapeResult> {
  const body = $('body').text();
  const m = body.match(/₹\s?[\d,]+(?:\.\d+)?/);
  return { price: m ? parseMoney(m[0]) : null };
}

/** Parse ScraperAPI's structured Amazon JSON — the trusted Amazon source. */
export function extractAmazonStructured(json: Record<string, unknown>): ScrapeResult {
  const g = (k: string) => (json[k] == null ? '' : String(json[k]));
  const avail = g('availability_status').toLowerCase();
  return {
    price: parseMoney(g('pricing')) ?? parseMoney(g('price')),
    mrp: parseMoney(g('list_price')),
    rating: parseRating(g('average_rating')),
    reviewCount: parseCount(g('total_reviews')),
    inStock: parseInStock(avail),
  };
}

export function extract(html: string, platform: Platform): ScrapeResult {
  const $ = cheerio.load(html);
  const result = empty();
  // Skip the generic "first Rs on page" grab for Amazon (promo banners).
  const layers = [fromJsonLd($), fromMeta($), fromSelectors($, platform)];
  if (platform !== 'amazon') layers.push(fromGeneric($));
  for (const layer of layers) {
    if (result.price == null && layer.price != null) result.price = layer.price;
    if (result.mrp == null && layer.mrp != null) result.mrp = layer.mrp;
    if (result.rating == null && layer.rating != null) result.rating = layer.rating;
    if (result.reviewCount == null && layer.reviewCount != null) result.reviewCount = layer.reviewCount;
    if (layer.inStock === false) result.inStock = false;
  }
  return result;
}