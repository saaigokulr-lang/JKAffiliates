"use client";
import dynamic from 'next/dynamic';
import Lenis from 'lenis';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const MorphLanding = dynamic(() => import('./MorphLanding'), { ssr: false });

import BundleHookPage from '@/components/BundleHookPage';
import BundleSection from '@/components/BundleSection';
import HorizontalCollectionSection from '@/components/HorizontalCollectionSection';

type Gender = 'women' | 'men';

type HeroSlide = {
  id: string;
  title: string;
  desktopSrc: string;
  mobileSrc: string;
};

const heroSlides: HeroSlide[] = [
  {
    id: 'women',
    title: 'WOMEN',
    desktopSrc: '/landing/hero/women-desktop.svg',
    mobileSrc: '/landing/hero/women-mobile.svg',
  },
  {
    id: 'men',
    title: 'MEN',
    desktopSrc: '/landing/hero/men-desktop.svg',
    mobileSrc: '/landing/hero/men-mobile.svg',
  },
  {
    id: 'electronics',
    title: 'ELECTRONICS',
    desktopSrc: '/landing/hero/electronics-desktop.png',
    mobileSrc: '/landing/hero/electronics-mobile.png',
  },
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function easeOutCubic(value: number) {
  const inverse = 1 - value;
  return 1 - inverse * inverse * inverse;
}

type LandingSectionCard = {
  title: string;
  href: string;
};

export default function LandingExperience({
  initialGender = 'women',
  sectionCards = [],
}: {
  initialGender?: Gender;
  sectionCards?: LandingSectionCard[];
}) {
  const [activeGender, setActiveGender] = useState<Gender>(initialGender);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [pointer, setPointer] = useState({ x: 50, y: 50 });
  const [solidNav, setSolidNav] = useState(false);
  const [showStoreGif, setShowStoreGif] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const easedProgress = easeOutCubic(scrollProgress);
  const slideSpan = heroSlides.length - 1;
  const snappedSlideProgress = Math.round(easedProgress * slideSpan) / Math.max(slideSpan, 1);
  const heroTranslate = snappedSlideProgress * slideSpan * 100;
  const activeSlideIndex = clamp(Math.round(snappedSlideProgress * slideSpan), 0, heroSlides.length - 1);
  const activeWord = heroSlides[activeSlideIndex]?.title ?? 'WOMEN';
  const activeWordKey = `hero-${activeSlideIndex}`;

  useEffect(() => {
    const gifTimer = window.setTimeout(() => {
      setShowStoreGif(true);
    }, 1600);

    const lenis = new Lenis({
      smoothWheel: true,
      duration: 1.1,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.1,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    document.documentElement.classList.add('landing-scrollbar');
    document.body.classList.add('landing-scrollbar');

    const handleScroll = () => {
      const stage = stageRef.current;
      if (!stage) {
        return;
      }

      const rect = stage.getBoundingClientRect();
      const totalScrollable = Math.max(rect.height - window.innerHeight, 1);
      const progress = clamp(-rect.top / totalScrollable, 0, 1);
      setScrollProgress(progress);
      setSolidNav(progress > 0.08);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);

    return () => {
      window.clearTimeout(gifTimer);
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      document.documentElement.classList.remove('landing-scrollbar');
      document.body.classList.remove('landing-scrollbar');
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [activeGender]);

  const handleGenderChange = (gender: Gender) => {
    if (gender === activeGender) {
      return;
    }

    setActiveGender(gender);
    setScrollProgress(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen bg-[#f7f2eb] text-[#1d1726]">
      <div className={`fixed right-3 top-3 z-40 flex items-center gap-2 rounded-full px-2 py-2 transition-all duration-300 sm:right-5 sm:top-4 ${solidNav ? 'bg-[#f7f2eb]/88 border border-[#d9ccb9] shadow-[0_10px_24px_rgba(23,14,40,0.16)] backdrop-blur-md' : 'bg-[#2a1f4a]/18 border border-white/25 backdrop-blur-[6px]'}`}>
        <Link href="/login?next=/" className={`rounded-full px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.24em] transition sm:px-4 sm:py-2 ${solidNav ? 'border border-[#2a1f4a]/25 text-[#2a1f4a] hover:bg-[#efe8dd]' : 'border border-white/45 text-white hover:bg-white/10'}`}>
          Login
        </Link>
        <Link href="/" className="rounded-full bg-[#2a1f4a] px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.24em] text-white shadow-[0_8px_18px_rgba(42,31,74,0.28)] transition hover:bg-[#22193d] sm:px-4 sm:py-2">
          Shop
        </Link>
      </div>

      <section ref={stageRef} className="relative h-[280vh]">
        <div className="sticky top-0 h-screen overflow-hidden bg-[#c6ad8d]">
          <div
            className="absolute inset-0 z-20 flex will-change-transform"
            style={{ transform: `translate3d(-${heroTranslate}%, 0, 0)` }}
          >
            {heroSlides.map((slide, index) => {
              const distance = Math.abs(activeSlideIndex - index);
              const slideScale = 1 + Math.max(0, 1 - distance) * 0.002;

              return (
                <div key={slide.id} className="relative h-full w-screen shrink-0 overflow-hidden">
                  <picture>
                    <source media="(max-width: 768px)" srcSet={slide.mobileSrc} />
                    <img
                      src={slide.desktopSrc}
                      alt={slide.title}
                      className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300"
                      style={{ transform: `scale(${slideScale})` }}
                    />
                  </picture>
                </div>
              );
            })}
          </div>

          <div className="absolute inset-0 z-30 bg-[linear-gradient(180deg,rgba(246,242,251,0.12)_0%,rgba(246,242,251,0.05)_25%,rgba(40,16,67,0.18)_100%)]" />
          <div
            className="absolute inset-0 z-30 mix-blend-screen"
            style={{
              background: `radial-gradient(circle 180px at ${pointer.x}% ${pointer.y}%, rgba(255,255,255,0.28), transparent 60%)`,
            }}
          />

          <div
            className="absolute inset-0 z-30"
            onPointerMove={(event) => {
              const target = event.currentTarget.getBoundingClientRect();
              const x = ((event.clientX - target.left) / target.width) * 100;
              const y = ((event.clientY - target.top) / target.height) * 100;
              setPointer({ x, y });
            }}
          >
            <div className="absolute bottom-6 right-6 hidden max-w-[calc(100vw-2.5rem)] flex-col items-end px-2 text-right sm:flex sm:bottom-8 sm:right-10 lg:bottom-10 lg:right-12">
              <div className="max-w-[58vw] sm:max-w-[48vw] lg:max-w-[42vw]">
                <h1
                  key={activeWordKey}
                  className="animate-[landingWordRise_700ms_cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap font-serif leading-[0.84] text-[#f5ebff] will-change-transform will-change-opacity"
                  style={{
                    fontSize: 'clamp(1.65rem, 8.2vw, 5.1rem)',
                    letterSpacing: 'clamp(-0.09em, -0.38vw, -0.05em)',
                    opacity: 0.3 + easedProgress * 0.7,
                    filter: `blur(${Math.max(0, 0.7 - easedProgress * 0.7)}px)`,
                    transform: `translateY(${(1 - easedProgress) * 2}px) scale(${0.999 + easedProgress * 0.001})`,
                  }}
                >
                  {activeWord}
                </h1>
              </div>
            </div>

            <div className="absolute left-1/2 top-16 z-40 w-[min(94vw,44rem)] -translate-x-1/2 sm:left-4 sm:top-auto sm:bottom-2 sm:w-[min(96vw,42rem)] sm:translate-x-0 lg:bottom-3 lg:left-6">
              <p className="text-center sm:text-left whitespace-nowrap text-[0.68rem] uppercase tracking-[0.3em] text-[#f5ebff] [text-shadow:0_2px_8px_rgba(0,0,0,0.6),0_10px_24px_rgba(0,0,0,0.45)] sm:text-[0.84rem] animate-[landingHeroTaglinePop_900ms_cubic-bezier(0.16,1,0.3,1)_both,landingHeroTaglineFloat_7s_ease-in-out_1s_infinite]">
                Discover everything - from style to tech.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div
        aria-hidden="true"
        className="relative z-10 -mt-px h-[140px] w-full"
        style={{
          background:
            'linear-gradient(180deg, rgba(61,47,26,0.92) 0%, rgba(86,67,39,0.62) 28%, rgba(177,152,116,0.28) 62%, rgba(247,242,235,0.98) 86%, #f7f2eb 100%)',
        }}
      />

      <HorizontalCollectionSection />

      <BundleHookPage />

      <BundleSection />
      <section className="relative z-10 py-24 bg-[#f7f2eb] w-full">
        {/* Decorative GIFs background for Why Shop with Us */}
        <img src="/landing/3.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-8 left-8 md:top-12 md:left-16 -z-10 w-[340px] max-w-[44vw] opacity-90 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-12deg)'}} />
        <img src="/landing/4.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-8 right-8 md:top-16 md:right-24 -z-10 w-[340px] max-w-[44vw] opacity-80 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(8deg)'}} />
        <img src="/landing/chic.gif" alt="Decorative gif" className="pointer-events-none select-none absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 -z-10 hidden md:block w-[420px] max-w-[46vw] opacity-75" style={{objectFit: 'contain', transform: 'rotate(-4deg)'}} />
        <img src="/landing/5.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-8 left-8 md:bottom-16 md:left-20 -z-10 w-[340px] max-w-[44vw] opacity-85 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(16deg)'}} />
        <img src="/landing/6.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-8 right-8 md:bottom-20 md:right-16 -z-10 w-[340px] max-w-[44vw] opacity-90 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-7deg)'}} />
        <img src="/landing/4.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-24 left-1/2 -translate-x-1/2 md:top-20 md:left-1/2 -z-10 w-[280px] max-w-[36vw] opacity-65 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(4deg)'}} />
        <img src="/landing/7.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-24 left-1/3 md:bottom-24 md:left-1/3 -z-10 w-[260px] max-w-[34vw] opacity-60 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-16deg)'}} />
        <img src="/landing/8.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-20 right-1/3 md:top-16 md:right-1/3 -z-10 w-[260px] max-w-[34vw] opacity-65 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(18deg)'}} />
        <img src="/landing/10.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-1/3 left-12 md:top-1/3 md:left-16 -z-10 w-[240px] max-w-[32vw] opacity-55 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(10deg)'}} />
        <img src="/landing/11.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-20 right-1/4 md:bottom-24 md:right-1/4 -z-10 w-[260px] max-w-[33vw] opacity-60 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-24deg)'}} />
        <img src="/landing/7.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-1/2 left-0 -translate-y-1/2 md:top-1/3 md:left-8 -z-10 w-[340px] max-w-[44vw] opacity-70 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-22deg)'}} />
        <img src="/landing/8.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-1/2 right-0 translate-y-1/2 md:bottom-1/3 md:right-8 -z-10 w-[340px] max-w-[44vw] opacity-70 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(24deg)'}} />
        <img src="/landing/9.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-1/4 right-0 md:right-8 -z-10 w-[340px] max-w-[44vw] opacity-60 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-18deg)'}} />
        <img src="/landing/10.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-1/4 left-1/4 md:top-1/4 md:left-1/4 -z-10 w-[340px] max-w-[44vw] opacity-60 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(13deg)'}} />
        <img src="/landing/11.gif" alt="Decorative gif" className="pointer-events-none select-none absolute top-1/2 left-1/8 md:top-1/2 md:left-1/8 -translate-y-1/2 -z-10 w-[340px] max-w-[44vw] opacity-75 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-30deg)'}} />
        <img src="/landing/chic.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-8 left-1/4 md:bottom-20 md:left-1/4 -z-10 w-[320px] max-w-[40vw] opacity-80 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(11deg)'}} />
        <img src="/landing/12.gif" alt="Decorative gif" className="pointer-events-none select-none absolute bottom-8 right-1/4 md:bottom-20 md:right-1/4 -z-10 w-[320px] max-w-[40vw] opacity-80 hidden md:block" style={{objectFit: 'contain', transform: 'rotate(-9deg)'}} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-16 gap-8">
            <div className="flex-1 text-center md:text-left">
              <h2 className="text-4xl md:text-5xl font-serif text-[#2a1f4a] mb-4">
                Why Shop with Us?
              </h2>
              <p className="max-w-2xl mx-auto md:mx-0 text-lg text-[#2f2a31]">
                We've done the hard work so you can simply enjoy the best style.
              </p>
            </div>
            {/* Morph Animation Placeholder */}
            <div className="flex-1 flex justify-center md:justify-end items-center">
              <div className="w-[320px] max-w-full h-auto aspect-square">
                <MorphLanding />
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              {
                title: "Curated Quality",
                icon: "✨",
                description: "Every product is hand-picked to ensure it meets our high standards of quality and style."
              },
              {
                title: "Top Brands & Deals",
                icon: "💎",
                description: "Discover the best items across multiple categories, all linked directly to the most trusted sellers."
              },
              {
                title: "Secure Shopping",
                icon: "🛡️",
                description: "Complete your purchases securely through Amazon, enjoying their reliable shipping and returns."
              }
            ].map((feature, i) => (
              <div
                key={i}
                className="group relative overflow-hidden rounded-2xl border border-white/60 bg-white/35 p-8 shadow-[0_16px_36px_rgba(42,31,74,0.12),inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-1px_0_rgba(200,177,142,0.35)] backdrop-blur-xl flex flex-col items-center text-center"
              >
                <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(132deg,rgba(255,255,255,0.46)_0%,rgba(255,255,255,0.18)_32%,rgba(244,230,207,0.15)_62%,rgba(255,255,255,0.38)_100%)]" />
                <span className="pointer-events-none absolute inset-[1px] rounded-[14px] border border-white/35" />
                <span className="pointer-events-none absolute -left-1/3 top-[-30%] h-[160%] w-[45%] opacity-45 blur-xl bg-[linear-gradient(102deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.55)_48%,rgba(255,255,255,0)_100%)] transition-transform duration-700 group-hover:translate-x-[130%]" />

                <div
                  className="relative z-10 mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-white/70 bg-[radial-gradient(circle_at_28%_26%,rgba(255,255,255,0.95)_0%,rgba(239,229,216,0.9)_55%,rgba(216,193,160,0.78)_100%)] text-2xl shadow-[0_10px_24px_rgba(42,31,74,0.18),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(147,102,184,0.18)]"
                  style={{
                    animation: `featureFloat 3.1s ease-in-out ${i * 0.32}s infinite`,
                  }}
                >
                  <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.42)_0%,rgba(255,255,255,0)_68%)] animate-[featurePulse_2.2s_ease-in-out_infinite]" />
                  <span className="relative z-10">{feature.icon}</span>
                </div>

                <h3 className="relative z-10 text-2xl text-[#2a1f4a] mb-3" style={{ fontFamily: 'var(--font-cormorant-garamond), "Cormorant Garamond", serif', fontWeight: 300, letterSpacing: '0.01em' }}>{feature.title}</h3>
                <p className="relative z-10 leading-relaxed text-[#2f2a31]">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-24 w-full bg-[#f7f2eb]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl md:text-6xl font-serif text-[#2a1f4a] mb-6">
            Ready to Elevate Your Style?
          </h2>
          <p className="text-xl text-[#2f2a31] mb-6 max-w-2xl mx-auto">
            Explore our full collection and find your next favorite piece today.
          </p>
          <div className="mx-auto mb-8 w-full max-w-[1040px] overflow-hidden leading-[0]">
            {showStoreGif ? (
              <img
                src="/landing/visit-our-store.gif?autoplay=1&loop=0"
                alt="Visit our store"
                className="mx-auto block w-full scale-[1.28]"
                style={{ clipPath: 'inset(27% 0 27% 0)' }}
              />
            ) : (
              <img
                src="/landing/visit-our-store.gif"
                alt="Visit our store"
                className="mx-auto block w-full scale-[1.28] opacity-0"
                style={{ clipPath: 'inset(27% 0 27% 0)' }}
              />
            )}
          </div>
          <a href="/" className="inline-block bg-[#2a1f4a] text-[#f7f2eb] px-8 py-4 rounded-full text-lg font-medium hover:bg-[#22193d] transition-colors shadow-lg animate-[featurePulse_1.1s_ease-in-out_infinite]">
            Shop
          </a>
        </div>
      </section>

      <footer className="relative overflow-hidden bg-[#2a1f4a] text-[#f6edf2] text-sm">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.05),transparent_30%)]" />
        <div className="footer-particle footer-particle--medium absolute -right-10 top-14" style={{ animation: 'floatOrganic 12s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--small absolute left-6 top-16" style={{ animation: 'floatOrganic 9s ease-in-out infinite alternate' }} />
        <div className="footer-particle footer-particle--small absolute right-16 bottom-10" style={{ animation: 'floatOrganic 11s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--tiny absolute left-1/2 bottom-8" style={{ animation: 'floatOrganic 8s ease-in-out infinite alternate' }} />
        <div className="footer-particle footer-particle--micro absolute left-24 bottom-20" style={{ animation: 'floatOrganic 7s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--micro absolute right-10 top-24" style={{ animation: 'floatOrganic 8.2s ease-in-out infinite alternate' }} />
        <div className="footer-particle footer-particle--mini absolute left-10 bottom-16" style={{ animation: 'floatOrganic 6.8s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--mini absolute right-20 top-28" style={{ animation: 'floatOrganic 8.5s ease-in-out infinite alternate' }} />
        <div className="footer-particle footer-particle--tiny absolute left-2/3 top-20" style={{ animation: 'floatOrganic 9.2s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--micro absolute right-6 bottom-24" style={{ animation: 'floatOrganic 7.5s ease-in-out infinite alternate' }} />
        <div className="footer-particle footer-particle--mini absolute right-24 top-24" style={{ animation: 'floatOrganic 6.8s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--mini absolute left-20 bottom-10" style={{ animation: 'floatOrganic 7.7s ease-in-out infinite alternate' }} />
        <div className="footer-particle footer-particle--tiny absolute left-1/3 top-6" style={{ animation: 'floatOrganic 8.3s ease-in-out infinite alternate-reverse' }} />
        <div className="footer-particle footer-particle--tiny absolute right-14 bottom-14" style={{ animation: 'floatOrganic 9.1s ease-in-out infinite alternate' }} />
        <div className="mx-auto relative max-w-7xl px-6 py-8 lg:px-8">
          <div className="grid gap-8 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <img
                  src="/landing/logo-white-bg.png"
                  alt="JK Affiliate Store"
                  className="h-10 w-auto rounded-md bg-white/10 p-1"
                />
                <span className="font-semibold text-base">JK Affiliate Store</span>
              </div>
              <p className="max-w-xs leading-6 text-white" style={{ color: '#ffffff' }}>
                Your one-stop destination for curated fashion deals. Handpicked from top brands, delivered to your door.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-3 text-white">Quick Links</h4>
              <ul className="space-y-2 text-[#cebed4]">
                <li><a href="/" className="hover:text-white transition-colors">All Products</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Dresses</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Bags</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Footwear</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Accessories</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-3 text-white">Categories</h4>
              <ul className="space-y-2 text-[#cebed4]">
                <li><a href="/" className="hover:text-white transition-colors">Facial Care</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Home Appliances</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Hot Deals</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Limited Time</a></li>
                <li><a href="/" className="hover:text-white transition-colors">New Arrivals</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-3 text-white">Support</h4>
              <ul className="space-y-2 text-[#cebed4]">
                <li><a href="/" className="hover:text-white transition-colors">About Us</a></li>
                <li><a href="/" className="hover:text-white transition-colors">Contact</a></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>

    </main>
  );
}
