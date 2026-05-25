import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import JKStyles from '@/components/JKStyles';

export const dynamic = 'force-dynamic';

type Store = {
  id: string;
  brand_name: string | null;
  full_name: string | null;
  about: string | null;
  role: string | null;
  city: string | null;
  country: string | null;
  store_logo_url: string | null;
  store_banner_url: string | null;
  store_category: string | null;
  follower_count: number;
  product_count: number;
  cover_url: string | null;
};

function initials(name: string | null): string {
  if (!name) return 'JK';
  const trimmed = name.trim();
  if (trimmed.toLowerCase().startsWith('jk affiliates') || trimmed.toLowerCase() === 'jk') {
    return 'JK';
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export default async function StoresPage() {
  const supabase = await createClient();

  const { data: creators } = await supabase
    .from('creator_storefronts')
    .select('id, brand_name, full_name, about, role, city, country, store_logo_url, store_banner_url, store_category, follower_count');

  const creatorList = creators || [];
  const creatorIds = creatorList.map((c: { id: string }) => c.id);

  // Count products per creator + pick cover images
  const productMap: Record<string, { count: number; cover: string | null }> = {};
  if (creatorIds.length > 0) {
    const { data: products } = await supabase
      .from('products')
      .select('owner_user_id, thumbnail_url, media_url, media_gallery')
      .in('owner_user_id', creatorIds)
      .eq('is_active', true)
      .or('submission_status.is.null,submission_status.eq.approved');

    for (const p of (products || [])) {
      const oid = p.owner_user_id as string;
      if (!productMap[oid]) productMap[oid] = { count: 0, cover: null };
      productMap[oid].count++;
      if (!productMap[oid].cover) {
        let raw = p.media_gallery;
        if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = null; } }
        const gal = Array.isArray(raw) ? raw : [];
        const first = gal.find((m: { url?: string; type?: string }) => m?.url && m.type !== 'video');
        productMap[oid].cover = first?.url || p.thumbnail_url || p.media_url || null;
      }
    }
  }

  const isJKStore = (brandName: string | null, fullName: string | null) => {
    const n = (brandName || fullName || '').toLowerCase();
    return n.startsWith('jk affiliates') || n === 'jk';
  };

  // Only show stores with at least one product; pin JK Affiliates first
  const allStores: Store[] = creatorList
    .map((c: {
      id: string; brand_name: string | null; full_name: string | null; about: string | null;
      role: string | null; city: string | null; country: string | null;
      store_logo_url?: string | null; store_banner_url?: string | null;
      store_category?: string | null; follower_count?: number;
    }) => ({
      id: c.id,
      brand_name: c.brand_name,
      full_name: c.full_name,
      about: c.about,
      role: isJKStore(c.brand_name, c.full_name) ? 'editorial' : c.role,
      city: c.city,
      country: c.country,
      store_logo_url: c.store_logo_url ?? null,
      store_banner_url: c.store_banner_url ?? null,
      store_category: c.store_category ?? null,
      follower_count: Number(c.follower_count) || 0,
      product_count: productMap[c.id]?.count ?? 0,
      cover_url: productMap[c.id]?.cover ?? null,
    }))
    .filter((s: Store) => s.product_count > 0)
    .sort((a: Store, b: Store) => {
      if (a.role === 'editorial') return -1;
      if (b.role === 'editorial') return 1;
      return b.product_count - a.product_count;
    });

  return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Stores</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>All stores.</h1>
            <p className="jk-copy" style={{ marginTop: 14, maxWidth: 520 }}>
              Browse every designer and stylist on JK. Tap a store to see their full collection.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
            <Link href="/" className="jk-back">← Shop</Link>
            <Link href="/bundles" className="jk-eyebrow" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>All bundles →</Link>
          </div>
        </header>

        <p className="jk-eyebrow" style={{ marginBottom: 20 }}>
          {allStores.length} store{allStores.length !== 1 ? 's' : ''}
        </p>

        {allStores.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '120px 20px', border: '1px dashed var(--mist)' }}>
            <h3 className="jk-display jk-h3" style={{ fontStyle: 'italic' }}>No stores live yet.</h3>
            <p className="jk-copy" style={{ marginTop: 14 }}>Stores appear here once a designer or stylist completes onboarding.</p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 18,
            marginTop: 12,
          }}>
            {allStores.map((s) => (
              <Link
                key={s.id}
                href={`/store/${s.id}`}
                style={{
                  display: 'block', textDecoration: 'none', color: 'var(--ink)',
                  border: '1px solid var(--mist)', background: 'var(--cream)', overflow: 'hidden',
                }}
              >
                <div style={{ aspectRatio: '3/4', overflow: 'hidden', background: 'var(--mist)', position: 'relative' }}>
                  {s.store_banner_url || s.cover_url ? (
                    <img
                      src={s.store_banner_url || s.cover_url || ''}
                      alt={s.brand_name || ''}
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--ink)' }}>
                      <span style={{ fontSize: 48, color: 'var(--cream)', fontFamily: 'var(--serif)', fontStyle: 'italic', opacity: 0.3 }}>
                        {initials(s.brand_name || s.full_name)}
                      </span>
                    </div>
                  )}
                  {s.store_logo_url ? (
                    <div style={{ position: 'absolute', bottom: 12, left: 12, width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--cream)', background: 'var(--cream)' }}>
                      <img src={s.store_logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  ) : (
                    <div style={{ position: 'absolute', bottom: 12, left: 12, width: 40, height: 40, borderRadius: '50%', background: 'var(--ink)', border: '2px solid var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: 14, color: 'var(--cream)', fontFamily: 'var(--serif)', fontStyle: 'italic' }}>
                        {initials(s.brand_name || s.full_name)}
                      </span>
                    </div>
                  )}
                  {s.follower_count > 0 && (
                    <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: 9, padding: '2px 7px', letterSpacing: '0.08em' }}>
                      {s.follower_count}
                    </div>
                  )}
                </div>
                <div style={{ padding: '14px 16px 18px' }}>
                  <div style={{ fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.5, marginBottom: 6 }}>
                    {s.role}{s.store_category && s.store_category !== 'all' ? ` · ${s.store_category}` : ''}
                  </div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 18, fontStyle: 'italic', lineHeight: 1.15 }}>
                    {s.brand_name || s.full_name || 'Unnamed store'}
                  </div>
                  {s.about && (
                    <p style={{ fontSize: 12, marginTop: 6, opacity: 0.65, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as React.CSSProperties}>
                      {s.about}
                    </p>
                  )}
                  <div style={{ fontSize: 10, letterSpacing: '0.08em', opacity: 0.45, marginTop: 10 }}>
                    {[s.city, s.country].filter(Boolean).join(', ')}
                    {s.product_count > 0
                      ? ` · ${s.product_count} item${s.product_count !== 1 ? 's' : ''}`
                      : ' · New store'}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
