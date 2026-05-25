"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag, User, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const navLinks = [
  { href: "/", label: "Shop" },
  { href: "/designer", label: "Designers" },
  { href: "/affiliate", label: "Affiliates" },
];

export default function LegacyNavbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className="legacy-navbar"
        style={{
          backgroundColor: scrolled ? "rgba(249,248,246,0.95)" : "#F9F8F6",
          backdropFilter: scrolled ? "blur(12px)" : "none",
          borderBottom: "1px solid rgba(26,26,26,0.08)",
        }}
      >
        <div className="legacy-navbar-inner">
          <Link href="/legacy" className="legacy-logo-link">
            <div className="legacy-footer-brand legacy-logo-text">
              JK <span className="italic">Affiliates</span>
            </div>
          </Link>

          <nav className="legacy-desktop-nav">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="editorial-link overline"
                style={{ color: pathname === link.href ? "#1A1A1A" : "rgba(26,26,26,0.6)" }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="legacy-navbar-actions">
            <Link href="/login" className="legacy-icon-link">
              <User size={18} strokeWidth={1.5} />
            </Link>
            <Link href="/" className="legacy-icon-link legacy-cart-link">
              <ShoppingBag size={18} strokeWidth={1.5} />
              <span className="legacy-cart-badge">0</span>
            </Link>
            <button
              type="button"
              className="legacy-mobile-menu-btn"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="legacy-mobile-drawer">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="legacy-mobile-drawer-link"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link href="/login" className="legacy-mobile-drawer-link" onClick={() => setMenuOpen(false)}>
            Login
          </Link>
        </div>
      )}
    </>
  );
}
