/**
 * The JSON-LD + OpenGraph baseline that every adapter starts from.
 *
 * Most Indian storefronts (Nykaa, Flipkart, Myntra, Ajio, Shopify sites) ship a
 * complete schema.org Product block in their server-rendered HTML, so this
 * generic pass gets us 80% of the way. Site adapters call this first, then
 * patch in whatever it missed using site-specific markup.
 */

import {
  canonicalLink,
  clean,
  findProductNode,
  isRecord,
  jsonLdImages,
  jsonLdOffer,
  meta,
  parsePrice,
  parseRating,
  stripTags,
  stripTracking,
  titleTag,
  toShortTitle,
  uniqueUrls,
} from '../html';
import { emptyProduct, type ScrapedProduct, type SourceSite } from '../types';

export function baseExtract(url: string, html: string, source: SourceSite): ScrapedProduct {
  const product = emptyProduct(url, source);
  const node = findProductNode(html);

  // ---- canonical URL -------------------------------------------------
  const canonical = canonicalLink(html) || meta(html, 'og:url') || url;
  product.canonicalUrl = stripTracking(canonical.startsWith('http') ? canonical : url);

  // ---- title ---------------------------------------------------------
  product.title =
    pickString(node?.name) ||
    meta(html, 'og:title', 'twitter:title') ||
    titleTag(html);

  // ---- description ---------------------------------------------------
  const rawDescription =
    pickString(node?.description) || meta(html, 'og:description', 'description', 'twitter:description');
  product.description = stripTags(rawDescription);

  // ---- brand ---------------------------------------------------------
  product.brand =
    pickString(isRecord(node?.brand) ? node?.brand.name : node?.brand) ||
    meta(html, 'og:brand', 'product:brand') ||
    null;

  // ---- price / offers ------------------------------------------------
  const offer = node ? jsonLdOffer(node) : null;
  product.price =
    parsePrice(offer?.price) ??
    parsePrice(offer?.lowPrice) ??
    parsePrice(isRecord(offer?.priceSpecification) ? offer?.priceSpecification.price : null) ??
    parsePrice(meta(html, 'product:price:amount', 'og:price:amount', 'twitter:data1'));

  product.priceAnchor =
    parsePrice(offer?.highPrice) ??
    parsePrice(node?.mrp) ??
    parsePrice(meta(html, 'product:original_price:amount', 'og:price:standard_amount'));

  product.currency =
    pickString(offer?.priceCurrency) ||
    meta(html, 'product:price:currency', 'og:price:currency') ||
    'INR';

  // ---- availability --------------------------------------------------
  const availability = pickString(offer?.availability);
  if (availability) {
    product.inStock = /instock|in_stock|limitedavailability|preorder/i.test(availability);
  }

  // ---- rating --------------------------------------------------------
  const aggregate = isRecord(node?.aggregateRating) ? node?.aggregateRating : null;
  product.rating = parseRating(aggregate?.ratingValue);
  const reviewCount = aggregate?.reviewCount ?? aggregate?.ratingCount;
  if (reviewCount != null && clean(String(reviewCount))) {
    product.reviewsCount = clean(String(reviewCount));
  }

  // ---- sku -----------------------------------------------------------
  product.sku =
    pickString(node?.sku) || pickString(node?.mpn) || pickString(node?.productID) || null;

  // ---- category ------------------------------------------------------
  product.category =
    pickString(node?.category) || meta(html, 'product:category', 'article:section') || null;

  // ---- images --------------------------------------------------------
  const jsonImages = node ? jsonLdImages(node.image, product.canonicalUrl) : [];
  const ogImages = collectOgImages(html);
  product.images = uniqueUrls([...jsonImages, ...ogImages]);
  product.thumbnail = product.images[0] ?? null;

  product.shortTitle = toShortTitle(product.title);
  product.affiliateUrl = product.canonicalUrl;

  return product;
}

/** og:image can repeat — grab every one, not just the first. */
function collectOgImages(html: string): string[] {
  const out: string[] = [];
  const pattern =
    /<meta[^>]+(?:property|name)\s*=\s*["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["'][^>]*content\s*=\s*["']([^"']+)["']/gi;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    if (match[1]) out.push(clean(match[1]));
  }
  return out;
}

export function pickString(value: unknown): string {
  if (typeof value === 'string') return clean(value);
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    for (const entry of value) {
      const result = pickString(entry);
      if (result) return result;
    }
  }
  if (isRecord(value)) {
    const nested = value.name ?? value.value ?? value['@value'];
    if (nested !== undefined) return pickString(nested);
  }
  return '';
}

/** Records what the adapter could not find, so the UI can flag it. */
export function noteMissing(product: ScrapedProduct, label: string) {
  const message = `Could not read ${label} from the page`;
  if (!product.warnings.includes(message)) product.warnings.push(message);
}
