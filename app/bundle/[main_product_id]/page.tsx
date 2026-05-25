import { createClient } from '@/lib/supabase-server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import JKStyles from '@/components/JKStyles';
import BundleAnalyticsTracker from '@/components/BundleAnalyticsTracker';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type MediaItem = { url: string; type?: string; order?: number };

type Product = {
  id: string;
  name: string | null;
  short_title: string | null;
  description: string | null;
  category: string | null;
  price: number | string | null;
  discount_price: number | string | null;
  price_anchor: number | string | null;
  amazon_link: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  media_gallery: MediaItem[] | string | null;
  badge: string | null;
  rating: number | string | null;
  review_count: number | null;
  view_count: number | null;
  accessories: string[] | null;
  is_main_look: boolean | null;
  owner_user_id: string | null;
};

function asNum(v: number | string | null | undefined): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function fmtINR(n: number | null): string {
  if (n == null) return '—';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);
}

function parseGallery(raw: MediaItem[] | string | null): MediaItem[] {
  if (!raw) return [];
  if (typeof raw === 'string') { try { return JSON.parse(raw) as MediaItem[]; } catch { return []; } }
  return Array.isArray(raw) ? raw : [];
}

function cover(p: Product): { url: string; isVideo: boolean } | null {
  const gal = parseGallery(p.media_gallery).filter((m) => m?.url).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (gal.length > 0) return { url: gal[0].url, isVideo: gal[0].type === 'video' || /\.(mp4|webm|ogg)$/i.test(gal[0].url) };
  const f = p.thumbnail_url || p.media_url;
  if (f) return { url: f, isVideo: /\.(mp4|webm|ogg)$/i.test(f) };
  return null;
}

export default async function BundlePage({ params }: { params: Promise<{ main_product_id: string }> }) {
  const { main_product_id } = await params;
  const supabase = await createClient();

  const { data: mainRaw } = await supabase
    .from('products')
    .select('id, name, short_title, description, category, price, discount_price, price_anchor, amazon_link, thumbnail_url, media_url, media_gallery, badge, rating, review_count, view_count, accessories, is_main_look, owner_user_id')
    .eq('id', main_product_id)
    .maybeSingle();

  if (!mainRaw) return notFound();
  const main = mainRaw as Product;

  const accIds = (main.accessories || []).filter((id) => id && id !== main_product_id);
  let accessories: Product[] = [];
  if (accIds.length > 0) {
    const { data } = await supabase
      .from('products')
      .select('id, name, short_title, description, category, price, discount_price, price_anchor, amazon_link, thumbnail_url, media_url, media_gallery, badge, rating, review_count, view_count, accessories, is_main_look, owner_user_id')
      .in('id', accIds);
    accessories = (data || []) as Product[];
  }

  let creator: { id: string; brand_name: string | null; full_name: string | null } | null = null;
  if (main.owner_user_id) {
    const { data } = await supabase
      .from('creator_storefronts')
      .select('id, brand_name, full_name')
      .eq('id', main.owner_user_id)
      .maybeSingle();
    if (data) {
      creator = {
        id: data.id as string,
        brand_name: (data.brand_name as string | null) ?? null,
        full_name: (data.full_name as string | null) ?? null,
      };
    }
  }

  const mainGallery = parseGallery(main.media_gallery)
    .filter((m) => m?.url)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const mainPrice = asNum(main.price);
  const mainDiscount = asNum(main.discount_price ?? main.price_anchor);
  const finalPrice = mainDiscount ?? mainPrice;
  const saving = mainPrice && mainDiscount && mainDiscount < mainPrice
    ? Math.round(((mainPrice - mainDiscount) / mainPrice) * 100)
    : null;
  const ratingNum = asNum(main.rating);

  const accTotal = accessories.reduce(
    (sum, a) => sum + (asNum(a.discount_price ?? a.price_anchor) ?? asNum(a.price) ?? 0),
    0
  );
  const bundleTotal = (finalPrice ?? 0) + accTotal;

  return (
    <main className="jk-root">
      <JKStyles />
      <BundleAnalyticsTracker productId={main.id} />

      {/* Top bar */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 28px', borderBottom: '1px solid var(--mist)',
        background: 'var(--cream)', position: 'sticky', top: 0, zIndex: 50,
      }}>
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 22, color: 'var(--ink)' }}>JK</span>
          <span style={{ fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--stone)' }}>Affiliates</span>
        </Link>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          {creator && (
            <Link href={`/store/${creator.id}`} className="jk-eyebrow" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {"<-"} Back to {creator.brand_name || creator.full_name || 'store'}
            </Link>
          )}
          <Link href="/" className="jk-eyebrow" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>All bundles</Link>
        </div>
      </nav>

      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '36px 28px 60px' }}>
        {/* Hero: gallery + summary */}
        <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 0.9fr)', gap: 36 }}>
          {/* Gallery */}
          <div>
            {(() => {
              const first = mainGallery[0];
              const url = first?.url || main.thumbnail_url || main.media_url || '';
              const isVid = first?.type === 'video' || (url ? /\.(mp4|webm|ogg)$/i.test(url) : false);
              if (!url) {
                return <div style={{ aspectRatio: '4/5', background: 'var(--mist)', border: '1px solid var(--mist)' }} />;
              }
              return (
                <div style={{ aspectRatio: '4/5', overflow: 'hidden', background: 'var(--mist)', border: '1px solid var(--mist)' }}>
                  {isVid ? (
                    <video src={url} muted controls playsInline autoPlay loop style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <img src={url} alt={main.name || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  )}
                </div>
              );
            })()}
            {mainGallery.length > 1 && (
              <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 8 }}>
                {mainGallery.slice(1).map((m, i) => (
                  <div key={i} style={{ aspectRatio: '1/1', overflow: 'hidden', background: 'var(--mist)', border: '1px solid var(--mist)' }}>
                    {(m.type === 'video' || /\.(mp4|webm|ogg)$/i.test(m.url)) ? (
                      <video src={m.url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <img src={m.url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Summary */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span className="jk-eyebrow">{main.category || 'Bundle'}</span>
              {main.badge && (
                <span style={{ fontSize: 9, letterSpacing: '0.18em', textTransform: 'uppercase', padding: '3px 8px', background: 'var(--ink)', color: 'var(--cream)' }}>
                  {main.badge}
                </span>
              )}
            </div>
            <h1 className="jk-display jk-h2" style={{ fontStyle: 'italic', margin: '4px 0 16px' }}>
              {main.short_title || main.name}
            </h1>
            {main.description && (
              <p className="jk-copy" style={{ marginBottom: 18, maxWidth: 520 }}>{main.description}</p>
            )}

            {/* Price block */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4 }}>
              <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 32 }}>
                {"₹"}{fmtINR(finalPrice)}
              </span>
              {saving && mainPrice && (
                <>
                  <span style={{ fontSize: 14, color: 'var(--stone)', textDecoration: 'line-through' }}>
                    {"₹"}{fmtINR(mainPrice)}
                  </span>
                  <span style={{ fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', padding: '3px 8px', background: 'var(--ink)', color: 'var(--cream)' }}>
                    Save {saving}%
                  </span>
                </>
              )}
            </div>

            {/* Rating + reviews + views */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, color: 'var(--stone)', marginTop: 8 }}>
              {ratingNum != null && <span>{"★"} {ratingNum.toFixed(1)}</span>}
              {main.review_count != null && <span>{main.review_count.toLocaleString('en-IN')} reviews</span>}
              {main.view_count != null && <span>{main.view_count.toLocaleString('en-IN')} viewed</span>}
            </div>

            {/* Primary CTA */}
            {main.amazon_link && (
              <a
                href={main.amazon_link}
                target="_blank"
                rel="noopener noreferrer"
                className="jk-btn"
                style={{ display: 'inline-flex', marginTop: 24 }}
              >
                Buy the main look on Amazon {"↗"}
              </a>
            )}

            <p style={{ fontSize: 10, letterSpacing: '0.06em', color: 'var(--stone)', marginTop: 10 }}>
              Prices subject to change. Verify on Amazon before purchase.
            </p>

            {/* Bundle total */}
            {accessories.length > 0 && (
              <div style={{ marginTop: 28, padding: 18, background: 'var(--parchment)', border: '1px solid var(--mist)' }}>
                <div className="jk-eyebrow" style={{ marginBottom: 6 }}>Complete the look — bundle total</div>
                <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 24 }}>
                  {"₹"}{fmtINR(bundleTotal)}
                </div>
                <p style={{ fontSize: 11, color: 'var(--stone)', marginTop: 4 }}>
                  Main look {"₹"}{fmtINR(finalPrice)} + {accessories.length} accessor{accessories.length === 1 ? 'y' : 'ies'} {"₹"}{fmtINR(accTotal)}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Complete the look */}
        <section style={{ marginTop: 56 }}>
          <h2 className="jk-display jk-h3" style={{ fontStyle: 'italic', margin: '0 0 6px' }}>Complete the look.</h2>
          <p className="jk-copy" style={{ marginBottom: 18 }}>Hand-picked items that pair with this main look.</p>

          {accessories.length === 0 ? (
            <div style={{ padding: '40px 20px', border: '1px dashed var(--mist)', textAlign: 'center' }}>
              <p className="jk-copy" style={{ opacity: 0.55 }}>No accessories paired with this look yet.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 20 }}>
              {accessories.map((a) => {
                const c = cover(a);
                const p = asNum(a.price);
                const d = asNum(a.discount_price ?? a.price_anchor);
                const fp = d ?? p;
                return (
                  <article key={a.id} style={{ background: 'var(--cream)', border: '1px solid var(--mist)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <a href={a.amazon_link || '#'} target="_blank" rel="noopener noreferrer" style={{ display: 'block', textDecoration: 'none' }}>
                      <div style={{ aspectRatio: '4/5', overflow: 'hidden', background: 'var(--mist)', position: 'relative' }}>
                        {c?.isVideo ? (
                          <video src={c.url} muted loop playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : c ? (
                          <img src={c.url} alt={a.name || ''} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : null}
                        {a.badge && (
                          <span style={{ position: 'absolute', top: 8, left: 8, background: 'var(--ink)', color: 'var(--cream)', fontSize: 9, padding: '2px 7px', letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                            {a.badge}
                          </span>
                        )}
                      </div>
                    </a>
                    <div style={{ padding: '12px 14px 8px', flex: 1 }}>
                      <div style={{ fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.5, marginBottom: 4 }}>
                        {a.category || ''}
                      </div>
                      <div style={{ fontFamily: 'var(--serif)', fontSize: 15, lineHeight: 1.22 }}>
                        {a.short_title || a.name}
                      </div>
                      <div style={{ marginTop: 8, fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 16 }}>
                        {"₹"}{fmtINR(fp)}
                        {d != null && p != null && d !== p && (
                          <span style={{ fontSize: 11, textDecoration: 'line-through', opacity: 0.45, marginLeft: 6 }}>
                            {"₹"}{fmtINR(p)}
                          </span>
                        )}
                      </div>
                    </div>
                    {a.amazon_link && (
                      <div style={{ padding: '4px 14px 12px', display: 'flex', justifyContent: 'flex-end' }}>
                        <a href={a.amazon_link} target="_blank" rel="noopener noreferrer" className="jk-eyebrow" style={{ fontSize: 10, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                          Buy {"↗"}
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
