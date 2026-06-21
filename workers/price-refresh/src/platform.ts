/**
 * Platform detection + affiliate short-link resolution.
 * Your links are mostly shortened (amzn.to, fktr.in, myntr.it, ajiio.in),
 * which redirect to the real product page. We must follow those redirects
 * before we can scrape anything.
 */

export type Platform = 'amazon' | 'flipkart' | 'myntra' | 'ajio' | 'meesho' | 'nykaa' | 'unknown';

/** Map a URL (short or full) to a platform name. */
export function detectPlatform(url: string): Platform {
  const u = url.toLowerCase();
  if (u.includes('amzn.to') || u.includes('amazon.')) return 'amazon';
  if (u.includes('fktr.in') || u.includes('flipkart.')) return 'flipkart';
  if (u.includes('myntr.it') || u.includes('myntra.')) return 'myntra';
  if (u.includes('ajiio.in') || u.includes('ajio.')) return 'ajio';
  if (u.includes('meesho.')) return 'meesho';
  if (u.includes('nykaa.')) return 'nykaa';
  return 'unknown';
}

/**
 * Follow redirects to get the final product URL.
 * Uses a normal browser-like request and stops at the resolved location.
 */
export async function resolveFinalUrl(shortUrl: string, timeoutMs = 15000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(shortUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
    });
    // res.url is the final URL after all redirects.
    return res.url || shortUrl;
  } catch {
    // If resolution fails, fall back to the original; the caller handles errors.
    return shortUrl;
  } finally {
    clearTimeout(timer);
  }
}