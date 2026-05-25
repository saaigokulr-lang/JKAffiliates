import { NextResponse } from 'next/server';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { createClient } from '@/lib/supabase-server';
import { revalidatePath } from 'next/cache';

export const runtime = 'nodejs';

type SpreadsheetRow = Record<string, unknown>;

type UploadIssue = {
  row: string;
  error: string;
};

function toText(value: unknown) {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function toNumber(value: unknown) {
  const parsed = Number(toText(value));
  return Number.isFinite(parsed) ? parsed : null;
}

function toBoolean(value: unknown) {
  const normalized = toText(value).toLowerCase();
  return normalized === 'true' || normalized === 'yes' || normalized === '1';
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function normalizeSectionKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function normalizeCategoryKey(value: string) {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (['accesories', 'accesores', 'accessorie', 'accessorys'].includes(normalized)) {
    return 'accessories';
  }

  return normalized;
}

function canonicalCategoryLabel(value: string) {
  const key = normalizeCategoryKey(value);
  if (key === 'accessories') {
    return 'Accessories';
  }

  return titleCase(value);
}

function canonicalSectionLabel(value: string) {
  return titleCase(value);
}

function buildCategorySlug(sectionName: string, categoryName: string) {
  const sectionKey = normalizeSectionKey(sectionName);
  const categorySlug = slugify(canonicalCategoryLabel(categoryName));
  return sectionKey ? `${sectionKey}--${categorySlug}` : categorySlug;
}

function getCategorySectionKey(slug?: string | null) {
  const value = toText(slug);
  const parts = value.split('--').filter(Boolean);
  return parts.length >= 2 ? parts[0] : '';
}

function titleCase(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function detectMediaType(url: string) {
  return /\.(mp4|webm|ogg)$/i.test(url) ? 'video' : 'image';
}

function buildMediaGallery(mediaUrls: string[], thumbnailUrl?: string | null) {
  const urls = [...mediaUrls];
  if (thumbnailUrl && !urls.includes(thumbnailUrl)) {
    urls.unshift(thumbnailUrl);
  }

  return urls.filter(Boolean).map((url, index) => ({
    url,
    type: detectMediaType(url),
    order: index,
    focal_x: 50,
    focal_y: 50,
    zoom_level: 1,
  }));
}

async function parseRows(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) {
      return [] as SpreadsheetRow[];
    }
    return XLSX.utils.sheet_to_json<SpreadsheetRow>(workbook.Sheets[firstSheet], { defval: '' });
  }

  const text = buffer.toString('utf8');
  const parsed = Papa.parse<SpreadsheetRow>(text, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors[0].message);
  }

  return parsed.data;
}

function parseMediaUrls(row: SpreadsheetRow) {
  const primaryMediaField = toText(row.media_urls);
  const fallbackMediaField = toText(row.media_url);
  const rawValue = primaryMediaField || fallbackMediaField;

  return rawValue
    .split(/[\n,;]+/)
    .map((url) => url.trim())
    .filter(Boolean);
}

function getRowValue(row: SpreadsheetRow, ...keys: string[]) {
  for (const key of keys) {
    const value = toText(row[key]);
    if (value.length > 0) {
      return value;
    }
  }

  return '';
}

function resolveSectionValue(row: SpreadsheetRow) {
  return getRowValue(row, 'section_name', 'section', 'navbar_section', 'navbar_item', 'section title');
}

function formatRowLabel(index: number, title: string) {
  const parts = [`Row ${index + 1}`];
  if (title) {
    parts.push(title);
  }
  return parts.join(' - ');
}

function formatDatabaseError(error: unknown, fallbackRow: string) {
  if (!error || typeof error !== 'object') {
    return `${fallbackRow}: Unknown upload error`;
  }

  const typedError = error as {
    message?: string;
    details?: string;
    hint?: string;
    code?: string;
  };

  const segments = [
    typedError.message,
    typedError.details && typedError.details !== typedError.message ? typedError.details : null,
    typedError.hint ? `Hint: ${typedError.hint}` : null,
    typedError.code ? `Code: ${typedError.code}` : null,
  ].filter((value): value is string => Boolean(value && value.trim().length > 0));

  if (segments.length === 0) {
    return `${fallbackRow}: Unknown upload error`;
  }

  return `${fallbackRow}: ${segments.join(' | ')}`;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const supabase = await createClient();
    const rows = await parseRows(file);
    const { data: sectionsData } = await supabase.from('navbar_items').select('id, display_name, link_path, is_visible');
    const { data: existingCategories } = await supabase.from('categories').select('id, name, slug');
    const sectionsByKey = new Map<string, { id: string; display_name: string }>();
    (sectionsData || []).forEach((sectionRow) => {
      const key = normalizeSectionKey(canonicalSectionLabel(sectionRow.display_name || ''));
      if (key && !sectionsByKey.has(key)) {
        sectionsByKey.set(key, { id: sectionRow.id, display_name: sectionRow.display_name });
      }
    });

    const categoriesByKey = new Map<string, { id: string; name: string; slug?: string | null }>();
    (existingCategories || []).forEach((categoryRow) => {
      const canonicalName = canonicalCategoryLabel(categoryRow.name);
      const sectionKey = getCategorySectionKey(categoryRow.slug || null);
      const key = `${sectionKey || 'unassigned'}::${normalizeCategoryKey(canonicalName)}`;
      if (!categoriesByKey.has(key)) {
        categoriesByKey.set(key, { ...categoryRow, name: canonicalName, slug: slugify(canonicalName) });
      }
    });

    const summary = {
      published: 0,
      draft: 0,
      errors: [] as UploadIssue[],
      incompleteItems: [] as Array<{ row: string; title: string; missingFields: string[] }>,
    };

    for (const [index, row] of rows.entries()) {
      const title = getRowValue(row, 'title', 'titile') || 'Untitled product';

      try {
        const mediaSource = parseMediaUrls(row);
        const sectionName = resolveSectionValue(row) || 'Uncategorized';
        const categoryName = getRowValue(row, 'category_name', 'category') || 'Uncategorized';
        const categoryDisplayName = categoryName === 'Uncategorized' ? 'Uncategorized' : canonicalCategoryLabel(categoryName);
        const shortTitle = getRowValue(row, 'short_title', 'short _title');
        const rating = toNumber(row.rating);
        const sectionKey = sectionName === 'Uncategorized' ? '' : normalizeSectionKey(sectionName);
        const categoryKey = categoryDisplayName === 'Uncategorized' ? '' : normalizeCategoryKey(categoryDisplayName);
        const matchingSection = sectionKey ? sectionsByKey.get(sectionKey) : null;
        const matchingCategory = categoryKey ? categoriesByKey.get(`${sectionKey || 'unassigned'}::${categoryKey}`) || categoriesByKey.get(`unassigned::${categoryKey}`) : null;
        const resolvedSectionName = matchingSection?.display_name || (sectionName !== 'Uncategorized' ? sectionName : '');
        const resolvedCategoryName = matchingCategory?.name || categoryDisplayName || 'Uncategorized';
        const missingFields = [
          title ? '' : 'title',
          !toText(row.description).length ? 'description' : '',
          toNumber(row.price) == null ? 'price' : '',
          !resolvedSectionName && categoryName !== 'Uncategorized' ? 'section_name' : '',
          sectionName !== 'Uncategorized' && !matchingSection && !matchingCategory ? 'section_name_invalid' : '',
          categoryName === 'Uncategorized' ? 'category_name' : '',
          !toText(row.amazon_link).length ? 'amazon_link' : '',
          shortTitle.length === 0 ? 'short_title' : '',
          rating == null ? 'rating' : '',
          mediaSource.length === 0 ? 'media_urls' : '',
          categoryName !== 'Uncategorized' && !matchingCategory && !resolvedSectionName ? 'category_name_invalid' : '',
        ].filter(Boolean);

        const explicitStatus = toText(row.status).toLowerCase();
        const status = explicitStatus === 'published' || explicitStatus === 'draft' ? explicitStatus : missingFields.length === 0 ? 'published' : 'draft';
        const mediaGallery = buildMediaGallery(mediaSource, toText(row.thumbnail_url) || null);
        const rowLabel = formatRowLabel(index, title);

        if (missingFields.length > 0) {
          summary.incompleteItems.push({ row: rowLabel, title, missingFields });
        }

          let resolvedCategoryId = matchingCategory?.id || null;
          if (!resolvedCategoryId && categoryName !== 'Uncategorized' && resolvedSectionName) {
            const categorySlug = buildCategorySlug(resolvedSectionName, resolvedCategoryName);
            const { data: insertedCategory, error: categoryInsertError } = await supabase
              .from('categories')
              .insert({ name: resolvedCategoryName, slug: categorySlug })
              .select('id, name, slug')
              .single();

            if (categoryInsertError) {
              summary.errors.push({
                row: rowLabel,
                error: formatDatabaseError(categoryInsertError, rowLabel),
              });
              continue;
            }

            const createdCategory = insertedCategory as { id: string; name: string; slug?: string | null };
            const createdKey = `${getCategorySectionKey(createdCategory.slug) || 'unassigned'}::${normalizeCategoryKey(createdCategory.name)}`;
            categoriesByKey.set(createdKey, createdCategory);
            resolvedCategoryId = createdCategory.id;
          }

        const payload = {
          name: title,
          short_title: shortTitle,
          description: toText(row.description),
          price: toNumber(row.price) ?? 0,
          price_anchor: toNumber(row.discount_price),
          category_id: resolvedCategoryId,
          category: resolvedCategoryName,
          amazon_link: toText(row.amazon_link) || 'https://www.amazon.in/',
          badge: toText(row.badge) || null,
          rating: rating ?? 4.8,
          reviews_count: toText(row.reviews_count) || toText(row.review_count) || null,
          view_count: toNumber(row.view_count) ?? null,
          status,
          is_active: toBoolean(row.is_active) || status === 'published',
          media_gallery: mediaGallery,
        };

        const { error: upsertError } = await supabase.from('products').insert(payload);
        if (upsertError) {
          summary.errors.push({
            row: rowLabel,
            error: formatDatabaseError(upsertError, rowLabel),
          });
          continue;
        }

        if (status === 'published') {
          summary.published += 1;
        } else {
          summary.draft += 1;
        }
      } catch (error) {
        const rowLabel = formatRowLabel(index, title);
        summary.errors.push({
          row: rowLabel,
          error: formatDatabaseError(error, rowLabel),
        });
      }
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json({ message: 'Bulk upload complete', summary });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Bulk upload failed' },
      { status: 500 }
    );
  }
}
