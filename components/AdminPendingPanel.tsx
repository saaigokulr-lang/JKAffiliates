"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import JKStyles from "./JKStyles";

type MediaEntry = { url: string; type: "image" | "video"; order: number };

type PendingRow = {
  id: string;
  name: string | null;
  short_title: string | null;
  description: string | null;
  category: string | null;
  price: number | null;
  discount_price: number | null;
  amazon_link: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  media_gallery: MediaEntry[] | null;
  badge: string | null;
  rating: number | null;
  review_count: number | null;
  view_count: number | null;
  owner_user_id: string | null;
  submitted_at: string | null;
  submission_status: "pending" | "approved" | "rejected";
  submission_note: string | null;
  owner?: { full_name: string | null; brand_name: string | null; email: string | null; role: string | null } | null;
};

const FIELDS_SELECT =
  "id, name, short_title, description, category, price, discount_price, amazon_link, thumbnail_url, media_url, media_gallery, badge, rating, review_count, view_count, owner_user_id, submitted_at, submission_status, submission_note";

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** A small gallery strip for a single submission card */
function MediaStrip({ gallery, thumb, media }: { gallery: MediaEntry[] | null; thumb: string | null; media: string | null }) {
  const [active, setActive] = useState(0);

  const items: MediaEntry[] = useMemo(() => {
    if (gallery && gallery.length > 0) {
      return [...gallery].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    // Fallback: build a synthetic list from single urls
    const fallback: MediaEntry[] = [];
    if (thumb) fallback.push({ url: thumb, type: "image", order: 0 });
    if (media && media !== thumb) fallback.push({ url: media, type: "image", order: 1 });
    return fallback;
  }, [gallery, thumb, media]);

  if (items.length === 0) {
    return (
      <div style={{ width: 140, aspectRatio: "4/5", background: "var(--mist)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: 11, opacity: 0.4 }}>No image</span>
      </div>
    );
  }

  const current = items[active];

  return (
    <div style={{ width: 140, flexShrink: 0 }}>
      {/* Main preview */}
      <div style={{ width: 140, aspectRatio: "4/5", overflow: "hidden", background: "var(--mist)", position: "relative" }}>
        {current.type === "video" ? (
          <video src={current.url} muted controls playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <img src={current.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
        {/* image counter badge */}
        <span style={{
          position: "absolute", bottom: 6, right: 6,
          background: "rgba(0,0,0,0.55)", color: "#fff",
          fontSize: 10, letterSpacing: "0.08em", padding: "2px 7px",
          borderRadius: 2,
        }}>
          {active + 1} / {items.length}
        </span>
      </div>

      {/* Thumbnail strip — only render if >1 item */}
      {items.length > 1 && (
        <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
          {items.map((m, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              style={{
                width: 30, height: 30, padding: 0, border: i === active ? "2px solid var(--ink)" : "1px solid var(--mist)",
                background: "var(--mist)", cursor: "pointer", overflow: "hidden", flexShrink: 0,
              }}
              title={m.type === "video" ? "Video" : `Image ${i + 1}`}
            >
              {m.type === "video" ? (
                <span style={{ fontSize: 14, lineHeight: "30px", display: "block", textAlign: "center" }}>▶</span>
              ) : (
                <img src={m.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Media count summary */}
      <div style={{ marginTop: 6, fontSize: 11, opacity: 0.6, letterSpacing: "0.08em" }}>
        {items.filter(m => m.type === "image").length} image{items.filter(m => m.type === "image").length !== 1 ? "s" : ""}
        {items.filter(m => m.type === "video").length > 0 && ` · ${items.filter(m => m.type === "video").length} video${items.filter(m => m.type === "video").length !== 1 ? "s" : ""}`}
      </div>
    </div>
  );
}

export default function AdminPendingPanel() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [rows, setRows] = useState<PendingRow[]>([]);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [loading, setLoading] = useState(true);
  const [authState, setAuthState] = useState<"checking" | "guest" | "non_admin" | "admin">("checking");
  const [toast, setToast] = useState("");
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);

    // Try the FK join first (works once migration has run).
    // Fall back to a plain select + separate profiles lookup if the FK
    // constraint isn't in the schema cache yet.
    let rowsData: PendingRow[] | null = null;

    const { data: joined, error: joinError } = await supabase
      .from("products")
      .select(
        `${FIELDS_SELECT}, owner:profiles!products_owner_user_id_fkey(full_name, brand_name, email, role)`
      )
      .eq("submission_status", filter)
      .order("submitted_at", { ascending: false });

    if (!joinError) {
      rowsData = (joined as unknown as PendingRow[]) || [];
    } else {
      // FK not yet in schema cache — fetch products then enrich with profiles
      const { data: plain, error: plainError } = await supabase
        .from("products")
        .select(FIELDS_SELECT)
        .eq("submission_status", filter)
        .order("submitted_at", { ascending: false });

      if (plainError) {
        setToast(plainError.message);
        setLoading(false);
        return;
      }

      const baseRows = (plain || []) as Omit<PendingRow, "owner">[];

      const ownerIds = [...new Set(baseRows.map((r) => r.owner_user_id).filter(Boolean))] as string[];
      let profileMap: Record<string, PendingRow["owner"]> = {};
      if (ownerIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name, brand_name, email, role")
          .in("id", ownerIds);
        (profiles || []).forEach((p: { id: string; full_name: string | null; brand_name: string | null; email: string | null; role: string | null }) => {
          profileMap[p.id] = { full_name: p.full_name, brand_name: p.brand_name, email: p.email, role: p.role };
        });
      }

      rowsData = baseRows.map((r) => ({
        ...r,
        owner: r.owner_user_id ? (profileMap[r.owner_user_id] ?? null) : null,
      })) as PendingRow[];
    }

    setRows(rowsData || []);
    setLoading(false);
  }, [filter, supabase]);

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { setAuthState("guest"); return; }
      const { data: prof } = await supabase
        .from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
      setAuthState(prof?.role === "admin" ? "admin" : "non_admin");
    })();
  }, [supabase]);

  useEffect(() => {
    if (authState === "admin") refresh();
  }, [authState, refresh]);

  const approve = async (id: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("products")
      .update({
        submission_status: "approved",
        is_active: true,
        status: "published",
        reviewed_at: new Date().toISOString(),
        reviewed_by: auth.user?.id,
      })
      .eq("id", id);
    if (error) { setToast(`Approve failed: ${error.message}`); return; }
    setToast("Approved — now live in the public shop.");
    refresh();
  };

  const reject = async (id: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("products")
      .update({
        submission_status: "rejected",
        is_active: false,
        submission_note: noteText.trim() || null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: auth.user?.id,
      })
      .eq("id", id);
    if (error) { setToast(`Reject failed: ${error.message}`); return; }
    setNoteFor(null);
    setNoteText("");
    setToast("Rejected. The creator will see this in their dashboard.");
    refresh();
  };

  // ── Auth guards ─────────────────────────────────────────────────────────────
  if (authState === "checking") return (
    <main className="jk-root"><JKStyles />
      <div className="jk-page"><p className="jk-copy">Checking access...</p></div>
    </main>
  );

  if (authState === "guest") return (
    <main className="jk-root"><JKStyles />
      <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
          <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>Admin only.</h2>
          <p className="jk-copy" style={{ margin: "16px auto 22px" }}>Sign in with an admin account to view pending submissions.</p>
          <button className="jk-btn" onClick={() => router.push("/login?redirect=/admin/pending")}>Sign in</button>
        </div>
      </div>
    </main>
  );

  if (authState === "non_admin") return (
    <main className="jk-root"><JKStyles />
      <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
          <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>Not authorised.</h2>
          <p className="jk-copy" style={{ margin: "16px auto 22px" }}>
            Your account isn&apos;t an admin. Ask an admin to set <code>profiles.role = &apos;admin&apos;</code> for you.
          </p>
          <button className="jk-btn-ghost" onClick={() => router.push("/")}>Back to store</button>
        </div>
      </div>
    </main>
  );

  // ── Main panel ───────────────────────────────────────────────────────────────
  return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Admin · Submissions</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>Review queue.</h1>
            <p className="jk-copy" style={{ marginTop: 14 }}>
              Approve a bundle to push it to the public marketplace. Reject with a note to send it back to the creator.
            </p>
          </div>
        </header>

        {toast && (
          <div className="jk-success-msg" role="status" onClick={() => setToast("")} style={{ cursor: "pointer" }}>{toast}</div>
        )}

        <div className="jk-tabs" style={{ marginBottom: 20 }}>
          {(["pending", "approved", "rejected"] as const).map((t) => (
            <button key={t} type="button" className={`jk-tab${filter === t ? " active" : ""}`} onClick={() => setFilter(t)}>
              {t}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="jk-copy">Loading...</p>
        ) : rows.length === 0 ? (
          <div style={{ textAlign: "center", padding: "80px 20px", border: "1px dashed var(--mist)" }}>
            <h3 className="jk-display jk-h3" style={{ fontStyle: "italic" }}>Nothing {filter}.</h3>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {rows.map((r) => (
              <article key={r.id} className="jk-card" style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>

                {/* ── Media gallery strip ── */}
                <MediaStrip gallery={r.media_gallery} thumb={r.thumbnail_url} media={r.media_url} />

                {/* ── Product details ── */}
                <div style={{ flex: 1, minWidth: 0 }}>

                  {/* Creator info + submitted time */}
                  <div className="jk-eyebrow" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 6 }}>
                    <span>{r.owner?.role || "creator"} · {r.owner?.brand_name || r.owner?.full_name || r.owner?.email || r.owner_user_id?.slice(0, 8)}</span>
                    <span style={{ opacity: 0.5 }}>submitted {fmtDate(r.submitted_at)}</span>
                  </div>

                  {/* Name + short title */}
                  <h3 className="jk-display jk-h3" style={{ margin: "0 0 2px" }}>{r.name || "—"}</h3>
                  {r.short_title && r.short_title !== r.name && (
                    <div className="jk-copy" style={{ fontSize: 12, opacity: 0.6, marginBottom: 4 }}>Short: {r.short_title}</div>
                  )}

                  {/* Description */}
                  {r.description && (
                    <p className="jk-copy" style={{ fontSize: 13, margin: "6px 0 8px", maxWidth: 520 }}>{r.description}</p>
                  )}

                  {/* Meta row: category + badge */}
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8, alignItems: "center" }}>
                    {r.category && <span className="jk-bundle-meta">{r.category}</span>}
                    {r.badge && (
                      <span style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", background: "var(--ink)", color: "var(--cream)", padding: "2px 8px" }}>
                        {r.badge}
                      </span>
                    )}
                  </div>

                  {/* Price */}
                  <div style={{ display: "flex", gap: 10, alignItems: "baseline", marginBottom: 8 }}>
                    <span className="jk-price">
                      {r.discount_price != null ? `₹${r.discount_price}` : r.price != null ? `₹${r.price}` : "No price"}
                    </span>
                    {r.discount_price != null && r.price != null && (
                      <span className="jk-price-strike">₹{r.price}</span>
                    )}
                    {r.discount_price != null && r.price != null && (
                      <span style={{ fontSize: 11, color: "green" }}>
                        {Math.round((1 - r.discount_price / r.price) * 100)}% off
                      </span>
                    )}
                  </div>

                  {/* Ratings */}
                  {(r.rating != null || r.review_count != null) && (
                    <div className="jk-eyebrow" style={{ marginBottom: 8 }}>
                      {r.rating != null && `★ ${r.rating}`}
                      {r.review_count != null && ` · ${r.review_count} reviews`}
                      {r.view_count != null && ` · ${r.view_count} views`}
                    </div>
                  )}

                  {/* Amazon / source link */}
                  {r.amazon_link && (
                    <a
                      href={r.amazon_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jk-eyebrow"
                      style={{ display: "inline-block", marginBottom: 10, textDecoration: "underline", textUnderlineOffset: 3, wordBreak: "break-all" }}
                    >
                      Source link ↗
                    </a>
                  )}

                  {/* Rejection note (shown in rejected tab) */}
                  {filter === "rejected" && r.submission_note && (
                    <div style={{ marginTop: 8, padding: "8px 12px", background: "var(--mist)", fontSize: 12 }}>
                      <span className="jk-eyebrow" style={{ opacity: 0.6 }}>Rejection note: </span>{r.submission_note}
                    </div>
                  )}
                </div>

                {/* ── Actions ── */}
                <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 160, flexShrink: 0 }}>
                  {filter === "pending" && (
                    <>
                      <button className="jk-btn" onClick={() => approve(r.id)}>Approve</button>
                      {noteFor === r.id ? (
                        <>
                          <textarea
                            className="jk-textarea"
                            placeholder="Reason (optional)"
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            rows={3}
                          />
                          <button className="jk-btn-ghost" onClick={() => reject(r.id)}>Confirm reject</button>
                          <button className="jk-back" onClick={() => { setNoteFor(null); setNoteText(""); }}>Cancel</button>
                        </>
                      ) : (
                        <button className="jk-btn-ghost" onClick={() => { setNoteFor(r.id); setNoteText(""); }}>Reject</button>
                      )}
                    </>
                  )}
                  {filter !== "pending" && (
                    <span className={`jk-status ${r.submission_status}`}>{r.submission_status}</span>
                  )}
                  {/* Re-review: move rejected back to pending */}
                  {filter === "rejected" && (
                    <button
                      className="jk-btn-ghost"
                      style={{ fontSize: 11 }}
                      onClick={async () => {
                        await supabase.from("products").update({ submission_status: "pending", submission_note: null }).eq("id", r.id);
                        setToast("Moved back to pending.");
                        refresh();
                      }}
                    >
                      Re-open
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
