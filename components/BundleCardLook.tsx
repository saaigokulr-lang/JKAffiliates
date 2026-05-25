"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Full accessory data so we can swap the displayed name + price as each
// card rotates forward in the stack. `thumbUrl` is the only required field;
// the rest fall back to the bundle's own values when missing.
export type BundleAccessory = {
  thumbUrl: string;
  name?: string | null;
  category?: string | null;
  price?: number | null;
  discount_price?: number | null;
};

export type BundleCardLookProps = {
  id: string;
  name: string;
  category?: string | null;
  price: number | null;
  discount_price: number | null;
  coverUrl: string | null;
  coverIsVideo?: boolean;
  description?: string | null;
  badge?: string | null;
  /** Preferred: full accessory data so footer details cycle with the cards. */
  accessories?: BundleAccessory[];
  /** Back-compat: if only URLs are supplied, the footer still cycles but
   *  shows the bundle's own price/name for every accessory. */
  accessoryThumbs?: string[];
  eyebrow?: string;
  itemCount?: number;
  ctaLabel?: string;
  href?: string;
  compact?: boolean;
  overlay?: React.ReactNode;
};

const IMAGE_HOLD_MS = 5000;
const ACC_HOLD_MS = 3500;

export default function BundleCardLook({
  id,
  name,
  category,
  price,
  discount_price,
  coverUrl,
  coverIsVideo,
  description,
  badge,
  accessories,
  accessoryThumbs = [],
  eyebrow,
  itemCount,
  ctaLabel = "Get the look",
  href,
  compact = false,
  overlay,
}: BundleCardLookProps) {
  const link = href || `/bundle/${id}`;
  const isVideo = coverIsVideo || (coverUrl ? /\.(mp4|webm|ogg)$/i.test(coverUrl) : false);

  // Normalize accessory inputs into a single shape. If full `accessories`
  // objects are passed, use them; otherwise build minimal entries from the
  // legacy `accessoryThumbs` URL array so the stack still renders.
  const normalizedAccessories: BundleAccessory[] = (accessories && accessories.length
    ? accessories
    : (accessoryThumbs || []).filter(Boolean).map((u) => ({ thumbUrl: u }))
  ).slice(0, 3);
  const thumbs = normalizedAccessories.map((a) => a.thumbUrl);

  const totalCards = 1 + thumbs.length;
  const [frontIdx, setFrontIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (reduceMotion || paused || totalCards <= 1) return;
    const isCoverVideoAtFront = frontIdx === 0 && isVideo;
    if (isCoverVideoAtFront) return;
    const duration = frontIdx === 0 ? IMAGE_HOLD_MS : ACC_HOLD_MS;
    const t = window.setTimeout(() => {
      setFrontIdx((i) => (i + 1) % totalCards);
    }, duration);
    return () => window.clearTimeout(t);
  }, [frontIdx, paused, reduceMotion, totalCards, isVideo]);

  useEffect(() => {
    if (frontIdx !== 0 || !isVideo || !videoRef.current) return;
    try {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    } catch {}
  }, [frontIdx, isVideo]);

  const triggerAdvance = () => {
    if (totalCards <= 1) return;
    setFrontIdx((i) => (i + 1) % totalCards);
  };

  const relativeOrder = (cardIdx: number) =>
    (cardIdx - frontIdx + totalCards) % totalCards;

  // What name/category/price do we show right now? Depends on which card is
  // at the front. Cover (frontIdx 0) → bundle's own values. Accessory N →
  // that accessory's values (falling back to bundle values if missing).
  const activeAcc = frontIdx > 0 ? normalizedAccessories[frontIdx - 1] : null;
  const activeName = activeAcc?.name?.trim() || (activeAcc ? `Bundle item ${frontIdx + 1}` : name);
  const activeCategory = activeAcc?.category ?? category;
  const activePrice = activeAcc ? (activeAcc.price ?? null) : price;
  const activeDiscount = activeAcc ? (activeAcc.discount_price ?? null) : discount_price;
  const activeIsCover = frontIdx === 0;
  const labelEyebrow = activeIsCover
    ? (eyebrow || `${category || "Style"} bundle`).toUpperCase()
    : `Item ${frontIdx + 1} of ${totalCards} · ${(activeCategory || "Detail").toString()}`.toUpperCase();
  const saving =
    activePrice != null && activeDiscount != null && activePrice > activeDiscount
      ? Math.round(((activePrice - activeDiscount) / activePrice) * 100)
      : null;

  const stackStyle = (order: number, total: number): React.CSSProperties => {
    if (total <= 1) {
      return { transform: "none", zIndex: 10, opacity: 1 };
    }
    const rotateDir = order % 2 === 0 ? -1 : 1;
    const yShift = -order * 14;
    const scale = Math.max(0.74, 1 - order * 0.07);
    const rotate = order === 0 ? 0 : rotateDir * (2 + order * 0.5);
    const opacity = Math.max(0.55, 1 - order * 0.15);
    return {
      transform: `translate3d(0, ${yShift}px, 0) scale(${scale}) rotate(${rotate}deg)`,
      zIndex: 100 - order,
      opacity,
      pointerEvents: order === 0 ? "auto" : "none",
    };
  };

  return (
    <Link
      href={link}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={(e) => {
        if (e.pointerType === "touch") {
          triggerAdvance();
        }
      }}
      className={`jk-bundle-look${compact ? " jk-compact" : ""}`}
      style={{
        display: "block",
        textDecoration: "none",
        color: "var(--cream)",
        background: "var(--ink)",
        position: "relative",
        overflow: "visible",
        padding: compact ? "16px 14px 18px" : "20px 18px 22px",
        transition: "transform 0.3s",
      }}
    >
      <style jsx>{`
        .jk-bundle-look { will-change: transform; }
        .jk-bundle-look:hover { transform: translateY(-3px); }
        :global(.jk-bl-stack) {
          perspective: 900px;
          transform-style: preserve-3d;
        }
        :global(.jk-bl-card) {
          transition:
            transform 0.7s cubic-bezier(0.22, 1, 0.36, 1),
            opacity 0.5s ease;
          transform-origin: 50% 70%;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          :global(.jk-bl-card) { transition: none !important; }
          .jk-bundle-look:hover { transform: none; }
        }
        .jk-bundle-look.jk-compact :global(h3) { font-size: 16px; }
        :global(.jk-bl-dots) {
          display: flex;
          gap: 6px;
          justify-content: center;
          margin: 4px 0 12px;
        }
        :global(.jk-bl-dot) {
          width: 5px; height: 5px; border-radius: 50%;
          background: rgba(248,246,242,0.25);
          transition: background 0.3s, transform 0.3s;
        }
        :global(.jk-bl-dot.active) {
          background: var(--cream);
          transform: scale(1.4);
        }
      `}</style>

      {overlay ? (
        <div style={{ position: "absolute", top: 10, right: 10, zIndex: 200 }}>
          {overlay}
        </div>
      ) : null}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: compact ? 10 : 14 }}>
        <span style={{ fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(248,246,242,0.55)", fontFamily: "var(--sans)" }}>
          {labelEyebrow}
        </span>
        {itemCount && itemCount > 1 ? (
          <span style={{ fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", padding: "3px 8px", border: "1px solid rgba(248,246,242,0.25)", color: "rgba(248,246,242,0.7)" }}>
            {itemCount} items
          </span>
        ) : null}
      </div>

      <div className="jk-bl-stack" style={{ position: "relative", aspectRatio: "4/5", marginBottom: compact ? 10 : 14 }}>
        <div
          className="jk-bl-card"
          style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
            background: "var(--mist)",
            boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
            border: "2px solid var(--cream)",
            ...stackStyle(relativeOrder(0), totalCards),
          }}
        >
          {coverUrl ? (
            isVideo ? (
              <video
                ref={videoRef}
                src={coverUrl}
                muted
                playsInline
                autoPlay
                onEnded={() => {
                  if (frontIdx === 0 && !paused && !reduceMotion && totalCards > 1) {
                    setFrontIdx(1);
                  }
                }}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            ) : (
              <img src={coverUrl} alt={name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            )
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ color: "var(--ink)", fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase" }}>No image</span>
            </div>
          )}
          {badge ? (
            <span style={{ position: "absolute", top: 10, left: 10, background: "var(--cream)", color: "var(--ink)", fontSize: 8, padding: "3px 8px", letterSpacing: "0.18em", textTransform: "uppercase", fontFamily: "var(--sans)" }}>
              {badge}
            </span>
          ) : null}
        </div>

        {thumbs.map((src, i) => {
          const cardIdx = i + 1;
          return (
            <div
              key={`${src}-${i}`}
              className="jk-bl-card"
              style={{
                position: "absolute",
                inset: 0,
                overflow: "hidden",
                background: "var(--mist)",
                boxShadow: "0 24px 50px rgba(0,0,0,0.45)",
                border: "2px solid var(--cream)",
                ...stackStyle(relativeOrder(cardIdx), totalCards),
              }}
            >
              <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <span style={{
                position: "absolute",
                bottom: 10,
                left: 10,
                background: "rgba(13,13,11,0.78)",
                color: "var(--cream)",
                fontSize: 8,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                padding: "3px 8px",
                fontFamily: "var(--sans)",
              }}>
                Item {cardIdx + 1} of {totalCards}
              </span>
            </div>
          );
        })}
      </div>

      {totalCards > 1 ? (
        <div className="jk-bl-dots" aria-hidden>
          {Array.from({ length: totalCards }).map((_, i) => (
            <span key={i} className={`jk-bl-dot${i === frontIdx ? " active" : ""}`} />
          ))}
        </div>
      ) : null}

      {/* Footer details — name + price update as the active card rotates,
          so when the shoe is forward, the shoe's name and price show here. */}
      <h3
        key={`name-${frontIdx}`}
        className="jk-bl-active-name"
        style={{ fontFamily: "var(--serif)", fontSize: compact ? 16 : 20, fontStyle: "italic", lineHeight: 1.18, margin: "0 0 6px", color: "var(--cream)" }}
      >
        {activeName}
      </h3>
      {description && !compact && activeIsCover ? (
        <p style={{ fontFamily: "var(--sans)", fontSize: 10, color: "rgba(248,246,242,0.55)", margin: "0 0 10px", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {description}
        </p>
      ) : null}
      <div key={`price-${frontIdx}`} className="jk-bl-active-price" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div>
          {activeDiscount != null ? (
            <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: compact ? 16 : 18, color: "var(--cream)" }}>
              {"₹"}{activeDiscount.toLocaleString()}
            </span>
          ) : null}
          {activePrice != null && activeDiscount != null && activeDiscount !== activePrice ? (
            <span style={{ fontSize: 11, marginLeft: 8, color: "rgba(248,246,242,0.5)", textDecoration: "line-through" }}>
              {"₹"}{activePrice.toLocaleString()}
            </span>
          ) : null}
          {activeDiscount == null && activePrice != null ? (
            <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: compact ? 16 : 18, color: "var(--cream)" }}>
              {"₹"}{activePrice.toLocaleString()}
            </span>
          ) : null}
          {activeDiscount == null && activePrice == null ? (
            <span style={{ fontFamily: "var(--sans)", fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: "rgba(248,246,242,0.55)" }}>
              Part of bundle
            </span>
          ) : null}
          {saving ? (
            <span style={{ display: "inline-block", marginLeft: 10, fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", padding: "2px 8px", background: "rgba(248,246,242,0.12)", color: "var(--cream)" }}>
              Save {saving}%
            </span>
          ) : null}
        </div>
        {!compact ? (
          <span style={{
            fontSize: 9,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            padding: "8px 14px",
            background: "var(--cream)",
            color: "var(--ink)",
            fontFamily: "var(--sans)",
          }}>
            {ctaLabel} {"→"}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
