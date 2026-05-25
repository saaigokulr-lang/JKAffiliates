"use client";

/**
 * BundleManagerPanel
 * Lets JK admins (and creators in their own dashboard) manage bundles:
 *   - See all main-look products
 *   - Reorder media_gallery so a different image becomes the cover
 *   - Reorder or remove accessories
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-client";

type MediaItem = {
  url: string;
  type?: string;
  order: number;
  focal_x?: number;
  focal_y?: number;
  zoom_level?: number;
};

type AccessoryProduct = {
  id: string;
  name: string | null;
  short_title: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  media_gallery: MediaItem[] | null;
  category: string | null;
};

type BundleRow = {
  id: string;
  name: string | null;
  short_title: string | null;
  category: string | null;
  price: number | null;
  submission_status: string | null;
  media_gallery: MediaItem[] | null;
  thumbnail_url: string | null;
  media_url: string | null;
  accessories: string[] | null;
  owner_user_id: string | null;
  // resolved
  accessoryProducts: AccessoryProduct[];
};

function firstImageUrl(
  gallery: MediaItem[] | null,
  thumbnail_url: string | null,
  media_url: string | null
): string | null {
  let gal = gallery;
  if (typeof gal === "string") { try { gal = JSON.parse(gal as unknown as string); } catch { gal = null; } }
  if (Array.isArray(gal) && gal.length > 0) {
    const sorted = [...gal].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const img = sorted.find((m) => m.url && m.type !== "video");
    if (img) return img.url;
  }
  return thumbnail_url || media_url || null;
}

function move<T>(arr: T[], from: number, to: number): T[] {
  const a = [...arr];
  const [item] = a.splice(from, 1);
  a.splice(to, 0, item);
  return a;
}

// ─── Single bundle editor ────────────────────────────────────────────────────

function BundleEditor({
  bundle,
  onSaved,
}: {
  bundle: BundleRow;
  onSaved: (updated: BundleRow) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  // local editable state
  const rawGallery: MediaItem[] = useMemo(() => {
    let g = bundle.media_gallery;
    if (typeof g === "string") { try { g = JSON.parse(g as unknown as string); } catch { g = []; } }
    if (!Array.isArray(g)) return [];
    return [...g].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [bundle.media_gallery]);

  const [gallery, setGallery] = useState<MediaItem[]>(rawGallery);
  const [accOrder, setAccOrder] = useState<string[]>(bundle.accessories || []);

  // Reindex order fields
  function reindex(items: MediaItem[]): MediaItem[] {
    return items.map((m, i) => ({ ...m, order: i }));
  }

  function moveImage(from: number, to: number) {
    setGallery((prev) => reindex(move(prev, from, to)));
  }

  function removeImage(idx: number) {
    setGallery((prev) => reindex(prev.filter((_, i) => i !== idx)));
  }

  function moveAcc(from: number, to: number) {
    setAccOrder((prev) => move(prev, from, to));
  }

  function removeAcc(id: string) {
    setAccOrder((prev) => prev.filter((a) => a !== id));
  }

  const save = async () => {
    setSaving(true);
    setToast("");
    const { error } = await supabase
      .from("products")
      .update({
        media_gallery: gallery,
        thumbnail_url: gallery[0]?.url || bundle.thumbnail_url,
        media_url: gallery[0]?.url || bundle.media_url,
        accessories: accOrder.length > 0 ? accOrder : null,
      })
      .eq("id", bundle.id);
    setSaving(false);
    if (error) { setToast(error.message); return; }
    setToast("Saved.");
    onSaved({ ...bundle, media_gallery: gallery, accessories: accOrder });
    setTimeout(() => setToast(""), 3000);
  };

  const coverUrl = gallery[0]?.url || bundle.thumbnail_url || null;

  // Map acc ID → product info
  const accMap = useMemo(() => {
    const m: Record<string, AccessoryProduct> = {};
    bundle.accessoryProducts.forEach((a) => { m[a.id] = a; });
    return m;
  }, [bundle.accessoryProducts]);

  return (
    <div style={{ border: "1px solid var(--mist)", marginBottom: 16 }}>
      {/* Header */}
      <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--mist)", display: "flex", alignItems: "center", gap: 14 }}>
        {/* Cover thumbnail */}
        <div style={{ width: 52, height: 64, flexShrink: 0, overflow: "hidden", background: "var(--mist)", border: "1px solid var(--mist)" }}>
          {coverUrl ? <img src={coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 16 }}>{bundle.short_title || bundle.name || "Untitled"}</div>
          <div style={{ fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--stone)", marginTop: 3 }}>
            {bundle.category || "—"} · {gallery.length} image{gallery.length !== 1 ? "s" : ""} · {accOrder.length} accessory{accOrder.length !== 1 ? "ies" : ""}
          </div>
        </div>
        <span style={{
          fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase",
          padding: "3px 9px", border: "1px solid",
          color: bundle.submission_status === "approved" ? "var(--cream)" : bundle.submission_status === "rejected" ? "#8a2418" : "var(--stone)",
          background: bundle.submission_status === "approved" ? "var(--ink)" : bundle.submission_status === "rejected" ? "rgba(192,57,43,0.06)" : "transparent",
          borderColor: bundle.submission_status === "approved" ? "var(--ink)" : bundle.submission_status === "rejected" ? "rgba(192,57,43,0.45)" : "rgba(122,119,113,0.45)",
        }}>
          {bundle.submission_status || "—"}
        </span>
      </div>

      <div style={{ padding: "16px" }}>

        {/* ── Cover image order ── */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--stone)", marginBottom: 10 }}>
            Cover image order — drag ↑↓ to reorder, first = cover shown on bundle card
          </div>
          {gallery.length === 0 ? (
            <p style={{ fontSize: 12, color: "var(--stone)", fontStyle: "italic" }}>No media uploaded for this bundle.</p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {gallery.map((m, idx) => (
                <div key={idx} style={{
                  position: "relative", width: 86, flexShrink: 0,
                  border: idx === 0 ? "2px solid var(--ink)" : "1px solid var(--mist)",
                }}>
                  {m.type === "video" || /\.(mp4|webm|ogg)$/i.test(m.url) ? (
                    <video src={m.url} muted style={{ width: "100%", aspectRatio: "4/5", objectFit: "cover", display: "block" }} />
                  ) : (
                    <img src={m.url} alt="" style={{ width: "100%", aspectRatio: "4/5", objectFit: "cover", display: "block" }} />
                  )}
                  {idx === 0 && (
                    <span style={{ position: "absolute", bottom: 0, left: 0, right: 0, fontSize: 8, textAlign: "center", background: "var(--ink)", color: "var(--cream)", padding: "2px 0", letterSpacing: "0.1em" }}>COVER</span>
                  )}
                  {/* Controls */}
                  <div style={{ display: "flex", borderTop: "1px solid var(--mist)" }}>
                    <button type="button" disabled={idx === 0} onClick={() => moveImage(idx, idx - 1)}
                      style={{ flex: 1, padding: "4px 0", fontSize: 12, background: "none", border: "none", cursor: idx === 0 ? "default" : "pointer", opacity: idx === 0 ? 0.2 : 0.7 }}>↑</button>
                    <button type="button" disabled={idx === gallery.length - 1} onClick={() => moveImage(idx, idx + 1)}
                      style={{ flex: 1, padding: "4px 0", fontSize: 12, background: "none", border: "none", cursor: idx === gallery.length - 1 ? "default" : "pointer", opacity: idx === gallery.length - 1 ? 0.2 : 0.7 }}>↓</button>
                    <button type="button" onClick={() => removeImage(idx)}
                      style={{ flex: 1, padding: "4px 0", fontSize: 12, background: "none", border: "none", cursor: "pointer", color: "#c0392b", opacity: 0.7 }}>×</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Accessory order ── */}
        {accOrder.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--stone)", marginBottom: 10 }}>
              Accessories — reorder or remove items
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {accOrder.map((id, idx) => {
                const acc = accMap[id];
                const accImg = acc ? firstImageUrl(acc.media_gallery, acc.thumbnail_url, acc.media_url) : null;
                return (
                  <div key={id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid var(--mist)", background: "var(--cream)" }}>
                    <div style={{ width: 36, height: 44, flexShrink: 0, overflow: "hidden", background: "var(--mist)" }}>
                      {accImg ? <img src={accImg} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontFamily: "var(--serif)", fontStyle: "italic" }}>{acc?.short_title || acc?.name || id.slice(0, 8)}</div>
                      <div style={{ fontSize: 10, color: "var(--stone)", letterSpacing: "0.08em", textTransform: "uppercase" }}>{acc?.category || "—"}</div>
                    </div>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button type="button" disabled={idx === 0} onClick={() => moveAcc(idx, idx - 1)}
                        style={{ padding: "4px 8px", fontSize: 12, background: "none", border: "1px solid var(--mist)", cursor: idx === 0 ? "default" : "pointer", opacity: idx === 0 ? 0.25 : 1 }}>↑</button>
                      <button type="button" disabled={idx === accOrder.length - 1} onClick={() => moveAcc(idx, idx + 1)}
                        style={{ padding: "4px 8px", fontSize: 12, background: "none", border: "1px solid var(--mist)", cursor: idx === accOrder.length - 1 ? "default" : "pointer", opacity: idx === accOrder.length - 1 ? 0.25 : 1 }}>↓</button>
                      <button type="button" onClick={() => removeAcc(id)}
                        style={{ padding: "4px 8px", fontSize: 12, background: "none", border: "1px solid rgba(192,57,43,0.3)", color: "#8a2418", cursor: "pointer" }}>Remove</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Save */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            type="button"
            className="jk-btn"
            onClick={save}
            disabled={saving}
            style={{ fontSize: 9, padding: "10px 20px" }}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
          {toast && (
            <span style={{ fontSize: 11, color: toast === "Saved." ? "#2d6a4f" : "#c0392b" }}>{toast}</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main panel ──────────────────────────────────────────────────────────────

export default function BundleManagerPanel({
  ownerUserId,
}: {
  /** If provided, only shows bundles for this creator. If null/undefined, shows all bundles (admin view). */
  ownerUserId?: string | null;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [bundles, setBundles] = useState<BundleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);

    let query = supabase
      .from("products")
      .select("id, name, short_title, category, price, submission_status, media_gallery, thumbnail_url, media_url, accessories, owner_user_id")
      .eq("is_main_look", true)
      .order("submitted_at", { ascending: false });

    if (ownerUserId) {
      query = query.eq("owner_user_id", ownerUserId);
    }

    const { data: rows } = await query;
    const bundleRows = rows || [];

    // Collect all unique accessory IDs
    const allAccIds = [...new Set(bundleRows.flatMap((b) => (b.accessories || []).filter(Boolean)))] as string[];

    const accMap: Record<string, AccessoryProduct> = {};
    if (allAccIds.length > 0) {
      const { data: accRows } = await supabase
        .from("products")
        .select("id, name, short_title, thumbnail_url, media_url, media_gallery, category")
        .in("id", allAccIds);
      (accRows || []).forEach((a) => { accMap[a.id] = a as AccessoryProduct; });
    }

    setBundles(
      bundleRows.map((b) => ({
        ...b,
        accessoryProducts: (b.accessories || []).map((id: string) => accMap[id]).filter(Boolean),
      })) as BundleRow[]
    );
    setLoading(false);
  }, [supabase, ownerUserId]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return bundles;
    const q = search.toLowerCase();
    return bundles.filter((b) => (b.name || "").toLowerCase().includes(q) || (b.short_title || "").toLowerCase().includes(q) || (b.category || "").toLowerCase().includes(q));
  }, [bundles, search]);

  function handleSaved(updated: BundleRow) {
    setBundles((prev) => prev.map((b) => b.id === updated.id ? updated : b));
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <div className="jk-eyebrow">Bundle manager</div>
          <h3 className="jk-display jk-h3" style={{ marginTop: 8, fontStyle: "italic" }}>Manage looks.</h3>
          <p className="jk-copy" style={{ marginTop: 8, maxWidth: 480 }}>
            Reorder images to change which one shows as the cover on bundle cards. Reorder or remove accessories within a bundle.
          </p>
        </div>
      </div>

      {/* Search */}
      <input
        type="text"
        className="jk-input"
        placeholder="Search bundles…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ maxWidth: 320, marginBottom: 20 }}
      />

      {loading ? (
        <p className="jk-copy" style={{ opacity: 0.5 }}>Loading bundles…</p>
      ) : filtered.length === 0 ? (
        <div style={{ padding: "48px 20px", textAlign: "center", border: "1px dashed var(--mist)" }}>
          <p className="jk-copy" style={{ margin: 0, opacity: 0.5 }}>
            {bundles.length === 0 ? "No bundles yet — submit a bundle with 'is main look' to see it here." : "No bundles match your search."}
          </p>
        </div>
      ) : (
        filtered.map((b) => (
          <BundleEditor key={b.id} bundle={b} onSaved={handleSaved} />
        ))
      )}
    </div>
  );
}
