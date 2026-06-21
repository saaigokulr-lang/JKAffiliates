/**
 * Pure parsing helpers — no network, no DOM.
 * These turn messy strings from web pages into clean numbers.
 * Kept separate so they can be unit-tested without scraping anything.
 */

/**
 * Extract a money value from a string like "₹1,234.00", "Rs. 2,499", "1,23,456".
 * Handles Indian digit grouping (commas) and returns a plain number, or null.
 */
export function parseMoney(input: string | null | undefined): number | null {
  if (!input) return null;
  // Match a real number token: 1,23,456.78  |  2,499  |  2499.00  |  2499
  // Starts with a digit, so a stray dot from "Rs." or "₹." is ignored.
  const m = String(input).match(/\d[\d,]*(?:\.\d{1,2})?/);
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Extract a review/rating COUNT from strings like:
 * "1,234 ratings", "1.2k reviews", "2.3K", "12,345".
 */
export function parseCount(input: string | null | undefined): number | null {
  if (!input) return null;
  const s = String(input).trim().toLowerCase();
  const m = s.match(/([\d,.]+)\s*([km])?/);
  if (!m) return null;
  let num = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  if (m[2] === 'k') num *= 1_000;
  else if (m[2] === 'm') num *= 1_000_000;
  return Math.round(num);
}

/**
 * Extract a star rating (0–5) from strings like "4.3 out of 5", "4.3", "Rating: 4".
 */
export function parseRating(input: string | null | undefined): number | null {
  if (!input) return null;
  const m = String(input).match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  // Sanity bound — ratings are 0..5.
  return n >= 0 && n <= 5 ? n : null;
}

/**
 * Decide stock from free text. Defaults to in-stock unless we see a clear signal.
 */
export function parseInStock(text: string | null | undefined): boolean {
  if (!text) return true;
  const s = text.toLowerCase();
  const outSignals = [
    'currently unavailable',
    'out of stock',
    'sold out',
    'temporarily out of stock',
    'notify me',
  ];
  return !outSignals.some((sig) => s.includes(sig));
}

/** What every site parser returns. Any field may be null if not found. */
export interface ScrapeResult {
  price: number | null;        // current selling price
  mrp: number | null;          // original / struck-through price (maps to price_anchor)
  rating: number | null;       // 0..5
  reviewCount: number | null;  // number of ratings/reviews
  inStock: boolean;
}