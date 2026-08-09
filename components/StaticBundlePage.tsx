import Link from 'next/link';

export type StaticBundleItem = {
  name: string;
  category: string;
  image: string;
  price: string;
  href: string;
  source: string;
};

type StaticBundlePageProps = {
  title: string;
  badge: string;
  description: string;
  heroImage: string;
  items: StaticBundleItem[];
};

export default function StaticBundlePage({ title, badge, description, heroImage, items }: StaticBundlePageProps) {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--cream)', color: 'var(--ink)' }}>
      <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 28px', borderBottom: '1px solid var(--mist)', background: 'rgba(249,248,246,0.92)', position: 'sticky', top: 0, zIndex: 10 }}>
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 22, color: 'var(--ink)' }}>JK</span>
          <span style={{ fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--stone)' }}>Affiliates</span>
        </Link>
        <Link href="/bundles" style={{ fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--ink)', textDecoration: 'none' }}>
          All bundles
        </Link>
      </nav>

      <section style={{ maxWidth: 1180, margin: '0 auto', padding: '34px 28px 60px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 0.95fr)', gap: 36, alignItems: 'start' }}>
          <div>
            <div style={{ aspectRatio: '4/5', overflow: 'hidden', border: '1px solid var(--mist)', background: 'var(--mist)' }}>
              <img src={heroImage} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 8 }}>
              {items.slice(1).map((item) => (
                <Link key={item.name} href={item.href} style={{ aspectRatio: '1/1', overflow: 'hidden', border: '1px solid var(--mist)', background: 'var(--mist)', display: 'block' }}>
                  <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </Link>
              ))}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
              <span className="jk-eyebrow">{badge}</span>
              <span style={{ fontSize: 9, letterSpacing: '0.18em', textTransform: 'uppercase', padding: '3px 8px', background: 'var(--ink)', color: 'var(--cream)' }}>
                {title}
              </span>
            </div>
            <h1 style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 'clamp(2.2rem, 4vw, 4rem)', lineHeight: 1.05, margin: '0 0 14px' }}>
              {title}
            </h1>
            <p className="jk-copy" style={{ maxWidth: 560, marginBottom: 24 }}>
              {description}
            </p>

            <div style={{ display: 'grid', gap: 12, marginBottom: 28 }}>
              {items.map((item, index) => (
                <article key={item.name} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, border: '1px solid var(--mist)', background: index === 0 ? 'var(--parchment)' : 'var(--cream)' }}>
                  <Link href={item.href} style={{ width: 76, aspectRatio: '1/1', overflow: 'hidden', flexShrink: 0, background: 'var(--mist)', display: 'block' }}>
                    <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </Link>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 9, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--stone)', marginBottom: 4 }}>
                          {item.category}
                        </div>
                        <div style={{ fontFamily: 'var(--serif)', fontSize: 17, fontStyle: 'italic' }}>{item.name}</div>
                        <div style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--stone)', marginTop: 4 }}>
                          {item.source}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 18 }}>{item.price}</div>
                        <Link href={item.href} style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                          Open
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link href="/bundles" className="jk-btn" style={{ display: 'inline-flex', textDecoration: 'none' }}>
                Browse more bundles
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}