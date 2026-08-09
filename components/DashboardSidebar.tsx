"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Section = { id: string; label: string; eyebrow?: string; icon: React.ReactNode };

// Tiny line-icon helpers
const Icon = {
  bundles: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7l9-4 9 4-9 4-9-4z" />
      <path d="M3 12l9 4 9-4" />
      <path d="M3 17l9 4 9-4" />
    </svg>
  ),
  items: (
    // Garment on a hanger — distinct from the stacked-layers bundles icon.
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 7a2 2 0 1 1 2-2" />
      <path d="M12 7v1.2" />
      <path d="M3.5 18 12 9l8.5 9" />
      <path d="M3.5 18h17v2h-17z" />
    </svg>
  ),
  music: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  ),
  cover: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <circle cx="9" cy="9" r="1.6" />
      <path d="m21 15-5-5L5 21" />
    </svg>
  ),
  orders: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1z" />
      <path d="M5 5h14v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5z" />
      <path d="M9 11h6M9 15h6" />
    </svg>
  ),
  account: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
    </svg>
  ),
  store: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 9 5 4h14l2 5" />
      <path d="M4 9v11h16V9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
};

const SECTIONS: Section[] = [
  { id: "bundles", label: "Bundles & looks",        eyebrow: "01", icon: Icon.bundles },
  { id: "items",   label: "Individual items",       eyebrow: "02", icon: Icon.items },
  { id: "music",   label: "Storefront music",       eyebrow: "03", icon: Icon.music },
  { id: "cover",   label: "Store branding & cover", eyebrow: "04", icon: Icon.cover },
  { id: "orders",  label: "Orders",                 eyebrow: "05", icon: Icon.orders },
  { id: "account", label: "Account & security",     eyebrow: "06", icon: Icon.account },
];

/**
 * Adaptive dashboard rail.
 *  - Desktop (≥1241px): full 220px sidebar with labels + CTAs.
 *  - Small viewports: collapses to a thin 52px icon rail on the left edge.
 *    Each icon is a tappable tab; the active one highlights. Tooltips
 *    show the label on hover.
 *
 * Supports a controlled mode (active + onSelect) used by the tabbed
 * dashboard, and falls back to scrollspy if uncontrolled.
 */
export default function DashboardSidebar({
  role,
  brandName,
  storefrontHref,
  active: activeProp,
  onSelect,
  onAddBundle,
}: {
  role: "designer" | "affiliate";
  brandName?: string | null;
  storefrontHref?: string;
  active?: string;
  onSelect?: (id: string) => void;
  /**
   * Opens the add-bundle form. Without it the CTA can only navigate to the
   * bundles section, which reads as a dead button when you are already there.
   */
  onAddBundle?: () => void;
}) {
  const [internalActive, setInternalActive] = useState<string>(SECTIONS[0].id);
  const isControlled = typeof activeProp === "string" && typeof onSelect === "function";
  const active = isControlled ? activeProp! : internalActive;

  useEffect(() => {
    if (isControlled) return;
    const handler = () => {
      let best = SECTIONS[0].id;
      let bestDistance = Infinity;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const d = Math.abs(rect.top - 120);
        if (rect.top < window.innerHeight * 0.6 && d < bestDistance) {
          bestDistance = d;
          best = s.id;
        }
      }
      setInternalActive(best);
    };
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, [isControlled]);

  const handleClick = (id: string) => {
    if (isControlled) {
      onSelect!(id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const el = document.getElementById(id);
      if (el) {
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 24, behavior: "smooth" });
        setInternalActive(id);
      }
    }
  };

  /** Opens the form when the host wired it up; otherwise just navigates. */
  const handleAddBundle = () => {
    if (onAddBundle) onAddBundle();
    else handleClick("bundles");
  };

  return (
    <>
      <aside className="jk-sidebar">
        <style jsx>{`
          .jk-sidebar {
            position: sticky;
            top: 24px;
            align-self: start;
            padding: 20px 18px;
            background: var(--cream);
            border: 1px solid var(--mist);
            display: flex;
            flex-direction: column;
            gap: 20px;
            min-width: 220px;
            height: fit-content;
            max-height: calc(100vh - 48px);
            overflow-y: auto;
          }
          .jk-sb-brand {
            font-family: var(--serif);
            font-style: italic;
            font-size: 22px;
            line-height: 1.1;
            color: var(--ink);
            padding-bottom: 14px;
            border-bottom: 1px solid var(--mist);
          }
          .jk-sb-role {
            font-size: 10px;
            letter-spacing: 0.22em;
            text-transform: uppercase;
            color: var(--stone);
            margin-top: 6px;
            font-family: var(--sans);
          }
          .jk-sb-eyebrow {
            font-size: 9px;
            letter-spacing: 0.2em;
            text-transform: uppercase;
            color: var(--stone);
            margin-bottom: 8px;
          }
          .jk-sb-nav { display: flex; flex-direction: column; gap: 2px; }
          .jk-sb-link {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 10px;
            font-size: 12px;
            font-family: var(--sans);
            color: var(--stone);
            text-decoration: none;
            letter-spacing: 0.04em;
            border-left: 2px solid transparent;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
            cursor: pointer;
            background: none;
            width: 100%;
            text-align: left;
          }
          .jk-sb-link:hover { background: var(--parchment); color: var(--ink); }
          .jk-sb-link.active {
            background: var(--parchment);
            color: var(--ink);
            border-left-color: var(--ink);
            font-weight: 500;
          }
          .jk-sb-link-num {
            font-size: 9px;
            letter-spacing: 0.18em;
            color: var(--stone);
            min-width: 18px;
          }
          .jk-sb-link.active .jk-sb-link-num { color: var(--ink); }
          .jk-sb-icon {
            display: inline-flex; align-items: center; justify-content: center;
            width: 18px; height: 18px; color: var(--stone);
          }
          .jk-sb-link.active .jk-sb-icon { color: var(--ink); }
          .jk-sb-cta {
            display: inline-flex; align-items: center; justify-content: center;
            padding: 10px 14px;
            background: var(--ink); color: var(--cream);
            font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase;
            text-decoration: none; font-family: var(--sans);
          }
          .jk-sb-cta-ghost {
            display: inline-flex; align-items: center; justify-content: center;
            padding: 9px 14px;
            background: transparent; color: var(--ink);
            border: 1px solid var(--ink);
            font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase;
            text-decoration: none; font-family: var(--sans);
            cursor: pointer;
          }

          @media (max-width: 1240px) {
            .jk-sidebar { display: none; }
          }
        `}</style>

        <div className="jk-sb-brand">
          {brandName || "Your dashboard"}
          <div className="jk-sb-role">
            {role === "designer" ? "Designer" : "Stylist"} dashboard
          </div>
        </div>

        <div>
          <div className="jk-sb-eyebrow">Jump to</div>
          <nav className="jk-sb-nav">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`jk-sb-link${active === s.id ? " active" : ""}`}
                onClick={(e) => { e.preventDefault(); handleClick(s.id); }}
              >
                <span className="jk-sb-link-num">{s.eyebrow}</span>
                <span className="jk-sb-icon">{s.icon}</span>
                <span>{s.label}</span>
              </a>
            ))}
          </nav>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto", paddingTop: 14, borderTop: "1px solid var(--mist)" }}>
          {storefrontHref && (
            <Link href={storefrontHref} className="jk-sb-cta" prefetch={false}>
              View public store →
            </Link>
          )}
          <button type="button" className="jk-sb-cta-ghost" onClick={handleAddBundle}>
            + Add bundle
          </button>
        </div>
      </aside>

      {/* ============ Slim icon rail (mobile / small viewports) ============ */}
      <div className="jk-sb-mini" role="navigation" aria-label="Dashboard sections">
        <style jsx>{`
          .jk-sb-mini { display: none; }
          @media (max-width: 1240px) {
            .jk-sb-mini {
              display: flex;
              flex-direction: column;
              align-items: center;
              position: fixed;
              top: 64px;
              left: 0;
              bottom: 0;
              width: 72px;
              padding: 16px 0 20px;
              background: var(--cream);
              border-right: 1px solid var(--mist);
              z-index: 90;
              gap: 8px;
              overflow-y: auto;
            }
          }
          .jk-sb-mini-brand {
            font-family: var(--serif);
            font-style: italic;
            font-size: 18px;
            color: var(--ink);
            padding: 6px 0 14px;
            border-bottom: 1px solid var(--mist);
            width: 44px;
            text-align: center;
            margin-bottom: 6px;
          }
          .jk-sb-mini-btn {
            position: relative;
            width: 60px;
            min-height: 54px;
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
            background: transparent;
            border: 1px solid transparent;
            border-left: 2px solid transparent;
            color: var(--stone);
            cursor: pointer;
            padding: 6px 2px;
            transition: background 0.15s, color 0.15s, border-color 0.15s;
          }
          .jk-sb-mini-btn:hover { background: var(--parchment); color: var(--ink); }
          .jk-sb-mini-btn.active {
            background: var(--parchment);
            color: var(--ink);
            border-left-color: var(--ink);
          }
          /* Always-visible micro label under each icon — discoverable on touch */
          .jk-mini-label {
            font-family: var(--sans);
            font-size: 8px;
            letter-spacing: 0.1em;
            text-transform: uppercase;
            color: inherit;
            text-align: center;
            line-height: 1.15;
            max-width: 56px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .jk-tip {
            position: absolute;
            left: 100%;
            top: 50%;
            transform: translate(10px, -50%);
            background: var(--ink);
            color: var(--cream);
            font-family: var(--sans);
            font-size: 10px;
            letter-spacing: 0.14em;
            text-transform: uppercase;
            padding: 6px 10px;
            white-space: nowrap;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.15s;
            z-index: 110;
          }
          .jk-sb-mini-btn:hover .jk-tip,
          .jk-sb-mini-btn:focus-visible .jk-tip,
          .jk-sb-mini-btn:active .jk-tip { opacity: 1; }
          .jk-sb-mini-spacer { flex: 1; min-height: 14px; }
          .jk-sb-mini-cta {
            width: 60px;
            min-height: 54px;
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
            background: var(--ink); color: var(--cream);
            text-decoration: none;
            position: relative;
            padding: 6px 2px;
          }
          .jk-sb-mini-cta-ghost {
            width: 60px;
            min-height: 54px;
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
            background: transparent; color: var(--ink);
            border: 1px solid var(--ink);
            text-decoration: none; cursor: pointer;
            position: relative;
            padding: 6px 2px;
          }
          .jk-sb-mini-cta:hover .jk-tip,
          .jk-sb-mini-cta-ghost:hover .jk-tip,
          .jk-sb-mini-cta:active .jk-tip,
          .jk-sb-mini-cta-ghost:active .jk-tip { opacity: 1; }
        `}</style>

        <div className="jk-sb-mini-brand" title={brandName || "Dashboard"}>
          {(brandName || "Y").trim().charAt(0).toUpperCase()}
        </div>

        {SECTIONS.map((s) => {
          // Short label keeps the rail compact while still being readable
          const short =
            s.id === "bundles" ? "Bundles" :
            s.id === "items"   ? "Items"   :
            s.id === "music"   ? "Music"   :
            s.id === "cover"   ? "Cover"   :
            s.id === "orders"  ? "Orders"  :
            s.id === "account" ? "Account" : s.label;
          return (
            <button
              key={s.id}
              type="button"
              className={`jk-sb-mini-btn${active === s.id ? " active" : ""}`}
              onClick={() => handleClick(s.id)}
              aria-label={s.label}
              aria-current={active === s.id ? "page" : undefined}
            >
              {s.icon}
              <span className="jk-mini-label">{short}</span>
              <span className="jk-tip">{s.label}</span>
            </button>
          );
        })}

        <div className="jk-sb-mini-spacer" />

        {storefrontHref && (
          <Link href={storefrontHref} className="jk-sb-mini-cta" prefetch={false} aria-label="View public store">
            {Icon.store}
            <span className="jk-mini-label">My store</span>
            <span className="jk-tip">View public store</span>
          </Link>
        )}
        <button
          type="button"
          className="jk-sb-mini-cta-ghost"
          onClick={handleAddBundle}
          aria-label="Add bundle"
        >
          {Icon.plus}
          <span className="jk-mini-label">Add</span>
          <span className="jk-tip">Add bundle</span>
        </button>
      </div>
    </>
  );
}
