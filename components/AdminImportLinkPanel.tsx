"use client";

/**
 * Paste-a-link importer.
 *
 * Two-step by design: "Preview" scrapes without touching the database so you
 * can see what the site actually returned, then "Import as draft" writes it.
 * Drafts are invisible on the storefront until you approve them in /admin.
 */

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import JKStyles from "./JKStyles";

type ScrapedProduct = {
  sourceUrl: string;
  canonicalUrl: string;
  affiliateUrl: string;
  source: string;
  title: string;
  shortTitle: string;
  description: string;
  brand: string | null;
  price: number | null;
  priceAnchor: number | null;
  currency: string;
  rating: number | null;
  reviewsCount: string | null;
  sku: string | null;
  category: string | null;
  images: string[];
  thumbnail: string | null;
  inStock: boolean | null;
  warnings: string[];
};

type Outcome = {
  url: string;
  status: "imported" | "duplicate" | "failed";
  productId?: string;
  scraped?: ScrapedProduct;
  missingFields?: string[];
  warnings?: string[];
  error?: string;
  hint?: string;
};

type ApiResponse = {
  summary?: { imported: number; duplicates: number; failed: number };
  results?: Outcome[];
  error?: string;
  hint?: string;
};

const SUPPORTED = ["Amazon", "Meesho", "Nykaa", "Flipkart", "Myntra", "Ajio"];

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid var(--stone)",
  background: "var(--cream)",
  color: "var(--ink)",
  fontFamily: "var(--sans)",
  fontSize: 14,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  marginBottom: 6,
  opacity: 0.6,
};

export default function AdminImportLinkPanel() {
  const [rawLinks, setRawLinks] = useState("");
  const [category, setCategory] = useState("");
  const [section, setSection] = useState("");
  const [busy, setBusy] = useState<null | "preview" | "import">(null);
  const [results, setResults] = useState<Outcome[]>([]);
  const [topError, setTopError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const urls = useMemo(
    () =>
      rawLinks
        .split(/[\s,]+/)
        .map((entry) => entry.trim())
        .filter(Boolean),
    [rawLinks]
  );

  const run = useCallback(
    async (mode: "preview" | "import") => {
      if (urls.length === 0) {
        setTopError("Paste at least one product link.");
        return;
      }
      if (urls.length > 20) {
        setTopError("20 links max per run — split the rest into another batch.");
        return;
      }

      setBusy(mode);
      setTopError(null);
      setNotice(null);
      setResults([]);

      try {
        const response = await fetch("/api/admin/import-product", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            urls,
            preview: mode === "preview",
            category: category.trim() || undefined,
            section: section.trim() || undefined,
          }),
        });

        const payload = (await response.json()) as ApiResponse & Outcome;

        // Single-URL failures come back as a bare outcome, not a results array.
        if (Array.isArray(payload.results)) {
          setResults(payload.results);
          if (payload.summary && mode === "import") {
            const { imported, duplicates, failed } = payload.summary;
            setNotice(
              `${imported} imported as draft · ${duplicates} already in catalogue · ${failed} failed`
            );
          }
        } else if (payload.status) {
          setResults([payload]);
        } else {
          setTopError(payload.error || `Request failed (HTTP ${response.status})`);
        }
      } catch (error) {
        setTopError(error instanceof Error ? error.message : "Request failed");
      } finally {
        setBusy(null);
      }
    },
    [urls, category, section]
  );

  return (
    <>
      <JKStyles />
      <main
        style={{
          background: "var(--parchment)",
          color: "var(--ink)",
          minHeight: "100vh",
          padding: "48px 24px 96px",
          fontFamily: "var(--sans)",
        }}
      >
        <div style={{ maxWidth: 880, margin: "0 auto" }}>
          <Link href="/admin" style={{ fontSize: 12, opacity: 0.6, textDecoration: "none", color: "inherit" }}>
            ← Back to admin
          </Link>

          <h1 style={{ fontFamily: "var(--serif)", fontSize: 34, margin: "16px 0 6px" }}>
            Import from a link
          </h1>
          <p style={{ fontSize: 14, opacity: 0.7, maxWidth: 560, lineHeight: 1.6 }}>
            Paste one product URL per line. Everything imports as a <strong>draft</strong> — nothing
            reaches the storefront until you approve it. Supported: {SUPPORTED.join(", ")}, plus any
            store that publishes standard product metadata.
          </p>

          {/* ---- form ---- */}
          <section style={{ marginTop: 28, border: "1px solid var(--stone)", background: "var(--cream)", padding: 20 }}>
            <label style={labelStyle} htmlFor="links">
              Product links
            </label>
            <textarea
              id="links"
              value={rawLinks}
              onChange={(event) => setRawLinks(event.target.value)}
              placeholder={"https://www.amazon.in/dp/B0XXXXXXXX\nhttps://www.meesho.com/…/p/xxxxx"}
              rows={5}
              spellCheck={false}
              style={{ ...inputStyle, resize: "vertical", fontFamily: "monospace", fontSize: 13 }}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 16 }}>
              <div>
                <label style={labelStyle} htmlFor="section">
                  Section <span style={{ textTransform: "none", letterSpacing: 0 }}>(optional)</span>
                </label>
                <input
                  id="section"
                  value={section}
                  onChange={(event) => setSection(event.target.value)}
                  placeholder="Women"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle} htmlFor="category">
                  Category <span style={{ textTransform: "none", letterSpacing: 0 }}>(optional)</span>
                </label>
                <input
                  id="category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="Kurtis"
                  style={inputStyle}
                />
              </div>
            </div>
            <p style={{ fontSize: 12, opacity: 0.55, marginTop: 8 }}>
              Leave blank to use whatever category the source site reports. Set them to file the whole
              batch under one category — it will be created if it does not exist.
            </p>

            <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => run("preview")}
                disabled={busy !== null}
                style={{
                  padding: "11px 22px",
                  border: "1px solid var(--ink)",
                  background: "transparent",
                  color: "var(--ink)",
                  cursor: busy ? "wait" : "pointer",
                  fontSize: 12,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                {busy === "preview" ? "Fetching…" : "Preview"}
              </button>
              <button
                type="button"
                onClick={() => run("import")}
                disabled={busy !== null}
                style={{
                  padding: "11px 22px",
                  border: "1px solid var(--ink)",
                  background: "var(--ink)",
                  color: "var(--cream)",
                  cursor: busy ? "wait" : "pointer",
                  fontSize: 12,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                {busy === "import"
                  ? "Importing…"
                  : `Import as draft${urls.length > 1 ? ` (${urls.length})` : ""}`}
              </button>
            </div>
          </section>

          {topError && (
            <p style={{ marginTop: 18, padding: "10px 14px", border: "1px solid #b4433a", color: "#b4433a", fontSize: 13 }}>
              {topError}
            </p>
          )}

          {notice && (
            <p style={{ marginTop: 18, padding: "10px 14px", background: "var(--mist)", fontSize: 13 }}>
              {notice}{" "}
              <Link href="/admin/pending" style={{ color: "inherit" }}>
                Review drafts →
              </Link>
            </p>
          )}

          {/* ---- results ---- */}
          {results.length > 0 && (
            <section style={{ marginTop: 30, display: "grid", gap: 16 }}>
              {results.map((outcome, index) => (
                <ResultCard key={`${outcome.url}-${index}`} outcome={outcome} />
              ))}
            </section>
          )}
        </div>
      </main>
    </>
  );
}

function ResultCard({ outcome }: { outcome: Outcome }) {
  const product = outcome.scraped;
  const failed = outcome.status === "failed";

  return (
    <article
      style={{
        border: `1px solid ${failed ? "#b4433a" : "var(--stone)"}`,
        background: "var(--cream)",
        padding: 16,
        display: "flex",
        gap: 16,
      }}
    >
      <div
        style={{
          width: 108,
          aspectRatio: "4/5",
          flexShrink: 0,
          background: "var(--mist)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {product?.thumbnail ? (
          // Source CDNs are not in next.config remotePatterns, so a plain <img>
          // avoids next/image throwing on unconfigured hostnames.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.thumbnail}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <span style={{ fontSize: 11, opacity: 0.4 }}>No image</span>
        )}
      </div>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <StatusChip status={outcome.status} />
          {product?.source && (
            <span style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.55 }}>
              {product.source}
            </span>
          )}
        </div>

        <h3 style={{ fontFamily: "var(--serif)", fontSize: 17, margin: "8px 0 4px", lineHeight: 1.3 }}>
          {product?.title || outcome.url}
        </h3>

        {product && (
          <p style={{ fontSize: 13, opacity: 0.75, margin: "0 0 8px" }}>
            {product.price != null ? `₹${product.price.toLocaleString("en-IN")}` : "No price"}
            {product.priceAnchor != null && (
              <span style={{ opacity: 0.5, textDecoration: "line-through", marginLeft: 8 }}>
                ₹{product.priceAnchor.toLocaleString("en-IN")}
              </span>
            )}
            {product.rating != null && <span style={{ marginLeft: 12 }}>★ {product.rating}</span>}
            {product.reviewsCount && (
              <span style={{ marginLeft: 6, opacity: 0.6 }}>({product.reviewsCount})</span>
            )}
            <span style={{ marginLeft: 12, opacity: 0.6 }}>{product.images.length} image(s)</span>
          </p>
        )}

        {outcome.error && (
          <p style={{ fontSize: 13, color: failed ? "#b4433a" : "inherit", margin: "4px 0" }}>
            {outcome.error}
          </p>
        )}
        {outcome.hint && <p style={{ fontSize: 12, opacity: 0.65, margin: "4px 0" }}>{outcome.hint}</p>}

        {outcome.missingFields && outcome.missingFields.length > 0 && (
          <p style={{ fontSize: 12, marginTop: 8, padding: "6px 10px", background: "var(--mist)" }}>
            Needs your attention: {outcome.missingFields.join(", ")}
          </p>
        )}

        {outcome.warnings && outcome.warnings.length > 0 && (
          <ul style={{ fontSize: 12, opacity: 0.65, margin: "8px 0 0", paddingLeft: 18 }}>
            {outcome.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}

        {product?.affiliateUrl && (
          <p style={{ fontSize: 11, opacity: 0.5, marginTop: 10, wordBreak: "break-all" }}>
            {product.affiliateUrl}
          </p>
        )}
      </div>
    </article>
  );
}

function StatusChip({ status }: { status: Outcome["status"] }) {
  const palette: Record<Outcome["status"], { bg: string; fg: string; label: string }> = {
    imported: { bg: "var(--ink)", fg: "var(--cream)", label: "Draft created" },
    duplicate: { bg: "var(--mist)", fg: "var(--ink)", label: "Duplicate" },
    failed: { bg: "#b4433a", fg: "#fff", label: "Failed" },
  };
  const { bg, fg, label } = palette[status];

  return (
    <span
      style={{
        fontSize: 10,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        background: bg,
        color: fg,
        padding: "3px 8px",
      }}
    >
      {label}
    </span>
  );
}
