import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import JKStyles from '@/components/JKStyles';
import StorefrontView, { StorefrontProfile, StorefrontProduct } from '@/components/StorefrontView';
import StorefrontMusicBinder from '@/components/StorefrontMusicBinder';

export const dynamic = 'force-dynamic';

export default async function CreatorStorefront({
  params,
}: {
  params: Promise<{ creatorId: string }>;
}) {
  const { creatorId } = await params;
  const supabase = await createClient();

  // ── Profile from creator_storefronts view ────────────────────────────────
  const { data: profile } = await supabase
    .from('creator_storefronts')
    .select('id, brand_name, full_name, about, role, city, country, store_logo_url, store_banner_url, social_links, store_category, music_playlist, follower_count')
    .eq('id', creatorId)
    .maybeSingle();

  if (!profile) notFound();

  // ── Products ─────────────────────────────────────────────────────────────
  const { data: rawProducts } = await supabase
    .from('products')
    .select('id, name, short_title, description, category, price, discount_price, amazon_link, thumbnail_url, media_url, media_gallery, badge, is_main_look, accessories')
    .eq('owner_user_id', creatorId)
    .eq('is_active', true)
    .eq('submission_status', 'approved')
    .order('reviewed_at', { ascending: false });

  const items = rawProducts || [];

  // ── Like counts ───────────────────────────────────────────────────────────
  let likeMap: Record<string, number> = {};
  if (items.length > 0) {
    const productIds = items.map((p) => p.id);
    const { data: likes } = await supabase
      .from('product_likes')
      .select('product_id')
      .in('product_id', productIds);
    (likes || []).forEach((row: { product_id: string }) => {
      likeMap[row.product_id] = (likeMap[row.product_id] ?? 0) + 1;
    });
  }

  const products: StorefrontProduct[] = items.map((p) => ({
    id: p.id,
    name: p.name ?? null,
    short_title: p.short_title ?? null,
    description: p.description ?? null,
    category: p.category ?? null,
    price: p.price ?? null,
    discount_price: p.discount_price ?? null,
    amazon_link: p.amazon_link ?? null,
    thumbnail_url: p.thumbnail_url ?? null,
    media_url: p.media_url ?? null,
    media_gallery: (() => {
      let raw = p.media_gallery;
      if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = null; } }
      return Array.isArray(raw) ? raw : null;
    })(),
    badge: p.badge ?? null,
    is_main_look: p.is_main_look ?? null,
    accessories: (p as { accessories?: string[] | null }).accessories ?? null,
    like_count: likeMap[p.id] ?? 0,
  }));

  const storefrontProfile: StorefrontProfile = {
    id: profile.id,
    brand_name: profile.brand_name ?? null,
    full_name: profile.full_name ?? null,
    about: profile.about ?? null,
    role: profile.role ?? null,
    city: profile.city ?? null,
    country: profile.country ?? null,
    store_logo_url: profile.store_logo_url ?? null,
    store_banner_url: profile.store_banner_url ?? null,
    social_links: profile.social_links ?? null,
    store_category: profile.store_category ?? null,
    music_playlist: Array.isArray(profile.music_playlist) ? profile.music_playlist : null,
    follower_count: Number(profile.follower_count) || 0,
  };

  return (
    <main className="jk-root">
      <JKStyles />
      <><StorefrontMusicBinder scope={profile.id} tracks={storefrontProfile.music_playlist} /><StorefrontView profile={storefrontProfile} products={products} /></>
    </main>
  );
}
