/**
 * POST /api/creator/import-product
 *
 * The designer/affiliate side of the paste-a-link importer. Two shapes:
 *
 *   { "preview": true, "url": "https://www.meesho.com/…/p/abc" }
 *   -> scrapes and returns the product, writes nothing.
 *
 *   { "isBundle": true, "items": [...], "bundleLook": {...} }
 *   -> inserts accessories then the main-look row, all pending review.
 *
 * Deliberately separate from /api/admin/import-product: that route writes
 * ownerless `status:'draft'` rows with an admin-only publish flag, this one
 * writes owner-scoped `submission_status:'pending'` rows in the bundle shape
 * AddBundleForm's manual path already produces. Same scraper underneath.
 *
 * `owner_user_id` always comes from the session, never the request body.
 */

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase-server';
import { applyAffiliate } from '@/lib/scrapers/affiliate';
import { stripTracking } from '@/lib/scrapers/html';
import { detectSource, isSupportedUrl, scrapeProduct, type ScrapedProduct } from '@/lib/scrapers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Bundle-look window has no link, so 10 items = at most 10 scraped URLs. */
const MAX_ITEMS = 10;

/**
 * Columns added by 20260727120000_add_import_link_provenance.sql. Until that
 * migration is applied the insert would fail wholesale on the first unknown
 * column, so a submission degrades to writing everything else and picks the
 * provenance back up automatically once the columns appear.
 */
const PROVENANCE_COLUMNS = [
  'source_url',
  'original_image_url',
  'ai_image_url',
  'scraped_price',
  'scraped_rating',
  'scraped_reviews_count',
] as const;

/** null = not yet probed, false = columns absent, true = present. */
let provenanceSupported: boolean | null = null;

type MediaInput = {
  url: string;
  type: 'image' | 'video';
  order: number;
};

/** What the client's Fetch button already saw — display data only. */
type ScrapedProvenance = {
  originalImageUrl?: string | null;
  /** Every image the scrape returned, cover first. */
  images?: unknown;
  price?: number | null;
  priceAnchor?: number | null;
  rating?: number | null;
  reviewsCount?: string | null;
  source?: string | null;
};

type ImportItemInput = {
  sourceUrl?: unknown;
  label?: unknown;
  title?: unknown;
  shortTitle?: unknown;
  description?: unknown;
  category?: unknown;
  badge?: unknown;
  price?: unknown;
  discountPrice?: unknown;
  aiMedia?: unknown;
  scraped?: unknown;
};

type BundleLookInput = Omit<ImportItemInput, 'sourceUrl' | 'scraped'> & {
  /** 'sum' adds up the items; 'manual' takes the creator's own figure. */
  priceMode?: unknown;
};

type RequestBody = {
  preview?: unknown;
  url?: unknown;
  isBundle?: unknown;
  items?: unknown;
  bundleLook?: unknown;
};

type ItemOutcome = {
  index: number;
  label: string;
  status: 'created' | 'failed';
  productId?: string;
  error?: string;
};

/** Insert payload — mirrors the manual path's row shape exactly. */
type ProductRow = {
  owner_user_id: string;
  name: string;
  short_title: string;
  description: string | null;
  price: number | null;
  discount_price: number | null;
  price_anchor: number | null;
  category: string;
  amazon_link: string | null;
  badge: string | null;
  media_url: string | null;
  thumbnail_url: string | null;
  media_gallery: Array<{
    url: string;
    type: 'image' | 'video';
    order: number;
    focal_x: number;
    focal_y: number;
    zoom_level: number;
  }>;
  is_main_look: boolean;
  accessories: string[] | null;
  status: string;
  is_active: boolean;
  submission_status: 'pending';
  submitted_at: string;
  rating: number | null;
  reviews_count: string | null;
  source_url: string | null;
  source_platform: string | null;
  original_image_url: string | null;
  ai_image_url: string | null;
  scraped_price: number | null;
  scraped_rating: number | null;
  scraped_reviews_count: string | null;
  /** The scraped originals. Pre-existing column, so never stripped. */
  image_urls: string[] | null;
};

export async function POST(request: Request) {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: 'Expected a JSON body' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in to import products' }, { status: 401 });
  }

  if (body.preview === true) return handlePreview(body);
  return handleSubmit(body, user.id, supabase);
}

/* ------------------------------------------------------------------ *
 * Preview — scrape only, never touches the database
 * ------------------------------------------------------------------ */

async function handlePreview(body: RequestBody) {
  const url = asText(body.url);
  if (!url) {
    return NextResponse.json({ error: 'Provide a product link as "url"' }, { status: 400 });
  }
  if (!isSupportedUrl(url)) {
    return NextResponse.json(
      { error: 'That does not look like a product URL', hint: 'Paste the full link including https://' },
      { status: 400 }
    );
  }

  const result = await scrapeProduct(url);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, hint: result.hint, source: result.source },
      { status: 422 }
    );
  }

  return NextResponse.json({
    scraped: result.product,
    missingFields: findMissingFields(result.product),
    warnings: buildWarnings(result.product),
  });
}

/* ------------------------------------------------------------------ *
 * Submit — accessories first, then the main-look row
 * ------------------------------------------------------------------ */

type SupabaseLike = Awaited<ReturnType<typeof createClient>>;

async function handleSubmit(body: RequestBody, ownerId: string, supabase: SupabaseLike) {
  const isBundle = body.isBundle === true;
  const rawItems = Array.isArray(body.items) ? (body.items as ImportItemInput[]) : [];

  if (rawItems.length === 0) {
    return NextResponse.json({ error: 'Add at least one product to import' }, { status: 400 });
  }
  if (rawItems.length > MAX_ITEMS) {
    return NextResponse.json(
      { error: `${MAX_ITEMS} products max per submission — split the rest into another look.` },
      { status: 400 }
    );
  }
  if (!isBundle && rawItems.length !== 1) {
    return NextResponse.json(
      { error: 'An individual item takes exactly one product' },
      { status: 400 }
    );
  }

  const bundleLook = isRecord(body.bundleLook) ? (body.bundleLook as BundleLookInput) : null;
  if (isBundle && !bundleLook) {
    return NextResponse.json(
      { error: 'A complete look needs the bundle cover window filled in' },
      { status: 400 }
    );
  }

  // Validate everything before writing anything — a half-inserted bundle is
  // worse than a rejected one.
  const fieldErrors: Record<string, string> = {};
  rawItems.forEach((item, index) => {
    Object.assign(fieldErrors, validateItem(item, `item${index}`, true));
  });
  if (bundleLook) {
    Object.assign(fieldErrors, validateItem(bundleLook, 'bundle', false));
    // A hand-typed total must be a number; the added-up one can't be wrong.
    if (asText(bundleLook.priceMode) === 'manual' && toNum(bundleLook.price) == null) {
      fieldErrors.bundle_price = 'Required';
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ error: 'Some fields need attention', fieldErrors }, { status: 400 });
  }

  const results: ItemOutcome[] = [];
  const accessoryIds: string[] = [];
  // Only the items that actually saved feed the bundle total — a dropped item
  // must not leave the cover advertising a price nothing adds up to.
  const createdItems: ImportItemInput[] = [];

  for (let index = 0; index < rawItems.length; index += 1) {
    const item = rawItems[index];
    const label = asText(item.label) || asText(item.title) || `Item ${index + 1}`;

    try {
      const row = await buildItemRow(item, ownerId, {
        isMainLook: false,
        accessories: null,
      });
      const productId = await insertProduct(supabase, row);
      accessoryIds.push(productId);
      createdItems.push(item);
      results.push({ index, label, status: 'created', productId });
    } catch (error) {
      // One dead link must not sink the rest of the look.
      results.push({
        index,
        label,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Could not save this product',
      });
    }
  }

  let mainProductId: string | null = null;

  if (isBundle && bundleLook) {
    if (accessoryIds.length === 0) {
      return NextResponse.json(
        {
          error: 'Every product in the look failed to save — the bundle cover was not created.',
          results,
        },
        { status: 422 }
      );
    }

    try {
      // Either the creator's own total, or the items added up. Only items that
      // actually saved count toward the sum.
      const manualTotal = asText(bundleLook.priceMode) === 'manual' ? toNum(bundleLook.price) : null;
      const bundleTotal = manualTotal ?? createdItems.reduce(
        (sum, entry) => sum + (toNum(entry.price) ?? 0),
        0
      );

      const firstSourceUrl = asText(createdItems[0]?.sourceUrl);
      const coverLink = firstSourceUrl
        ? applyAffiliate(stripTracking(firstSourceUrl), detectSource(firstSourceUrl))
        : '';

      const mainRow = await buildItemRow(bundleLook, ownerId, {
        isMainLook: true,
        accessories: accessoryIds,
        priceOverride: bundleTotal > 0 ? bundleTotal : null,
        categoryOverride: asText(createdItems[0]?.category),
        amazonLinkOverride: coverLink,
      });
      mainProductId = await insertProduct(supabase, mainRow);
    } catch (error) {
      // PostgREST gives us no transaction across inserts, so undo the
      // accessories by hand — otherwise a failed cover leaves orphaned rows
      // sitting in the review queue with nothing to group them under.
      await supabase.from('products').delete().in('id', accessoryIds);

      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : 'Could not save the bundle cover',
          results,
        },
        { status: 500 }
      );
    }
  } else {
    mainProductId = results.find((entry) => entry.status === 'created')?.productId ?? null;
  }

  const summary = {
    created: results.filter((entry) => entry.status === 'created').length + (isBundle && mainProductId ? 1 : 0),
    failed: results.filter((entry) => entry.status === 'failed').length,
  };

  return NextResponse.json({ summary, results, mainProductId });
}

/* ------------------------------------------------------------------ *
 * Insert
 * ------------------------------------------------------------------ */

function stripProvenance(row: ProductRow): Record<string, unknown> {
  const reduced: Record<string, unknown> = { ...row };
  for (const key of PROVENANCE_COLUMNS) delete reduced[key];
  return reduced;
}

/** PostgREST reports an unknown column as PGRST204 with a schema-cache message. */
function isUnknownColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST204' || /Could not find the .* column/i.test(error.message ?? '');
}

/**
 * Inserts a row, falling back to the pre-migration column set the first time
 * PostgREST reports the provenance columns missing. The outcome is cached so
 * the rest of a bundle skips the doomed first attempt.
 */
async function insertProduct(supabase: SupabaseLike, row: ProductRow): Promise<string> {
  const useFull = provenanceSupported !== false;
  const payload = useFull ? row : stripProvenance(row);

  const { data, error } = await supabase
    .from('products')
    .insert(payload)
    .select('id')
    .single();

  if (!error && data) {
    if (useFull) provenanceSupported = true;
    return (data as { id: string }).id;
  }

  if (useFull && isUnknownColumnError(error)) {
    provenanceSupported = false;
    const { data: retryData, error: retryError } = await supabase
      .from('products')
      .insert(stripProvenance(row))
      .select('id')
      .single();

    if (retryError || !retryData) {
      throw new Error(retryError?.message ?? 'Insert returned no row');
    }
    return (retryData as { id: string }).id;
  }

  throw new Error(error?.message ?? 'Insert returned no row');
}

/* ------------------------------------------------------------------ *
 * Row building
 * ------------------------------------------------------------------ */

async function buildItemRow(
  item: ImportItemInput,
  ownerId: string,
  options: {
    isMainLook: boolean;
    accessories: string[] | null;
    /** Bundle cover only — derived from the items rather than keyed in. */
    priceOverride?: number | null;
    categoryOverride?: string;
    amazonLinkOverride?: string | null;
  }
): Promise<ProductRow> {
  const gallery = readMedia(item.aiMedia);
  const aiImage = gallery.find((entry) => entry.type === 'image')?.url ?? gallery[0]?.url ?? null;

  const sourceUrl = asText(item.sourceUrl);
  const scraped = isRecord(item.scraped) ? (item.scraped as ScrapedProvenance) : null;

  // The affiliate link is the one field a client must never dictate — it is
  // what monetises the click. Re-derive it server-side from the source URL.
  // Pure functions, no refetch, so a 10-item bundle stays inside maxDuration.
  let affiliateUrl: string | null = null;
  let sourcePlatform: string | null = null;

  if (sourceUrl) {
    const source = detectSource(sourceUrl);
    sourcePlatform = source;
    affiliateUrl = applyAffiliate(stripTracking(sourceUrl), source);
  }

  // products.amazon_link is NOT NULL, and the bundle cover has no link of its
  // own — it inherits the first item's, the same way the manual path always
  // carries a link on the main-look row.
  if (options.amazonLinkOverride !== undefined) {
    affiliateUrl = options.amazonLinkOverride;
  }

  const price = options.priceOverride !== undefined ? options.priceOverride : toNum(item.price);
  const discountPrice = toNum(item.discountPrice);
  const title = asText(item.title);
  const category = options.categoryOverride !== undefined
    ? options.categoryOverride
    : asText(item.category);

  return {
    owner_user_id: ownerId,
    name: title,
    short_title: asText(item.shortTitle) || title,
    description: asText(item.description) || null,
    price,
    discount_price: discountPrice,
    price_anchor: discountPrice != null ? price : null,
    category,
    amazon_link: affiliateUrl,
    badge: asText(item.badge) || null,
    media_url: aiImage,
    thumbnail_url: aiImage,
    media_gallery: gallery.map((entry) => ({
      url: entry.url,
      type: entry.type,
      order: entry.order,
      focal_x: 50,
      focal_y: 50,
      zoom_level: 1,
    })),
    is_main_look: options.isMainLook,
    accessories: options.accessories,
    status: 'published',
    is_active: false,
    submission_status: 'pending',
    submitted_at: new Date().toISOString(),
    // Displayed + hand-correctable.
    rating: scraped?.rating ?? null,
    reviews_count: scraped?.reviewsCount ?? null,
    // Immutable record of what the scraper actually read.
    source_url: sourceUrl || null,
    source_platform: sourcePlatform,
    original_image_url: scraped?.originalImageUrl ?? null,
    ai_image_url: aiImage,
    scraped_price: scraped?.price ?? null,
    scraped_rating: scraped?.rating ?? null,
    scraped_reviews_count: scraped?.reviewsCount ?? null,
    image_urls: readStringList(scraped?.images),
  };
}

/** Scraped image URLs, filtered to real http(s) strings. */
function readStringList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const out = value.filter(
    (entry): entry is string => typeof entry === 'string' && /^https?:\/\//i.test(entry)
  );
  return out.length > 0 ? out : null;
}

/* ------------------------------------------------------------------ *
 * Validation + helpers
 * ------------------------------------------------------------------ */

/**
 * `isItem` distinguishes a product window from the bundle cover. The cover is
 * title + image only — its price is the sum of the items in the look and its
 * category is inherited from the first one, so neither is asked for twice.
 */
function validateItem(
  item: ImportItemInput,
  prefix: string,
  isItem: boolean
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!asText(item.title)) errors[`${prefix}_title`] = 'Required';

  if (readMedia(item.aiMedia).length === 0) {
    errors[`${prefix}_media`] = 'Upload the AI-generated image';
  }

  if (isItem) {
    if (!asText(item.category)) errors[`${prefix}_category`] = 'Required';
    if (toNum(item.price) == null) errors[`${prefix}_price`] = 'Required';

    const sourceUrl = asText(item.sourceUrl);
    if (!sourceUrl) errors[`${prefix}_sourceUrl`] = 'Required';
    else if (!isSupportedUrl(sourceUrl)) errors[`${prefix}_sourceUrl`] = 'Not a valid product link';
  }

  return errors;
}

/** Same required-field set the admin importer enforces. */
function findMissingFields(product: ScrapedProduct): string[] {
  return [
    product.title ? '' : 'title',
    product.shortTitle ? '' : 'short_title',
    product.description ? '' : 'description',
    product.price == null ? 'price' : '',
    product.images.length === 0 ? 'media_urls' : '',
    product.rating == null ? 'rating' : '',
    product.category ? '' : 'category',
  ].filter(Boolean);
}

function buildWarnings(product: ScrapedProduct): string[] {
  const warnings = [...product.warnings];
  if (product.source === 'generic') {
    warnings.push(
      'Unrecognised store — read with the generic product reader, so double-check the price and title.'
    );
  }
  return warnings;
}

function readMedia(value: unknown): MediaInput[] {
  if (!Array.isArray(value)) return [];

  const out: MediaInput[] = [];
  value.forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const url = asText(entry.url);
    if (!url) return;
    out.push({
      url,
      type: entry.type === 'video' ? 'video' : 'image',
      order: typeof entry.order === 'number' ? entry.order : index,
    });
  });
  return out;
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toNum(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[^\d.-]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
