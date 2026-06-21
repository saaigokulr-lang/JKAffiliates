/**
 * Fetches the raw HTML of a product page (direct or via ScraperAPI),
 * plus a structured Amazon endpoint that returns clean JSON.
 */

export interface FetchResult {
  html: string | null;
  usedScraper: boolean;
  status: number | null;
}

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-IN,en;q=0.9',
};

interface FetchOptions {
  scraperApiKey?: string;
  useScraper: boolean;
  render?: boolean;
  timeoutMs?: number;
}

/**
 * Amazon via ScraperAPI's STRUCTURED endpoint — returns the real buy-box
 * price as JSON, so we never grab a "Rs 500" promo/cashback banner.
 */
export async function fetchAmazonStructured(
  asin: string,
  apiKey: string,
  timeoutMs = 30000,
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const params = new URLSearchParams({ api_key: apiKey, asin, country: 'in', tld: 'in' });
    const res = await fetch(`https://api.scraperapi.com/structured/amazon/product?${params}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPage(url: string, opts: FetchOptions): Promise<FetchResult> {
  const timeoutMs = opts.timeoutMs ?? 30000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let target = url;
    let usedScraper = false;
    if (opts.useScraper && opts.scraperApiKey) {
      const params = new URLSearchParams({ api_key: opts.scraperApiKey, url, country_code: 'in' });
      if (opts.render) params.set('render', 'true');
      target = `https://api.scraperapi.com/?${params.toString()}`;
      usedScraper = true;
    }
    const res = await fetch(target, {
      headers: usedScraper ? undefined : BROWSER_HEADERS,
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!res.ok) return { html: null, usedScraper, status: res.status };
    const html = await res.text();
    return { html, usedScraper, status: res.status };
  } catch {
    return { html: null, usedScraper: opts.useScraper && !!opts.scraperApiKey, status: null };
  } finally {
    clearTimeout(timer);
  }
}