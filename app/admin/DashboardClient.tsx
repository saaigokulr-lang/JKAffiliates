'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-client';
import MediaThumbnail from '@/components/MediaThumbnail';
import MediaCropper from '@/components/MediaCropper';
import {
  Edit,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Link as LinkIcon,
  Plus,
  Save,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';

type MediaItem = {
  url: string;
  type: string;
  order: number;
  focal_x: number;
  focal_y: number;
  zoom_level: number;
};

type ProductRow = {
  id: string;
  sku?: string | null;
  name: string;
  short_title?: string | null;
  description?: string | null;
  price: number;
  price_anchor?: number | null;
  discount_price?: number | null;
  category?: string | null;
  category_id?: string | null;
  amazon_link: string;
  badge?: string | null;
  rating?: number | null;
  reviews_count?: string | null;
  view_count?: number | null;
  is_active?: boolean;
  is_main_look?: boolean;
  status?: string | null;
  missing_fields?: string[] | null;
  accessories?: string[] | null;
  media_gallery?: MediaItem[] | null;
  gif_url?: string | null;
  thumbnail_url?: string | null;
  media_url?: string | null;
};

type CategoryRow = {
  id: string;
  name: string;
  slug?: string | null;
};

type NavbarItem = {
  id: string;
  display_name: string;
  link_path: string;
  category_id?: string | null;
  order_index: number;
  is_visible: boolean;
};

type NavbarOption = {
  id: string;
  display_name: string;
};

type UploadSummary = {
  published: number;
  draft: number;
  errors: Array<{ row: string; error: string }>;
  incompleteItems: Array<{ row: string; title: string; missingFields: string[] }>;
};

type DashboardProps = {
  initialProducts: ProductRow[];
  initialCategories: CategoryRow[];
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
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

  return value;
}

function resolveSectionKey(value: string) {
  return normalizeCategoryKey(value);
}

function parseCategorySlug(value?: string | null) {
  const slug = value || '';
  const parts = slug.split('--').filter(Boolean);
  if (parts.length >= 2) {
    return {
      sectionKey: parts[0],
      categorySlug: parts.slice(1).join('--'),
    };
  }

  return {
    sectionKey: '',
    categorySlug: slug,
  };
}

function buildCategorySlug(sectionName: string, categoryName: string) {
  const sectionKey = resolveSectionKey(sectionName);
  const categorySlug = slugify(canonicalCategoryLabel(categoryName));
  return sectionKey ? `${sectionKey}--${categorySlug}` : categorySlug;
}

function getCategorySectionKey(row: CategoryRow) {
  return parseCategorySlug(row.slug).sectionKey;
}

function getCategoryNameKey(row: CategoryRow) {
  return normalizeCategoryKey(canonicalCategoryLabel(row.name));
}

function dedupeCategories(rows: CategoryRow[]) {
  const categoriesByKey = new Map<string, CategoryRow>();

  rows.forEach((row) => {
    const canonicalName = canonicalCategoryLabel(row.name);
    const sectionKey = getCategorySectionKey(row);
    const key = `${sectionKey || 'unassigned'}::${getCategoryNameKey(row)}`;
    if (!key) {
      return;
    }

    const existing = categoriesByKey.get(key);
    if (!existing) {
      categoriesByKey.set(key, { ...row, name: canonicalName, slug: row.slug || slugify(canonicalName) });
      return;
    }

    const existingPreferred = existing.name === canonicalCategoryLabel(existing.name);
    const nextPreferred = canonicalName === canonicalCategoryLabel(canonicalName);
    if (!existingPreferred && nextPreferred) {
      categoriesByKey.set(key, { ...row, name: canonicalName, slug: row.slug || slugify(canonicalName) });
    }
  });

  return Array.from(categoriesByKey.values());
}

function resolveCategoryRow(value: string | null | undefined, rows: CategoryRow[]) {
  const key = normalizeCategoryKey(value || '');
  if (!key) {
    return null;
  }

  return rows.find((row) => getCategoryNameKey(row) === key) ?? null;
}

function resolveCanonicalCategoryName(value: string, rows: CategoryRow[]) {
  const key = normalizeCategoryKey(value);
  if (!key) {
    return '';
  }

  return rows.find((row) => normalizeCategoryKey(canonicalCategoryLabel(row.name)) === key)?.name ?? '';
}

function normalizeMediaGallery(product: ProductRow): MediaItem[] {
  // Supabase JSONB can arrive as a parsed array OR as a raw JSON string —
  // handle both so designer-submitted images (bundle-media bucket) are visible.
  let raw = product.media_gallery;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { raw = null; }
  }

  if (Array.isArray(raw) && raw.length > 0) {
    return [...raw]
      .map((media, index) => ({
        url: media.url,
        type: media.type || (/\.(mp4|webm|ogg)$/i.test(media.url) ? 'video' : 'image'),
        order: typeof media.order === 'number' ? media.order : index,
        focal_x: typeof media.focal_x === 'number' ? media.focal_x : 50,
        focal_y: typeof media.focal_y === 'number' ? media.focal_y : 50,
        zoom_level: typeof media.zoom_level === 'number' ? media.zoom_level : 1,
      }))
      .sort((left, right) => left.order - right.order);
  }

  // Fallback: use thumbnail_url / media_url (designer submissions that only have these)
  const singleUrl = product.thumbnail_url || product.media_url || product.gif_url;
  if (singleUrl) {
    return [
      {
        url: singleUrl,
        type: /\.(mp4|webm|ogg)$/i.test(singleUrl) ? 'video' : 'image',
        order: 0,
        focal_x: 50,
        focal_y: 50,
        zoom_level: 1,
      },
    ];
  }

  return [];
}

function buildMediaPayload(mediaGallery: MediaItem[]) {
  return mediaGallery
    .filter((item) => Boolean(item.url))
    .map((item, index) => ({
      url: item.url,
      type: item.type || (/\.(mp4|webm|ogg)$/i.test(item.url) ? 'video' : 'image'),
      order: index,
      focal_x: item.focal_x ?? 50,
      focal_y: item.focal_y ?? 50,
      zoom_level: item.zoom_level ?? 1,
    }));
}

function extractStoragePath(url: string) {
  try {
    const parsed = new URL(url);
    const marker = '/object/public/product-media/';
    const index = parsed.pathname.indexOf(marker);
    if (index >= 0) {
      return parsed.pathname.slice(index + marker.length);
    }
    return parsed.pathname.split('/').pop() || '';
  } catch {
    return '';
  }
}

async function uploadMediaFiles(supabase: ReturnType<typeof createClient>, files: File[]) {
  const uploaded: MediaItem[] = [];

  for (const file of files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from('product-media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from('product-media').getPublicUrl(path);
    uploaded.push({
      url: data.publicUrl,
      type: file.type.startsWith('video/') ? 'video' : 'image',
      order: uploaded.length,
      focal_x: 50,
      focal_y: 50,
      zoom_level: 1,
    });
  }

  return uploaded;
}

export default function DashboardClient({ initialProducts, initialCategories }: DashboardProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const normalizedInitialCategories = useMemo(() => dedupeCategories(initialCategories), [initialCategories]);

  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [categories, setCategories] = useState<CategoryRow[]>(() => dedupeCategories(initialCategories));
  const [navbarItems, setNavbarItems] = useState<NavbarItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'inactive'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [bulkSummary, setBulkSummary] = useState<UploadSummary | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryModalMode, setCategoryModalMode] = useState<'add' | 'edit'>('add');
  const [categoryModalId, setCategoryModalId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [navbarModalOpen, setNavbarModalOpen] = useState(false);
  const [navbarModalMode, setNavbarModalMode] = useState<'add' | 'edit'>('add');
  const [navbarModalId, setNavbarModalId] = useState<string | null>(null);
  const [navbarDisplayName, setNavbarDisplayName] = useState('');
  const [navbarLinkPath, setNavbarLinkPath] = useState('');
  const [navbarCategoryId, setNavbarCategoryId] = useState('');
  const [navbarOrderIndex, setNavbarOrderIndex] = useState('0');
  const [navbarVisible, setNavbarVisible] = useState(true);
  const [categorySectionId, setCategorySectionId] = useState('');

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [shortTitle, setShortTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [priceAnchor, setPriceAnchor] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [category, setCategory] = useState('');
  const [newProductCategoryName, setNewProductCategoryName] = useState('');
  const [amazonLink, setAmazonLink] = useState('');
  const [badge, setBadge] = useState('');
  const [rating, setRating] = useState('4.8');
  const [reviewsCount, setReviewsCount] = useState('120');
  const [viewCount, setViewCount] = useState('89');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [isActive, setIsActive] = useState(true);
  const [isMainLook, setIsMainLook] = useState(false);
  const [mediaGallery, setMediaGallery] = useState<MediaItem[]>([]);
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [selectedAccessoryIds, setSelectedAccessoryIds] = useState<string[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);

  useEffect(() => {
    const loadNavbar = async () => {
      const { data, error } = await supabase.from('navbar_items').select('*').order('order_index', { ascending: true });

      if (!error && data && data.length > 0) {
        setNavbarItems(data as NavbarItem[]);
        return;
      }

      const fallbackItems = normalizedInitialCategories.map((categoryRow, index) => ({
        id: categoryRow.id,
        display_name: categoryRow.name,
        link_path: `/?category=${slugify(categoryRow.name)}`,
        category_id: categoryRow.id,
        order_index: index,
        is_visible: true,
      }));

      if (fallbackItems.length === 0) {
        setNavbarItems([]);
        return;
      }

      const { data: insertedItems } = await supabase
        .from('navbar_items')
        .insert(fallbackItems)
        .select('*');

      setNavbarItems((insertedItems as NavbarItem[] | null) ?? fallbackItems);
    };

    void loadNavbar();
  }, [normalizedInitialCategories, supabase]);

  const refreshSite = async (paths: string[]) => {
    await fetch('/api/admin/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths }),
    }).catch(() => {});
    router.refresh();
  };

  const openCategoryModal = (mode: 'add' | 'edit', categoryRow?: CategoryRow) => {
    setCategoryModalMode(mode);
    setCategoryModalId(categoryRow?.id ?? null);
    setCategoryName(categoryRow?.name ?? '');
    const categorySectionKey = getCategorySectionKey(categoryRow || { id: '', name: '', slug: '' });
    const matchingSection = navbarItems.find((item) => resolveSectionKey(item.display_name) === categorySectionKey);
    setCategorySectionId(matchingSection?.id ?? navbarItems[0]?.id ?? '');
    setIsCategoryModalOpen(true);
  };

  const openNavbarModal = (mode: 'add' | 'edit', item?: NavbarItem) => {
    setNavbarModalMode(mode);
    setNavbarModalId(item?.id ?? null);
    setNavbarDisplayName(item?.display_name ?? '');
    setNavbarLinkPath(item?.link_path ?? '');
    setNavbarCategoryId(item?.category_id ?? '');
    setNavbarOrderIndex(String(item?.order_index ?? navbarItems.length));
    setNavbarVisible(item?.is_visible ?? true);
    setNavbarModalOpen(true);
  };

  const resetProductForm = () => {
    setEditingId(null);
    setSku('');
    setName('');
    setShortTitle('');
    setDescription('');
    setPrice('');
    setPriceAnchor('');
    setSectionId(navbarItems[0]?.id ?? '');
    setCategoryId('');
    setCategory('');
    setNewProductCategoryName('');
    setAmazonLink('');
    setBadge('');
    setRating('4.8');
    setReviewsCount('120');
    setViewCount('89');
    setStatus('published');
    setIsActive(true);
    setIsMainLook(false);
    setMediaGallery([]);
    setSelectedMediaIndex(0);
    setSelectedAccessoryIds([]);
  };

  const openProductModal = async (product?: ProductRow) => {
    if (!product) {
      resetProductForm();
      setIsModalOpen(true);
      return;
    }

    setEditingId(product.id);
    setSku(product.sku ?? '');
    setName(product.name ?? '');
    setShortTitle(product.short_title ?? '');
    setDescription(product.description ?? '');
    setPrice(String(product.price ?? ''));
    setPriceAnchor(product.price_anchor != null ? String(product.price_anchor) : product.discount_price != null ? String(product.discount_price) : '');
    const resolvedCategory = categories.find((row) => row.id === product.category_id) || resolveCategoryRow(product.category ?? '', categories);
    const resolvedSectionKey = resolvedCategory ? getCategorySectionKey(resolvedCategory) : '';
    const resolvedSection = navbarItems.find((item) => resolveSectionKey(item.display_name) === resolvedSectionKey);
    setSectionId(resolvedSection?.id ?? navbarItems[0]?.id ?? '');
    setCategoryId(resolvedCategory?.id ?? '');
    setCategory(resolvedCategory?.name ?? product.category ?? '');
    setNewProductCategoryName('');
    setAmazonLink(product.amazon_link ?? '');
    setBadge(product.badge ?? '');
    setRating(String(product.rating ?? 4.8));
    setReviewsCount(product.reviews_count ?? '120');
    setViewCount(String(product.view_count ?? 89));
    setStatus((product.status as 'published' | 'draft') || (product.is_active ? 'published' : 'draft'));
    setIsActive(product.is_active ?? true);
    setIsMainLook(product.is_main_look ?? false);
    const existingGallery = normalizeMediaGallery(product);
    setMediaGallery(existingGallery);
    setSelectedMediaIndex(0);

    const bundledAccessories = product.accessories ?? [];
    setSelectedAccessoryIds(bundledAccessories);
    setIsMainLook(bundledAccessories.length > 0);

    setIsModalOpen(true);
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch = [product.name, product.short_title, product.category, product.sku]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(searchTerm.toLowerCase()));
    const currentStatus = product.status ?? (product.is_active ? 'published' : 'draft');
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'published'
          ? currentStatus === 'published'
          : statusFilter === 'draft'
            ? currentStatus === 'draft'
            : !product.is_active;
    return matchesSearch && matchesStatus;
  });

  const groupedProducts = useMemo(() => {
    const sectionItems = new Map<string, { label: string; products: ProductRow[] }>();

    filteredProducts.forEach((product) => {
      const categoryRow = categories.find((row) => row.id === product.category_id) || resolveCategoryRow(product.category ?? '', categories);
      const sectionKey = categoryRow ? getCategorySectionKey(categoryRow) : '';
      const sectionLabel =
        navbarItems.find((item) => resolveSectionKey(item.display_name) === sectionKey)?.display_name ||
        (sectionKey ? canonicalCategoryLabel(sectionKey) : 'Uncategorized');
      const current = sectionItems.get(sectionKey || 'uncategorized') || { label: sectionLabel, products: [] as ProductRow[] };
      current.products.push({ ...product });
      sectionItems.set(sectionKey || 'uncategorized', current);
    });

    return sectionItems;
  }, [categories, filteredProducts, navbarItems]);

  const navbarSectionOptions = useMemo<NavbarOption[]>(
    () => navbarItems.map((item) => ({ id: item.id, display_name: item.display_name })),
    [navbarItems]
  );

  const categoriesBySection = useMemo(() => {
    const grouped = new Map<string, CategoryRow[]>();

    categories.forEach((row) => {
      const key = getCategorySectionKey(row);
      const current = grouped.get(key) || [];
      current.push(row);
      grouped.set(key, current);
    });

    return grouped;
  }, [categories]);

  const selectedSectionCategoryOptions = useMemo(() => {
    const sectionKey = navbarItems.find((item) => item.id === sectionId)?.display_name ? resolveSectionKey(navbarItems.find((item) => item.id === sectionId)!.display_name) : '';
    const matchingCategories = sectionKey ? categories.filter((row) => getCategorySectionKey(row) === sectionKey) : categories;
    return matchingCategories;
  }, [categories, sectionId]);

  const selectedSectionCategoryRows = useMemo(() => {
    const sectionKey = navbarItems.find((item) => item.id === sectionId)?.display_name ? resolveSectionKey(navbarItems.find((item) => item.id === sectionId)!.display_name) : '';
    if (!sectionKey) {
      return categories;
    }

    return categories.filter((row) => getCategorySectionKey(row) === sectionKey);
  }, [categories, navbarItems, sectionId]);

  const selectedCategoryRow = useMemo(
    () => categories.find((row) => row.id === categoryId) ?? resolveCategoryRow(category, categories),
    [category, categoryId, categories]
  );

  const productCategoryOptions = useMemo(() => {
    return selectedSectionCategoryOptions;
  }, [selectedSectionCategoryOptions]);

  const categorySectionOptions = useMemo(() => navbarSectionOptions, [navbarSectionOptions]);

  const handleBulkUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/api/admin/bulk-upload', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();
    if (!response.ok) {
      alert(result?.error || 'Bulk upload failed');
    } else {
      setBulkSummary(result.summary as UploadSummary);
      await refreshSite(['/', '/admin']);
    }

    event.target.value = '';
  };

  const createCategoryForSection = async (rawCategoryName: string, sectionIdValue: string) => {
    const trimmedName = rawCategoryName.trim();
    if (!trimmedName) {
      throw new Error('Enter a category name');
    }

    const sectionName = navbarItems.find((item) => item.id === sectionIdValue)?.display_name || '';
    if (!sectionName) {
      throw new Error('Choose a section first');
    }

    const canonicalName = canonicalCategoryLabel(trimmedName);
    const categorySlug = buildCategorySlug(sectionName, canonicalName);
    const existingCategory = categories.find((row) => row.slug === categorySlug);
    if (existingCategory) {
      return existingCategory;
    }

    const { data, error } = await supabase.from('categories').insert({ name: canonicalName, slug: categorySlug }).select('*').single();
    if (error) {
      throw error;
    }

    const createdCategory = data as CategoryRow;
    setCategories((current) => [...current, createdCategory]);
    return createdCategory;
  };

  const handleAddCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!categoryName.trim()) {
      return;
    }

    const canonicalName = canonicalCategoryLabel(categoryName.trim());
    const nextCategoryKey = normalizeCategoryKey(canonicalName);
    const sectionName = navbarItems.find((item) => item.id === categorySectionId)?.display_name || '';
    const categorySlug = buildCategorySlug(sectionName, canonicalName);
    const existingCategory = categories.find((row) => row.slug === categorySlug || (normalizeCategoryKey(row.name) === nextCategoryKey && getCategorySectionKey(row) === resolveSectionKey(sectionName)));

    if (categoryModalMode === 'add' && existingCategory) {
      alert(`"${existingCategory.name}" already exists.`);
      return;
    }

    if (categoryModalMode === 'add') {
      try {
        await createCategoryForSection(canonicalName, categorySectionId);
      } catch (error) {
        alert(error instanceof Error ? error.message : 'Unable to save category');
        return;
      }
    } else if (categoryModalId) {
      const nextSlug = categorySlug;
      const { data, error } = await supabase.from('categories').update({ name: canonicalName, slug: nextSlug }).eq('id', categoryModalId).select('*').single();
      if (error) {
        alert(error.message);
        return;
      }

      setCategories((current) => dedupeCategories(current.map((row) => (row.id === categoryModalId ? (data as CategoryRow) : row))));
      setProducts((current) => current.map((product) => (product.category_id === categoryModalId ? { ...product, category: canonicalName, category_id: categoryModalId } : product)));
    }

    setCategoryName('');
    setCategoryModalId(null);
    setCategorySectionId('');
    setIsCategoryModalOpen(false);
    await refreshSite(['/', '/admin']);
  };

  const handleDeleteCategory = async (categoryRow: CategoryRow) => {
    if (!window.confirm(`Delete section "${categoryRow.name}"?`)) {
      return;
    }

    const categoryKey = getCategoryNameKey(categoryRow);
    const matchingProducts = products.filter((product) => product.category_id === categoryRow.id || normalizeCategoryKey(product.category ?? '') === categoryKey);
    const mediaToDelete = matchingProducts.flatMap((product) =>
      normalizeMediaGallery(product)
        .map((item) => extractStoragePath(item.url))
        .filter(Boolean)
    );

    const matchingProductIds = matchingProducts.map((product) => product.id);
    if (matchingProductIds.length > 0) {
      const { error: deleteProductsError } = await supabase.from('products').delete().in('id', matchingProductIds);
      if (deleteProductsError) {
        alert(deleteProductsError.message);
        return;
      }

      if (mediaToDelete.length > 0) {
        await supabase.storage.from('product-media').remove(mediaToDelete);
      }
    }

    await supabase.from('navbar_items').update({ category_id: null }).eq('category_id', categoryRow.id);
    const { error } = await supabase.from('categories').delete().eq('id', categoryRow.id);
    if (error) {
      alert(error.message);
      return;
    }

    setCategories((current) => current.filter((row) => row.id !== categoryRow.id));
    setProducts((current) => current.filter((product) => product.category_id !== categoryRow.id && normalizeCategoryKey(product.category ?? '') !== categoryKey));
    setNavbarItems((current) => current.filter((item) => item.category_id !== categoryRow.id && item.display_name !== categoryRow.name));
    await refreshSite(['/', '/admin']);
  };

  const handleNavbarSave = async (event: React.FormEvent) => {
    event.preventDefault();

    const payload = {
      display_name: navbarDisplayName.trim(),
      link_path: navbarLinkPath.trim() || `/?category=${slugify(navbarDisplayName.trim())}`,
      category_id: navbarCategoryId || null,
      order_index: Number(navbarOrderIndex) || 0,
      is_visible: navbarVisible,
    };

    if (navbarModalMode === 'add') {
      const { data, error } = await supabase.from('navbar_items').insert(payload).select('*').single();
      if (error) {
        alert(error.message);
        return;
      }

      setNavbarItems((current) => [...current, data as NavbarItem].sort((left, right) => left.order_index - right.order_index));
    } else if (navbarModalId) {
      const { data, error } = await supabase.from('navbar_items').update(payload).eq('id', navbarModalId).select('*').single();
      if (error) {
        alert(error.message);
        return;
      }

      setNavbarItems((current) => current.map((row) => (row.id === navbarModalId ? (data as NavbarItem) : row)).sort((left, right) => left.order_index - right.order_index));
    }

    setNavbarModalOpen(false);
    await refreshSite(['/', '/admin']);
  };

  const handleDeleteNavbarItem = async (itemId: string) => {
    if (!window.confirm('Delete this navbar item?')) {
      return;
    }

    const { error } = await supabase.from('navbar_items').delete().eq('id', itemId);
    if (error) {
      alert(error.message);
      return;
    }

    setNavbarItems((current) => current.filter((row) => row.id !== itemId));
    await refreshSite(['/', '/admin']);
  };

  const handleToggleNavbarVisibility = async (item: NavbarItem) => {
    const { error } = await supabase.from('navbar_items').update({ is_visible: !item.is_visible }).eq('id', item.id);
    if (error) {
      alert(error.message);
      return;
    }

    setNavbarItems((current) => current.map((row) => (row.id === item.id ? { ...row, is_visible: !row.is_visible } : row)));
    await refreshSite(['/', '/admin']);
  };

  const handleReorderNavbarItems = async (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= navbarItems.length) {
      return;
    }

    const updated = [...navbarItems];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    const normalized = updated.map((item, index) => ({ ...item, order_index: index }));
    setNavbarItems(normalized);

    await Promise.all(normalized.map((item) => supabase.from('navbar_items').update({ order_index: item.order_index }).eq('id', item.id)));
    await refreshSite(['/', '/admin']);
  };

  const openMediaUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) {
      return;
    }

    setIsUploadingMedia(true);
    try {
      const uploaded = await uploadMediaFiles(supabase, files);
      setMediaGallery((current) => {
        const merged = [...current, ...uploaded].map((item, index) => ({ ...item, order: index }));
        setSelectedMediaIndex(merged.length - 1);
        return merged;
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Media upload failed');
    } finally {
      setIsUploadingMedia(false);
      event.target.value = '';
    }
  };

  const reorderMediaItem = (fromIndex: number, toIndex: number) => {
    setMediaGallery((current) => {
      if (toIndex < 0 || toIndex >= current.length || fromIndex === toIndex) {
        return current;
      }

      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);

      const updated = next.map((item, index) => ({ ...item, order: index }));
      const selectedIndex = selectedMediaIndex;
      if (selectedIndex === fromIndex) {
        setSelectedMediaIndex(toIndex);
      } else if (fromIndex < selectedIndex && toIndex >= selectedIndex) {
        setSelectedMediaIndex(selectedIndex - 1);
      } else if (fromIndex > selectedIndex && toIndex <= selectedIndex) {
        setSelectedMediaIndex(selectedIndex + 1);
      }

      return updated;
    });
  };

  const deleteMediaItem = async (index: number) => {
    setMediaGallery((current) => {
      if (index < 0 || index >= current.length) {
        return current;
      }

      const removed = current[index];
      const path = extractStoragePath(removed.url);
      if (path) {
        void supabase.storage.from('product-media').remove([path]).catch(() => {});
      }

      const next = current.filter((_, currentIndex) => currentIndex !== index).map((item, nextIndex) => ({ ...item, order: nextIndex }));
      setSelectedMediaIndex((selectedIndex) => {
        if (next.length === 0) {
          return 0;
        }

        if (selectedIndex === index) {
          return Math.max(0, index - 1);
        }

        if (selectedIndex > index) {
          return selectedIndex - 1;
        }

        return Math.min(selectedIndex, next.length - 1);
      });

      return next;
    });
  };

  const handleSaveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (isMainLook && selectedAccessoryIds.length === 0) {
      alert('Select at least one related product for the bundle.');
      return;
    }

    setIsSubmitting(true);

    let resolvedCategory = selectedCategoryRow;
    if (!resolvedCategory && sectionId && newProductCategoryName.trim()) {
      try {
        resolvedCategory = await createCategoryForSection(newProductCategoryName, sectionId);
        setCategoryId(resolvedCategory?.id || '');
        setCategory(resolvedCategory?.name || newProductCategoryName.trim());
      } catch (error) {
        alert(error instanceof Error ? error.message : 'Unable to create category');
        setIsSubmitting(false);
        return;
      }
    }

    const payload = {
      name: name.trim(),
      description: description.trim() || '',
      price: Number(price) || 0,
      price_anchor: priceAnchor ? Number(priceAnchor) : null,
      category_id: resolvedCategory?.id || null,
      category: resolvedCategory?.name || category.trim() || 'Uncategorized',
      amazon_link: amazonLink.trim(),
      badge: badge.trim() || null,
      is_active: status === 'published' ? isActive : false,
      media_gallery: buildMediaPayload(mediaGallery),
      accessories: isMainLook ? selectedAccessoryIds.filter((id) => id !== editingId) : [],
    };

    const { data, error } = editingId
      ? await supabase.from('products').update(payload).eq('id', editingId).select('*').single()
      : await supabase.from('products').insert(payload).select('*').single();

    if (error || !data) {
      alert(error?.message || 'Unable to save product');
      setIsSubmitting(false);
      return;
    }

    const savedProduct = data as ProductRow;
    const productId = savedProduct.id;

    const savedWithMedia = {
      ...savedProduct,
      media_gallery: buildMediaPayload(mediaGallery),
      accessories: isMainLook ? selectedAccessoryIds.filter((id) => id !== productId) : [],
      category_id: resolvedCategory?.id || null,
      category: resolvedCategory?.name || category.trim() || 'Uncategorized',
    };
    setProducts((current) => (editingId ? current.map((product) => (product.id === productId ? savedWithMedia : product)) : [savedWithMedia, ...current]));

    setIsModalOpen(false);
    setIsSubmitting(false);
    await refreshSite(['/', '/admin', `/bundle/${productId}`]);
  };

  const handleDeleteProduct = async (product: ProductRow) => {
    if (!window.confirm(`Delete ${product.name}?`)) {
      return;
    }

    const mediaToDelete = normalizeMediaGallery(product)
      .map((item) => extractStoragePath(item.url))
      .filter(Boolean);

    await supabase.from('products').delete().eq('id', product.id);

    if (mediaToDelete.length > 0) {
      await supabase.storage.from('product-media').remove(mediaToDelete);
    }

    setProducts((current) => current.filter((row) => row.id !== product.id));
    await refreshSite(['/', '/admin', `/bundle/${product.id}`]);
  };

  const toggleProductStatus = async (product: ProductRow) => {
    const nextActive = !product.is_active;
    const nextStatus = nextActive ? 'published' : 'draft';
    const { error } = await supabase.from('products').update({ is_active: nextActive, status: nextStatus }).eq('id', product.id);

    if (error) {
      alert(error.message);
      return;
    }

    setProducts((current) => current.map((row) => (row.id === product.id ? { ...row, is_active: nextActive, status: nextStatus } : row)));
    await refreshSite(['/', '/admin']);
  };

  const selectedMedia = mediaGallery[selectedMediaIndex];
  const selectedMediaIsImage = selectedMedia ? !/\.(mp4|webm|ogg)$/i.test(selectedMedia.url) && selectedMedia.type !== 'video' : false;

  return (
    <div className="mt-8 space-y-8 rounded-lg bg-white p-6 shadow">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Catalog Management</h2>
          <p className="text-sm text-gray-500">Manage products, sections, navbar items, bundles, and uploads from one place.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => openCategoryModal('add')} className="inline-flex items-center gap-2 rounded border border-gray-300 bg-gray-50 px-4 py-2 text-gray-800 transition hover:bg-gray-100">
            <Plus size={16} /> Add Category
          </button>
          <button
            onClick={() => {
              resetProductForm();
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700"
          >
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <label className="block rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-4 text-center transition hover:bg-gray-100 md:col-span-2">
          <Upload className="mx-auto mb-2 text-gray-400" size={30} />
          <p className="font-medium text-gray-800">Bulk Upload Products</p>
          <p className="mt-1 text-sm text-gray-500">Upload CSV, XLS, or XLSX files with validation.</p>
          <input type="file" accept=".csv,.xls,.xlsx" onChange={handleBulkUpload} className="sr-only" />
        </label>
        <div className="rounded-lg border bg-white p-4 md:col-span-2">
          <p className="text-sm font-semibold text-gray-800">Bulk Upload Summary</p>
          {bulkSummary ? (
            <div className="mt-3 space-y-2 text-sm text-gray-600">
              <p>Published: {bulkSummary.published}</p>
              <p>Drafts: {bulkSummary.draft}</p>
              <p>Errors: {bulkSummary.errors.length}</p>
              {bulkSummary.incompleteItems.length > 0 && (
                <div className="rounded border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <p className="font-semibold">Incomplete rows</p>
                  <ul className="mt-2 space-y-1 text-xs">
                    {bulkSummary.incompleteItems.map((item) => (
                      <li key={item.row}>
                        {item.row} - missing {item.missingFields.join(', ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {bulkSummary.errors.length > 0 && (
                <div className="rounded border border-red-200 bg-red-50 p-3 text-red-900">
                  <p className="font-semibold">Upload errors</p>
                  <ul className="mt-2 space-y-1 text-xs">
                    {bulkSummary.errors.map((item) => (
                      <li key={`${item.row}-${item.error}`}>
                        {item.row}: {item.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">No bulk upload has been processed yet.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border bg-gray-50 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['all', 'published', 'draft', 'inactive'] as const).map((item) => (
            <button
              key={item}
              onClick={() => setStatusFilter(item)}
              className={`rounded-full px-3 py-1 text-sm font-medium transition ${statusFilter === item ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100'}`}
            >
              {item}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search name, sku, or category"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm outline-none lg:max-w-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {groupedProducts.size === 0 ? (
          <div className="col-span-full rounded-lg border bg-gray-50 py-14 text-center text-gray-500">No products found. Add some to get started.</div>
        ) : (
          Array.from(groupedProducts.entries()).map(([sectionKey, sectionGroup]) => (
            <div key={sectionKey} className="flex max-h-[620px] flex-col overflow-hidden rounded-lg border bg-white shadow-sm">
              <div className="flex items-center justify-between border-b bg-gray-50 p-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-gray-900">{sectionGroup.label}</h3>
                  <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-600">{sectionGroup.products.length} items</span>
                </div>
                <div className="flex gap-2">
                  {sectionKey !== 'uncategorized' && navbarItems.find((item) => resolveSectionKey(item.display_name) === sectionKey) ? (
                    <button onClick={() => openNavbarModal('edit', navbarItems.find((item) => resolveSectionKey(item.display_name) === sectionKey))} className="rounded p-1 hover:bg-gray-200" title="Edit Section">
                      <Edit size={16} />
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 border-b bg-white uppercase text-gray-500">
                    <tr>
                      <th className="w-20 p-4">Image</th>
                      <th className="p-4">Name</th>
                      <th className="p-4">Price</th>
                      <th className="p-4 text-center">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionGroup.products.map((product) => {
                      const primaryMedia = normalizeMediaGallery(product)[0];
                      const currentStatus = product.status ?? (product.is_active ? 'published' : 'draft');
                      const categoryRow = categories.find((row) => row.id === product.category_id) || resolveCategoryRow(product.category ?? '', categories);
                      const categoryLabel = categoryRow?.name || product.category || 'Uncategorized';
                      return (
                        <tr key={product.id} className="border-b transition hover:bg-gray-50">
                          <td className="p-4">
                            <MediaThumbnail src={primaryMedia?.url ?? product.gif_url} alt={product.name} type={primaryMedia?.type} width={48} height={48} />
                          </td>
                          <td className="p-4 font-medium text-gray-800">
                            <div className="max-w-[220px] truncate">{product.short_title || product.name}</div>
                            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                              <Tag size={10} />
                              {categoryLabel}
                            </div>
                            <div className="mt-0.5 text-xs text-gray-400">
                              {product.sku || 'No SKU'} {product.missing_fields?.length ? `- Missing: ${product.missing_fields.join(', ')}` : ''}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {(product.accessories?.length ?? 0) > 0 && (
                                <div className="inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                                  Bundle
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-4 font-semibold text-gray-700">₹{product.price}</td>
                          <td className="p-4 text-center">
                            <button
                              onClick={() => void toggleProductStatus(product)}
                              className={`mx-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                                product.is_active ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-red-100 text-red-700 hover:bg-red-200'
                              }`}
                            >
                              {product.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                              {currentStatus}
                            </button>
                          </td>
                          <td className="p-4">
                            <div className="flex justify-end gap-2">
                              <button onClick={() => void openProductModal(product)} className="rounded p-2 text-blue-600 hover:bg-blue-50" title="Edit">
                                <Edit size={16} />
                              </button>
                              <button onClick={() => void handleDeleteProduct(product)} className="rounded p-2 text-red-600 hover:bg-red-50" title="Delete">
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Navbar Customization</h3>
            <p className="text-sm text-gray-500">Categories and navbar sections stay in sync. Add or rename a category here and it will show in the navbar automatically.</p>
          </div>
          <button onClick={() => openNavbarModal('add')} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
            Manage Navbar Sections
          </button>
        </div>

        <div className="space-y-3">
          {navbarItems.length === 0 ? (
            <div className="rounded border bg-gray-50 p-4 text-gray-600">No custom navbar sections yet. Your categories will appear automatically.</div>
          ) : (
            navbarItems.map((item, index) => (
              <div key={item.id} className="flex flex-col gap-3 rounded border bg-gray-50 p-4 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-medium ${item.is_visible ? 'text-gray-900' : 'text-gray-400 line-through'}`}>{item.display_name}</span>
                  <span className="rounded-full bg-white px-2 py-1 text-xs text-gray-600">{item.link_path}</span>
                  {item.category_id && <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700">Category link</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => void openNavbarModal('edit', item)} className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700">
                    Edit
                  </button>
                  <button onClick={() => void handleToggleNavbarVisibility(item)} className="rounded bg-gray-100 px-3 py-1 text-gray-700 hover:bg-gray-200">
                    {item.is_visible ? 'Hide' : 'Show'}
                  </button>
                  <button onClick={() => void handleDeleteNavbarItem(item.id)} className="rounded bg-red-100 px-3 py-1 text-red-700 hover:bg-red-200">
                    Delete
                  </button>
                  {index > 0 && (
                    <button onClick={() => void handleReorderNavbarItems(index, index - 1)} className="rounded bg-gray-100 px-3 py-1 text-gray-700 hover:bg-gray-200">
                      Move Up
                    </button>
                  )}
                  {index < navbarItems.length - 1 && (
                    <button onClick={() => void handleReorderNavbarItems(index, index + 1)} className="rounded bg-gray-100 px-3 py-1 text-gray-700 hover:bg-gray-200">
                      Move Down
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Categories by Section</h3>
            <p className="text-sm text-gray-500">Each category belongs to a section from the navbar customization area.</p>
          </div>
        </div>
        <div className="mt-4 space-y-4">
          {navbarItems.map((sectionRow) => {
            const sectionCategories = categoriesBySection.get(sectionRow.id) || [];

            return (
              <div key={sectionRow.id} className="rounded-lg border bg-gray-50 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{sectionRow.display_name}</p>
                    <p className="text-xs text-gray-500">{sectionCategories.length} categories</p>
                  </div>
                  <button onClick={() => openCategoryModal('add')} className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700">
                    Add Category
                  </button>
                </div>
                {sectionCategories.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {sectionCategories.map((categoryRow) => (
                      <div key={categoryRow.id} className="flex items-center justify-between rounded border bg-white p-4">
                        <div>
                          <p className="font-medium text-gray-900">{categoryRow.name}</p>
                          <p className="text-xs text-gray-500">{categoryRow.slug || slugify(categoryRow.name)}</p>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => openCategoryModal('edit', categoryRow)} className="rounded p-2 text-blue-600 hover:bg-blue-50">
                            <Edit size={16} />
                          </button>
                          <button onClick={() => void handleDeleteCategory(categoryRow)} className="rounded p-2 text-red-600 hover:bg-red-50">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded border border-dashed bg-white p-4 text-sm text-gray-500">No categories added under this section yet.</div>
                )}
              </div>
            );
          })}

          {categoriesBySection.get('') && categoriesBySection.get('')!.length > 0 && (
            <div className="rounded-lg border bg-gray-50 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-gray-900">Unassigned Categories</p>
                  <p className="text-xs text-gray-500">These categories are not linked to a section yet.</p>
                </div>
                <button onClick={() => openCategoryModal('add')} className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700">
                  Add Category
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {(categoriesBySection.get('') || []).map((categoryRow) => (
                  <div key={categoryRow.id} className="flex items-center justify-between rounded border bg-white p-4">
                    <div>
                      <p className="font-medium text-gray-900">{categoryRow.name}</p>
                      <p className="text-xs text-gray-500">{categoryRow.slug || slugify(categoryRow.name)}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => openCategoryModal('edit', categoryRow)} className="rounded p-2 text-blue-600 hover:bg-blue-50">
                        <Edit size={16} />
                      </button>
                      <button onClick={() => void handleDeleteCategory(categoryRow)} className="rounded p-2 text-red-600 hover:bg-red-50">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{editingId ? 'Edit Product' : 'Add New Product'}</h2>
                <p className="text-sm text-gray-500">Products can be published or saved as drafts for later completion.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="rounded p-2 text-gray-500 hover:bg-gray-100">
                <Trash2 size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">SKU</span>
                  <input value={sku} onChange={(event) => setSku(event.target.value)} className="w-full rounded border px-3 py-2" placeholder="Unique SKU" />
                  <p className="mt-1 text-xs text-gray-500">Optional unique code used for imports, updates, and inventory tracking.</p>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Status</span>
                  <select value={status} onChange={(event) => setStatus(event.target.value as 'published' | 'draft')} className="w-full rounded border px-3 py-2">
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Product Name</span>
                  <input required value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Short Title</span>
                  <input value={shortTitle} onChange={(event) => setShortTitle(event.target.value)} className="w-full rounded border px-3 py-2" placeholder="Compact title for cards" />
                </label>
                <div className="grid gap-4 md:col-span-2 md:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-gray-700">Section</span>
                    <select
                      value={sectionId}
                      onChange={(event) => {
                        setSectionId(event.target.value);
                        setCategoryId('');
                        setCategory('');
                        setNewProductCategoryName('');
                      }}
                      className="w-full rounded border px-3 py-2"
                    >
                      <option value="">Choose section</option>
                      {navbarSectionOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.display_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-gray-700">Category</span>
                    <input
                      value={category}
                      onChange={(event) => {
                        setCategory(event.target.value);
                        setCategoryId('');
                        setNewProductCategoryName(event.target.value);
                      }}
                      list="product-category-options"
                      className="w-full rounded border px-3 py-2"
                      placeholder={sectionId ? 'Type or choose a category for this section' : 'Choose a section first'}
                      disabled={!sectionId}
                    />
                    <datalist id="product-category-options">
                      {productCategoryOptions.map((item) => (
                        <option key={item.id} value={item.name} />
                      ))}
                    </datalist>
                    <p className="mt-1 text-xs text-gray-500">Type a new category here if it does not already exist in this section.</p>
                  </label>
                </div>
                <label className="block md:col-span-2">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Description</span>
                  <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Price</span>
                  <input required value={price} onChange={(event) => setPrice(event.target.value)} type="number" step="0.01" className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Discount Price</span>
                  <input value={priceAnchor} onChange={(event) => setPriceAnchor(event.target.value)} type="number" step="0.01" className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Amazon Affiliate Link</span>
                  <input required value={amazonLink} onChange={(event) => setAmazonLink(event.target.value)} type="url" className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Badge</span>
                  <input value={badge} onChange={(event) => setBadge(event.target.value)} className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Rating</span>
                  <input value={rating} onChange={(event) => setRating(event.target.value)} type="number" step="0.1" min="0" max="5" className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Reviews Count</span>
                  <input value={reviewsCount} onChange={(event) => setReviewsCount(event.target.value)} className="w-full rounded border px-3 py-2" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">View Count</span>
                  <input value={viewCount} onChange={(event) => setViewCount(event.target.value)} type="number" className="w-full rounded border px-3 py-2" />
                </label>
                <label className="flex items-center gap-2 md:col-span-2">
                  <input checked={isActive} onChange={(event) => setIsActive(event.target.checked)} type="checkbox" className="h-4 w-4" />
                  <span className="text-sm font-medium text-gray-700">Active on storefront</span>
                </label>
                <label className="flex items-center gap-2 md:col-span-2">
                  <input
                    checked={isMainLook}
                    onChange={(event) => {
                      const nextChecked = event.target.checked;
                      setIsMainLook(nextChecked);
                    }}
                    type="checkbox"
                    className="h-4 w-4"
                  />
                  <span className="text-sm font-medium text-gray-700">Enable bundle / shop the look</span>
                </label>

                <div className="md:col-span-2 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
                  <div className="rounded-lg border bg-white p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="font-semibold text-gray-900">Uploaded media</h4>
                      <span className="text-xs text-gray-500">{mediaGallery.length} items</span>
                    </div>
                    <label className="mb-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-100">
                      <input type="file" accept="image/*,video/*" multiple onChange={openMediaUpload} className="hidden" />
                      {isUploadingMedia ? 'Uploading...' : 'Upload from device'}
                    </label>
                    {mediaGallery.length > 0 ? (
                      <div className="grid max-h-80 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
                        {mediaGallery.map((item, index) => (
                          <div
                            key={`${item.url}-${index}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedMediaIndex(index)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                setSelectedMediaIndex(index);
                              }
                            }}
                            className={`overflow-hidden rounded-lg border transition ${selectedMediaIndex === index ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200 hover:border-gray-300'}`}
                          >
                            <div className="relative">
                              <MediaThumbnail src={item.url} alt={`Media ${index + 1}`} type={item.type} width={120} height={120} className="h-28 w-full" />
                              <div className="absolute right-1 top-1 flex items-center gap-1 rounded-full bg-black/55 p-1 text-white opacity-100 backdrop-blur-sm">
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    reorderMediaItem(index, index - 1);
                                  }}
                                  disabled={index === 0}
                                  className="rounded-full p-1 transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
                                  title="Move left"
                                >
                                  <ChevronLeft size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    reorderMediaItem(index, index + 1);
                                  }}
                                  disabled={index === mediaGallery.length - 1}
                                  className="rounded-full p-1 transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
                                  title="Move right"
                                >
                                  <ChevronRight size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    void deleteMediaItem(index);
                                  }}
                                  className="rounded-full p-1 transition hover:bg-white/20"
                                  title="Delete media"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-white text-gray-400">
                        No media uploaded yet.
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border bg-white p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="font-semibold text-gray-900">Crop selected media</h4>
                      {selectedMedia && <span className="text-xs text-gray-500">{selectedMedia.type}</span>}
                    </div>
                    {selectedMedia && selectedMediaIsImage ? (
                      <MediaCropper
                        imageUrl={selectedMedia.url}
                        value={selectedMedia}
                        onChange={(value) => {
                          setMediaGallery((current) =>
                            current.map((item, index) =>
                              index === selectedMediaIndex
                                ? {
                                    ...item,
                                    focal_x: value.focal_x,
                                    focal_y: value.focal_y,
                                    zoom_level: value.zoom_level,
                                  }
                                : item
                            )
                          );
                        }}
                      />
                    ) : selectedMedia ? (
                      <div className="rounded-lg border bg-gray-50 p-4 text-sm text-gray-600">Crop controls are available for images only. Videos keep their uploaded framing.</div>
                    ) : (
                      <div className="rounded-lg border bg-gray-50 p-4 text-sm text-gray-600">Select an uploaded media item to adjust its crop.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border bg-white p-4">
                <div className="mb-3 flex items-center gap-2">
                  <LinkIcon size={16} className="text-gray-500" />
                  <h3 className="text-lg font-bold text-gray-900">Bundle Products</h3>
                </div>
                <p className="mb-3 text-sm text-gray-500">Choose products that should appear on the bundle page for this product. If you select any, the public page will show the Complete the Look card.</p>
                <select
                  multiple
                  value={selectedAccessoryIds}
                  onChange={(event) => setSelectedAccessoryIds(Array.from(event.target.selectedOptions).map((option) => option.value))}
                  className="min-h-36 w-full rounded border px-3 py-2"
                >
                  {products
                    .filter((product) => product.id !== editingId)
                    .map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.short_title || product.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="rounded px-4 py-2 text-gray-600 hover:bg-gray-100">
                  Cancel
                </button>
                <button disabled={isSubmitting} type="submit" className="inline-flex items-center gap-2 rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-400">
                  <Save size={16} /> {isSubmitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-2xl font-bold text-gray-900">{categoryModalMode === 'add' ? 'Add Category' : 'Edit Category'}</h2>
            <form onSubmit={handleAddCategory} className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Parent Section</span>
                <select value={categorySectionId} onChange={(event) => setCategorySectionId(event.target.value)} className="w-full rounded border px-3 py-2">
                  <option value="">No section</option>
                  {categorySectionOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.display_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Category Name</span>
                <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} className="w-full rounded border px-3 py-2" placeholder="e.g. Bangles" />
              </label>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsCategoryModalOpen(false)} className="rounded px-4 py-2 text-gray-600 hover:bg-gray-100">
                  Cancel
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  {categoryModalMode === 'add' ? 'Add Category' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {navbarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-2xl font-bold text-gray-900">{navbarModalMode === 'add' ? 'Add Navbar Item' : 'Edit Navbar Item'}</h2>
            <form onSubmit={handleNavbarSave} className="grid gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-gray-700">Display Name</span>
                <input value={navbarDisplayName} onChange={(event) => setNavbarDisplayName(event.target.value)} className="w-full rounded border px-3 py-2" />
              </label>
              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-gray-700">Link Path</span>
                <input value={navbarLinkPath} onChange={(event) => setNavbarLinkPath(event.target.value)} className="w-full rounded border px-3 py-2" placeholder="/?category=bangles" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Linked Category</span>
                <select value={navbarCategoryId} onChange={(event) => setNavbarCategoryId(event.target.value)} className="w-full rounded border px-3 py-2">
                  <option value="">None</option>
                  {categories.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Order Index</span>
                <input value={navbarOrderIndex} onChange={(event) => setNavbarOrderIndex(event.target.value)} type="number" className="w-full rounded border px-3 py-2" />
              </label>
              <label className="flex items-center gap-2 md:col-span-2">
                <input checked={navbarVisible} onChange={(event) => setNavbarVisible(event.target.checked)} type="checkbox" className="h-4 w-4" />
                <span className="text-sm font-medium text-gray-700">Visible in navbar</span>
              </label>
              <div className="md:col-span-2 flex justify-end gap-3">
                <button type="button" onClick={() => setNavbarModalOpen(false)} className="rounded px-4 py-2 text-gray-600 hover:bg-gray-100">
                  Cancel
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  Save Navbar Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
