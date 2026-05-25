"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import JKStyles from "./JKStyles";

type Product = {
  id: string;
  name: string | null;
  short_title: string | null;
  category: string | null;
  price: number | null;
  thumbnail_url: string | null;
  media_url: string | null;
  submission_status: "pending" | "approved" | "rejected";
  is_active: boolean | null;
  owner_user_id: string | null;
};

export default function AdminRemovePanel() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [authState, setAuthState] = useState<"checking" | "guest" | "non_admin" | "admin">("checking");
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("id, name, short_title, category, price, thumbnail_url, media_url, submission_status, is_active, owner_user_id")
      .order("created_at", { ascending: false });
    setProducts((data || []) as Product[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return setAuthState("guest");
      const { data: prof } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
      setAuthState(prof?.role === "admin" ? "admin" : "non_admin");
    })();
  }, [supabase]);

  useEffect(() => {
    if (authState === "admin") refresh();
  }, [authState, refresh]);

  const visible = useMemo(() => {
    const term = filter.trim().toLowerCase();
    if (!term) return products;
    return products.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(term) ||
        (p.short_title || "").toLowerCase().includes(term) ||
        (p.category || "").toLowerCase().includes(term)
    );
  }, [filter, products]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => {
    if (selected.size === visible.length) setSelected(new Set());
    else setSelected(new Set(visible.map((p) => p.id)));
  };

  const removeSelected = async () => {
    if (selected.size === 0) return;
    if (typeof window !== "undefined" && !window.confirm(`Delete ${selected.size} item${selected.size === 1 ? "" : "s"}? This is permanent.`)) return;
    setBusy(true);
    const ids = Array.from(selected);
    const { error } = await supabase.from("products").delete().in("id", ids);
    setBusy(false);
    if (error) return setToast(error.message);
    setToast(`${ids.length} item${ids.length === 1 ? "" : "s"} removed.`);
    setSelected(new Set());
    setProducts((prev) => prev.filter((p) => !ids.includes(p.id)));
  };

  if (authState === "checking") {
    return <main className="jk-root"><JKStyles /><div className="jk-page"><p className="jk-copy">Checking access...</p></div></main>;
  }
  if (authState !== "admin") {
    return (
      <main className="jk-root"><JKStyles />
        <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
          <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
            <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>Admins only.</h2>
            <button className="jk-btn" onClick={() => router.push("/login?redirect=/admin/remove")}>Sign in</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="jk-root">
      <JKStyles />
      <style jsx global>{`
        .ar-row { display: grid; grid-template-columns: 28px 60px 1fr 100px 110px 90px; gap: 12px; align-items: center; padding: 12px; border-bottom: 1px solid var(--mist); }
        .ar-row.head { font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--stone); border-bottom: 1px solid var(--ink); }
        .ar-thumb { width: 60px; height: 60px; background: var(--mist); overflow: hidden; }
        .ar-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .ar-title { font-family: var(--serif); font-size: 16px; line-height: 1.15; }
        .ar-meta { font-size: 11px; color: var(--stone); text-transform: uppercase; letter-spacing: 0.06em; margin-top: 2px; }
      `}</style>
      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Admin · Remove</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>Clear it out.</h1>
            <p className="jk-copy" style={{ marginTop: 14 }}>
              Search and multi-select to remove a bundle or an individual dress. Deletion is permanent.
            </p>
          </div>
          <Link href="/admin" className="jk-back">← Admin home</Link>
        </header>

        <div style={{ display: "flex", gap: 14, alignItems: "flex-end", flexWrap: "wrap" }}>
          <label className="jk-field" style={{ flex: 1, minWidth: 280 }}>
            <span className="jk-label">Search</span>
            <input className="jk-input" placeholder="Title, short title, or category…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </label>
          <button className="jk-btn-ghost" onClick={toggleAll} type="button">
            {selected.size === visible.length && visible.length > 0 ? "Clear all" : "Select all visible"}
          </button>
          <button className="jk-btn" onClick={removeSelected} disabled={busy || selected.size === 0}>
            {busy ? "Removing..." : `Remove selected (${selected.size})`}
          </button>
        </div>

        {toast && (
          <div className="jk-success-msg" role="status" onClick={() => setToast("")} style={{ cursor: "pointer" }}>{toast}</div>
        )}

        <div style={{ marginTop: 18, border: "1px solid var(--mist)" }}>
          <div className="ar-row head">
            <div>✓</div><div></div><div>Title</div><div>Category</div><div>Status</div><div>Price</div>
          </div>
          {loading ? (
            <p className="jk-copy" style={{ padding: 20 }}>Loading...</p>
          ) : visible.length === 0 ? (
            <p className="jk-copy" style={{ padding: 20, textAlign: "center" }}>No products match.</p>
          ) : (
            visible.map((p) => (
              <label key={p.id} className="ar-row" style={{ cursor: "pointer", background: selected.has(p.id) ? "var(--parchment)" : "transparent" }}>
                <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                <div className="ar-thumb">
                  {(p.thumbnail_url || p.media_url) && <img src={p.thumbnail_url || p.media_url || ""} alt="" loading="lazy" />}
                </div>
                <div>
                  <div className="ar-title">{p.short_title || p.name || "Untitled"}</div>
                  <div className="ar-meta">{p.owner_user_id ? "creator" : "admin"} · {(p.name || "").slice(0, 80)}</div>
                </div>
                <div className="jk-eyebrow">{p.category || "—"}</div>
                <div><span className={`jk-status ${p.submission_status}`}>{p.submission_status}</span></div>
                <div className="jk-price">{p.price != null ? `₹${p.price}` : "—"}</div>
              </label>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
