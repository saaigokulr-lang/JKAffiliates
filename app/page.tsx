import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import JKStyles from '@/components/JKStyles';
import StorefrontView, { StorefrontProfile, StorefrontProduct } from '@/components/StorefrontView';
import StorefrontMusicBinder from '@/components/StorefrontMusicBinder';

// Force dynamic fetch (prevent static HTML caching issues)
export const dynamic = 'force-dynamic';

export default async function Home() {
  const supabase = await createClient();

  // Pull every approved + active product in the catalogue (creators + editorial)
  const { data: rawProducts } = await supabase
    .from('products')
    .select('id, name, short_title, description, category, price, discount_price, amazon_link, thumbnail_url, media_url, media_gallery, badge, is_main_look, accessories')
    .eq('is_active', true)
    .or('submission_status.is.null,submission_status.eq.approved')
    .order('created_at', { ascending: false });

  const items = rawProducts || [];

  // Like counts for the heart toggle on each card
  const likeMap: Record<string, number> = {};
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

  // Count live creator stores so the header link can show "N stores"
  const { count: liveStoreCount } = await supabase
    .from('creator_storefronts')
    .select('*', { count: 'exact', head: true });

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

  const bundleCount = products.filter((p) => p.is_main_look === true).length;

  // Marketplace acts as the master storefront — uses the same StorefrontView
  // component so visuals are identical to /store/[id] and /store/jk.
  const marketplaceProfile: StorefrontProfile = {
    id: 'marketplace',
    brand_name: 'JK Affiliates',
    full_name: null,
    about: 'Every store, every bundle, every curated find — under one roof.',
    role: 'marketplace',
    city: null,
    country: null,
    store_logo_url: null,
    store_banner_url: null,
    social_links: null,
    store_category: 'all',
    music_playlist: null,
    follower_count: 0,
  };

  return (
    <main className="jk-root">
      <JKStyles />
      {/* Top nav bar — bundles + stores are the headline actions, not buried */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '18px 28px', borderBottom: '1px solid var(--mist)',
        background: 'var(--cream)', position: 'sticky', top: 0, zIndex: 50,
      }}>
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 22, color: 'var(--ink)' }}>JK</span>
          <span style={{ fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--stone)' }}>Affiliates</span>
        </Link>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <Link href="/bundles" style={{
            padding: '9px 18px', background: 'var(--ink)', color: 'var(--cream)',
            fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase',
            textDecoration: 'none', fontFamily: 'var(--sans)',
          }}>✦ Bundles{bundleCount > 0 ? ` (${bundleCount})` : ''}</Link>
          <Link href="/stores" style={{
            padding: '9px 18px', background: 'transparent', color: 'var(--ink)',
            border: '1px solid var(--ink)',
            fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase',
            textDecoration: 'none', fontFamily: 'var(--sans)',
          }}>Stores{liveStoreCount ? ` (${liveStoreCount})` : ''}</Link>
          <Link href="/login" className="jk-eyebrow" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Sign in</Link>
        </div>
      </nav>

      {/* StorefrontView renders the same theme used on every /store page —
          banner, bundles-first tabs, dynamic categories, price filter, best-price
          ribbon, alternates strip when filter narrows results. */}
      <><StorefrontMusicBinder scope="marketplace" tracks={[]} /><StorefrontView profile={marketplaceProfile} products={products} isJK /></>
    </main>
  );
}
