/**
 * Shared types for the product-link scrapers.
 *
 * Every site adapter takes a URL + raw HTML and returns a `ScrapedProduct`.
 * Adapters must never throw for missing fields — they fill what they can and
 * push a note onto `warnings`. The API route decides what counts as
 * good-enough to publish.
 */

export type SourceSite =
  | 'amazon'
  | 'meesho'
  | 'nykaa'
  | 'flipkart'
  | 'myntra'
  | 'ajio'
  | 'generic';

export type ScrapedMedia = {
  url: string;
  type: 'image' | 'video';
};

export type ScrapedProduct = {
  /** The URL the user pasted, untouched. */
  sourceUrl: string;
  /** Cleaned canonical product URL (tracking params stripped). */
  canonicalUrl: string;
  /** canonicalUrl with your affiliate tag / deeplink applied. */
  affiliateUrl: string;
  source: SourceSite;

  title: string;
  shortTitle: string;
  description: string;
  brand: string | null;

  /** Current selling price, in `currency`. */
  price: number | null;
  /** Original / struck-through MRP, if the page shows one. */
  priceAnchor: number | null;
  currency: string;

  rating: number | null;
  /** Kept as text because your products.reviews_count column is TEXT. */
  reviewsCount: string | null;

  /** ASIN / Flipkart pid / Meesho product id — used for dedupe. */
  sku: string | null;
  category: string | null;

  images: string[];
  thumbnail: string | null;

  inStock: boolean | null;

  /** Human-readable notes about anything the adapter could not find. */
  warnings: string[];
};

export type ScrapeResult =
  | { ok: true; product: ScrapedProduct }
  | { ok: false; error: string; source: SourceSite; status?: number; hint?: string };

export function emptyProduct(sourceUrl: string, source: SourceSite): ScrapedProduct {
  return {
    sourceUrl,
    canonicalUrl: sourceUrl,
    affiliateUrl: sourceUrl,
    source,
    title: '',
    shortTitle: '',
    description: '',
    brand: null,
    price: null,
    priceAnchor: null,
    currency: 'INR',
    rating: null,
    reviewsCount: null,
    sku: null,
    category: null,
    images: [],
    thumbnail: null,
    inStock: null,
    warnings: [],
  };
}
