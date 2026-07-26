/**
 * Dependency-free HTML/JSON extraction helpers.
 *
 * Deliberately no cheerio/jsdom: this has to run on Vercel's edge-ish Node
 * runtime with zero install step, and everything we need (meta tags, JSON-LD
 * blobs, a handful of Amazon-specific spans) is reachable with careful regex.
 * If a site ever needs real DOM traversal, add cheerio and swap only this file.
 */

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-IN,en-GB;q=0.9,en;q=0.8',
  'Cache-Control': 'no-cache',
  Pragma: 'no-cache',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1',
};

export type FetchedPage = {
  html: string;
  /** Final URL after redirects — matters for amzn.to / bit.ly short links. */
  finalUrl: string;
  status: number;
};

export class FetchError extends Error {
  status?: number;
  hint?: string;

  constructor(message: string, status?: number, hint?: string) {
    super(message);
    this.name = 'FetchError';
    this.status = status;
    this.hint = hint;
  }
}

/** Fetches a page with browser-ish headers and a hard timeout. */
export async function fetchHtml(url: string, timeoutMs = 15000): Promise<FetchedPage> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: BROWSER_HEADERS,
      redirect: 'follow',
      signal: controller.signal,
      cache: 'no-store',
    });

    const html = await response.text();

    if (!response.ok) {
      throw new FetchError(
        `Site returned HTTP ${response.status}`,
        response.status,
        response.status === 503 || response.status === 403
          ? 'The site is blocking automated requests from the server IP. Amazon in particular blocks datacenter IPs — enter this product manually, or set SCRAPER_PROXY_URL to route through a proxy.'
          : undefined
      );
    }

    if (looksLikeBotWall(html)) {
      throw new FetchError(
        'Blocked by the site’s bot protection',
        response.status,
        'The page loaded but returned a captcha/robot check instead of the product. Try again later or add a proxy via SCRAPER_PROXY_URL.'
      );
    }

    return { html, finalUrl: response.url || url, status: response.status };
  } catch (error) {
    if (error instanceof FetchError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new FetchError(`Timed out after ${timeoutMs}ms`, 408);
    }
    throw new FetchError(error instanceof Error ? error.message : 'Network request failed');
  } finally {
    clearTimeout(timer);
  }
}

function looksLikeBotWall(html: string) {
  const head = html.slice(0, 4000).toLowerCase();
  return (
    head.includes('enter the characters you see below') ||
    head.includes('to discuss automated access to amazon data') ||
    head.includes('captcha-delivery') ||
    head.includes('cf-browser-verification') ||
    (head.includes('access denied') && head.includes('<title'))
  );
}

/* ------------------------------------------------------------------ *
 * Text helpers
 * ------------------------------------------------------------------ */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  trade: '™',
  reg: '®',
  copy: '©',
  deg: '°',
  eacute: 'é',
  middot: '·',
  bull: '•',
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z][a-z0-9]*);/gi, (match, name: string) => {
      const value = NAMED_ENTITIES[name.toLowerCase()];
      return value === undefined ? match : value;
    });
}

function safeCodePoint(code: number) {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

export function stripTags(input: string): string {
  return decodeEntities(
    input
      .replace(/<\s*(script|style|noscript)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, ' ')
      .replace(/<\s*br\s*\/?\s*>/gi, '\n')
      .replace(/<\s*\/\s*(p|li|div|tr|h[1-6])\s*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^[ \t]+|[ \t]+$/gm, '')
    .trim();
}

export function clean(input: string | null | undefined): string {
  if (!input) return '';
  return decodeEntities(String(input)).replace(/\s+/g, ' ').trim();
}

/**
 * Parses Indian-format prices: "₹1,299.00", "Rs. 1299", "1.299,00", "1299".
 * Returns null rather than guessing when the string has no digits.
 */
export function parsePrice(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) && input > 0 ? input : null;
  if (input == null) return null;

  let text = clean(String(input));
  if (!text) return null;

  // Drop currency words/symbols and any trailing noise like "(Inclusive of tax)".
  text = text.replace(/\((?:[^)]*)\)/g, ' ');
  const match = text.match(/[\d][\d.,\s]*/);
  if (!match) return null;

  let raw = match[0].replace(/\s/g, '');

  /**
   * A trailing comma is a decimal separator only when it sits *after* the last
   * dot and is followed by one or two digits ("1.299,50"). Indian lakh grouping
   * puts commas in three-digit-tail positions ("12,34,567"), so requiring the
   * short tail is what keeps those two apart.
   */
  const lastComma = raw.lastIndexOf(',');
  const lastDot = raw.lastIndexOf('.');
  const commaIsDecimal = lastComma > lastDot && /,\d{1,2}$/.test(raw);

  if (commaIsDecimal) {
    raw = `${raw.slice(0, lastComma).replace(/[.,]/g, '')}.${raw.slice(lastComma + 1)}`;
  } else {
    raw = raw.replace(/,/g, '');
    // Multiple dots can only be thousands separators ("1.299.500").
    if ((raw.match(/\./g) ?? []).length > 1) raw = raw.replace(/\./g, '');
  }

  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;
}

export function parseRating(input: unknown): number | null {
  if (input == null) return null;
  const text = clean(String(input));
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value)) return null;
  // Some sites report out of 10; normalise anything above 5 that looks like /10.
  if (value > 5 && value <= 10) return Math.round((value / 2) * 10) / 10;
  return value >= 0 && value <= 5 ? Math.round(value * 10) / 10 : null;
}

/* ------------------------------------------------------------------ *
 * Meta tags
 * ------------------------------------------------------------------ */

/** Reads the first matching `<meta>` content for any of the given keys. */
export function meta(html: string, ...keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
      new RegExp(
        `<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${escaped}["'][^>]*\\scontent\\s*=\\s*["']([^"']*)["']`,
        'i'
      ),
      new RegExp(
        `<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]*(?:property|name|itemprop)\\s*=\\s*["']${escaped}["']`,
        'i'
      ),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        const value = clean(match[1]);
        if (value) return value;
      }
    }
  }
  return '';
}

export function canonicalLink(html: string): string {
  const match = html.match(
    /<link[^>]+rel\s*=\s*["']canonical["'][^>]*href\s*=\s*["']([^"']+)["']/i
  );
  return match?.[1] ? clean(match[1]) : '';
}

export function titleTag(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1] ? clean(match[1]) : '';
}

/* ------------------------------------------------------------------ *
 * Embedded JSON
 * ------------------------------------------------------------------ */

type Json = unknown;

/** All `<script type="application/ld+json">` payloads, flattened over @graph. */
export function jsonLdNodes(html: string): Record<string, Json>[] {
  const nodes: Record<string, Json>[] = [];
  const pattern =
    /<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const parsed = safeJsonParse(match[1]);
    if (parsed) collectJsonLd(parsed, nodes);
  }
  return nodes;
}

function collectJsonLd(value: Json, out: Record<string, Json>[]) {
  if (Array.isArray(value)) {
    value.forEach((entry) => collectJsonLd(entry, out));
    return;
  }
  if (!isRecord(value)) return;

  out.push(value);
  if ('@graph' in value) collectJsonLd(value['@graph'], out);
}

/** The first JSON-LD node whose @type is (or includes) Product. */
export function findProductNode(html: string): Record<string, Json> | null {
  const nodes = jsonLdNodes(html);
  for (const node of nodes) {
    const type = node['@type'];
    const types = Array.isArray(type) ? type.map(String) : [String(type ?? '')];
    if (types.some((t) => /product|itempage|clothing|individualproduct/i.test(t))) {
      return node;
    }
  }
  return null;
}

/** Contents of Next.js `__NEXT_DATA__` (Meesho, Ajio, some Nykaa pages). */
export function nextData(html: string): Json | null {
  const match = html.match(
    /<script[^>]+id\s*=\s*["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i
  );
  return match?.[1] ? safeJsonParse(match[1]) : null;
}

/**
 * Contents of a `window.X = {...};` style state blob.
 * Used by Nykaa (`__PRELOADED_STATE__`) and Flipkart (`__INITIAL_STATE__`).
 */
export function windowState(html: string, variableName: string): Json | null {
  const escaped = variableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `(?:window\\.)?${escaped}\\s*=\\s*(\\{[\\s\\S]*?\\})\\s*;?\\s*(?:</script>|window\\.|var\\s)`,
    'i'
  );
  const match = html.match(pattern);
  if (!match?.[1]) return null;

  // The lazy match may have stopped early; walk braces to find the real end.
  const start = html.indexOf(match[1]);
  const balanced = sliceBalancedObject(html, start);
  return safeJsonParse(balanced ?? match[1]);
}

/** Walks from an opening `{` to its matching `}`, respecting strings. */
function sliceBalancedObject(source: string, start: number): string | null {
  if (source[start] !== '{') return null;

  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let i = start; i < source.length; i += 1) {
    const char = source[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) inString = false;
      continue;
    }

    if (char === '"' || char === "'") {
      inString = true;
      quote = char;
      continue;
    }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  return null;
}

export function safeJsonParse(input: string): Json | null {
  const trimmed = input
    .trim()
    .replace(/^<!\[CDATA\[/, '')
    .replace(/\]\]>$/, '');
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Some sites emit JS object literals or trailing commas in ld+json.
    try {
      return JSON.parse(trimmed.replace(/,\s*([}\]])/g, '$1'));
    } catch {
      return null;
    }
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Breadth-first search through nested JSON for the first node satisfying
 * `predicate`. Used to dig product objects out of Redux/Next state blobs
 * without hardcoding paths that break on every site redesign.
 */
export function deepFind(
  root: unknown,
  predicate: (node: Record<string, unknown>) => boolean,
  maxNodes = 40000
): Record<string, unknown> | null {
  const queue: unknown[] = [root];
  let visited = 0;

  while (queue.length > 0 && visited < maxNodes) {
    const current = queue.shift();
    visited += 1;

    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }
    if (!isRecord(current)) continue;

    if (predicate(current)) return current;
    queue.push(...Object.values(current));
  }
  return null;
}

/** Collects every string value under `key` anywhere in the tree. */
export function deepCollectStrings(root: unknown, keys: string[], limit = 40): string[] {
  const wanted = new Set(keys.map((k) => k.toLowerCase()));
  const found: string[] = [];
  const queue: unknown[] = [root];
  let visited = 0;

  while (queue.length > 0 && found.length < limit && visited < 40000) {
    const current = queue.shift();
    visited += 1;

    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }
    if (!isRecord(current)) continue;

    for (const [key, value] of Object.entries(current)) {
      if (typeof value === 'string' && wanted.has(key.toLowerCase())) {
        found.push(value);
      } else if (typeof value === 'object' && value !== null) {
        queue.push(value);
      }
    }
  }
  return found;
}

/* ------------------------------------------------------------------ *
 * URL / image helpers
 * ------------------------------------------------------------------ */

export function absoluteUrl(candidate: string, base: string): string {
  const value = clean(candidate);
  if (!value) return '';
  try {
    return new URL(value, base).toString();
  } catch {
    return '';
  }
}

const IMAGE_EXTENSION = /\.(jpe?g|png|webp|avif|gif)(\?|$)/i;

export function looksLikeImage(url: string): boolean {
  return /^https?:\/\//i.test(url) && (IMAGE_EXTENSION.test(url) || /\/images?\//i.test(url));
}

/** De-dupes image URLs while preserving order. */
export function uniqueUrls(urls: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const url of urls) {
    const value = clean(url ?? '');
    if (!value || !/^https?:\/\//i.test(value)) continue;
    const key = value.split('?')[0];
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

/**
 * Normalises a JSON-LD `image` field, which may be a string, an array, or an
 * ImageObject — sites use all three interchangeably.
 */
export function jsonLdImages(value: unknown, base: string): string[] {
  const out: string[] = [];

  const visit = (node: unknown) => {
    if (typeof node === 'string') {
      out.push(absoluteUrl(node, base));
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (isRecord(node)) {
      const url = node.url ?? node.contentUrl ?? node.src;
      if (typeof url === 'string') out.push(absoluteUrl(url, base));
    }
  };

  visit(value);
  return uniqueUrls(out);
}

/** Pulls `offers` out of a JSON-LD Product, handling the array/AggregateOffer shapes. */
export function jsonLdOffer(node: Record<string, unknown>): Record<string, unknown> | null {
  const offers = node.offers;
  if (Array.isArray(offers)) {
    const record = offers.find(isRecord);
    return record ?? null;
  }
  if (isRecord(offers)) {
    // AggregateOffer sometimes nests the real offer.
    if (isRecord(offers.offers)) return offers.offers;
    if (Array.isArray(offers.offers)) {
      const nested = offers.offers.find(isRecord);
      if (nested) return nested;
    }
    return offers;
  }
  return null;
}

/** Strips tracking/session junk so the same product always yields one URL. */
const TRACKING_PARAMS = [
  /^utm_/i,
  /^gclid$/i,
  /^fbclid$/i,
  /^ref_?$/i,
  /^_?encoding$/i,
  /^psc$/i,
  /^pd_rd_/i,
  /^pf_rd_/i,
  /^content-id$/i,
  /^smid$/i,
  /^th$/i,
  /^linkCode$/i,
  /^creativeASIN$/i,
  /^ascsubtag$/i,
  /^lid$/i,
  /^marketplace$/i,
  /^srno$/i,
  /^otracker/i,
  /^ppt$/i,
  /^ppn$/i,
  /^cmpid$/i,
  /^_?requestId$/i,
  /^iid$/i,
  /^ssid$/i,
  /^spLc$/i,
  /^productRefLink$/i,
];

export function stripTracking(url: string): string {
  try {
    const parsed = new URL(url);
    const keys = [...parsed.searchParams.keys()];
    for (const key of keys) {
      if (TRACKING_PARAMS.some((pattern) => pattern.test(key))) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.hash = '';
    return parsed.toString().replace(/\?$/, '');
  } catch {
    return url;
  }
}

/** First `maxWords` words of a title, for the short_title column. */
export function toShortTitle(title: string, maxWords = 6): string {
  const words = clean(title)
    .replace(/[|–—].*$/, '')
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(0, maxWords).join(' ');
}
