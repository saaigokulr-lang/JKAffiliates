import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const shopLinks = ["New In", "Dresses", "Footwear", "Menswear", "Beauty", "Accessories"];
const companyLinks = [
  { label: "About Us", href: "/" },
  { label: "Designers", href: "/designer" },
  { label: "Affiliates", href: "/affiliate" },
  { label: "Careers", href: "/" },
  { label: "Press", href: "/" },
];

export default function LegacyFooter() {
  return (
    <footer className="legacy-footer">
      <div className="legacy-footer-inner">
        <div className="legacy-footer-grid">
          <div>
            <div className="legacy-footer-brand">JK <span className="italic">Affiliates</span></div>
            <p className="legacy-footer-copy">
              Curated fashion bundles by independent designers. Head-to-toe looks, one click.
            </p>
          </div>

          <div>
          <div className="overline legacy-footer-heading">Shop</div>
          {shopLinks.map((item) => (
            <div key={item} className="legacy-footer-link-row">
              <Link href="/" className="editorial-link legacy-footer-link">
                {item}
              </Link>
            </div>
          ))}
        </div>

        <div>
          <div className="overline legacy-footer-heading">Company</div>
          {companyLinks.map((item) => (
            <div key={item.label} className="legacy-footer-link-row">
              <Link href={item.href} className="editorial-link legacy-footer-link">
                {item.label}
              </Link>
            </div>
          ))}
        </div>

        <div>
          <div className="overline legacy-footer-heading">Stay in the edit</div>
          <p className="legacy-footer-copy">
            Members-only drops, early access and weekly edits.
          </p>
          <div className="legacy-footer-newsletter">
            <input type="email" placeholder="Your email" className="legacy-footer-input" />
            <button type="button" className="legacy-footer-submit" aria-label="Subscribe">
              <ArrowUpRight size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

        <div className="legacy-footer-bottom">
          <span className="overline" style={{ color: "rgba(249,248,246,0.35)", fontSize: "0.6rem" }}>
            © {new Date().getFullYear()} JK Affiliates. All rights reserved.
          </span>

          <div className="legacy-footer-meta-links">
          {['Privacy Policy', 'Terms of Service', 'Returns'].map((item) => (
            <Link key={item} href="/" className="overline legacy-footer-link">
              {item}
            </Link>
          ))}
        </div>

        <div className="legacy-footer-social">
          <a href="#" aria-label="Instagram" className="legacy-footer-social-link">
            <span style={{ fontSize: '0.9rem', letterSpacing: '0.16em', fontWeight: 700 }}>IG</span>
          </a>
          <a href="#" aria-label="Twitter" className="legacy-footer-social-link">
            <span style={{ fontSize: '0.9rem', letterSpacing: '0.16em', fontWeight: 700 }}>TW</span>
          </a>
        </div>
        </div>
      </div>
    </footer>
  );
}
