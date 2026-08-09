/**
 * POST /api/admin/import-product
 *
 * Paste a product URL, get a draft listing in the products table.
 *
 *   { "url": "https://www.amazon.in/dp/B0XXXXXXXX" }
 *   { "urls": ["...", "..."] }                        // up to 20 at a time
 *   { "url": "...", "preview": true }                 // scrape only, no insert
 *   { "url": "...", "category": "Kurtis", "section": "Women" }
 *
 * Rows land as status='draft' / is_active=false so nothing reaches the live
 * store until you review it in /admin. `missing_fields` is populated the same
 * way the bulk CSV uploader does it, so the existing pending-review UI works
 * on these rows with no changes.
 */

import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase-server';
import { scrapeProduct, type ScrapedProduct } from '@/lib/scrapers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_URLS_PER_REQUEST = 20;

type ImportBody = {
  url?: unknown;
  urls?: unknown;
  preview?: unknown;
  category?: unknown;
  section?: unknown;
  publish?: unknown;
};

type ImportOutcome = {
  url: string;
  status: 'imported' | 'duplicate' | 'failed';
  productId?: string;
  scraped?: ScrapedProduct;
  missingFields?: string[];
  warnings?: string[];
  error?: string;
  hint?: string;
};

export async function POST(request: Request) {
  let body: ImportBody;
  try {
    body = (await request.json()) as ImportBody;
  } catch {
    return NextResponse.json({ error: 'Expected a JSON body' }, { status: 400 });
  }

  const urls = collectUrls(body);
  if (urls.length === 0) {
    return NextResponse.json(
      { error: 'Provide a product link as "url", or several as "urls"' },
      { status: 400 }
    );
  }
  if (urls.length > MAX_URLS_PER_REQUEST) {
    return NextResponse.json(
      { error: `Too many links — ${MAX_URLS_PER_REQUEST} max per request` },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Only signed-in admins may write products. RLS would block the insert
  // anyway, but failing early gives a clearer error than a policy violation.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in as an admin to import products' }, { status: 401 });
  }

  const preview = body.preview === true;
  const publish = body.publish === true;
  const categoryOverride = asText(body.category);
  const sectionOverride = asText(body.section);

  const results: ImportOutcome[] = [];

  for (const url of urls) {
    const scrape = await scrapeProduct(url);

    if (!scrape.ok) {
      results.push({ url, status: 'failed', error: scrape.error, hint: scrape.hint });
      continue;
    }

    const product = scrape.product;
    const missingFields = findMissingFields(product);

    if (preview) {
      results.push({
        url,
        status: 'imported',
        scraped: product,
        missingFields,
        warnings: product.warnings,
      });
      continue;
    }

    // Dedupe on the affiliate link first (exact repeat paste), then SKU.
    const existingId = await findExisting(supabase, product);
    if (existingId) {
      results.push({
        url,
        status: 'duplicate',
        productId: existingId,
        scraped: product,
        error: 'Already in your catalogue',
      });
      continue;
    }

    const categoryName = categoryOverride || product.category || 'Uncategorized';
    const categoryId = await resolveCategoryId(supabase, categoryName, sectionOverride);

    // Publishing is only allowed when nothing is missing — a half-scraped
    // listing going live is worse than one sitting in drafts.
    const canPublish = publish && missingFields.length === 0;

    const payload = {
      name: product.title,
      short_title: product.shortTitle || null,
      description: product.description || null,
      price: product.price ?? 0,
      price_anchor: product.priceAnchor,
      currency: product.currency || 'INR',
      category: categoryName,
      category_id: categoryId,
      amazon_link: product.affiliateUrl,
      sku: product.sku ? `${product.source}-${product.sku}` : null,
      rating: product.rating ?? 4.8,
      reviews_count: product.reviewsCount,
      thumbnail_url: product.thumbnail,
      image_urls: product.images.length > 0 ? product.images : null,
      media_gallery: buildMediaGallery(product.images),
      status: canPublish ? 'published' : 'draft',
      is_active: canPublish,
      missing_fields: missingFields.length > 0 ? missingFields : null,
    };

    const { data, error } = await supabase
      .from('products')
      .insert(payload)
      .select('id')
      .single();

    if (error) {
      results.push({
        url,
        status: 'failed',
        scraped: product,
        error: formatDbError(error),
      });
      continue;
    }

    results.push({
      url,
      status: 'imported',
      productId: (data as { id: string }).id,
      scraped: product,
      missingFields,
      warnings: product.warnings,
    });
  }

  if (!preview && results.some((entry) => entry.status === 'imported')) {
    revalidatePath('/');
    revalidatePath('/admin');
    revalidatePath('/admin/pending');
  }

  const summary = {
    imported: results.filter((entry) => entry.status === 'imported').length,
    duplicates: results.filter((entry) => entry.status === 'duplicate').length,
    failed: results.filter((entry) => entry.status === 'failed').length,
  };

  // Multi-URL requests are partial-success by nature, so always 200 with the
  // per-URL breakdown. A single failed URL returns its real error status.
  if (urls.length === 1 && results[0].status === 'failed') {
    return NextResponse.json({ ...results[0], summary }, { status: 422 });
  }

  return NextResponse.json({ summary, results });
}

/** GET /api/admin/import-product?url=... — preview without writing anything. */
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get('url');
  if (!url) {
    return NextResponse.json({ error: 'Add a ?url= query parameter' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in as an admin to preview imports' }, { status: 401 });
  }

  const scrape = await scrapeProduct(url);
  if (!scrape.ok) {
    return NextResponse.json({ error: scrape.error, hint: scrape.hint }, { status: 422 });
  }

  return NextResponse.json({
    scraped: scrape.product,
    missingFields: findMissingFields(scrape.product),
    warnings: scrape.product.warnings,
  });
}

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

function collectUrls(body: ImportBody): string[] {
  const raw: unknown[] = [];
  if (Array.isArray(body.urls)) raw.push(...body.urls);
  if (body.url != null) raw.push(body.url);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    const value = asText(entry);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Same required-field set the CSV uploader enforces. */
function findMissingFields(product: ScrapedProduct): string[] {
  return [
    product.title ? '' : 'title',
    product.shortTitle ? '' : 'short_title',
    product.description ? '' : 'description',
    product.price == null ? 'price' : '',
    product.images.length === 0 ? 'media_urls' : '',
    product.affiliateUrl ? '' : 'amazon_link',
    product.rating == null ? 'rating' : '',
    product.category ? '' : 'category_name',
  ].filter(Boolean);
}

function buildMediaGallery(images: string[]) {
  return images.map((url, index) => ({
    url,
    type: /\.(mp4|webm|ogg)(\?|$)/i.test(url) ? 'video' : 'image',
    order: index,
    focal_x: 50,
    focal_y: 50,
    zoom_level: 1,
  }));
}

type SupabaseLike = Awaited<ReturnType<typeof createClient>>;

async function findExisting(
  supabase: SupabaseLike,
  product: ScrapedProduct
): Promise<string | null> {
  if (product.sku) {
    const { data } = await supabase
      .from('products')
      .select('id')
      .eq('sku', `${product.source}-${product.sku}`)
      .limit(1)
      .maybeSingle();
    if (data) return (data as { id: string }).id;
  }

  const { data } = await supabase
    .from('products')
    .select('id')
    .eq('amazon_link', product.affiliateUrl)
    .limit(1)
    .maybeSingle();

  return data ? (data as { id: string }).id : null;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Matches the category by slug, creating it if needed. Mirrors the
 * `section--category` slug convention the bulk uploader uses so both import
 * paths produce categories the navbar can find.
 */
async function resolveCategoryId(
  supabase: SupabaseLike,
  categoryName: string,
  sectionName: string
): Promise<string | null> {
  if (!categoryName || categoryName === 'Uncategorized') return null;

  const sectionKey = sectionName ? sectionName.toLowerCase().replace(/[^a-z0-9]+/g, '') : '';
  const categorySlug = slugify(categoryName);
  const slug = sectionKey ? `${sectionKey}--${categorySlug}` : categorySlug;

  const { data: existing } = await supabase
    .from('categories')
    .select('id')
    .eq('slug', slug)
    .limit(1)
    .maybeSingle();
  if (existing) return (existing as { id: string }).id;

  const { data: created } = await supabase
    .from('categories')
    .insert({ name: categoryName, slug })
    .select('id')
    .single();

  return created ? (created as { id: string }).id : null;
}

function formatDbError(error: unknown): string {
  if (!error || typeof error !== 'object') return 'Unknown database error';
  const typed = error as { message?: string; details?: string; hint?: string; code?: string };
  return (
    [typed.message, typed.details, typed.hint && `Hint: ${typed.hint}`, typed.code && `Code: ${typed.code}`]
      .filter(Boolean)
      .join(' | ') || 'Unknown database error'
  );
}
