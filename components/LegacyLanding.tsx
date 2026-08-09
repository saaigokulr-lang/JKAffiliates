"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import LegacyNavbar from './LegacyNavbar';
import LegacyFooter from './LegacyFooter';
import BundleWallet from './BundleWallet';

const featuredBundles = [
  {
    gender: 'Women' as const,
    bundleName: 'Dark Luxe Night Out',
    href: '/bundle/dark-luxe-night-out',
    price: '₹4,999',
    ctaLabel: 'GET THE LOOK',
    items: [
      {
        name: 'Bodycon',
        image: '/bundles/bundle 2/modal dress/mainpose.png',
        category: 'DRESS' as const,
      },
      {
        name: 'Strappy Heels',
        image: '/bundles/bundle 2/heels/heel main.jpg',
        category: 'FOOTWEAR' as const,
      },
      {
        name: 'Choker',
        image: '/bundles/bundle 2/acessories/chokker.jpg',
        category: 'ACCESSORIES' as const,
      },
      {
        name: 'Dragon Ear Cuff',
        image: '/bundles/bundle 2/acessories/dragon Earcuff.jpg',
        category: 'ACCESSORIES' as const,
      },
    ],
  },
  {
    gender: 'Women' as const,
    bundleName: 'Traditional Saree Glam',
    href: '/bundle/traditional-saree-glam',
    ctaLabel: 'GET THE LOOK',
    items: [
      { name: 'Saree Drape', image: '/bundles/bundle 3/mainposesaree.jpg', category: 'DRESS' as const },
      { name: 'Embellished Heels', image: '/bundles/bundle 3/Heel side view.jpg', category: 'FOOTWEAR' as const },
      { name: 'Statement Cuff', image: '/bundles/bundle 3/hand accesories.jpg', category: 'ACCESSORIES' as const },
      { name: 'Pearl Drop Earrings', image: '/bundles/bundle 3/earrings.jpg', category: 'ACCESSORIES' as const },
    ],
  },
      {
        gender: 'Men' as const,
        bundleName: 'Biker Outfit Vibe',
        href: '/bundle/biker-outfit-vibe',
        ctaLabel: 'GET THE LOOK',
        items: [
          { name: 'Main Look', image: '/bundles/bundle 4/main look.jpg', category: 'DRESS' as const },
          { name: 'Leather Jacket', image: '/bundles/bundle 4/jacket.png', category: 'DRESS' as const },
          { name: 'Chain Detail', image: '/bundles/bundle 4/chain.png', category: 'ACCESSORIES' as const },
          { name: 'Biker Pants', image: '/bundles/bundle 4/pants.jpg', category: 'DRESS' as const },
          { name: 'Boots', image: '/bundles/bundle 4/shoe.jpg', category: 'FOOTWEAR' as const },
        ],
      },
      {
        gender: 'Men' as const,
        bundleName: 'Glow & Go Night Out',
        href: '/bundle/glow-go-night-out',
        ctaLabel: 'GET THE LOOK',
        items: [
          { name: 'Silk Maxi', image: '/legacy-hero/main%20pose.png', category: 'DRESS' as const },
          { name: 'Strappy Heels', image: '/legacy-hero/shoe.jpg', category: 'FOOTWEAR' as const },
          { name: 'Clutch', image: '/hero/Bag.jpg', category: 'ACCESSORIES' as const },
        ],
      },
];

function bundleHref(bundleName: string) {
  return `/bundles?look=${encodeURIComponent(bundleName.toLowerCase().trim().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))}`;
}

const recommendedProducts = [
  { name: 'Ruched Mini Dress', price: '₹3,499', img: '/legacy-hero/main%20pose.png', tag: 'Bestseller', source: 'Myntra' },
  { name: 'Hybrid Heeled Sneaker', price: '₹4,299', img: '/legacy-hero/shoe.jpg', tag: 'New In', source: 'Flipkart' },
  { name: 'Essential Lounge Set', price: '₹2,899', img: '/legacy-hero/main%20pose.png', tag: "Editor's Pick", source: 'Amazon' },
  { name: 'Glow Ritual Serum', price: '₹1,899', img: '/hero/Bag.jpg', tag: 'Restocked', source: 'Nykaa' },
];

export default function LegacyLanding() {
  const router = useRouter();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(typeof window !== 'undefined' && window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return (
    <main className="legacy-landing-page bg-[#F9F8F6] text-[#1A1A1A]">
      <LegacyNavbar />

      <section className="legacy-hero-section">
        <div className="legacy-hero-copy">
          <div className="overline text-[#3A3A3A]/80">— India’s #1 Outfit Bundle Platform</div>
          <h1 className="legacy-hero-title">
            One look.
            <br />
            <span className="italic">Every product.</span>
            <br />
            All your favourite
            <br />
            <span className="legacy-hero-highlights">stores.</span>
          </h1>
          <p className="legacy-hero-description">
            We curate complete head-to-toe outfit bundles — dress, shoes, bag, jewellery and beauty — sourced from Nykaa, Flipkart, Myntra, Amazon and more. One cart. Total makeover.
          </p>
          <div className="legacy-hero-cta-group">
            <Link href="/" className="btn-editorial">
              Browse Bundles
            </Link>
            <Link href="/" className="editorial-link">
              How it works →
            </Link>
          </div>
          <div className="legacy-hero-badges-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', marginTop: '2rem' }}>
            {['Curated by stylists', 'Best price guaranteed'].map((item) => (
              <span key={item} className="legacy-hero-badge">
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="legacy-hero-collage-wrapper">
          <div
            className="legacy-hero-collage"
            style={{
              position: isMobile ? 'static' : 'relative',
              height: isMobile ? 'auto' : 680,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gridTemplateRows: 'auto auto',
              gap: isMobile ? '0.75rem' : '4px',
              overflow: 'visible',
            }}
          >
            {/* Skirt left */}
            <div
              className="img-zoom collage-skirt reveal-up"
              style={{
                ...(isMobile
                  ? {
                      gridColumn: '1',
                      gridRow: '1',
                      aspectRatio: '3/4',
                    }
                  : {
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '44%',
                      height: '52%',
                    }),
                overflow: 'hidden',
                boxShadow: 'none',
                animationDelay: '0.25s',
                backgroundColor: 'transparent',
              }}
            >
              <img
                src="/legacy-hero/skirt.jpg"
                alt="Skirt detail"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            {/* Main pose on right, fully visible */}
            <div
              className="img-zoom collage-main reveal-up"
              style={{
                ...(isMobile
                  ? {
                      gridColumn: '2',
                      gridRow: '1 / 3',
                    }
                  : {
                      position: 'absolute',
                      top: 0,
                      right: 0,
                      width: '58%',
                      height: '72%',
                      zIndex: 2,
                    }),
                overflow: 'hidden',
                boxShadow: 'none',
                animationDelay: '0.1s',
                backgroundColor: 'transparent',
              }}
            >
              <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
                <img
                  src="/legacy-hero/main%20pose.png"
                  alt="Complete outfit look"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center', display: 'block' }}
                />
                <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                  <div style={{ position: 'absolute', right: 12, bottom: 12, color: '#000000', fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: isMobile ? 16 : 28, fontWeight: 600, letterSpacing: '0.01em', pointerEvents: 'auto' }}>Under ₹3,000</div>
                </div>
              </div>
            </div>

            {/* Shoe bottom-left */}
            <div
              className="img-zoom collage-shoe reveal-up"
              style={{
                ...(isMobile
                  ? {
                      gridColumn: '1',
                      gridRow: '2',
                      aspectRatio: '1/1',
                    }
                  : {
                      position: 'absolute',
                      bottom: 0,
                      left: 180,
                      width: '44%',
                      height: '44%',
                      zIndex: 3,
                    }),
                overflow: 'hidden',
                boxShadow: 'none',
                animationDelay: '0.4s',
                backgroundColor: 'transparent',
              }}
            >
              <img
                src="/legacy-hero/shoe.jpg"
                alt="Shoes"
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
              />
            </div>

            {!isMobile && (
              <div
                className="img-zoom collage-bag reveal-up"
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: '34%',
                  height: '28%',
                  zIndex: 5,
                  overflow: 'hidden',
                  boxShadow: 'none',
                  animationDelay: '0.5s',
                  backgroundColor: 'transparent',
                }}
              >
                <img
                  src="/hero/Bag.jpg"
                  alt="Bag"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom center' }}
                />
              </div>
            )}

            <div
              className="legacy-bundle-card legacy-bundle-card-desktop reveal-up rounded-none"
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                width: 175,
                zIndex: 8,
                backgroundColor: '#F9F8F6',
                border: '1px solid rgba(26,26,26,0.12)',
                borderRadius: 0,
                padding: '0.75rem 1rem',
                boxShadow: '0 4px 16px rgba(0,0,0,0.07)',
                animationDelay: '0.6s',
              }}
            >
              <div className="legacy-bundle-card-block">
                <div className="overline" style={{ color: 'rgba(26,26,26,0.45)', marginBottom: 6, fontSize: 9 }}>LOOK 014</div>
                <div className="font-serif-display" style={{ fontSize: '1.05rem', color: '#1A1A1A', lineHeight: 1.2, marginBottom: 8 }}>
                  Espresso Black<br />City Chic
                </div>
                <div className="overline" style={{ fontSize: '0.55rem', color: '#7D93A4', letterSpacing: '0.18em' }}>
                  4 PIECES · 1 LOOK
                </div>
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(26,26,26,0.08)' }}>
                  {[
                    { item: 'Top', src: 'Myntra' },
                    { item: 'Mini Skirt Flared', src: 'Amazon' },
                    { item: 'Tote Handbag', src: 'Amazon' },
                    { item: 'Knee Length Boots', src: 'Ajio' },
                  ].map((r) => (
                    <div key={r.item} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontFamily: "'Manrope', sans-serif", marginBottom: 4 }}>
                      <span style={{ color: 'rgba(26,26,26,0.55)' }}>{r.item}</span>
                      <span style={{ color: '#7D93A4', fontWeight: 700 }}>{r.src}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => router.push('/bundle/92b07a9b-3dd2-42e8-b9d6-0047123e91c3')}
                  style={{
                    width: '100%',
                    marginTop: 12,
                    fontSize: '0.65rem',
                    padding: '0.55rem 0',
                    textTransform: 'uppercase',
                    backgroundColor: '#1A1A1A',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 0,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    cursor: 'pointer',
                    fontFamily: "'Manrope', sans-serif",
                  }}
                >
                  CHECKOUT NOW
                </button>
                <div style={{ marginTop: 10, fontSize: '0.8rem', color: '#7D93A4', fontStyle: 'italic', lineHeight: 1.4 }}>
                  For alternates checkout the shop
                </div>
              </div>
            </div>
          </div>

          {isMobile && (
            <div
              style={{
                width: '100%',
                minHeight: 220,
                overflow: 'hidden',
                marginTop: '0.5rem',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <img
                src="/hero/Bag.jpg"
                alt="Bag"
                style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'center' }}
              />
            </div>
          )}

          <div
            className="legacy-bundle-card legacy-bundle-card-mobile reveal-up rounded-none"
            style={{
              animationDelay: '0.6s',
              borderRadius: 0,
              backgroundColor: '#F9F8F6',
              border: '1px solid rgba(26,26,26,0.12)',
              padding: '0.75rem 1rem',
            }}
          >
            <div className="legacy-bundle-card-block">
              <div className="overline" style={{ color: 'rgba(26,26,26,0.45)', marginBottom: 6, fontSize: 9 }}>LOOK 014</div>
              <div className="font-serif-display" style={{ fontSize: '1.05rem', color: '#1A1A1A', lineHeight: 1.2, marginBottom: 8 }}>
                Espresso Black<br />City Chic
              </div>
              <div className="overline" style={{ fontSize: '0.55rem', color: '#7D93A4', letterSpacing: '0.18em' }}>
                4 PIECES · 1 LOOK
              </div>
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(26,26,26,0.08)' }}>
                {[
                  { item: 'Top', src: 'Myntra' },
                  { item: 'Mini Skirt Flared', src: 'Amazon' },
                  { item: 'Tote Handbag', src: 'Amazon' },
                  { item: 'Knee Length Boots', src: 'Ajio' },
                ].map((r) => (
                  <div key={r.item} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontFamily: "'Manrope', sans-serif", marginBottom: 4 }}>
                    <span style={{ color: 'rgba(26,26,26,0.55)' }}>{r.item}</span>
                    <span style={{ color: '#7D93A4', fontWeight: 700 }}>{r.src}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => router.push('/bundle/92b07a9b-3dd2-42e8-b9d6-0047123e91c3')}
                style={{
                  width: '100%',
                  marginTop: 12,
                  fontSize: '0.75rem',
                  padding: '0.9rem 0',
                  textTransform: 'uppercase',
                  backgroundColor: '#1A1A1A',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 0,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  cursor: 'pointer',
                  fontFamily: "'Manrope', sans-serif",
                }}
              >
                CHECKOUT NOW
              </button>
              <div style={{ marginTop: 10, fontSize: '0.8rem', color: '#7D93A4', fontStyle: 'italic', lineHeight: 1.4 }}>
                For alternates checkout the shop
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="legacy-platform-band">
        <div className="legacy-platform-row">
          <span className="overline uppercase tracking-[0.3em] text-white/70">Products sourced from</span>
          {['Nykaa', 'Myntra', 'Flipkart', 'Amazon', 'Ajio', 'Meesho'].map((platform) => (
            <span key={platform} className="legacy-platform-pill">
              {platform}
            </span>
          ))}
          <span className="legacy-platform-pill legacy-platform-pill-muted">& 12 more</span>
        </div>
      </section>

      <section className="legacy-how-it-works">
        <div className="legacy-section-header">
          <div className="overline text-[#6B6B6B]">— The JK Way</div>
          <h2 className="legacy-section-title">
            Your complete makeover,
            <br />
            <span className="italic">in three steps</span>.
          </h2>
        </div>
        <div className="legacy-three-grid">
          {[
            {
              number: '01',
              icon: '🛍️',
              title: 'Pick a Bundle',
              description: 'Browse our stylist-curated outfit bundles. Each one includes clothing, footwear, accessories and beauty — a full look from top to toe.',
            },
            {
              number: '02',
              icon: '✨',
              title: 'We Source Everything',
              description: "We pull the best-priced version of each product from Nykaa, Myntra, Flipkart, Amazon and more — so you don't have to tab-hop.",
            },
            {
              number: '03',
              icon: '📦',
              title: 'Complete Makeover Delivered',
              description: 'Every item arrives coordinated and ready to wear. Outfit done. Total styling, zero stress.',
            },
          ].map((item) => (
            <article key={item.number} className="legacy-feature-card">
              <div className="legacy-feature-badge">{item.icon}</div>
              <div className="legacy-feature-index">{item.number}</div>
              <h3 className="legacy-feature-title">{item.title}</h3>
              <p className="legacy-feature-copy">{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="legacy-featured-bundles bg-[#111111] text-white">
        <div className="legacy-section-header legacy-section-header-light">
          <div className="overline text-white/60">— Featured This Week</div>
          <h2 className="legacy-section-title text-white">
            Complete <span className="italic">outfit bundles</span>.
          </h2>
        </div>
        <div className="legacy-featured-grid">
          {featuredBundles.map((bundle) => (
            <BundleWallet
              key={bundle.bundleName}
              gender={bundle.gender}
              bundleName={bundle.bundleName}
              ctaLabel={bundle.ctaLabel}
              href={bundle.href || bundleHref(bundle.bundleName)}
              items={bundle.items}
            />
          ))}
        </div>
      </section>

      <section className="legacy-recommendations">
        <div className="legacy-section-header">
          <div className="overline text-[#6B6B6B]">— Trending Right Now</div>
          <h2 className="legacy-section-title">This week&apos;s <span className="italic">obsessions</span>.</h2>
        </div>
        <div className="legacy-product-grid">
          {recommendedProducts.map((product) => (
            <Link href="/" key={product.name} className="legacy-product-card">
              <div className="img-zoom legacy-product-image">
                <img src={product.img} alt={product.name} className="legacy-product-img" />
                <span className="legacy-product-tag">{product.tag}</span>
                <span className="legacy-product-source">via {product.source}</span>
              </div>
              <div className="legacy-product-meta">
                <div>
                  <div className="overline text-[#6B6B6B] text-[0.65rem]">{product.name}</div>
                </div>
                <span className="legacy-product-price">{product.price}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="legacy-secondary-ctas">
        <div className="legacy-cta-block legacy-cta-dark">
          <div>
            <div className="overline text-white/60">— For Designers & Brands</div>
            <h3 className="legacy-cta-title">List your <span className="italic">label</span> with us.</h3>
          </div>
          <p className="legacy-cta-copy">
            Get your products featured in curated bundles seen by 50,000+ shoppers. Zero listing fees. Fair revenue splits.
          </p>
          <Link href="/designer" className="btn-editorial-inverse">
            Apply as a Designer <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        </div>
        <div className="legacy-cta-block legacy-cta-light">
          <div>
            <div className="overline text-[#1A1A1A]/80">— For Creators & Stylists</div>
            <h3 className="legacy-cta-title">Earn by<br />
              <span className="italic">curating looks</span>.
            </h3>
          </div>
          <p className="legacy-cta-copy text-[#1A1A1A]/80">
            Build outfit bundles, share your affiliate link, and earn up to 12% on every sale. Open to all — influencers, stylists, and everyday fashion lovers.
          </p>
          <Link href="/affiliate" className="btn-editorial">
            Become an Affiliate <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
          <div className="legacy-cta-tag">%</div>
        </div>
      </section>

      <section className="legacy-editorial-quote">
        <div className="legacy-editorial-content">
          <div className="overline text-[#6B6B6B]">— The JK Philosophy</div>
          <blockquote className="legacy-quote">
            "You shouldn't need ten browser tabs to get dressed. The best outfit is the one that's already waiting for you —
            <span className="italic"> complete, curated, and just your size."</span>
          </blockquote>
          <div className="overline text-[#6B6B6B]">— Jaya K. · Founder & Creative Director, JK Affiliates</div>
        </div>
      </section>

      <LegacyFooter />
    </main>
  );
}
