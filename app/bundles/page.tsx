import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

type MediaItem = { url: string; type?: string; order?: number };

type Bundle = {
  id: string;
  name: string | null;
  short_title: string | null;
  description: string | null;
  category: string | null;
  price: number | null;
  discount_price: number | null;
  amazon_link: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  media_gallery: MediaItem[] | null;
  badge: string | null;
  owner_user_id: string | null;
  owner_name: string | null;
  accessories: string[] | null;
  fan_images: string[];
};

function slugify(value: string | null | undefined): string {
  return (value || '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseGallery(raw: unknown): MediaItem[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') { try { return JSON.parse(raw); } catch { return []; } }
  return [];
}

function firstImage(b: { media_gallery: MediaItem[] | null; thumbnail_url: string | null; media_url: string | null }): string | null {
  const gal = parseGallery(b.media_gallery).filter((m) => m?.url && m.type !== 'video');
  const sorted = gal.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return sorted[0]?.url || b.thumbnail_url || b.media_url || null;
}

export default async function BundlesPage({ searchParams }: { searchParams?: Promise<{ look?: string }> }) {
  const resolvedSearchParams = await searchParams;
  const look = slugify(resolvedSearchParams?.look);
  const supabase = await createClient();

  const { data: allRaw } = await supabase
    .from('products')
    .select('id, name, short_title, description, category, price, discount_price, amazon_link, thumbnail_url, media_url, media_gallery, badge, owner_user_id, accessories, is_main_look')
    .eq('is_active', true)
    .or('submission_status.is.null,submission_status.eq.approved')
    .order('reviewed_at', { ascending: false, nullsFirst: false });

  // Keep only bundles
  const bundleRaw = (allRaw || []).filter((p) =>
    p.is_main_look === true ||
    (Array.isArray(p.accessories) && p.accessories.length > 0)
  );

  // Fetch owner names
  const ownerIds = [...new Set(bundleRaw.map((b) => b.owner_user_id).filter(Boolean))] as string[];
  const ownerMap: Record<string, string> = {};
  if (ownerIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles').select('id, brand_name, full_name').in('id', ownerIds);
    (profiles || []).forEach((p: { id: string; brand_name: string | null; full_name: string | null }) => {
      ownerMap[p.id] = p.brand_name || p.full_name || '';
    });
  }

  // For each bundle, fetch up to 2 accessory images to use in fan
  const allAccessoryIds = [...new Set(bundleRaw.flatMap((b) => (b.accessories || []).slice(0, 2).filter(Boolean)))] as string[];
  const accessoryImageMap: Record<string, string> = {};
  if (allAccessoryIds.length > 0) {
    const { data: accRows } = await supabase
      .from('products').select('id, thumbnail_url, media_url, media_gallery').in('id', allAccessoryIds);
    (accRows || []).forEach((a: { id: string; thumbnail_url: string | null; media_url: string | null; media_gallery: MediaItem[] | null }) => {
      const img = firstImage(a);
      if (img) accessoryImageMap[a.id] = img;
    });
  }

  const items: Bundle[] = bundleRaw.map((b) => {
    const mainImg = firstImage({ media_gallery: parseGallery(b.media_gallery), thumbnail_url: b.thumbnail_url, media_url: b.media_url });
    const accImgs = (b.accessories || []).slice(0, 2)
      .map((id: string) => accessoryImageMap[id]).filter(Boolean) as string[];
    // Fan: up to 3 images — main + up to 2 accessories
    const fanImages = [mainImg, ...accImgs].filter(Boolean) as string[];
    return {
      id: b.id,
      name: b.name,
      short_title: b.short_title,
      description: b.description,
      category: b.category,
      price: b.price,
      discount_price: b.discount_price,
      amazon_link: b.amazon_link,
      thumbnail_url: b.thumbnail_url,
      media_url: b.media_url,
      media_gallery: parseGallery(b.media_gallery),
      badge: b.badge,
      owner_user_id: b.owner_user_id,
      owner_name: b.owner_user_id ? (ownerMap[b.owner_user_id] ?? null) : null,
      accessories: b.accessories,
      fan_images: fanImages,
    };
  });

  const filteredItems = look
    ? items.filter((b) => slugify(b.short_title || b.name) === look)
    : items;

  // Fan card rotations for 1, 2, 3 images
  const FAN_CONFIGS: Record<number, Array<{ rotate: string; translateX: string; translateY: string; zIndex: number }>> = {
    1: [{ rotate: '0deg', translateX: '0px', translateY: '0px', zIndex: 3 }],
    2: [
      { rotate: '-7deg', translateX: '-20px', translateY: '6px', zIndex: 2 },
      { rotate: '4deg', translateX: '8px', translateY: '0px', zIndex: 3 },
    ],
    3: [
      { rotate: '-10deg', translateX: '-28px', translateY: '10px', zIndex: 1 },
      { rotate: '-2deg', translateX: '-6px', translateY: '4px', zIndex: 2 },
      { rotate: '8deg', translateX: '18px', translateY: '0px', zIndex: 3 },
    ],
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f9f8f5', fontFamily: "'Inter','Helvetica Neue',sans-serif" }}>

      {/* Glass navbar */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(255,255,255,0.82)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        borderBottom: '1px solid rgba(0,0,0,0.07)',
        boxShadow: '0 1px 16px rgba(0,0,0,0.04)',
        padding: '0 16px', height: 52,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontFamily: "'Georgia','Times New Roman',serif", fontStyle: 'italic', fontWeight: 700, fontSize: 20, color: '#111' }}>JK</span>
          <span style={{ fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#888' }}>Affiliates</span>
        </Link>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/" style={{ fontSize: 12, color: '#666', textDecoration: 'none' }}>← Shop</Link>
          <Link href="/stores" style={{ fontSize: 11, fontWeight: 600, color: '#0d0d0b', textDecoration: 'none', padding: '4px 10px', background: 'rgba(13,13,11,0.07)', border: '1px solid rgba(13,13,11,0.15)', borderRadius: 20, letterSpacing: '0.06em' }}>
            Stores
          </Link>
        </div>
      </nav>

      {/* Header */}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 20px 24px' }}>
        <div style={{ marginBottom: 28 }}>
          <p style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#888', margin: '0 0 8px', fontWeight: 600 }}>
            JK · Bundles
          </p>
          <h1 style={{ fontSize: 32, fontWeight: 900, color: '#111', margin: '0 0 8px', letterSpacing: '-0.5px' }}>
            Complete looks.
          </h1>
          <p style={{ fontSize: 14, color: '#888', margin: 0, maxWidth: 500 }}>
            Full outfits and curated bundles — tap any card to shop the complete look.
          </p>
        </div>

        {filteredItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 20px', background: '#fff', borderRadius: 16, border: '1px dashed #ddd' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🎴</div>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: '#333', margin: '0 0 8px' }}>
              {look ? 'Bundle not found.' : 'No bundles live yet.'}
            </h3>
            <p style={{ fontSize: 13, color: '#888', margin: 0 }}>
              {look
                ? 'That look key does not match a published bundle yet.'
                : 'Bundles appear once a designer submits and gets approved.'}
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 20,
          }}
            className="sm:!grid-cols-3 lg:!grid-cols-4"
          >
            {filteredItems.map((b) => {
              const fanCount = Math.min(b.fan_images.length, 3) as 1 | 2 | 3;
              const fanCfg = FAN_CONFIGS[fanCount] || FAN_CONFIGS[1];
              const price = b.discount_price != null ? b.discount_price : b.price;

              return (
                <Link
                  key={b.id}
                  href={`/bundle/${b.id}`}
                  style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
                >
                  <article style={{
                    background: '#fff', borderRadius: 18, overflow: 'hidden',
                    boxShadow: '0 2px 16px rgba(0,0,0,0.07)',
                    border: '1px solid rgba(0,0,0,0.06)',
                    cursor: 'pointer',
                  }}>
                    {/* Fan card cover */}
                    <div style={{
                      position: 'relative', aspectRatio: '4/5',
                      background: '#f3f0eb', overflow: 'hidden',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <div style={{ position: 'relative', width: '75%', aspectRatio: '3/4' }}>
                        {b.fan_images.slice(0, 3).map((imgUrl, idx) => {
                          const cfg = fanCfg[idx] || fanCfg[fanCfg.length - 1];
                          return (
                            <div key={idx} style={{
                              position: 'absolute', inset: 0, borderRadius: 10,
                              overflow: 'hidden',
                              boxShadow: '0 4px 18px rgba(0,0,0,0.18)',
                              transform: `rotate(${cfg.rotate}) translate(${cfg.translateX}, ${cfg.translateY})`,
                              zIndex: cfg.zIndex,
                              background: '#ddd', border: '2px solid #fff',
                            }}>
                              <img src={imgUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                            </div>
                          );
                        })}
                      </div>
                      {/* Bundle badge */}
                      <div style={{
                        position: 'absolute', top: 10, left: 10,
                        background: '#111', color: '#fff',
                        fontSize: 9, fontWeight: 700, letterSpacing: '0.14em',
                        textTransform: 'uppercase', padding: '3px 9px', borderRadius: 20, zIndex: 10,
                      }}>
                        ✦ Bundle · {(b.accessories?.length || 0) + 1} items
                      </div>
                      {b.owner_name && (
                        <div style={{
                          position: 'absolute', bottom: 10, left: 10,
                          background: 'rgba(255,255,255,0.92)', color: '#333',
                          fontSize: 9, fontWeight: 600, padding: '3px 9px',
                          borderRadius: 20, letterSpacing: '0.06em', zIndex: 10,
                        }}>
                          by {b.owner_name}
                        </div>
                      )}
                    </div>
                    {/* Body */}
                    <div style={{ padding: '12px 14px 16px' }}>
                      {b.category && (
                        <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa', margin: '0 0 4px', fontWeight: 600 }}>
                          {b.category}
                        </p>
                      )}
                      <h3 style={{ fontSize: 14, fontWeight: 700, color: '#111', margin: '0 0 4px', lineHeight: 1.3 }}>
                        {b.short_title || b.name || 'Untitled look'}
                      </h3>
                      {price != null && (
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                          <span style={{ fontSize: 16, fontWeight: 800, color: '#111' }}>₹{price}</span>
                          {b.discount_price != null && b.price != null && (
                            <span style={{ fontSize: 12, color: '#aaa', textDecoration: 'line-through' }}>₹{b.price}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <footer style={{
        borderTop: '1px solid #e5e7eb', background: '#fff',
        padding: '14px 16px', textAlign: 'center', fontSize: 11, color: '#bbb',
      }}>
        As an Amazon Associate we earn from qualifying purchases.
      </footer>
    </div>
  );
}
