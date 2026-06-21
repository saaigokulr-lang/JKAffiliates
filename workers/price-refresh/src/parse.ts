/**
 * Pure parsing helpers — no network, no DOM.
 */

export function parseMoney(input: string | null | undefined): number | null {
  if (!input) return null;
  // Match a real number token: 1,23,456.78 | 2,499 | 2499.00 | 2499
  const m = String(input).match(/\d[\d,]*(?:\.\d{1,2})?/);
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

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

export function parseRating(input: string | null | undefined): number | null {
  if (!input) return null;
  const m = String(input).match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  return n >= 0 && n <= 5 ? n : null;
}

export function parseInStock(text: string | null | undefined): boolean {
  if (!text) return true;
  const s = text.toLowerCase();
  const outSignals = ['currently unavailable', 'out of stock', 'sold out', 'temporarily out of stock', 'notify me'];
  return !outSignals.some((sig) => s.includes(sig));
}

export interface ScrapeResult {
  price: number | null;
  mrp: number | null;
  rating: number | null;
  reviewCount: number | null;
  inStock: boolean;
}