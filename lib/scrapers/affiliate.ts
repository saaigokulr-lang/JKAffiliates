/**
 * Turns a clean product URL into a monetised affiliate URL.
 *
 * Amazon and Flipkart take a simple query param. Meesho, Nykaa, Myntra and
 * Ajio have no public affiliate API — you monetise them through a network
 * (Cuelinks, EarnKaro, INRDeals, vCommission), all of which work the same way:
 * wrap the destination URL in a redirect. So we support one generic template.
 *
 * Env vars (all optional — without them you just get the clean URL back):
 *   AMAZON_ASSOCIATE_TAG=jkaffiliates-21
 *   FLIPKART_AFFILIATE_ID=yourid
 *   AFFILIATE_REDIRECT_TEMPLATE=https://linksredirect.com/?cid=123&source=linkkit&url={{encodedUrl}}
 *   AFFILIATE_REDIRECT_SITES=meesho,nykaa,myntra,ajio   (default: all non-Amazon)
 */

import type { SourceSite } from './types';

const AMAZON_HOSTS = /(^|\.)amazon\.[a-z.]+$/i;

export function applyAffiliate(url: string, source: SourceSite): string {
  if (!url) return url;

  switch (source) {
    case 'amazon':
      return applyAmazonTag(url);
    case 'flipkart':
      return applyFlipkartId(url);
    default:
      return applyRedirectTemplate(url, source);
  }
}

function applyAmazonTag(url: string): string {
  const tag = process.env.AMAZON_ASSOCIATE_TAG?.trim();
  if (!tag) return url;

  try {
    const parsed = new URL(url);
    if (!AMAZON_HOSTS.test(parsed.hostname)) return url;
    parsed.searchParams.set('tag', tag);
    parsed.searchParams.set('linkCode', 'll1');
    return parsed.toString();
  } catch {
    return url;
  }
}

function applyFlipkartId(url: string): string {
  const affid = process.env.FLIPKART_AFFILIATE_ID?.trim();
  if (!affid) return applyRedirectTemplate(url, 'flipkart');

  try {
    const parsed = new URL(url);
    parsed.searchParams.set('affid', affid);
    return parsed.toString();
  } catch {
    return url;
  }
}

function applyRedirectTemplate(url: string, source: SourceSite): string {
  const template = process.env.AFFILIATE_REDIRECT_TEMPLATE?.trim();
  if (!template) return url;

  const allowList = process.env.AFFILIATE_REDIRECT_SITES?.trim();
  if (allowList) {
    const allowed = allowList
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(source)) return url;
  }

  return template
    .replace(/\{\{\s*encodedUrl\s*\}\}/gi, encodeURIComponent(url))
    .replace(/\{\{\s*url\s*\}\}/gi, url);
}

/** True if the URL already carries our affiliate identifier. */
export function isAlreadyTagged(url: string): boolean {
  const tag = process.env.AMAZON_ASSOCIATE_TAG?.trim();
  const affid = process.env.FLIPKART_AFFILIATE_ID?.trim();
  if (tag && url.includes(`tag=${tag}`)) return true;
  if (affid && url.includes(`affid=${affid}`)) return true;
  return false;
}
