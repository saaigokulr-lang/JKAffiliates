"use client";

import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-client";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type MediaFile = { file: File; preview: string; type: "image" | "video" };

type ProductDraft = {
  title: string;
  short_title: string;
  description: string;
  category: string;
  price: string;
  discount_price: string;
  amazon_link: string;
  badge: string;
  mediaFiles: MediaFile[];
  collapsed: boolean; // accessories only
};

/** The scraper's read of the original listing — display only, never edited. */
type ScrapedPreview = {
  title: string;
  shortTitle: string;
  description: string;
  price: number | null;
  priceAnchor: number | null;
  currency: string;
  rating: number | null;
  reviewsCount: string | null;
  category: string | null;
  thumbnail: string | null;
  images: string[];
  source: string;
  affiliateUrl: string;
};

/**
 * One import window: the designer's AI render on the left, the scraped
 * original on the right. The bundle-look window reuses the same shape with
 * `sourceUrl` left empty — it is image-only by design.
 */
type ImportDraft = {
  label: string;
  sourceUrl: string;
  mediaFiles: MediaFile[];
  fetching: boolean;
  fetchError: string | null;
  scraped: ScrapedPreview | null;
  warnings: string[];
  missingFields: string[];
  // Hand-correctable before submit; seeded from the scrape.
  title: string;
  short_title: string;
  category: string;
  price: string;
  discount_price: string;
  badge: string;
};

/** The free-text keys of ImportDraft — the only ones an input may write to. */
type ImportTextField =
  | "label" | "sourceUrl" | "title" | "short_title"
  | "category" | "price" | "discount_price" | "badge";

/** How the complete-look price is arrived at. */
type BundlePriceMode = "sum" | "manual";

// ── Hoisted sub-components (defined at module scope so they keep stable
//    identity across renders — otherwise text inputs lose focus on every
//    keystroke as React tears down the subtree).

function MediaGridHoisted({ mediaFiles, onAdd, onRemove, inputRef }: {
  mediaFiles: MediaFile[];
  onAdd: (files: FileList | null) => void;
  onRemove: (idx: number) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="jk-field" style={{ gridColumn: "1 / -1" }}>
      <span className="jk-label">Photos & videos</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="jk-input"
        onChange={(e) => onAdd(e.target.files)}
        style={{ padding: "10px 0", borderBottom: "1px solid var(--mist)" }}
      />
      <span className="jk-copy" style={{ fontSize: 11, marginTop: 4 }}>
        First image/video becomes the cover for this product.
      </span>
      {mediaFiles.length > 0 && (
        <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 8 }}>
          {mediaFiles.map((m, idx) => (
            <div key={idx} style={{ position: "relative", aspectRatio: "4/5", overflow: "hidden", border: "1px solid var(--mist)", background: "var(--mist)" }}>
              {m.type === "video" ? (
                <video src={m.preview} muted controls style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <img src={m.preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              )}
              <button
                type="button"
                onClick={() => onRemove(idx)}
                style={{ position: "absolute", top: 5, right: 5, width: 24, height: 24, borderRadius: "50%", border: "1px solid var(--ink)", background: "var(--cream)", cursor: "pointer", fontSize: 13, lineHeight: 1, padding: 0 }}
              >×</button>
              {idx === 0 && (
                <span style={{ position: "absolute", bottom: 5, left: 5, fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase", background: "var(--ink)", color: "var(--cream)", padding: "2px 5px" }}>cover</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CategorySelectHoisted({ value, onChange, errorMsg }: { value: string; onChange: (v: string) => void; errorMsg?: string }) {
  return (
    <label className="jk-field">
      <span className="jk-label">Category *</span>
      <select
        className={`jk-input${errorMsg ? " error" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ cursor: "pointer" }}
      >
        <option value="">Select…</option>
        {CATEGORIES.map((c) => <option key={c} value={c.toLowerCase()}>{c}</option>)}
      </select>
      {errorMsg && <span className="jk-error-msg">{errorMsg}</span>}
    </label>
  );
}

function ProductFieldsHoisted({ draft, prefix, onField, onMediaAdd, onMediaRemove, inputRef, showDescription = false, errors }: {
  draft: ProductDraft;
  prefix: string;
  onField: (k: keyof ProductDraft, v: string) => void;
  onMediaAdd: (files: FileList | null) => void;
  onMediaRemove: (idx: number) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  showDescription?: boolean;
  errors: Record<string, string>;
}) {
  return (
    <div className="jk-grid-2">
      <label className="jk-field">
        <span className="jk-label">Title *</span>
        <input className={`jk-input${errors[`${prefix}_title`] ? " error" : ""}`} value={draft.title} onChange={(e) => onField("title", e.target.value)} placeholder="e.g. Floral Midi Dress" />
        {errors[`${prefix}_title`] && <span className="jk-error-msg">{errors[`${prefix}_title`]}</span>}
      </label>

      <label className="jk-field">
        <span className="jk-label">Short title</span>
        <input className="jk-input" value={draft.short_title} onChange={(e) => onField("short_title", e.target.value)} placeholder="e.g. Floral Dress" />
      </label>

      <CategorySelectHoisted value={draft.category} onChange={(v) => onField("category", v)} errorMsg={errors[`${prefix}_category`]} />

      <label className="jk-field">
        <span className="jk-label">Badge</span>
        <input className="jk-input" value={draft.badge} onChange={(e) => onField("badge", e.target.value)} placeholder="e.g. Best Price" />
      </label>

      <label className="jk-field">
        <span className="jk-label">Price (₹) *</span>
        <input className={`jk-input${errors[`${prefix}_price`] ? " error" : ""}`} value={draft.price} onChange={(e) => onField("price", e.target.value)} placeholder="799" />
        {errors[`${prefix}_price`] && <span className="jk-error-msg">{errors[`${prefix}_price`]}</span>}
      </label>

      <label className="jk-field">
        <span className="jk-label">Discount price (₹)</span>
        <input className={`jk-input${errors[`${prefix}_discount_price`] ? " error" : ""}`} value={draft.discount_price} onChange={(e) => onField("discount_price", e.target.value)} placeholder="359" />
        {errors[`${prefix}_discount_price`] && <span className="jk-error-msg">{errors[`${prefix}_discount_price`]}</span>}
      </label>

      <label className="jk-field" style={{ gridColumn: "1 / -1" }}>
        <span className="jk-label">Amazon / product link *</span>
        <input className={`jk-input${errors[`${prefix}_amazon_link`] ? " error" : ""}`} value={draft.amazon_link} onChange={(e) => onField("amazon_link", e.target.value)} placeholder="https://amzn.to/..." />
        {errors[`${prefix}_amazon_link`] && <span className="jk-error-msg">{errors[`${prefix}_amazon_link`]}</span>}
      </label>

      {showDescription && (
        <label className="jk-field" style={{ gridColumn: "1 / -1" }}>
          <span className="jk-label">Description</span>
          <textarea className="jk-textarea" value={draft.description} onChange={(e) => onField("description", e.target.value)} rows={2} placeholder="Optional — anything shoppers should know." />
        </label>
      )}

      <MediaGridHoisted mediaFiles={draft.mediaFiles} onAdd={onMediaAdd} onRemove={onMediaRemove} inputRef={inputRef} />
    </div>
  );
}


/** Read-only render of what the scraper pulled off the original listing. */
function ScrapedPreviewHoisted({ scraped, warnings, missingFields }: {
  scraped: ScrapedPreview;
  warnings: string[];
  missingFields: string[];
}) {
  const discounted = scraped.priceAnchor != null && scraped.price != null && scraped.priceAnchor > scraped.price;

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ width: 76, aspectRatio: "4/5", flexShrink: 0, background: "var(--mist)", overflow: "hidden", border: "1px solid var(--mist)" }}>
          {scraped.thumbnail ? (
            // Source CDNs aren't in next.config remotePatterns, so a plain <img>
            // avoids next/image throwing on unconfigured hostnames.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={scraped.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <span style={{ fontSize: 10, opacity: 0.4, display: "block", textAlign: "center", paddingTop: 34 }}>No image</span>
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="jk-eyebrow" style={{ marginBottom: 4 }}>{scraped.source}</div>
          <div className="jk-copy" style={{ fontSize: 12, lineHeight: 1.45, marginBottom: 6 }}>
            {scraped.title || "Untitled"}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
            <span className="jk-price" style={{ fontSize: 15 }}>
              {scraped.price != null ? `₹${scraped.price.toLocaleString("en-IN")}` : "No price"}
            </span>
            {discounted && (
              <span className="jk-price-strike">₹{scraped.priceAnchor!.toLocaleString("en-IN")}</span>
            )}
          </div>

          {(scraped.rating != null || scraped.reviewsCount) && (
            <div className="jk-eyebrow" style={{ marginTop: 6 }}>
              {scraped.rating != null && `★ ${scraped.rating}`}
              {scraped.reviewsCount && ` · ${scraped.reviewsCount} reviews`}
              {scraped.images.length > 0 && ` · ${scraped.images.length} image${scraped.images.length === 1 ? "" : "s"}`}
            </div>
          )}
        </div>
      </div>

      {missingFields.length > 0 && (
        <p style={{ fontSize: 11, marginTop: 10, padding: "6px 10px", background: "var(--mist)", lineHeight: 1.5 }}>
          Needs your attention: {missingFields.join(", ")}
        </p>
      )}

      {warnings.length > 0 && (
        <ul style={{ fontSize: 11, opacity: 0.65, margin: "8px 0 0", paddingLeft: 16, lineHeight: 1.5 }}>
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}
    </div>
  );
}

/**
 * One import card. `isBundleLook` drops the scrape half — the bundle cover is
 * the designer's assembled render, it has no single original to pull from.
 */
function ImportWindowHoisted({
  draft, prefix, heading, caption, isBundleLook = false,
  onField, onMediaAdd, onMediaRemove, onFetch, onRemove, errors,
  priceMode = "sum", onPriceModeChange, computedTotal = 0,
}: {
  draft: ImportDraft;
  prefix: string;
  heading: string;
  caption: string;
  isBundleLook?: boolean;
  onField: (k: ImportTextField, v: string) => void;
  onMediaAdd: (files: FileList | null) => void;
  onMediaRemove: (idx: number) => void;
  onFetch?: () => void;
  onRemove?: () => void;
  errors: Record<string, string>;
  /** Bundle cover only. */
  priceMode?: BundlePriceMode;
  onPriceModeChange?: (mode: BundlePriceMode) => void;
  computedTotal?: number;
}) {
  return (
    <section style={{ border: "1px solid var(--ink)", background: "var(--cream)", padding: "18px 18px 20px" }}>
      {/* Card header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
        <span style={{ fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", fontWeight: 700, background: "var(--ink)", color: "var(--cream)", padding: "3px 9px" }}>
          {heading}
        </span>
        {onRemove && (
          <button type="button" onClick={onRemove} style={{ fontSize: 11, padding: "4px 10px", border: "1px solid var(--mist)", background: "transparent", cursor: "pointer", color: "#c00" }}>
            Remove
          </button>
        )}
      </div>
      <p className="jk-copy" style={{ fontSize: 11, opacity: 0.6, margin: "0 0 16px" }}>{caption}</p>

      {/* Two halves */}
      <div style={{ display: "grid", gridTemplateColumns: isBundleLook ? "1fr" : "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
        {/* Left — the designer's AI render */}
        <div>
          <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Your AI-generated image *</div>
          <MediaGridHoisted mediaFiles={draft.mediaFiles} onAdd={onMediaAdd} onRemove={onMediaRemove} />
          {errors[`${prefix}_media`] && <span className="jk-error-msg">{errors[`${prefix}_media`]}</span>}
        </div>

        {/* Right — the scraped original */}
        {!isBundleLook && (
          <div>
            <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Original product *</div>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <input
                className={`jk-input${errors[`${prefix}_sourceUrl`] ? " error" : ""}`}
                value={draft.sourceUrl}
                onChange={(e) => onField("sourceUrl", e.target.value)}
                placeholder="https://www.amazon.in/dp/…"
                spellCheck={false}
                style={{ flex: 1, minWidth: 0, fontSize: 12 }}
              />
              <button
                type="button"
                onClick={onFetch}
                disabled={draft.fetching || !draft.sourceUrl.trim()}
                style={{
                  padding: "9px 16px", border: "1px solid var(--ink)", background: "var(--ink)",
                  color: "var(--cream)", cursor: draft.fetching ? "wait" : "pointer",
                  fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", whiteSpace: "nowrap",
                }}
              >
                {draft.fetching ? "Fetching…" : "Fetch"}
              </button>
            </div>
            {errors[`${prefix}_sourceUrl`] && <span className="jk-error-msg">{errors[`${prefix}_sourceUrl`]}</span>}
            {draft.fetchError && <p className="jk-error-msg" style={{ marginTop: 8 }}>{draft.fetchError}</p>}
            {draft.scraped && (
              <ScrapedPreviewHoisted scraped={draft.scraped} warnings={draft.warnings} missingFields={draft.missingFields} />
            )}
          </div>
        )}
      </div>

      {/* Hairline linking the two halves */}
      <div style={{ borderTop: "1px solid var(--mist)", margin: "20px 0 16px" }} />

      {/* Item label + corrections */}
      {!isBundleLook && (
        <label className="jk-field" style={{ marginBottom: 14 }}>
          <span className="jk-label">Item label</span>
          <input
            className="jk-input"
            value={draft.label}
            onChange={(e) => onField("label", e.target.value)}
            placeholder="e.g. skirt, shoe, earrings"
            style={{ maxWidth: 260 }}
          />
        </label>
      )}

      {/* The bundle cover takes a title and a price — either added up from the
          items or typed in directly. Its category comes from the first item. */}
      <div className={isBundleLook ? undefined : "jk-grid-2"}>
        <label className="jk-field">
          <span className="jk-label">{isBundleLook ? "Bundle title *" : "Title *"}</span>
          <input
            className={`jk-input${errors[`${prefix}_title`] ? " error" : ""}`}
            value={draft.title}
            onChange={(e) => onField("title", e.target.value)}
            placeholder={isBundleLook ? "e.g. Dark Luxe Night Out" : "e.g. Floral Midi Dress"}
          />
          {errors[`${prefix}_title`] && <span className="jk-error-msg">{errors[`${prefix}_title`]}</span>}
        </label>

        {!isBundleLook && (
          <>
            <CategorySelectHoisted
              value={draft.category}
              onChange={(v) => onField("category", v)}
              errorMsg={errors[`${prefix}_category`]}
            />

            <label className="jk-field">
              <span className="jk-label">Price (₹) *</span>
              <input
                className={`jk-input${errors[`${prefix}_price`] ? " error" : ""}`}
                value={draft.price}
                onChange={(e) => onField("price", e.target.value)}
                placeholder="799"
              />
              {errors[`${prefix}_price`] && <span className="jk-error-msg">{errors[`${prefix}_price`]}</span>}
            </label>

            <label className="jk-field">
              <span className="jk-label">Badge</span>
              <input
                className="jk-input"
                value={draft.badge}
                onChange={(e) => onField("badge", e.target.value)}
                placeholder="e.g. Best Price"
              />
            </label>
          </>
        )}
      </div>

      {/* Bundle total — added up, or set by hand when the look is priced
          differently to the sum of its parts. */}
      {isBundleLook && (
        <div className="jk-field" style={{ marginTop: 18, maxWidth: 420 }}>
          <span className="jk-label">Total bundle price *</span>

          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", margin: "10px 0 4px" }}>
            {(["sum", "manual"] as const).map((option) => (
              <label
                key={option}
                style={{ display: "flex", alignItems: "center", gap: 7, cursor: "pointer", fontSize: 12 }}
              >
                <input
                  type="radio"
                  name={`${prefix}_price_mode`}
                  checked={priceMode === option}
                  onChange={() => onPriceModeChange?.(option)}
                  style={{ accentColor: "var(--ink)", cursor: "pointer" }}
                />
                {option === "sum" ? "Add up the items" : "Enter a total"}
              </label>
            ))}
          </div>

          {priceMode === "manual" ? (
            <>
              <input
                className={`jk-input${errors[`${prefix}_price`] ? " error" : ""}`}
                value={draft.price}
                onChange={(e) => onField("price", e.target.value)}
                placeholder="1599"
              />
              {errors[`${prefix}_price`] && <span className="jk-error-msg">{errors[`${prefix}_price`]}</span>}
            </>
          ) : (
            <span className="jk-copy" style={{ fontSize: 12 }}>
              ₹{computedTotal.toLocaleString("en-IN")} — the item prices above, added up.
            </span>
          )}
        </div>
      )}
    </section>
  );
}

const CATEGORIES = [
  "Clothing", "Dresses", "Tops", "Bottoms", "Outerwear",
  "Accessories", "Bags", "Shoes", "Jewellery",
  "Facial", "Beauty", "Skincare",
  "Home", "Fitness", "Tech", "Other",
];

const TEMPLATE_COLUMNS = [
  "title", "description", "price", "category", "amazon_link", "media_url",
  "short_title", "discount_price", "badge", "rating", "review_count",
  "view_count", "status", "is_active", "thumbnail_url",
] as const;

function emptyProduct(collapsed = false): ProductDraft {
  return {
    title: "", short_title: "", description: "", category: "",
    price: "", discount_price: "", amazon_link: "", badge: "",
    mediaFiles: [], collapsed,
  };
}

function emptyImportDraft(): ImportDraft {
  return {
    label: "", sourceUrl: "", mediaFiles: [],
    fetching: false, fetchError: null, scraped: null,
    warnings: [], missingFields: [],
    title: "", short_title: "", category: "", price: "", discount_price: "", badge: "",
  };
}

/**
 * Maps a scraped category ("Women's Dresses") onto the fixed CATEGORIES list.
 * Returns "" when nothing matches, so the designer is forced to pick rather
 * than the row landing under a category the storefront nav can't render.
 */
function matchCategory(scraped: string | null): string {
  if (!scraped) return "";
  const needle = scraped.toLowerCase();
  const hit = CATEGORIES.find(
    (c) => needle === c.toLowerCase() || needle.includes(c.toLowerCase())
  );
  return hit ? hit.toLowerCase() : "";
}

/** Has the designer put anything in this window worth warning about? */
function isImportDraftFilled(d: ImportDraft): boolean {
  return Boolean(d.sourceUrl.trim() || d.title.trim() || d.mediaFiles.length > 0);
}

function toNum(v: string): number | null {
  if (v == null) return null;
  const s = String(v).replace(/[^\d.\-]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function toInt(v: string): number | null {
  const n = toNum(v);
  return n == null ? null : Math.round(n);
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function AddBundleForm({
  role,
  isBundle = true,
  onCreated,
  onCancel,
}: {
  role: "designer" | "affiliate";
  /** true = complete look with accessories; false = single individual item */
  isBundle?: boolean;
  onCreated: (count: number) => void;
  onCancel?: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [mode, setMode] = useState<"manual" | "excel" | "link">("manual");

  // Main look product
  const [main, setMain] = useState<ProductDraft>(emptyProduct(false));
  // Accessory products
  const [accessories, setAccessories] = useState<ProductDraft[]>([]);

  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const mainFileRef = useRef<HTMLInputElement>(null);

  // ── Import-link mode state ─────────────────────────────────────────────────
  // An individual item is always exactly one window; a bundle asks for a count
  // first, then renders that many plus the bundle-cover window.
  const [importItems, setImportItems] = useState<ImportDraft[]>(
    isBundle ? [] : [emptyImportDraft()]
  );
  const [bundleLook, setBundleLook] = useState<ImportDraft>(emptyImportDraft);
  const [countInput, setCountInput] = useState("3");
  const [bundlePriceMode, setBundlePriceMode] = useState<BundlePriceMode>("sum");

  /** Live total of the item prices, for the "add up the items" option. */
  const importItemsTotal = useMemo(
    () => importItems.reduce((sum, d) => sum + (toNum(d.price) ?? 0), 0),
    [importItems]
  );

  // ── field helpers ──────────────────────────────────────────────────────────

  function setMainField(k: keyof ProductDraft, v: string) {
    setMain((p) => ({ ...p, [k]: v }));
  }

  function setAccField(idx: number, k: keyof ProductDraft, v: string) {
    setAccessories((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [k]: v };
      return next;
    });
  }

  // ── media helpers ──────────────────────────────────────────────────────────

  function addMedia(
    files: FileList | null,
    setter: (fn: (p: ProductDraft) => ProductDraft) => void
  ) {
    if (!files || files.length === 0) return;
    const next: MediaFile[] = Array.from(files).map((f) => {
      const isVideo = f.type.startsWith("video/") || /\.(mp4|webm|ogg)$/i.test(f.name);
      return { file: f, preview: URL.createObjectURL(f), type: isVideo ? "video" : "image" };
    });
    setter((p) => ({ ...p, mediaFiles: [...p.mediaFiles, ...next] }));
  }

  function removeMedia(
    idx: number,
    setter: (fn: (p: ProductDraft) => ProductDraft) => void
  ) {
    setter((p) => {
      const removed = p.mediaFiles[idx];
      if (removed) URL.revokeObjectURL(removed.preview);
      return { ...p, mediaFiles: p.mediaFiles.filter((_, i) => i !== idx) };
    });
  }

  function addMainMedia(files: FileList | null) {
    addMedia(files, setMain);
  }

  function removeMainMedia(idx: number) {
    removeMedia(idx, setMain);
  }

  function addAccMedia(accIdx: number, files: FileList | null) {
    if (!files || files.length === 0) return;
    const next: MediaFile[] = Array.from(files).map((f) => {
      const isVideo = f.type.startsWith("video/") || /\.(mp4|webm|ogg)$/i.test(f.name);
      return { file: f, preview: URL.createObjectURL(f), type: isVideo ? "video" : "image" };
    });
    setAccessories((prev) => {
      const arr = [...prev];
      arr[accIdx] = { ...arr[accIdx], mediaFiles: [...arr[accIdx].mediaFiles, ...next] };
      return arr;
    });
  }

  function removeAccMedia(accIdx: number, mediaIdx: number) {
    setAccessories((prev) => {
      const arr = [...prev];
      const removed = arr[accIdx].mediaFiles[mediaIdx];
      if (removed) URL.revokeObjectURL(removed.preview);
      arr[accIdx] = { ...arr[accIdx], mediaFiles: arr[accIdx].mediaFiles.filter((_, i) => i !== mediaIdx) };
      return arr;
    });
  }

  function addAccessory() {
    setAccessories((prev) => [...prev, emptyProduct(false)]);
  }

  function removeAccessory(idx: number) {
    setAccessories((prev) => {
      const removed = prev[idx];
      removed.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview));
      return prev.filter((_, i) => i !== idx);
    });
  }

  function toggleCollapse(idx: number) {
    setAccessories((prev) => {
      const arr = [...prev];
      arr[idx] = { ...arr[idx], collapsed: !arr[idx].collapsed };
      return arr;
    });
  }

  // ── import-link helpers ────────────────────────────────────────────────────

  function setImportField(idx: number, k: ImportTextField, v: string) {
    setImportItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [k]: v };
      return next;
    });
  }

  function setBundleLookField(k: ImportTextField, v: string) {
    setBundleLook((prev) => ({ ...prev, [k]: v }));
  }

  function addImportMedia(idx: number, files: FileList | null) {
    if (!files || files.length === 0) return;
    const next: MediaFile[] = Array.from(files).map((f) => {
      const isVideo = f.type.startsWith("video/") || /\.(mp4|webm|ogg)$/i.test(f.name);
      return { file: f, preview: URL.createObjectURL(f), type: isVideo ? "video" : "image" };
    });
    setImportItems((prev) => {
      const arr = [...prev];
      arr[idx] = { ...arr[idx], mediaFiles: [...arr[idx].mediaFiles, ...next] };
      return arr;
    });
  }

  function removeImportMedia(idx: number, mediaIdx: number) {
    setImportItems((prev) => {
      const arr = [...prev];
      const removed = arr[idx].mediaFiles[mediaIdx];
      if (removed) URL.revokeObjectURL(removed.preview);
      arr[idx] = { ...arr[idx], mediaFiles: arr[idx].mediaFiles.filter((_, i) => i !== mediaIdx) };
      return arr;
    });
  }

  function addBundleLookMedia(files: FileList | null) {
    if (!files || files.length === 0) return;
    const next: MediaFile[] = Array.from(files).map((f) => {
      const isVideo = f.type.startsWith("video/") || /\.(mp4|webm|ogg)$/i.test(f.name);
      return { file: f, preview: URL.createObjectURL(f), type: isVideo ? "video" : "image" };
    });
    setBundleLook((p) => ({ ...p, mediaFiles: [...p.mediaFiles, ...next] }));
  }

  function removeBundleLookMedia(idx: number) {
    setBundleLook((p) => {
      const removed = p.mediaFiles[idx];
      if (removed) URL.revokeObjectURL(removed.preview);
      return { ...p, mediaFiles: p.mediaFiles.filter((_, i) => i !== idx) };
    });
  }

  /** Grows/shrinks the window list from the end, keeping filled ones intact. */
  function applyItemCount() {
    const wanted = Math.max(1, Math.min(10, toInt(countInput) ?? 1));
    setCountInput(String(wanted));

    if (wanted === importItems.length) return;

    if (wanted < importItems.length) {
      const doomed = importItems.slice(wanted);
      if (doomed.some(isImportDraftFilled)) {
        const ok = window.confirm(
          `Removing ${doomed.length} window${doomed.length === 1 ? "" : "s"} will discard what you've already filled in there. Continue?`
        );
        if (!ok) return;
      }
      doomed.forEach((d) => d.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview)));
      setImportItems((prev) => prev.slice(0, wanted));
      return;
    }

    setImportItems((prev) => [
      ...prev,
      ...Array.from({ length: wanted - prev.length }, () => emptyImportDraft()),
    ]);
  }

  function removeImportItem(idx: number) {
    setImportItems((prev) => {
      const removed = prev[idx];
      removed.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview));
      const next = prev.filter((_, i) => i !== idx);
      setCountInput(String(next.length));
      return next;
    });
  }

  /** Scrape-only — the preview flag keeps this from writing anything. */
  async function fetchScrape(idx: number) {
    const url = importItems[idx]?.sourceUrl.trim();
    if (!url) return;

    setImportItems((prev) => {
      const arr = [...prev];
      arr[idx] = { ...arr[idx], fetching: true, fetchError: null };
      return arr;
    });

    try {
      const response = await fetch("/api/creator/import-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true, url }),
      });
      const payload = (await response.json()) as {
        scraped?: ScrapedPreview;
        missingFields?: string[];
        warnings?: string[];
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.scraped) {
        const message = [payload.error, payload.hint].filter(Boolean).join(" — ")
          || `Could not read that page (HTTP ${response.status})`;
        setImportItems((prev) => {
          const arr = [...prev];
          arr[idx] = { ...arr[idx], fetching: false, fetchError: message, scraped: null };
          return arr;
        });
        return;
      }

      const s = payload.scraped;
      setImportItems((prev) => {
        const arr = [...prev];
        const current = arr[idx];
        arr[idx] = {
          ...current,
          fetching: false,
          fetchError: null,
          scraped: s,
          warnings: payload.warnings ?? [],
          missingFields: payload.missingFields ?? [],
          // Seed the correctable fields, but never clobber a designer's own edit.
          title: current.title || s.title,
          short_title: current.short_title || s.shortTitle,
          category: current.category || matchCategory(s.category),
          price: current.price || (s.price != null ? String(s.price) : ""),
          discount_price: current.discount_price,
          label: current.label,
        };
        return arr;
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Fetch failed";
      setImportItems((prev) => {
        const arr = [...prev];
        arr[idx] = { ...arr[idx], fetching: false, fetchError: message };
        return arr;
      });
    }
  }

  /** `isItem` = a product window; the bundle cover only needs a title + image. */
  function validateImportDraft(d: ImportDraft, prefix: string, isItem: boolean): Record<string, string> {
    const e: Record<string, string> = {};
    if (!d.title.trim()) e[`${prefix}_title`] = "Required";
    if (d.mediaFiles.length === 0) e[`${prefix}_media`] = "Upload your AI-generated image";

    if (isItem) {
      if (!d.category.trim()) e[`${prefix}_category`] = "Required";
      if (!d.price.trim()) e[`${prefix}_price`] = "Required";
      else if (toNum(d.price) == null) e[`${prefix}_price`] = "Must be a number";
      if (!d.sourceUrl.trim()) e[`${prefix}_sourceUrl`] = "Required";
      else if (!/^https?:\/\//i.test(d.sourceUrl.trim())) e[`${prefix}_sourceUrl`] = "Must start with https://";
    }
    return e;
  }

  function resetImportLink() {
    importItems.forEach((d) => d.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview)));
    bundleLook.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview));
    setImportItems(isBundle ? [] : [emptyImportDraft()]);
    setBundleLook(emptyImportDraft());
    setCountInput(isBundle ? "3" : "1");
    setErrors({});
  }

  async function submitImportLink() {
    if (importItems.length === 0) {
      setErrors({ submit: "Set how many items this look has first." });
      return;
    }

    let allErrors: Record<string, string> = {};
    importItems.forEach((d, i) => {
      allErrors = { ...allErrors, ...validateImportDraft(d, `item${i}`, true) };
    });
    if (isBundle) {
      allErrors = { ...allErrors, ...validateImportDraft(bundleLook, "bundle", false) };
      // Only a hand-typed total needs checking; the added-up one can't be wrong.
      if (bundlePriceMode === "manual") {
        if (!bundleLook.price.trim()) allErrors.bundle_price = "Required";
        else if (toNum(bundleLook.price) == null) allErrors.bundle_price = "Must be a number";
      }
    }
    if (Object.keys(allErrors).length) { setErrors(allErrors); return; }

    setErrors({});
    setBusy(true);

    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("You're signed out — please sign in again.");
      const uid = auth.user.id;

      // Upload the AI renders first; the API takes URLs, not files.
      const items = await Promise.all(
        importItems.map(async (d) => ({
          sourceUrl: d.sourceUrl.trim(),
          label: d.label.trim(),
          title: d.title.trim(),
          shortTitle: d.short_title.trim() || d.title.trim(),
          category: d.category.trim(),
          badge: d.badge.trim(),
          price: d.price.trim(),
          discountPrice: d.discount_price.trim(),
          aiMedia: await uploadMediaFiles(uid, d.mediaFiles),
          scraped: d.scraped
            ? {
                originalImageUrl: d.scraped.thumbnail,
                // Every image the scraper found, not just the cover — the
                // admin reviews the creator's render against the full set.
                images: d.scraped.images,
                price: d.scraped.price,
                priceAnchor: d.scraped.priceAnchor,
                rating: d.scraped.rating,
                reviewsCount: d.scraped.reviewsCount,
                source: d.scraped.source,
              }
            : null,
        }))
      );

      const payload: Record<string, unknown> = { isBundle, items };

      if (isBundle) {
        // Category is worked out server-side; the price is either the creator's
        // own figure or the server's sum of the items.
        payload.bundleLook = {
          title: bundleLook.title.trim(),
          shortTitle: bundleLook.title.trim(),
          priceMode: bundlePriceMode,
          price: bundlePriceMode === "manual" ? bundleLook.price.trim() : "",
          aiMedia: await uploadMediaFiles(uid, bundleLook.mediaFiles),
        };
      }

      const response = await fetch("/api/creator/import-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as {
        summary?: { created: number; failed: number };
        results?: Array<{ label: string; status: string; error?: string }>;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      const failed = result.results?.filter((r) => r.status === "failed") ?? [];
      // Why each item failed only exists per-item; without this the designer
      // gets "everything failed" and no idea what to fix.
      const reasons = failed
        .map((f) => `${f.label}: ${f.error ?? "unknown error"}`)
        .join(" · ");

      if (!response.ok) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors);
        } else {
          const headline = result.error ?? `Import failed (HTTP ${response.status})`;
          setErrors({ submit: reasons ? `${headline} — ${reasons}` : headline });
        }
        return;
      }

      if (failed.length > 0) {
        setErrors({
          submit: `${failed.length} item${failed.length === 1 ? "" : "s"} could not be saved — ${reasons}`,
        });
      }

      resetImportLink();
      onCreated(result.summary?.created ?? importItems.length);
    } catch (err: unknown) {
      setErrors({ submit: err instanceof Error ? err.message : "Could not import this look." });
    } finally {
      setBusy(false);
    }
  }

  // ── upload ─────────────────────────────────────────────────────────────────

  async function uploadMediaFiles(
    userId: string,
    mediaFiles: MediaFile[]
  ): Promise<Array<{ url: string; type: "image" | "video"; order: number }>> {
    if (mediaFiles.length === 0) return [];
    const uploaded: Array<{ url: string; type: "image" | "video"; order: number }> = [];
    for (let i = 0; i < mediaFiles.length; i++) {
      const { file, type } = mediaFiles[i];
      const ext = file.name.split(".").pop() || (type === "video" ? "mp4" : "jpg");
      const path = `${userId}/${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("bundle-media").upload(path, file, {
        upsert: false,
        contentType: file.type || (type === "video" ? "video/mp4" : "image/jpeg"),
      });
      if (error) throw error;
      const { data } = supabase.storage.from("bundle-media").getPublicUrl(path);
      uploaded.push({ url: data.publicUrl, type, order: i });
    }
    return uploaded;
  }

  // ── validation ─────────────────────────────────────────────────────────────

  function validateProduct(d: ProductDraft, prefix: string): Record<string, string> {
    const e: Record<string, string> = {};
    if (!d.title.trim()) e[`${prefix}_title`] = "Required";
    if (!d.category.trim()) e[`${prefix}_category`] = "Required";
    if (!d.price.trim()) e[`${prefix}_price`] = "Required";
    else if (toNum(d.price) == null) e[`${prefix}_price`] = "Must be a number";
    if (!d.amazon_link.trim()) e[`${prefix}_amazon_link`] = "Required";
    if (d.discount_price && toNum(d.discount_price) == null) e[`${prefix}_discount_price`] = "Must be a number";
    return e;
  }

  // ── submit ─────────────────────────────────────────────────────────────────

  async function submitManual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Validate all products
    let allErrors: Record<string, string> = {};
    allErrors = { ...allErrors, ...validateProduct(main, "main") };
    accessories.forEach((acc, i) => {
      allErrors = { ...allErrors, ...validateProduct(acc, `acc${i}`) };
    });
    if (Object.keys(allErrors).length) { setErrors(allErrors); return; }
    setErrors({});
    setBusy(true);

    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("You're signed out — please sign in again.");
      const uid = auth.user.id;

      // 1. Create each accessory product and collect IDs
      const accessoryIds: string[] = [];
      for (const acc of accessories) {
        const gallery = await uploadMediaFiles(uid, acc.mediaFiles);
        const firstImg = gallery.find((m) => m.type === "image")?.url ?? gallery[0]?.url ?? null;
        const row = {
          owner_user_id: uid,
          name: acc.title.trim(),
          short_title: acc.short_title.trim() || acc.title.trim(),
          description: acc.description.trim() || null,
          price: toNum(acc.price),
          discount_price: toNum(acc.discount_price),
          price_anchor: toNum(acc.discount_price) != null ? toNum(acc.price) : null,
          category: acc.category.trim(),
          amazon_link: acc.amazon_link.trim(),
          badge: acc.badge.trim() || null,
          media_url: firstImg,
          thumbnail_url: firstImg,
          media_gallery: gallery.map((m) => ({ url: m.url, type: m.type, order: m.order, focal_x: 50, focal_y: 50, zoom_level: 1 })),
          status: "published",
          is_active: false,
          submission_status: "pending" as const,
          submitted_at: new Date().toISOString(),
        };
        const { data: inserted, error } = await supabase.from("products").insert(row).select("id").single();
        if (error || !inserted) throw error ?? new Error("Accessory insert failed");
        accessoryIds.push(inserted.id);
      }

      // 2. Create main look product with accessories array
      const mainGallery = await uploadMediaFiles(uid, main.mediaFiles);
      const mainFirstImg = mainGallery.find((m) => m.type === "image")?.url ?? mainGallery[0]?.url ?? null;
      const mainRow = {
        owner_user_id: uid,
        name: main.title.trim(),
        short_title: main.short_title.trim() || main.title.trim(),
        description: main.description.trim() || null,
        price: toNum(main.price),
        discount_price: toNum(main.discount_price),
        price_anchor: toNum(main.discount_price) != null ? toNum(main.price) : null,
        category: main.category.trim(),
        amazon_link: main.amazon_link.trim(),
        badge: main.badge.trim() || null,
        media_url: mainFirstImg,
        thumbnail_url: mainFirstImg,
        media_gallery: mainGallery.map((m) => ({ url: m.url, type: m.type, order: m.order, focal_x: 50, focal_y: 50, zoom_level: 1 })),
        is_main_look: isBundle,
        accessories: isBundle && accessoryIds.length > 0 ? accessoryIds : null,
        status: "published",
        is_active: false,
        submission_status: "pending" as const,
        submitted_at: new Date().toISOString(),
      };
      const { error: mainError } = await supabase.from("products").insert(mainRow);
      if (mainError) throw mainError;

      // Reset
      main.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview));
      accessories.forEach((acc) => acc.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview)));
      setMain(emptyProduct(false));
      setAccessories([]);
      if (mainFileRef.current) mainFileRef.current.value = "";
      onCreated(1 + accessories.length);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not save bundle.";
      setErrors({ submit: msg });
    } finally {
      setBusy(false);
    }
  }

  // ── Excel helpers (unchanged) ──────────────────────────────────────────────

  const downloadTemplate = async () => {
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_COLUMNS as unknown as string[]]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "bundles");
      const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      triggerDownload(blob, "bundles-template.xlsx");
    } catch {
      const csv = TEMPLATE_COLUMNS.join(",") + "\n";
      triggerDownload(new Blob([csv], { type: "text/csv" }), "bundles-template.csv");
    }
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const submitExcel = async () => {
    if (!excelFile) { setErrors({ excel: "Pick an .xlsx or .csv file first." }); return; }
    setErrors({}); setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("You're signed out — please sign in again.");
      const XLSX = await import("xlsx");
      const buf = await excelFile.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      const inserts = rows.map((r) => {
        const shortTitle = String((r["short_title"] ?? r["short _title"] ?? "") as string).trim();
        const title = String((r["title"] ?? "") as string).trim();
        if (!title) return null;
        return {
          owner_user_id: auth.user!.id,
          name: title, short_title: shortTitle || title,
          description: String((r["description"] ?? "") as string).trim() || null,
          price: toNum(String(r["price"] ?? "")),
          discount_price: toNum(String(r["discount_price"] ?? "")),
          price_anchor: toNum(String(r["discount_price"] ?? "")) != null ? toNum(String(r["price"] ?? "")) : null,
          category: String((r["category"] ?? "") as string).trim() || null,
          amazon_link: String((r["amazon_link"] ?? "") as string).trim() || null,
          media_url: String((r["media_url"] ?? "") as string).trim() || null,
          thumbnail_url: String((r["thumbnail_url"] ?? "") as string).trim() || null,
          badge: String((r["badge"] ?? "") as string).trim() || null,
          rating: toNum(String(r["rating"] ?? "")),
          review_count: toInt(String(r["review_count"] ?? "")),
          view_count: toInt(String(r["view_count"] ?? "")),
          status: "published", is_active: false,
          submission_status: "pending" as const,
          submitted_at: new Date().toISOString(),
        };
      }).filter((r): r is NonNullable<typeof r> => r !== null);
      if (inserts.length === 0) { setErrors({ excel: "No rows with a `title` were found." }); return; }
      const { error } = await supabase.from("products").insert(inserts);
      if (error) throw error;
      setExcelFile(null);
      onCreated(inserts.length);
    } catch (err: unknown) {
      setErrors({ excel: err instanceof Error ? err.message : "Excel import failed." });
    } finally {
      setBusy(false);
    }
  };

    // ── render ─────────────────────────────────────────────────────────────────
// ── render ─────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <div>
          <div className="jk-eyebrow">{isBundle ? "Complete look" : "Individual item"} · {role}</div>
          <h2 className="jk-display jk-h3" style={{ marginTop: 6, fontStyle: "italic" }}>
            {isBundle ? "Add a complete look." : "Add an individual item."}
          </h2>
        </div>
        {onCancel && <button type="button" className="jk-back" onClick={onCancel}>Cancel</button>}
      </div>

      {/* Mode tabs */}
      <div className="jk-tabs" style={{ marginBottom: 22 }}>
        <button type="button" className={`jk-tab${mode === "manual" ? " active" : ""}`} onClick={() => setMode("manual")}>Manual form</button>
        <button type="button" className={`jk-tab${mode === "excel" ? " active" : ""}`} onClick={() => setMode("excel")}>Excel import</button>
        <button type="button" className={`jk-tab${mode === "link" ? " active" : ""}`} onClick={() => setMode("link")}>Import link</button>
      </div>

      {/* ── Manual mode ── */}
      {mode === "manual" && (
        <form onSubmit={submitManual} noValidate style={{ display: "flex", flexDirection: "column", gap: 24 }}>

          {/* Cover / single-item section — copy changes per mode */}
          <section style={{ border: "1px solid var(--ink)", padding: "20px 18px", background: "var(--cream)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <span style={{ fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", fontWeight: 700, background: "var(--ink)", color: "var(--cream)", padding: "3px 9px" }}>
                {isBundle ? "✦ Bundle cover & details" : "Item details"}
              </span>
              <span className="jk-copy" style={{ fontSize: 11, opacity: 0.6 }}>
                {isBundle
                  ? "Cover image, bundle title, and the total bundle price shown on the storefront card."
                  : "Everything about this single product — image, title, price, link."}
              </span>
            </div>
            <ProductFieldsHoisted errors={errors}
              draft={main}
              prefix="main"
              onField={setMainField}
              onMediaAdd={addMainMedia}
              onMediaRemove={removeMainMedia}
              inputRef={mainFileRef}
              showDescription={true}
            />
          </section>

          {/* Products section — only visible in bundle mode. In item mode
              the accessory block is completely hidden so creators don't
              get confused into building a bundle by mistake. */}
          {isBundle && <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div>
                <div className="jk-eyebrow" style={{ marginBottom: 4 }}>Products in this bundle</div>
                <p className="jk-copy" style={{ fontSize: 12, margin: 0, opacity: 0.7 }}>
                  Add every product that makes up the look — each has its own image, category and Amazon link.
                  Shoppers can buy each one individually or get the whole bundle.
                </p>
              </div>
              <button
                type="button"
                onClick={addAccessory}
                style={{
                  fontSize: 12, fontWeight: 600, padding: "8px 16px",
                  border: "1px solid var(--ink)", background: "transparent",
                  cursor: "pointer", letterSpacing: "0.04em", whiteSpace: "nowrap",
                }}
              >
                + Add product to bundle
              </button>
            </div>

            {accessories.length === 0 && (
              <div style={{ padding: "28px 20px", border: "1px dashed var(--mist)", textAlign: "center" }}>
                <p className="jk-copy" style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>
                  No products yet — click &quot;+ Add product to bundle&quot; once you&apos;ve filled the cover details above.
                </p>
              </div>
            )}

            {accessories.map((acc, i) => (
              <div key={i} style={{ border: "1px solid var(--mist)", marginBottom: 10, background: "#fafaf9" }}>
                {/* Accessory header row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: acc.collapsed ? "none" : "1px solid var(--mist)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 700, opacity: 0.5 }}>
                      Product {i + 1}
                    </span>
                    {acc.title && (
                      <span className="jk-copy" style={{ fontSize: 12, fontStyle: "italic" }}>— {acc.title}</span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => toggleCollapse(i)}
                      style={{ fontSize: 11, padding: "4px 10px", border: "1px solid var(--mist)", background: "transparent", cursor: "pointer" }}
                    >
                      {acc.collapsed ? "Expand" : "Collapse"}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAccessory(i)}
                      style={{ fontSize: 11, padding: "4px 10px", border: "1px solid var(--mist)", background: "transparent", cursor: "pointer", color: "#c00" }}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {!acc.collapsed && (
                  <div style={{ padding: "16px 16px 20px" }}>
                    <ProductFieldsHoisted errors={errors}
                      draft={acc}
                      prefix={`acc${i}`}
                      onField={(k, v) => setAccField(i, k, v)}
                      onMediaAdd={(files) => addAccMedia(i, files)}
                      onMediaRemove={(mIdx) => removeAccMedia(i, mIdx)}
                      showDescription={false}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>}

          {/* Errors & submit */}
          {errors.submit && <p className="jk-error-msg">{errors.submit}</p>}

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", paddingBottom: 8 }}>
            <button type="submit" className="jk-btn" disabled={busy}>
              {busy ? "Submitting…" : isBundle
                ? `Submit bundle${accessories.length > 0 ? ` (${1 + accessories.length} products)` : " (cover only)"} →`
                : "Submit item →"}
            </button>
            <button
              type="button"
              className="jk-btn-ghost"
              disabled={busy}
              onClick={() => {
                main.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview));
                accessories.forEach((acc) => acc.mediaFiles.forEach((m) => URL.revokeObjectURL(m.preview)));
                setMain(emptyProduct(false));
                setAccessories([]);
                if (mainFileRef.current) mainFileRef.current.value = "";
                setErrors({});
              }}
            >
              Reset
            </button>
          </div>
        </form>
      )}

      {/* ── Excel mode ── */}
      {mode === "excel" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <p className="jk-copy" style={{ maxWidth: 540 }}>
            Bulk-add products by downloading the blank Excel template, filling in the mandatory columns
            (<em>title, price, category, amazon_link</em>), and uploading the file back.
            Each row becomes one product with status <strong>pending</strong>.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button type="button" className="jk-btn-ghost" onClick={downloadTemplate}>↓ Download Excel template</button>
          </div>
          <label className="jk-field" style={{ marginTop: 8 }}>
            <span className="jk-label">Upload filled-in spreadsheet</span>
            <input
              type="file" accept=".xlsx,.xls,.csv" className="jk-input"
              onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
              style={{ padding: "10px 0", borderBottom: "1px solid var(--mist)" }}
            />
            {excelFile && <span className="jk-copy" style={{ fontSize: 11, marginTop: 6 }}>Selected: {excelFile.name}</span>}
          </label>
          {errors.excel && <p className="jk-error-msg">{errors.excel}</p>}
          <div>
            <button type="button" className="jk-btn" onClick={submitExcel} disabled={busy || !excelFile}>
              {busy ? "Importing…" : "Import bundles →"}
            </button>
          </div>
        </div>
      )}

      {/* ── Import-link mode ── */}
      {mode === "link" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <p className="jk-copy" style={{ maxWidth: 560 }}>
            Pair your own AI-generated image with the real product it links to. Paste the
            product link, hit <em>Fetch</em>, and the original photo, price and rating are
            pulled in for the admin to check yours against. Everything lands as{" "}
            <strong>pending</strong> until approved.
          </p>

          {/* Item count — bundles only */}
          {isBundle && (
            <div style={{ border: "1px solid var(--mist)", background: "#fafaf9", padding: "16px 18px" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
                <label className="jk-field" style={{ maxWidth: 180 }}>
                  <span className="jk-label">Number of items *</span>
                  <input
                    className="jk-input"
                    type="number"
                    min={1}
                    max={10}
                    value={countInput}
                    onChange={(e) => setCountInput(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="jk-btn-ghost"
                  onClick={applyItemCount}
                  style={{ marginBottom: 2 }}
                >
                  {importItems.length === 0 ? "Create windows" : "Update windows"}
                </button>
              </div>
              <p className="jk-copy" style={{ fontSize: 11, opacity: 0.6, margin: "10px 0 0" }}>
                One window per product in the look (1–10), plus a final window for the
                complete assembled look.
              </p>
            </div>
          )}

          {isBundle && importItems.length === 0 ? (
            <div style={{ padding: "28px 20px", border: "1px dashed var(--mist)", textAlign: "center" }}>
              <p className="jk-copy" style={{ margin: 0, fontSize: 12, opacity: 0.55 }}>
                Set the number of items above to start.
              </p>
            </div>
          ) : (
            <>
              {importItems.map((draft, i) => (
                <ImportWindowHoisted
                  key={i}
                  draft={draft}
                  prefix={`item${i}`}
                  heading={isBundle ? `Item ${i + 1}` : "Item details"}
                  caption={
                    isBundle
                      ? "Your render on the left, the product it links to on the right."
                      : "Your AI-generated image on the left, the original product on the right."
                  }
                  onField={(k, v) => setImportField(i, k, v)}
                  onMediaAdd={(files) => addImportMedia(i, files)}
                  onMediaRemove={(mIdx) => removeImportMedia(i, mIdx)}
                  onFetch={() => fetchScrape(i)}
                  onRemove={isBundle && importItems.length > 1 ? () => removeImportItem(i) : undefined}
                  errors={errors}
                />
              ))}

              {/* Complete-look window — image only, becomes the is_main_look row */}
              {isBundle && (
                <ImportWindowHoisted
                  draft={bundleLook}
                  prefix="bundle"
                  heading="✦ Complete bundle look"
                  caption="The full assembled outfit render. Its price is the total of the items above, added up for you."
                  isBundleLook
                  onField={setBundleLookField}
                  onMediaAdd={addBundleLookMedia}
                  onMediaRemove={removeBundleLookMedia}
                  errors={errors}
                  priceMode={bundlePriceMode}
                  onPriceModeChange={setBundlePriceMode}
                  computedTotal={importItemsTotal}
                />
              )}

              {errors.submit && <p className="jk-error-msg">{errors.submit}</p>}

              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", paddingBottom: 8 }}>
                <button type="button" className="jk-btn" onClick={submitImportLink} disabled={busy}>
                  {busy ? "Submitting…" : isBundle
                    ? `Submit look (${importItems.length + 1} products) →`
                    : "Submit item →"}
                </button>
                <button type="button" className="jk-btn-ghost" onClick={resetImportLink} disabled={busy}>
                  Reset
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
