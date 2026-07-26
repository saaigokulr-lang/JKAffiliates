/**
 * Nykaa adapter.
 *
 * Nykaa server-renders a schema.org Product block, so `baseExtract` usually
 * nails title/price/rating on its own. What it misses is the full image gallery
 * and the discounted-vs-MRP split, both of which live in the
 * `__PRELOADED_STATE__` Redux blob. Nykaa Fashion (nykaafashion.com) uses a
 * different state key, so we try several.
 */

import {
  clean,
  deepFind,
  isRecord,
  parsePrice,
  parseRating,
  stripTags,
  toShortTitle,
  uniqueUrls,
  windowState,
} from '../html';
import type { ScrapedProduct } from '../types';
import { baseExtract, noteMissing, pickString } from './shared';

const STATE_KEYS = ['__PRELOADED_STATE__', '__INITIAL_STATE__', '__NEXT_REDUX_STATE__'];

export function extractNykaaId(url: string): string | null {
  const match =
    url.match(/[?&]productId=(\d+)/i) ??
    url.match(/\/p\/(\d+)/i) ??
    url.match(/-(\d{5,})(?:\/p)?(?:[/?]|$)/);
  return match?.[1] ?? null;
}

export function parseNykaa(url: string, html: string): ScrapedProduct {
  const product = baseExtract(url, html, 'nykaa');
  product.sku = product.sku ?? extractNykaaId(product.canonicalUrl) ?? extractNykaaId(url);

  const state = STATE_KEYS.map((key) => windowState(html, key)).find((value) => value != null) ?? null;
  const node = state ? findNykaaProduct(state) : null;

  if (node) {
    product.title = product.title || pickString(node.name ?? node.title ?? node.productName);
    product.price = product.price ?? parsePrice(node.offerPrice ?? node.finalPrice ?? node.discountedPrice ?? node.price);
    product.priceAnchor = product.priceAnchor ?? parsePrice(node.mrp ?? node.listPrice ?? node.originalPrice);
    product.rating = product.rating ?? parseRating(node.rating ?? node.avgRating ?? node.ratingAverage);

    const reviews = node.reviewCount ?? node.ratingCount ?? node.totalReviews;
    if (reviews != null && clean(String(reviews))) product.reviewsCount = clean(String(reviews));

    product.brand = product.brand ?? pickString(node.brandName ?? node.brand);
    product.category = product.category ?? pickString(node.primaryCategories ?? node.categoryName ?? node.l3Category);

    const description = pickString(node.description ?? node.productDescription ?? node.shortDescription);
    if (description && description.length > product.description.length) {
      product.description = stripTags(description);
    }

    if (typeof node.inStock === 'boolean') product.inStock = node.inStock;

    product.images = uniqueUrls([...collectNykaaImages(node), ...product.images]);
  }

  // Nykaa's CDN paths are predictable enough to harvest straight from the HTML
  // when the state blob is minified beyond recognition.
  if (product.images.length === 0) {
    const cdn = [...html.matchAll(/https:\/\/images-static\.nykaa\.com\/[^"'\\\s)]+/gi)].map((m) => m[0]);
    product.images = uniqueUrls(cdn).slice(0, 12);
  }

  // Strip Nykaa's resize suffix (`?tr=w-500`) to get originals.
  product.images = uniqueUrls(product.images.map((image) => image.replace(/\?tr=[^&]*/i, '')));
  product.thumbnail = product.images[0] ?? product.thumbnail;
  product.shortTitle = toShortTitle(product.title);
  product.currency = product.currency || 'INR';

  if (!product.title) noteMissing(product, 'the product title');
  if (product.price == null) noteMissing(product, 'the price');
  if (product.images.length === 0) noteMissing(product, 'any product images');
  if (!product.description) noteMissing(product, 'a description');

  return product;
}

function findNykaaProduct(state: unknown): Record<string, unknown> | null {
  return deepFind(state, (node) => {
    const hasName = typeof node.name === 'string' || typeof node.title === 'string';
    if (!hasName) return false;
    return 'mrp' in node || 'offerPrice' in node || 'discountedPrice' in node || 'finalPrice' in node;
  });
}

function collectNykaaImages(node: Record<string, unknown>): string[] {
  const out: string[] = [];
  const buckets = [node.images, node.media, node.imageUrls, node.productImages, node.gallery];

  for (const bucket of buckets) {
    if (typeof bucket === 'string') out.push(bucket);
    if (!Array.isArray(bucket)) continue;
    for (const entry of bucket) {
      if (typeof entry === 'string') out.push(entry);
      else if (isRecord(entry)) {
        const value = entry.imageUrl ?? entry.url ?? entry.src ?? entry.image;
        if (typeof value === 'string') out.push(value);
      }
    }
  }

  if (typeof node.imageUrl === 'string') out.push(node.imageUrl);
  return uniqueUrls(out);
}
