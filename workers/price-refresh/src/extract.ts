/**
 * Turns a page's HTML into a ScrapeResult.
 *
 * Strategy (most reliable first):
 *   1. JSON-LD  — many shops embed <script type="application/ld+json"> with a
 *      Product schema containing price + aggregateRating. Cleanest source.
 *   2. Site-specific CSS selectors — fallback for Amazon/Flipkart etc.
 *   3. Generic ₹-near-"price" regex — last resort.
 *
 * If a site changes its layout, you usually only need to fix ONE selector here.
 */
import * as cheerio from 'cheerio';
import type { Platform } from './platform.js';
import { parseMoney, parseCount, parseRating, parseInStock, type ScrapeResult } from './parse.js';

function empty(): ScrapeResult {
  return { price: null, mrp: null, rating: null, reviewCount: null, inStock: true };
}

/** 1. Try the structured JSON-LD Product block. */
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
      const items = node && typeof node === 'object' && '@graph' in node
        ? (node as { '@graph': unknown[] })['@graph']
        : [node];
      for (const it of items as Record<string, unknown>[]) {
        if (!it || typeof it !== 'object') continue;
        const type = String(it['@type'] ?? '').toLowerCase();
        if (!type.includes('product')) continue;

        const offers = (Array.isArray((it as { offers?: unknown }).offers) ? (it as { offers?: unknown[] }).offers?.[0] : (it as { offers?: unknown }).offers) as
          | Record<string, unknown>
          | undefined;
        if (offers) {
          out.price = out.price ?? parseMoney(String(offers.price ?? offers.lowPrice ?? ''));
          const avail = String(offers.availability ?? '').toLowerCase();
          if (avail) out.inStock = avail.includes('instock') || avail.includes('preorder');
        }
        const agg = it.aggregateRating as Record<string, unknown> | undefined;
        if (agg) {
          out.rating = out.rating ?? parseRating(String(agg.ratingValue ?? ''));
          out.reviewCount =
            out.reviewCount ??
            parseCount(String(agg.reviewCount ?? agg.ratingCount ?? ''));
        }
      }
    }
  });
  return out;
}

/** 2. Site-specific selectors. */
function fromSelectors($: cheerio.CheerioAPI, platform: Platform): Partial<ScrapeResult> {
  const out: Partial<ScrapeResult> = {};
  const text = (sel: string) => $(sel).first().text().trim() || null;

  if (platform === 'amazon') {
    out.price =
      parseMoney(text('#corePriceDisplay_desktop_feature_div .a-price .a-offscreen')) ??
      parseMoney(text('.a-price .a-offscreen')) ??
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
    out.price = parseMoney(text('.prod-sp') ?? text('.price'));
    out.mrp = parseMoney(text('.prod-cp'));
  } else if (platform === 'meesho') {
    out.price = parseMoney(text('h4')); // Meesho shows price in a prominent h4
  }
  return out;
}

/** 3. Generic last-resort: first ₹ amount on the page. */
function fromGeneric($: cheerio.CheerioAPI): Partial<ScrapeResult> {
  const body = $('body').text();
  const m = body.match(/₹\s?[\d,]+(?:\.\d+)?/);
  return { price: m ? parseMoney(m[0]) : null };
}

export function extract(html: string, platform: Platform): ScrapeResult {
  const $ = cheerio.load(html);
  const result = empty();

  const layers = [fromJsonLd($), fromSelectors($, platform), fromGeneric($)];
  for (const layer of layers) {
    if (result.price == null && layer.price != null) result.price = layer.price;
    if (result.mrp == null && layer.mrp != null) result.mrp = layer.mrp;
    if (result.rating == null && layer.rating != null) result.rating = layer.rating;
    if (result.reviewCount == null && layer.reviewCount != null) result.reviewCount = layer.reviewCount;
    if (layer.inStock === false) result.inStock = false;
  }
  return result;
}