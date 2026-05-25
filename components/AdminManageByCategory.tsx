"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import JKStyles from "./JKStyles";

type MediaItem = { url: string; type?: string; order?: number };
type StatusFilter = "all" | "pending" | "approved" | "rejected";

type Product = {
  id: string;
  name: string | null;
  short_title: string | null;
  category: string | null;
  price: number | null;
  discount_price: number | null;
  amazon_link: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  media_gallery: MediaItem[] | string | null;
  is_active: boolean | null;
  is_main_look: boolean | null;
  status: string | null;
  submission_status: string | null;
  owner_user_id: string | null;
};

/** Parse media_gallery whether it comes back as a JS array or a raw JSON string */
function parseGallery(raw: MediaItem[] | string | null): MediaItem[] {
  if (!raw) return [];
  if (typeof raw === "string") {
    try { return JSON.parse(raw) as MediaItem[]; } catch { return []; }
  }
  return Array.isArray(raw) ? raw : [];
}

/** Return the best cover image/video for a product card */
function cover(p: Product): { url: string; type: "image" | "video" } | null {
  const gal = parseGallery(p.media_gallery)
    .filter((m) => m?.url)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  if (gal.length > 0) {
    const first = gal[0];
    return {
      url: first.url,
      type: (first.type === "video" || /\.(mp4|webm|ogg)$/i.test(first.url)) ? "video" : "image",
    };
  }
  const fallback = p.thumbnail_url || p.media_url;
  if (!fallback) return null;
  return { url: fallback, type: /\.(mp4|webm|ogg)$/i.test(fallback) ? "video" : "image" };
}

/** Normalise category so "dress" / "DRESS" / "Dress" all group together */
function normaliseCategory(raw: string | null): string {
  if (!raw || !raw.trim()) return "Uncategorised";
  const s = raw.trim();
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

export default function AdminManageByCategory() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [authState, setAuthState] = useState<"checking" | "guest" | "non_admin" | "admin">("checking");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [toast, setToast] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, short_title, category, price, discount_price, amazon_link, thumbnail_url, media_url, media_gallery, is_active, is_main_look, status, submission_status, owner_user_id"
      )
      .order("created_at", { ascending: false });
    if (error) setToast(error.message);
    setProducts((data || []) as Product[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return setAuthState("guest");
      const { data: prof } = await supabase
        .from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
      setAuthState(prof?.role === "admin" ? "admin" : "non_admin");
    })();
  }, [supabase]);

  useEffect(() => { if (authState === "admin") refresh(); }, [authState, refresh]);

  // ── Derived lists ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => {
      // treat null submission_status (legacy admin-uploaded) as approved
      const status = p.submission_status ?? "approved";
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!term) return true;
      return (
        (p.name || "").toLowerCase().includes(term) ||
        (p.short_title || "").toLowerCase().includes(term) ||
        (p.category || "").toLowerCase().includes(term)
      );
    });
  }, [products, search, statusFilter]);

  /** Bundles = is_main_look true */
  const bundles = useMemo(() => filtered.filter((p) => p.is_main_look === true), [filtered]);

  /** Individual items = not a bundle */
  const individuals = useMemo(() => filtered.filter((p) => p.is_main_look !== true), [filtered]);

  /** Category groups for individual items, sorted A-Z */
  const categoryGroups = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of individuals) {
      const key = normaliseCategory(p.category);
      map.set(key, [...(map.get(key) || []), p]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [individuals]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleApprove = async (id: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from("products").update({
      submission_status: "approved", is_active: true, status: "published",
      reviewed_at: new Date().toISOString(), reviewed_by: auth.user?.id,
    }).eq("id", id);
    if (error) return setToast(error.message);
    setToast("Approved — live in marketplace.");
    refresh();
  };

  const handleToggleActive = async (p: Product) => {
    const { error } = await supabase.from("products").update({ is_active: !p.is_active }).eq("id", p.id);
    if (error) return setToast(error.message);
    refresh();
  };

  const handleRemove = async (id: string, name: string) => {
    if (!window.confirm(`Remove "${name}"? This permanently deletes the product.`)) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return setToast(error.message);
    setToast("Removed.");
    setProducts((prev) => prev.filter((x) => x.id !== id));
  };

  // ── Auth guards ───────────────────────────────────────────────────────────
  if (authState === "checking") return (
    <main className="jk-root"><JKStyles /><div className="jk-page"><p className="jk-copy">Checking access...</p></div></main>
  );
  if (authState !== "admin") return (
    <main className="jk-root"><JKStyles />
      <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
          <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>Admins only.</h2>
          <button className="jk-btn" onClick={() => router.push("/login?redirect=/admin/manage")}>Sign in</button>
        </div>
      </div>
    </main>
  );

  const totalShown = filtered.length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <main className="jk-root">
      <JKStyles />
      <style jsx global>{`
        .am-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; }
        .am-card { position: relative; background: var(--cream); border: 1px solid var(--mist); display: flex; flex-direction: column; overflow: hidden; transition: border-color 0.2s, transform 0.2s; }
        .am-card:hover { border-color: var(--ink); transform: translateY(-2px); }
        .am-cover { aspect-ratio: 1 / 1; background: var(--mist); overflow: hidden; position: relative; display: flex; align-items: center; justify-content: center; }
        .am-cover img, .am-cover video { width: 100%; height: 100%; object-fit: cover; display: block; }
        .am-no-media { font-size: 10px; opacity: 0.35; letter-spacing: 0.08em; text-transform: uppercase; }
        .am-body { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 4px; flex: 1; }
        .am-title { font-family: var(--serif); font-size: 14px; font-weight: 400; line-height: 1.2; letter-spacing: -0.01em; min-height: 34px; }
        .am-price { font-family: var(--serif); font-size: 14px; font-style: italic; color: var(--ink); }
        .am-cat-label { font-size: 9px; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.45; }
        .am-actions { display: flex; gap: 4px; padding: 0 8px 10px; flex-wrap: wrap; }
        .am-mini { font-size: 9px; font-weight: 300; letter-spacing: 0.1em; text-transform: uppercase; padding: 5px 8px; border: 1px solid var(--mist); background: transparent; color: var(--ink); cursor: pointer; transition: background 0.15s, color 0.15s; }
        .am-mini:hover { background: var(--ink); color: var(--cream); }
        .am-mini.danger { color: #8a2418; border-color: rgba(192,57,43,0.4); }
        .am-mini.danger:hover { background: #8a2418; color: var(--cream); }
        .am-mini.good { color: #2d6a4f; border-color: rgba(45,106,79,0.4); }
        .am-mini.good:hover { background: #2d6a4f; color: var(--cream); }
        .am-status-dot { position: absolute; top: 8px; left: 8px; padding: 3px 7px; font-size: 8px; letter-spacing: 0.14em; text-transform: uppercase; background: var(--cream); border: 1px solid var(--mist); }
        .am-status-dot.pending { color: #7c5c00; border-color: rgba(200,150,0,0.4); }
        .am-status-dot.approved { color: #2d6a4f; border-color: rgba(45,106,79,0.5); }
        .am-status-dot.rejected { color: #8a2418; border-color: rgba(192,57,43,0.4); }
        .am-bundle-badge { position: absolute; top: 8px; right: 8px; padding: 3px 7px; font-size: 8px; letter-spacing: 0.14em; text-transform: uppercase; background: var(--ink); color: var(--cream); }
        .am-cat-head { display: flex; align-items: baseline; justify-content: space-between; padding: 14px 0 12px; margin: 24px 0 14px; border-bottom: 1px solid var(--mist); position: sticky; top: 0; background: var(--cream); z-index: 2; }
        .am-bundles-flag { background: var(--ink); color: var(--cream); padding: 3px 10px; font-size: 8px; letter-spacing: 0.18em; text-transform: uppercase; display: inline-block; margin-bottom: 8px; }
      `}</style>

      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Admin · Manage by category</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>The library.</h1>
            <p className="jk-copy" style={{ marginTop: 14 }}>
              Bundles (complete looks) appear at the top. Individual items are grouped by category below.
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            <Link href="/admin" className="jk-back">← Admin home</Link>
            <Link href="/admin/full" className="jk-eyebrow" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Legacy admin →</Link>
          </div>
        </header>

        {/* Search + status tabs */}
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="jk-field" style={{ flex: "1 1 260px", maxWidth: 400 }}>
            <span className="jk-label">Search</span>
            <input className="jk-input" placeholder="Title, short title, or category…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>
        <div className="jk-tabs" style={{ marginTop: 14, marginBottom: 6 }}>
          {STATUS_TABS.map((t) => (
            <button key={t.key} type="button" className={`jk-tab${statusFilter === t.key ? " active" : ""}`} onClick={() => setStatusFilter(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="jk-copy" style={{ fontSize: 11, marginBottom: 24 }}>
          {loading ? "Loading…" : `${totalShown} of ${products.length} products · ${bundles.length} bundle${bundles.length !== 1 ? "s" : ""} · ${categoryGroups.length} categor${categoryGroups.length === 1 ? "y" : "ies"}`}
        </p>

        {toast && (
          <div className="jk-success-msg" role="status" onClick={() => setToast("")} style={{ cursor: "pointer" }}>{toast}</div>
        )}

        {loading ? (
          <p className="jk-copy">Loading products...</p>
        ) : totalShown === 0 ? (
          <div style={{ textAlign: "center", padding: "80px 20px", border: "1px dashed var(--mist)" }}>
            <h3 className="jk-display jk-h3" style={{ fontStyle: "italic" }}>No products match.</h3>
          </div>
        ) : (
          <>
            {/* ── Bundles section ── */}
            {bundles.length > 0 && (
              <section>
                <div className="am-cat-head">
                  <div>
                    <div className="am-bundles-flag">Complete looks</div>
                    <h2 className="jk-display jk-h2" style={{ fontStyle: "italic", marginTop: 4 }}>Bundles</h2>
                  </div>
                  <span className="jk-eyebrow">{bundles.length} item{bundles.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="am-grid">
                  {bundles.map((p) => (
                    <ProductCard key={p.id} p={p} isBundle onApprove={handleApprove} onToggle={handleToggleActive} onRemove={handleRemove} />
                  ))}
                </div>
              </section>
            )}

            {/* ── Individual items by category ── */}
            {categoryGroups.map(([cat, items]) => (
              <section key={cat}>
                <div className="am-cat-head">
                  <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>{cat}</h2>
                  <span className="jk-eyebrow">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="am-grid">
                  {items.map((p) => (
                    <ProductCard key={p.id} p={p} onApprove={handleApprove} onToggle={handleToggleActive} onRemove={handleRemove} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </main>
  );
}

// ── Sub-component: single product card ───────────────────────────────────────
function ProductCard({
  p,
  isBundle = false,
  onApprove,
  onToggle,
  onRemove,
}: {
  p: Product;
  isBundle?: boolean;
  onApprove: (id: string) => void;
  onToggle: (p: Product) => void;
  onRemove: (id: string, name: string) => void;
}) {
  const c = cover(p);
  // Legacy admin-uploaded rows have null submission_status — treat as approved
  const status = p.submission_status ?? "approved";

  return (
    <article className="am-card" title={p.name || ""}>
      <div className="am-cover">
        {c?.type === "video" ? (
          <video src={c.url} muted loop playsInline preload="metadata" />
        ) : c ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.url} alt={p.name || ""} loading="lazy" />
        ) : (
          <span className="am-no-media">No media</span>
        )}
        <span className={`am-status-dot ${status}`}>{status}</span>
        {isBundle && <span className="am-bundle-badge">Bundle</span>}
      </div>
      <div className="am-body">
        <div className="am-title">{p.short_title || p.name}</div>
        <div className="am-price">
          {p.discount_price != null ? `₹${p.discount_price}` : p.price != null ? `₹${p.price}` : "—"}
        </div>
        {p.category && <div className="am-cat-label">{p.category}</div>}
      </div>
      <div className="am-actions">
        <Link href={`/admin/full#product-${p.id}`} className="am-mini">Edit</Link>
        {status === "pending" && (
          <button className="am-mini good" onClick={() => onApprove(p.id)}>Approve</button>
        )}
        <button className="am-mini" onClick={() => onToggle(p)}>
          {p.is_active ? "Hide" : "Show"}
        </button>
        <button className="am-mini danger" onClick={() => onRemove(p.id, p.name || "")}>Remove</button>
      </div>
    </article>
  );
}
