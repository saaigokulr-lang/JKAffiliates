/**
 * Flipkart / Myntra / Ajio adapter.
 *
 * All three server-render a schema.org Product block, so the shared JSON-LD
 * pass does most of the work. This file adds the site-specific bits: pid
 * extraction for dedupe, Flipkart's rating widget markup, and Myntra's
 * `pdpData` blob which holds the real discounted price.
 */

import {
  clean,
  deepFind,
  parsePrice,
  parseRating,
  stripTags,
  toShortTitle,
  uniqueUrls,
  windowState,
} from '../html';
import type { ScrapedProduct, SourceSite } from '../types';
import { baseExtract, noteMissing, pickString } from './shared';

export function extractFlipkartPid(url: string): string | null {
  const match = url.match(/[?&]pid=([A-Z0-9]+)/i) ?? url.match(/\/p\/(itm[a-z0-9]+)/i);
  return match?.[1] ?? null;
}

export function parseMarketplace(url: string, html: string, source: SourceSite): ScrapedProduct {
  const product = baseExtract(url, html, source);

  if (source === 'flipkart') {
    product.sku = product.sku ?? extractFlipkartPid(url);

    // Flipkart's price markup: <div class="_30jeq3 _16Jk6d">₹1,299</div>.
    // Classes are hashed per build, so match the rupee symbol in a div instead.
    if (product.price == null) {
      const prices = [...html.matchAll(/>\s*₹\s*([\d,]+)\s*</g)]
        .map((match) => parsePrice(match[1]))
        .filter((value): value is number => value != null);
      if (prices.length > 0) {
        // The page lists selling price before MRP; the pair is usually adjacent.
        product.price = prices[0];
        const higher = prices.slice(1).find((value) => value > prices[0]);
        product.priceAnchor = product.priceAnchor ?? higher ?? null;
      }
    }

    if (product.rating == null) {
      product.rating = parseRating(
        html.match(/([\d.]+)\s*<\/div>\s*<img[^>]*class="[^"]*_1wB99o/i)?.[1] ??
          html.match(/"average(?:Rating)?"\s*:\s*([\d.]+)/i)?.[1]
      );
    }

    if (!product.reviewsCount) {
      const ratings = html.match(/([\d,]+)\s*Ratings/i)?.[1];
      if (ratings) product.reviewsCount = clean(ratings);
    }

    // Flipkart image CDN: strip the /image/128/128/ resize segment.
    product.images = uniqueUrls(
      product.images.map((image) => image.replace(/\/image\/\d+\/\d+\//, '/image/832/832/'))
    );
  }

  if (source === 'myntra') {
    const state = windowState(html, '__myx') ?? windowState(html, '__INITIAL_STATE__');
    const node = state
      ? deepFind(state, (candidate) => 'mrp' in candidate && ('discountedPrice' in candidate || 'price' in candidate))
      : null;

    if (node) {
      product.price = product.price ?? parsePrice(node.discountedPrice ?? node.price);
      product.priceAnchor = product.priceAnchor ?? parsePrice(node.mrp);
      product.brand = product.brand ?? pickString(node.brand);
      const description = pickString(node.productDetails ?? node.description);
      if (description && description.length > product.description.length) {
        product.description = stripTags(description);
      }
    }
  }

  if (source === 'ajio' && product.images.length > 0) {
    // Ajio serves low-res by default; the `rw_` prefix requests full size.
    product.images = uniqueUrls(product.images.map((image) => image.replace(/\/rw_\d+/, '/rw_1000')));
  }

  if (product.priceAnchor != null && product.price != null && product.priceAnchor <= product.price) {
    product.priceAnchor = null;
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
