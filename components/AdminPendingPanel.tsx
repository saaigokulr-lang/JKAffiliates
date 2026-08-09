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
  price_anchor: number | null;
  discount_price: number | null;
  amazon_link: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  media_gallery: MediaEntry[] | null;
  /** Scraped originals — every image the source listing had. */
  image_urls: string[] | null;
  badge: string | null;
  rating: number | null;
  review_count: number | null;
  view_count: number | null;
  owner_user_id: string | null;
  submitted_at: string | null;
  status?: string | null;
  submission_status: "pending" | "approved" | "rejected";
  submission_note: string | null;
  // Bundle grouping
  is_main_look: boolean | null;
  accessories: string[] | null;
  // Paste-a-link provenance — null on manually-entered rows.
  source_url: string | null;
  source_platform: string | null;
  original_image_url: string | null;
  ai_image_url: string | null;
  scraped_price: number | null;
  scraped_rating: number | null;
  scraped_reviews_count: string | null;
  owner?: { full_name: string | null; brand_name: string | null; email: string | null; role: string | null } | null;
};

/** A main-look row plus the accessory rows it points at. */
type SubmissionGroup = {
  main: PendingRow;
  children: PendingRow[];
};

const BASE_FIELDS_SELECT =
  "id, name, short_title, description, category, price, price_anchor, discount_price, amazon_link, thumbnail_url, media_url, media_gallery, image_urls, badge, rating, review_count, view_count, owner_user_id, submitted_at, status, submission_status, submission_note, is_main_look, accessories";

/**
 * Added by 20260727120000_add_import_link_provenance.sql. Selected separately
 * so the queue still loads on a database where that migration has not been
 * applied — asking for an unknown column fails the whole query.
 */
const PROVENANCE_SELECT =
  "source_url, source_platform, original_image_url, ai_image_url, scraped_price, scraped_rating, scraped_reviews_count";

const FIELDS_SELECT = `${BASE_FIELDS_SELECT}, ${PROVENANCE_SELECT}`;

function isUnknownColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "PGRST204" || /column .* does not exist|Could not find the .* column/i.test(error.message ?? "");
}

/** Flipped false the first time the provenance columns come back missing. */
let provenanceAvailable = true;

function getVisibleStatus(row: Pick<PendingRow, "submission_status"> & { status?: string | null }, fallback: "pending" | "approved" | "rejected") {
  const status = (row.submission_status || row.status || fallback || "pending").toLowerCase();
  if (status === "approved" || status === "rejected" || status === "pending") return status;
  return fallback;
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/**
 * A small gallery strip for a single submission card.
 * `primary` (the creator's AI render) is pulled to the front when present;
 * `width` lets the same component serve the item rows and the larger
 * main-look block.
 */
function MediaStrip({ gallery, thumb, media, primary = null, width = 140 }: {
  gallery: MediaEntry[] | null;
  thumb: string | null;
  media: string | null;
  primary?: string | null;
  width?: number;
}) {
  const [active, setActive] = useState(0);

  const items: MediaEntry[] = useMemo(() => {
    const base: MediaEntry[] = gallery && gallery.length > 0
      ? [...gallery].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      // Fallback: build a synthetic list from single urls
      : [
          ...(thumb ? [{ url: thumb, type: "image" as const, order: 0 }] : []),
          ...(media && media !== thumb ? [{ url: media, type: "image" as const, order: 1 }] : []),
        ];

    if (!primary) return base;
    // The AI render leads; it is what the shopper sees on the storefront card.
    return [
      { url: primary, type: "image" as const, order: -1 },
      ...base.filter((entry) => entry.url !== primary),
    ];
  }, [gallery, thumb, media, primary]);

  if (items.length === 0) {
    return (
      <div style={{ width, aspectRatio: "4/5", background: "var(--mist)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: 11, opacity: 0.4 }}>No image</span>
      </div>
    );
  }

  const current = items[active];

  return (
    <div style={{ width, flexShrink: 0 }}>
      {/* Main preview */}
      <div style={{ width, aspectRatio: "4/5", overflow: "hidden", background: "var(--mist)", position: "relative" }}>
        {current.type === "video" ? (
          <video src={current.url} muted controls playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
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
                // eslint-disable-next-line @next/next/no-img-element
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

const IMAGE_WIDTH = 170;

/** The hairline running from an image out to its link, as in the sketch. */
function ConnectorLink({ href, label }: { href: string | null; label: string }) {
  if (!href) {
    return (
      <div className="jk-cmp-connector">
        <span className="jk-cmp-rule" />
        <span className="jk-eyebrow" style={{ opacity: 0.4, whiteSpace: "nowrap" }}>No link</span>
      </div>
    );
  }
  return (
    <div className="jk-cmp-connector">
      <span className="jk-cmp-rule" />
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="jk-eyebrow"
        style={{ textDecoration: "underline", textUnderlineOffset: 3, whiteSpace: "nowrap" }}
      >
        {label} ↗
      </a>
    </div>
  );
}

/**
 * One product, read as a comparison: what the creator made on the left, the
 * original it links to on the right, deliberate space between them.
 */
function ComparisonRow({ row, onRejectItem, canReject }: {
  row: PendingRow;
  onRejectItem: () => void;
  canReject: boolean;
}) {
  /**
   * Which image belongs in which column.
   *
   * `ai_image_url` is the creator's own render and always wins. Without one,
   * ownership tells the two cases apart: a creator's manual submission carries
   * their uploads in `media_gallery`, whereas an ownerless admin paste-a-link
   * draft carries the *scraped* photos there. Those belong on the right — the
   * left column must never show a marketplace photo as the creator's work.
   */
  const isCreatorSubmission = Boolean(row.owner_user_id);
  const hasCreatorImage = Boolean(row.ai_image_url) || isCreatorSubmission;

  // Every scraped image, cover first — image_urls holds the full set, with the
  // single original_image_url as the fallback for older rows. An ownerless
  // admin draft keeps its scraped photos in media_gallery instead.
  const originalGallery: MediaEntry[] = useMemo(() => {
    const urls: string[] = [];
    if (row.original_image_url) urls.push(row.original_image_url);
    if (row.image_urls) urls.push(...row.image_urls);
    if (!isCreatorSubmission) {
      if (row.media_gallery) urls.push(...row.media_gallery.map((m) => m.url));
      if (row.thumbnail_url) urls.push(row.thumbnail_url);
      if (row.media_url) urls.push(row.media_url);
    }
    const seen = new Set<string>();
    return urls
      .filter((url) => url && !seen.has(url) && (seen.add(url), true))
      .map((url, order) => ({ url, type: "image" as const, order }));
  }, [row.original_image_url, row.image_urls, row.media_gallery, row.thumbnail_url, row.media_url, isCreatorSubmission]);

  // Scraped values first, falling back to the row's own so manually-entered
  // products still read something rather than a column of dashes.
  const price = row.scraped_price ?? row.discount_price ?? row.price;
  const struck = row.price_anchor ?? (row.discount_price != null ? row.price : null);
  const rating = row.scraped_rating ?? row.rating;
  const reviews = row.scraped_reviews_count ?? (row.review_count != null ? String(row.review_count) : null);

  return (
    <div className="jk-cmp">
      {/* ── Left: what the creator made ── */}
      <div className="jk-cmp-side">
        <div>
          <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Creator&apos;s image</div>
          {hasCreatorImage ? (
            <MediaStrip
              gallery={row.media_gallery}
              thumb={row.thumbnail_url}
              media={row.media_url}
              primary={row.ai_image_url}
              width={IMAGE_WIDTH}
            />
          ) : (
            <div
              style={{
                width: IMAGE_WIDTH, aspectRatio: "4/5", border: "1px dashed var(--stone)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <span className="jk-eyebrow" style={{ opacity: 0.5 }}>No image</span>
            </div>
          )}
          {row.short_title && (
            <div className="jk-copy" style={{ fontSize: 12, marginTop: 8, fontStyle: "italic" }}>
              {row.short_title}
            </div>
          )}
        </div>
        <ConnectorLink href={row.amazon_link} label="Product link" />
      </div>

      {/* ── Middle: the separation is the design ── */}
      <div className="jk-cmp-divider" aria-hidden="true" />

      {/* ── Right: the original it was scraped from ── */}
      <div className="jk-cmp-side">
        <div>
          <div className="jk-eyebrow" style={{ marginBottom: 8 }}>
            Original{row.source_platform ? ` · ${row.source_platform}` : ""}
          </div>
          {originalGallery.length > 0 ? (
            <MediaStrip
              gallery={originalGallery}
              thumb={null}
              media={null}
              width={IMAGE_WIDTH}
            />
          ) : (
            // Keep the row symmetrical — a collapsed right side reads as a
            // layout bug rather than "this one was entered by hand".
            <div
              style={{
                width: IMAGE_WIDTH, aspectRatio: "4/5", border: "1px dashed var(--stone)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <span className="jk-eyebrow" style={{ opacity: 0.5 }}>Not scraped</span>
            </div>
          )}
        </div>

        <div style={{ minWidth: 0 }}>
          <ConnectorLink href={row.source_url} label="Source link" />

          <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", marginTop: 12 }}>
            <span className="jk-price">{price != null ? `₹${price.toLocaleString("en-IN")}` : "No price"}</span>
            {struck != null && struck !== price && <span className="jk-price-strike">₹{struck.toLocaleString("en-IN")}</span>}
          </div>

          {(rating != null || reviews) && (
            <div className="jk-eyebrow" style={{ marginTop: 6 }}>
              {rating != null && `★ ${rating}`}
              {reviews && `${rating != null ? " · " : ""}${reviews} reviews`}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            {row.category && <span className="jk-bundle-meta">{row.category}</span>}
            {row.badge && (
              <span style={{ fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", background: "var(--ink)", color: "var(--cream)", padding: "2px 8px" }}>
                {row.badge}
              </span>
            )}
          </div>

          {row.name && (
            <p style={{ fontFamily: "var(--serif)", fontSize: 15, lineHeight: 1.4, margin: "12px 0 0", color: "var(--ink)" }}>
              {row.name}
            </p>
          )}
          {row.short_title && row.short_title !== row.name && (
            <p style={{ fontFamily: "var(--serif)", fontSize: 13, fontStyle: "italic", margin: "4px 0 0", color: "var(--stone)" }}>
              {row.short_title}
            </p>
          )}

          {/* Kept from the old card — an admin reviewing copy still needs it. */}
          {row.description && (
            <p className="jk-copy" style={{ fontSize: 12, margin: "10px 0 0", maxWidth: "42ch" }}>
              {row.description}
            </p>
          )}

          {canReject && (
            <button type="button" className="jk-cmp-reject" onClick={onRejectItem}>
              Reject this item
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The assembled look, closing the sheet before the decision. */
function MainLookBlock({ main, childCount }: { main: PendingRow; childCount: number }) {
  return (
    <div className="jk-mainlook">
      <MediaStrip
        gallery={main.media_gallery}
        thumb={main.thumbnail_url}
        media={main.media_url}
        primary={main.ai_image_url}
        width={240}
      />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="jk-eyebrow">Complete look · {childCount + 1} products</div>
        <h3 className="jk-display jk-h3" style={{ fontStyle: "italic", margin: "8px 0 12px" }}>
          {main.name || "Untitled look"}
        </h3>

        <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
          <span className="jk-price" style={{ fontSize: 18 }}>
            {main.price != null ? `₹${main.price.toLocaleString("en-IN")}` : "No price"}
          </span>
          {main.category && <span className="jk-bundle-meta">{main.category}</span>}
        </div>

        <div className="jk-eyebrow" style={{ marginTop: 14, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <span>
            {main.owner?.role || "creator"} ·{" "}
            {main.owner?.brand_name || main.owner?.full_name || main.owner?.email || main.owner_user_id?.slice(0, 8)}
          </span>
          <span style={{ opacity: 0.5 }}>submitted {fmtDate(main.submitted_at)}</span>
        </div>
      </div>
    </div>
  );
}

/** Layout that inline styles can't express — the grid and its 900px collapse. */
function ReviewSheetStyles() {
  return (
    <style jsx global>{`
      .jk-review-sheet {
        border: 1px solid var(--mist);
        background: var(--parchment);
        padding: 28px;
      }

      .jk-cmp {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        gap: 40px;
        align-items: start;
        padding: 26px 0;
      }
      .jk-cmp:first-of-type { padding-top: 0; }
      /* Rules only *between* products — the main look and the decision bar
         bring their own top border, so a bottom border here would double up. */
      .jk-cmp + .jk-cmp { border-top: 1px solid var(--mist); }

      .jk-cmp-side { display: flex; gap: 18px; align-items: flex-start; min-width: 0; }

      .jk-cmp-divider {
        width: 1px;
        min-width: 1px;
        align-self: stretch;
        min-height: 180px;
        background: var(--mist);
        /* The 40px grid gap either side already makes the 80px gutter. */
        margin: 0;
      }

      .jk-cmp-connector { display: flex; align-items: center; gap: 10px; padding-top: 26px; min-width: 0; }
      .jk-cmp-rule { flex: 1; min-width: 18px; height: 1px; background: var(--mist); }

      .jk-cmp-reject {
        margin-top: 16px; padding: 0; border: 0; background: none;
        font-family: var(--sans); font-size: 10px; letter-spacing: 0.18em;
        text-transform: uppercase; color: var(--stone); cursor: pointer;
        text-decoration: underline; text-underline-offset: 3px;
      }
      .jk-cmp-reject:hover { color: var(--ink); }

      .jk-mainlook {
        display: flex; gap: 28px; align-items: flex-start;
        border-top: 1px solid var(--ink);
        margin-top: 26px; padding-top: 26px;
      }

      .jk-decision {
        display: flex; gap: 12px; justify-content: flex-end;
        align-items: flex-start; flex-wrap: wrap;
        margin-top: 26px; padding-top: 22px;
        border-top: 1px solid var(--mist);
      }

      @media (max-width: 900px) {
        .jk-review-sheet { padding: 20px; }
        .jk-cmp { grid-template-columns: minmax(0, 1fr); gap: 20px; }
        /* The vertical rule becomes the horizontal break between the two. */
        .jk-cmp-divider {
          width: auto; height: 1px; min-height: 0;
          align-self: auto; margin: 0;
        }
        .jk-mainlook { flex-direction: column; }
        .jk-decision { justify-content: stretch; }
        .jk-decision > * { flex: 1; }
      }
    `}</style>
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

  const refresh = useCallback(async (nextFilter: "pending" | "approved" | "rejected" = filter) => {
    setLoading(true);

    try {
      // Pull the full review set, then filter in-memory so legacy rows that
      // still rely on `status` instead of `submission_status` remain visible.
      const runSelect = async (
        fields: string
      ): Promise<{ rows: PendingRow[] | null; error: { code?: string; message?: string } | null }> => {
        const joined = await supabase
          .from("products")
          .select(`${fields}, owner:profiles!products_owner_user_id_fkey(full_name, brand_name, email, role)`)
          .order("submitted_at", { ascending: false });

        if (!joined.error) {
          return { rows: ((joined.data as unknown as PendingRow[]) || []), error: null };
        }

        // FK not yet in schema cache — fetch products then enrich with profiles
        const plain = await supabase
          .from("products")
          .select(fields)
          .order("submitted_at", { ascending: false });

        if (plain.error) return { rows: null, error: plain.error };

        const baseRows = (plain.data || []) as unknown as Omit<PendingRow, "owner">[];
        const ownerIds = [...new Set(baseRows.map((r) => r.owner_user_id).filter(Boolean))] as string[];
        const profileMap: Record<string, PendingRow["owner"]> = {};
        if (ownerIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, full_name, brand_name, email, role")
            .in("id", ownerIds);
          (profiles || []).forEach((p: { id: string; full_name: string | null; brand_name: string | null; email: string | null; role: string | null }) => {
            profileMap[p.id] = { full_name: p.full_name, brand_name: p.brand_name, email: p.email, role: p.role };
          });
        }

        return {
          rows: baseRows.map((r) => ({
            ...r,
            owner: r.owner_user_id ? (profileMap[r.owner_user_id] ?? null) : null,
          })) as PendingRow[],
          error: null,
        };
      };

      let result = await runSelect(provenanceAvailable ? FIELDS_SELECT : BASE_FIELDS_SELECT);

      // Provenance migration not applied yet — retry without those columns so
      // the queue still works rather than showing an empty error state.
      if (result.error && provenanceAvailable && isUnknownColumnError(result.error)) {
        provenanceAvailable = false;
        result = await runSelect(BASE_FIELDS_SELECT);
      }

      if (result.error) {
        setToast(result.error.message ?? "Could not load submissions.");
        return;
      }

      setRows((result.rows ?? []).filter((row) => getVisibleStatus(row, nextFilter) === nextFilter));
    } finally {
      setLoading(false);
    }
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

  /**
   * Groups each main-look row with the accessories it points at, so a bundle
   * reviews as one unit. Rows that belong to no bundle stand alone.
   */
  const groups = useMemo<SubmissionGroup[]>(() => {
    const byId = new Map(rows.map((row) => [row.id, row]));
    const claimed = new Set<string>();
    const out: SubmissionGroup[] = [];

    for (const row of rows) {
      if (!row.is_main_look || !row.accessories || row.accessories.length === 0) continue;
      const children = row.accessories
        .map((childId) => byId.get(childId))
        .filter((child): child is PendingRow => Boolean(child));
      children.forEach((child) => claimed.add(child.id));
      claimed.add(row.id);
      out.push({ main: row, children });
    }

    for (const row of rows) {
      if (claimed.has(row.id)) continue;
      out.push({ main: row, children: [] });
    }
    return out;
  }, [rows]);

  // Single mutation for one row or a whole bundle — the bundle action is just
  // the same update with every id in the group.
  const approve = async (ids: string[]) => {
    if (ids.length === 0) return;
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
      .in("id", ids);
    if (error) { setToast(`Approve failed: ${error.message}`); return; }
    setToast(
      ids.length === 1
        ? "Approved — now live in the public shop."
        : `Approved ${ids.length} products — the whole look is live.`
    );
    refresh();
  };

  const reject = async (ids: string[]) => {
    if (ids.length === 0) return;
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
      .in("id", ids);
    if (error) { setToast(`Reject failed: ${error.message}`); return; }
    setNoteFor(null);
    setNoteText("");
    setToast("Rejected. The creator will see this in their dashboard.");
    setFilter("rejected");
    await refresh("rejected");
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
      <ReviewSheetStyles />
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
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {groups.map((group) => {
              const isBundle = group.children.length > 0;
              // A bundle reviews as its accessories; a standalone row is its
              // own single product.
              const products = isBundle ? group.children : [group.main];
              const groupIds = isBundle
                ? [group.main.id, ...group.children.map((c) => c.id)]
                : [group.main.id];

              // The open note either targets the whole look (noteFor === main)
              // or the one item an admin chose to drop.
              const rejectTargetIds =
                noteFor === group.main.id
                  ? groupIds
                  : noteFor && products.some((p) => p.id === noteFor)
                    ? [noteFor]
                    : null;
              const rejectingWholeLook = noteFor === group.main.id;

              return (
                <article key={group.main.id} className="jk-review-sheet">
                  {products.map((r) => (
                    <ComparisonRow
                      key={r.id}
                      row={r}
                      // Dropping one item only makes sense inside a look —
                      // a standalone product is handled by the bar below.
                      canReject={filter === "pending" && isBundle}
                      onRejectItem={() => { setNoteFor(r.id); setNoteText(""); }}
                    />
                  ))}

                  {isBundle && <MainLookBlock main={group.main} childCount={group.children.length} />}

                  {filter === "rejected" && group.main.submission_note && (
                    <div style={{ marginTop: 20, padding: "10px 14px", background: "var(--mist)", fontSize: 12 }}>
                      <span className="jk-eyebrow" style={{ opacity: 0.6 }}>Rejection note: </span>
                      {group.main.submission_note}
                    </div>
                  )}

                  {/* ── The decision ── */}
                  <div className="jk-decision">
                    {filter === "pending" && (
                      rejectTargetIds ? (
                        <div style={{ width: "100%", maxWidth: 420, marginLeft: "auto" }}>
                          <div className="jk-eyebrow" style={{ marginBottom: 8 }}>
                            Rejecting {rejectingWholeLook && isBundle ? "the whole look" : "one item"}
                          </div>
                          <textarea
                            className="jk-textarea"
                            placeholder="Reason (optional)"
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            rows={3}
                          />
                          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 12 }}>
                            <button className="jk-back" onClick={() => { setNoteFor(null); setNoteText(""); }}>Cancel</button>
                            <button className="jk-btn-ghost" onClick={() => reject(rejectTargetIds)}>Confirm reject</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            className="jk-btn-ghost"
                            onClick={() => { setNoteFor(group.main.id); setNoteText(""); }}
                          >
                            Reject
                          </button>
                          <button className="jk-btn" onClick={() => approve(groupIds)}>Approve</button>
                        </>
                      )
                    )}

                    {filter !== "pending" && (
                      <span className={`jk-status ${group.main.submission_status}`}>
                        {group.main.submission_status}
                      </span>
                    )}

                    {/* Re-review: move rejected back to pending */}
                    {filter === "rejected" && (
                      <button
                        className="jk-btn-ghost"
                        style={{ fontSize: 11 }}
                        onClick={async () => {
                          await supabase
                            .from("products")
                            .update({ submission_status: "pending", submission_note: null })
                            .in("id", groupIds);
                          setToast("Moved back to pending.");
                          refresh();
                        }}
                      >
                        Re-open
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
