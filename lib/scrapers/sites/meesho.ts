/**
 * Meesho adapter.
 *
 * Meesho is a Next.js app, so the product object is embedded in
 * `__NEXT_DATA__`. The exact path under pageProps changes between releases, so
 * instead of hardcoding it we breadth-first search the state tree for a node
 * that looks like a product (has a name plus a price-ish field). That survives
 * their redesigns.
 */

import {
  clean,
  deepCollectStrings,
  deepFind,
  isRecord,
  nextData,
  parsePrice,
  parseRating,
  stripTags,
  toShortTitle,
  uniqueUrls,
} from '../html';
import type { ScrapedProduct } from '../types';
import { baseExtract, noteMissing, pickString } from './shared';

export function extractMeeshoId(url: string): string | null {
  const match =
    url.match(/[?&]pid=([A-Za-z0-9]+)/i) ??
    url.match(/\/p\/([A-Za-z0-9]+)(?:[/?]|$)/i);
  return match?.[1] ?? null;
}

export function parseMeesho(url: string, html: string): ScrapedProduct {
  const product = baseExtract(url, html, 'meesho');
  product.sku = product.sku ?? extractMeeshoId(product.canonicalUrl) ?? extractMeeshoId(url);

  const state = nextData(html);
  const node = state ? findMeeshoProduct(state) : null;

  if (node) {
    product.title = product.title || pickString(node.name ?? node.productName ?? node.title);
    product.price = product.price ?? readMeeshoPrice(node);
    product.priceAnchor =
      product.priceAnchor ??
      parsePrice(node.original_price ?? node.originalPrice ?? node.mrp ?? node.strikeOffPrice);
    product.rating = product.rating ?? parseRating(node.average_rating ?? node.averageRating ?? node.rating);

    const reviews = node.rating_count ?? node.ratingCount ?? node.reviewCount ?? node.num_ratings;
    if (reviews != null && clean(String(reviews))) product.reviewsCount = clean(String(reviews));

    product.brand = product.brand ?? pickString(node.brand_name ?? node.brandName ?? node.supplier_name);
    product.category = product.category ?? pickString(node.category_name ?? node.categoryName ?? node.sub_sub_category_name);

    const description = pickString(node.description ?? node.product_description ?? node.long_description);
    if (description) product.description = stripTags(description);

    if (typeof node.in_stock === 'boolean') product.inStock = node.in_stock;
    else if (typeof node.inStock === 'boolean') product.inStock = node.inStock;

    product.images = uniqueUrls([...collectMeeshoImages(node), ...product.images]);
  }

  // Fall back to sweeping the whole state tree for image URLs.
  if (product.images.length === 0 && state) {
    const swept = deepCollectStrings(state, ['url', 'image', 'imageUrl', 'image_url', 'src'], 60).filter(
      (candidate) => /^https?:\/\/[^ ]+(?:jpe?g|png|webp|avif)/i.test(candidate)
    );
    product.images = uniqueUrls(swept);
  }

  product.thumbnail = product.images[0] ?? product.thumbnail;
  product.shortTitle = toShortTitle(product.title);
  product.currency = product.currency || 'INR';

  if (!product.title) noteMissing(product, 'the product title');
  if (product.price == null) noteMissing(product, 'the price');
  if (product.images.length === 0) noteMissing(product, 'any product images');
  if (!product.description) noteMissing(product, 'a description');

  return product;
}

/** A node counts as the product if it names something and prices it. */
function findMeeshoProduct(state: unknown): Record<string, unknown> | null {
  return deepFind(state, (node) => {
    const hasName = typeof node.name === 'string' || typeof node.productName === 'string';
    if (!hasName) return false;
    return (
      'min_product_price' in node ||
      'minProductPrice' in node ||
      'original_price' in node ||
      'originalPrice' in node ||
      'price' in node
    );
  });
}

function readMeeshoPrice(node: Record<string, unknown>): number | null {
  return (
    parsePrice(node.min_product_price) ??
    parsePrice(node.minProductPrice) ??
    parsePrice(node.transient_price) ??
    parsePrice(node.discounted_price) ??
    parsePrice(node.price)
  );
}

function collectMeeshoImages(node: Record<string, unknown>): string[] {
  const out: string[] = [];
  const buckets = [node.images, node.media, node.image_urls, node.productImages, node.catalog_images];

  for (const bucket of buckets) {
    if (typeof bucket === 'string') out.push(bucket);
    if (!Array.isArray(bucket)) continue;
    for (const entry of bucket) {
      if (typeof entry === 'string') out.push(entry);
      else if (isRecord(entry)) {
        const value = entry.url ?? entry.image ?? entry.src ?? entry.imageUrl;
        if (typeof value === 'string') out.push(value);
      }
    }
  }

  if (typeof node.image === 'string') out.push(node.image);
  return uniqueUrls(out);
}
