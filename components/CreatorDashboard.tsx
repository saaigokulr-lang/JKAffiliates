"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import Link from "next/link";
import JKStyles from "./JKStyles";
import AddBundleForm from "./AddBundleForm";
import BundleManagerPanel from "./BundleManagerPanel";
import BrandingSettingsForm from "./BrandingSettingsForm";
import AccountSecurityPanel from "./AccountSecurityPanel";
import MobileVerification from "./MobileVerification";
import DashboardSidebar from "./DashboardSidebar";
import BundleCardLook from "./BundleCardLook";

type Role = "designer" | "affiliate";

type MediaItem = { url: string; type?: string; order?: number };

type Bundle = {
  id: string;
  name: string | null;
  short_title: string | null;
  category: string | null;
  price: number | null;
  discount_price: number | null;
  amazon_link: string | null;
  media_url: string | null;
  thumbnail_url: string | null;
  media_gallery: MediaItem[] | null;
  is_main_look: boolean | null;
  accessories: string[] | null;
  badge: string | null;
  submission_status: "pending" | "approved" | "rejected";
  submitted_at: string | null;
  is_active: boolean | null;
};

function coverFromProduct(b: Bundle): { url: string; isVideo: boolean } | null {
  let raw: MediaItem[] | null = b.media_gallery;
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw as unknown as string); } catch { raw = null; }
  }
  const gal = Array.isArray(raw)
    ? raw.filter((m) => m?.url).sort((a, bb) => (a.order ?? 0) - (bb.order ?? 0))
    : [];
  if (gal.length > 0) {
    return { url: gal[0].url, isVideo: gal[0].type === "video" || /\.(mp4|webm|ogg)$/i.test(gal[0].url) };
  }
  const f = b.thumbnail_url || b.media_url;
  if (f) return { url: f, isVideo: /\.(mp4|webm|ogg)$/i.test(f) };
  return null;
}

type Profile = {
  full_name: string | null;
  brand_name: string | null;
  about: string | null;
  role: Role | "shopper" | "admin" | null;
  email: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  verified_phone: string | null;
  creator_status: "pending" | "approved" | "rejected" | null;
};

type Track = { url: string; name: string };

// Music widget
function MusicWidget({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [spotifyUrl, setSpotifyUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select("music_playlist, social_links")
      .eq("id", userId)
      .maybeSingle();
    if (!data) return;
    const raw = (data.music_playlist as Track[] | null) || [];
    setTracks(raw.filter((t) => t?.url));
    const sl = (data.social_links as Record<string, string>) || {};
    setSpotifyUrl(sl.spotify || "");
  }, [supabase, userId]);

  useEffect(() => { load(); }, [load]);

  const persist = async (next: Track[]) => {
    await supabase
      .from("profiles")
      .update({ music_playlist: next, updated_at: new Date().toISOString() })
      .eq("id", userId);
    setTracks(next);
  };

  const saveSpotify = async () => {
    const { data } = await supabase.from("profiles").select("social_links").eq("id", userId).maybeSingle();
    const sl = ((data?.social_links as Record<string, string>) || {});
    const updated = { ...sl, spotify: spotifyUrl.trim() };
    await supabase
      .from("profiles")
      .update({ social_links: updated, updated_at: new Date().toISOString() })
      .eq("id", userId);
    setToast("Spotify link saved");
    setTimeout(() => setToast(""), 2500);
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const additions: Track[] = [];
      for (const f of Array.from(files)) {
        const ext = f.name.split(".").pop() || "mp3";
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage
          .from("storefront-audio")
          .upload(path, f, { upsert: false, contentType: f.type || "audio/mpeg" });
        if (error) throw error;
        const { data } = supabase.storage.from("storefront-audio").getPublicUrl(path);
        additions.push({ url: data.publicUrl, name: f.name.replace(/\.[^.]+$/, "") });
      }
      await persist([...tracks, ...additions]);
      setToast(`${additions.length} track${additions.length !== 1 ? "s" : ""} added`);
      if (fileRef.current) fileRef.current.value = "";
    } catch (e: unknown) {
      setToast(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (idx: number) => {
    await persist(tracks.filter((_, i) => i !== idx));
    setToast("Track removed");
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const t = idx + dir;
    if (t < 0 || t >= tracks.length) return;
    const next = [...tracks];
    const [it] = next.splice(idx, 1);
    next.splice(t, 0, it);
    await persist(next);
  };

  return (
    <div className="jk-card" style={{ background: "var(--cream)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div className="jk-eyebrow">Music &amp; Spotify</div>
          <h3 className="jk-display jk-h3" style={{ marginTop: 6, fontStyle: "italic" }}>The soundtrack of your store.</h3>
          <p className="jk-copy" style={{ marginTop: 8, maxWidth: 440 }}>
            Upload tracks that loop while shoppers browse, or link a Spotify playlist.
          </p>
        </div>
        <label className="jk-btn-ghost" style={{ cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}>
          {busy ? "Uploading..." : "+ Add tracks"}
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a"
            multiple
            onChange={(e) => upload(e.target.files)}
            style={{ display: "none" }}
            disabled={busy}
          />
        </label>
      </div>

      <div style={{ marginTop: 18, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
        <label className="jk-field" style={{ flex: 1, minWidth: 240 }}>
          <span className="jk-label">Spotify playlist URL</span>
          <input
            className="jk-input"
            type="url"
            value={spotifyUrl}
            onChange={(e) => setSpotifyUrl(e.target.value)}
            placeholder="https://open.spotify.com/playlist/..."
          />
        </label>
        <button type="button" className="jk-btn-ghost" onClick={saveSpotify} style={{ padding: "10px 18px", fontSize: 9, flexShrink: 0 }}>
          Save link
        </button>
      </div>
      {spotifyUrl && (
        <p className="jk-copy" style={{ fontSize: 10, marginTop: 6, opacity: 0.55 }}>
          Spotify player will appear on your store page.
        </p>
      )}

      {toast && (
        <div style={{ marginTop: 12, padding: "8px 12px", background: "var(--ink)", color: "var(--cream)", fontSize: 10, letterSpacing: "0.1em" }}>
          {toast}
        </div>
      )}

      {tracks.length > 0 && (
        <ol style={{ marginTop: 14, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
          {tracks.map((t, idx) => (
            <li key={t.url} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", border: "1px solid var(--mist)", background: "var(--parchment)" }}>
              <span className="jk-eyebrow" style={{ minWidth: 18, opacity: 0.5 }}>{idx + 1}</span>
              <span style={{ flex: 1, fontFamily: "var(--serif)", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</span>
              <audio src={t.url} controls preload="metadata" style={{ height: 28, maxWidth: 180 }} />
              <button className="jk-back" onClick={() => move(idx, -1)} disabled={idx === 0} style={{ opacity: idx === 0 ? 0.2 : 0.7 }}>up</button>
              <button className="jk-back" onClick={() => move(idx, 1)} disabled={idx === tracks.length - 1} style={{ opacity: idx === tracks.length - 1 ? 0.2 : 0.7 }}>dn</button>
              <button className="jk-back" style={{ color: "#8a2418" }} onClick={() => remove(idx)}>x</button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// Dashboard product card
function DashboardProductCard({ b, onRemove }: { b: Bundle; onRemove: (id: string) => void }) {
  const cover = coverFromProduct(b);
  const accCount = (b.accessories || []).length;
  return (
    <article style={{ border: "1px solid var(--mist)", background: "var(--cream)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ aspectRatio: "4/5", overflow: "hidden", background: "var(--mist)", position: "relative" }}>
        {cover?.isVideo ? (
          <video
            src={cover.url}
            muted
            loop
            playsInline
            autoPlay
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : cover ? (
          <img src={cover.url} alt={b.name || ""} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 10, opacity: 0.35, textTransform: "uppercase", letterSpacing: "0.1em" }}>No media</span>
          </div>
        )}
        <div style={{ position: "absolute", top: 8, left: 8 }}>
          <span className={`jk-status ${b.submission_status}`}>{b.submission_status}</span>
        </div>
        {b.is_main_look && accCount > 0 && (
          <div style={{ position: "absolute", bottom: 8, left: 8, background: "var(--ink)", color: "var(--cream)", fontSize: 9, padding: "3px 8px", letterSpacing: "0.14em", textTransform: "uppercase" }}>
            {accCount + 1} items
          </div>
        )}
        <button
          type="button"
          onClick={() => onRemove(b.id)}
          style={{ position: "absolute", top: 8, right: 8, width: 28, height: 28, borderRadius: "50%", background: "rgba(248,246,242,0.9)", border: "1px solid var(--mist)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", color: "#8a2418" }}
          title="Remove"
        >x</button>
      </div>
      <div style={{ padding: "12px 14px 14px" }}>
        <div className="jk-eyebrow" style={{ opacity: 0.5, marginBottom: 4 }}>{b.category || "Other"}</div>
        <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 15, lineHeight: 1.25 }}>{b.short_title || b.name || "Untitled"}</div>
        <div style={{ marginTop: 8, fontSize: 13, fontFamily: "var(--serif)" }}>
          {b.discount_price != null ? `Rs.${b.discount_price}` : b.price != null ? `Rs.${b.price}` : ""}
        </div>
      </div>
    </article>
  );
}

// Main dashboard
export default function CreatorDashboard({ role }: { role: Role }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const refreshInFlightRef = useRef(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [userId, setUserId] = useState("");
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [tab, setTab] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showManage, setShowManage] = useState(false);
  // Sidebar tab the dashboard is currently showing. Each section becomes
  // its own pane so we don't render every block in one giant scroll.
  const [activeTab, setActiveTab] = useState<string>("bundles");
  // The shape of the Add toggle: "item" = single product, "bundle" = main + accessories
  const [addMode, setAddMode] = useState<"item" | "bundle">("item");
  const [phone, setPhone] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneToast, setPhoneToast] = useState("");
  const [toast, setToast] = useState("");

  const refresh = useCallback(async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) { setNeedsAuth(true); return; }
      setUserId(user.id);

      // verified_phone/phone_verified_at ship in a migration that may not be
      // applied to every environment yet — a missing column would fail this
      // whole query and wrongly bounce an existing user back to onboarding.
      // Fall back to the older column set so the dashboard still loads;
      // verified_phone just reads as null until the migration is applied.
      let { data: prof, error: profErr } = await supabase
        .from("profiles")
        .select("full_name, brand_name, about, role, email, city, country, phone, verified_phone, creator_status")
        .eq("id", user.id)
        .maybeSingle();

      if (profErr) {
        const fallback = await supabase
          .from("profiles")
          .select("full_name, brand_name, about, role, email, city, country, phone, creator_status")
          .eq("id", user.id)
          .maybeSingle();
        prof = fallback.data ? { ...fallback.data, verified_phone: null } : fallback.data;
        profErr = fallback.error;
      }

      if (profErr) { setToast("Couldn't load your profile: " + profErr.message); return; }
      if (!prof?.brand_name) { setNeedsOnboarding(true); return; }
      setProfile(prof as Profile);
      setPhone((prof as Profile).phone || "");

      const { data: rows } = await supabase
        .from("products")
        .select("id, name, short_title, category, price, discount_price, amazon_link, media_url, thumbnail_url, media_gallery, is_main_look, accessories, badge, submission_status, submitted_at, is_active")
        .eq("owner_user_id", user.id)
        .order("submitted_at", { ascending: false });

      setBundles((rows || []) as Bundle[]);
    } finally {
      setLoading(false);
      refreshInFlightRef.current = false;
    }
  }, [supabase]);

  useEffect(() => { refresh(); }, [refresh]);

  const counts = useMemo(() => ({
    all: bundles.length,
    pending: bundles.filter((b) => b.submission_status === "pending").length,
    approved: bundles.filter((b) => b.submission_status === "approved").length,
    rejected: bundles.filter((b) => b.submission_status === "rejected").length,
  }), [bundles]);

  const visible = useMemo(
    () => tab === "all" ? bundles : bundles.filter((b) => b.submission_status === tab),
    [bundles, tab]
  );

  const bundleItems = useMemo(() => visible.filter((b) => b.is_main_look === true), [visible]);
  const singleItems = useMemo(() => visible.filter((b) => b.is_main_look !== true), [visible]);
  // Look up accessory products by id so we can show their thumbs fanned
  // behind each bundle's cover card. Use the unfiltered list so we resolve
  // accessories even when a status filter is active.
  const productsById = useMemo(() => {
    const map = new Map<string, Bundle>();
    for (const p of bundles) map.set(p.id, p);
    return map;
  }, [bundles]);

  const handleRemove = async (id: string) => {
    if (!window.confirm("Remove this item?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) { setToast("Error: " + error.message); return; }
    setToast("Item removed.");
    setBundles((prev) => prev.filter((b) => b.id !== id));
  };

  const handleCreated = (count: number) => {
    setShowAdd(false);
    setToast(count === 1 ? "Bundle submitted — pending review." : `${count} products submitted — pending review.`);
    refresh();
  };

  const handleSavePhone = async () => {
    setPhoneBusy(true);
    const { error } = await supabase.from("profiles").update({ phone: phone.trim(), updated_at: new Date().toISOString() }).eq("id", userId);
    setPhoneBusy(false);
    setPhoneToast(error ? error.message : "Phone number saved ✓");
    setTimeout(() => setPhoneToast(""), 3000);
  };

  if (needsAuth) return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="jk-card" style={{ maxWidth: 420, textAlign: "center" }}>
          <div className="jk-eyebrow">Sign in required</div>
          <h2 className="jk-display jk-h2" style={{ marginTop: 14, fontStyle: "italic" }}>Step in first.</h2>
          <p className="jk-copy" style={{ margin: "16px auto 22px" }}>You need to be signed in to view your dashboard.</p>
          <button className="jk-btn" onClick={() => router.push(`/login?redirect=/${role}/dashboard`)}>Go to sign in</button>
        </div>
      </div>
    </main>
  );

  if (needsOnboarding) return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="jk-card" style={{ maxWidth: 420, textAlign: "center" }}>
          <div className="jk-eyebrow">Almost there</div>
          <h2 className="jk-display jk-h2" style={{ marginTop: 14, fontStyle: "italic" }}>Set up your profile.</h2>
          <p className="jk-copy" style={{ margin: "16px auto 22px" }}>Complete onboarding to unlock your dashboard.</p>
          <button className="jk-btn" onClick={() => router.push(`/onboarding/${role}`)}>Complete onboarding</button>
        </div>
      </div>
    </main>
  );

  const displayName = profile?.brand_name || profile?.full_name || "";

  return (
    <main className="jk-root jk-dash-dark">
      <JKStyles />

      <nav className="jk-dash-topnav" style={{
        position: "sticky", top: 0, zIndex: 100,
        background: "rgba(248,246,242,0.9)",
        backdropFilter: "blur(16px) saturate(180%)",
        WebkitBackdropFilter: "blur(16px) saturate(180%)",
        borderBottom: "1px solid var(--mist)",
        padding: "12px 40px", minHeight: 64,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 16, flexWrap: "wrap",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", rowGap: 6 }}>
          <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 22, color: "var(--ink)" }}>JK</span>
            <span style={{ fontSize: 10, letterSpacing: "0.22em", textTransform: "uppercase", color: "var(--stone)" }}>Affiliates</span>
          </Link>
          <span style={{ width: 1, height: 22, background: "var(--mist)" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 4, lineHeight: 1.1 }}>
            <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 17, color: "var(--ink)", lineHeight: 1.15 }}>
              {displayName}
            </span>
            <span className="jk-eyebrow" style={{ color: "var(--ink)", opacity: 0.75, fontSize: 9 }}>
              {role === "designer" ? "Designer dashboard" : "Stylist dashboard"}
            </span>
            {profile?.email && (
              <span style={{ fontSize: 10, fontFamily: "var(--sans)", color: "var(--ink)", opacity: 0.65 }} title="Signed in as">
                {profile.email}
              </span>
            )}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
          {userId && (
            <Link href={`/store/${userId}`} target="_blank" className="jk-eyebrow" style={{ color: "var(--ink)", opacity: 0.85, textDecoration: "underline", textUnderlineOffset: 3 }}>
              My store
            </Link>
          )}
          <button
            type="button"
            onClick={() => { setActiveTab("account"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              background: "none", border: "1px solid var(--mist)",
              padding: "8px 16px", cursor: "pointer",
              fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase",
              color: "var(--ink)", fontFamily: "var(--sans)",
            }}
          >
            Settings
          </button>
          <button
            className="jk-back"
            onClick={async () => { await supabase.auth.signOut(); router.push("/login"); }}
          >
            Sign out
          </button>
        </div>
      </nav>

      {/* Floating left rail — controlled, each click swaps the main pane.
          On desktop this is a full 220px sidebar pinned to the left; on
          smaller viewports DashboardSidebar collapses itself into a fixed
          56px icon rail (handled internally), so this wrapper just stops
          reserving space on phones. */}
      <div className="jk-dash-rail" style={{ position: "fixed", left: 24, top: 88, width: 220, zIndex: 50 }}>
        <DashboardSidebar
          role={role}
          brandName={displayName}
          storefrontHref={userId ? `/store/${userId}` : undefined}
          active={activeTab}
          onSelect={(id) => {
            setActiveTab(id);
            // Close any open add/manage drawers when navigating
            if (id !== "bundles" && id !== "items") setShowAdd(false);
          }}
          onAddBundle={() => {
            setActiveTab("bundles");
            setAddMode("bundle");
            setShowAdd(true);
          }}
        />
      </div>
      <style jsx global>{`
        /* Darker muted-text tone for this page only — the shared --stone
           default (#7a7771) reads too faint against the cream background,
           but other pages using JKStyles keep the lighter default. */
        .jk-dash-dark { --stone: #4f4d4a; }
        /* Desktop wrapper just reserves the 220px column; on small screens
           the wrapper collapses to zero so the slim icon rail (rendered by
           DashboardSidebar itself, position:fixed) takes over. */
        @media (max-width: 1240px) {
          .jk-dash-rail { position: static !important; width: 0 !important; left: 0 !important; top: 0 !important; }
        }
        /* Keep the main pane clear of the 72px icon rail on phones */
        @media (max-width: 1240px) {
          .jk-dash-main { padding-left: 88px !important; padding-right: 20px !important; }
        }
        @media (max-width: 600px) {
          .jk-dash-main { padding-left: 84px !important; padding-right: 14px !important; }
        }
      `}</style>

      <div className="jk-dash-main" style={{ maxWidth: 960, margin: "0 auto", padding: "44px 32px 96px" }}>

        {toast && (
          <div className="jk-success-msg" role="status" onClick={() => setToast("")} style={{ cursor: "pointer", marginBottom: 28 }}>
            {toast}
          </div>
        )}

        {/* Pending-review banner — shown whenever the creator is not yet approved.
            Tells them their store goes live only after admin review, but they
            can keep building their collections in the meantime. */}
        {!loading && profile && profile.creator_status !== "approved" && (
          <div style={{
            padding: "18px 22px",
            border: "1px solid var(--ink)",
            background: "var(--parchment)",
            marginBottom: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
          }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <div className="jk-eyebrow" style={{ marginBottom: 6 }}>
                {profile.creator_status === "rejected" ? "Needs attention" : "Awaiting review"}
              </div>
              <p className="jk-copy" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
                {profile.creator_status === "rejected"
                  ? "Your store needs a few changes before going live. Update your profile, polish your covers, then we'll re-review."
                  : <>Your store goes live to shoppers <em style={{ fontStyle: "italic" }}>after</em> an admin review. Keep adding bundles and items — they&rsquo;ll publish the moment we approve you.</>}
              </p>
            </div>
            {userId && (
              <Link
                href={`/store/${userId}`}
                target="_blank"
                style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  padding: "10px 18px",
                  background: "var(--ink)", color: "var(--cream)",
                  fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
                  textDecoration: "none", fontFamily: "var(--sans)",
                  whiteSpace: "nowrap",
                }}
              >
                Preview store →
              </Link>
            )}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 40 }}>
          {[
            { label: "Pending review", val: counts.pending, sub: "Waiting on admin" },
            { label: "Live in marketplace", val: counts.approved, sub: "Visible to shoppers" },
            { label: "Needs attention", val: counts.rejected, sub: "Edit and resubmit" },
          ].map((s) => (
            <div key={s.label} style={{ padding: "18px 20px", border: "1px solid var(--mist)", background: "var(--parchment)" }}>
              <div className="jk-eyebrow" style={{ opacity: 0.6 }}>{s.label}</div>
              <div className="jk-display jk-h2" style={{ fontStyle: "italic", marginTop: 8 }}>{s.val}</div>
              <p className="jk-copy" style={{ fontSize: 11, marginTop: 6 }}>{s.sub}</p>
            </div>
          ))}
        </div>

        {(activeTab === "bundles" || activeTab === "items") && (
        <section style={{ marginBottom: 24 }}>
          {/* Top-level choice — add a single item, or build a bundle */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <button
              type="button"
              onClick={() => { setAddMode("item"); setShowAdd(true); }}
              style={{
                padding: "16px 18px",
                background: addMode === "item" && showAdd ? "var(--ink)" : "var(--cream)",
                color: addMode === "item" && showAdd ? "var(--cream)" : "var(--ink)",
                border: "1px solid var(--ink)", cursor: "pointer",
                textAlign: "left", fontFamily: "var(--sans)",
              }}
            >
              <div className="jk-eyebrow" style={{ marginBottom: 6, opacity: 0.7 }}>+ Add an item</div>
              <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 18 }}>One standalone product.</div>
              <p style={{ fontSize: 11, marginTop: 6, opacity: 0.75 }}>
                A single shoppable link with cover, title, price and category. Use this for individual finds.
              </p>
            </button>
            <button
              type="button"
              onClick={() => { setAddMode("bundle"); setShowAdd(true); }}
              style={{
                padding: "16px 18px",
                background: addMode === "bundle" && showAdd ? "var(--ink)" : "var(--cream)",
                color: addMode === "bundle" && showAdd ? "var(--cream)" : "var(--ink)",
                border: "1px solid var(--ink)", cursor: "pointer",
                textAlign: "left", fontFamily: "var(--sans)",
              }}
            >
              <div className="jk-eyebrow" style={{ marginBottom: 6, opacity: 0.7 }}>✦ Make it a bundle</div>
              <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 18 }}>Cover look + matching items.</div>
              <p style={{ fontSize: 11, marginTop: 6, opacity: 0.75 }}>
                Start with the main look (cover image, bundle title, total price), then attach the accessories.
              </p>
            </button>
          </div>
          {showAdd && (
            <div style={{ border: "1px solid var(--ink)", padding: "28px 22px", background: "var(--cream)" }}>
              <div className="jk-eyebrow" style={{ marginBottom: 12, opacity: 0.7 }}>
                {addMode === "item" ? "Adding · Standalone item" : "Building · Bundle"}
              </div>
              <AddBundleForm
                role={role}
                isBundle={addMode === "bundle"}
                onCreated={handleCreated}
                onCancel={() => setShowAdd(false)}
              />
            </div>
          )}
        </section>
        )}

        {activeTab === "music" && userId && (
          <section style={{ marginBottom: 24 }}>
            <MusicWidget userId={userId} />
          </section>
        )}

        {activeTab === "cover" && (
          <section style={{ marginBottom: 24, padding: "20px 22px", border: "1px solid var(--mist)", background: "var(--cream)" }}>
            <div className="jk-eyebrow" style={{ marginBottom: 6 }}>Store branding &amp; cover</div>
            <h3 className="jk-display jk-h3" style={{ fontStyle: "italic", marginBottom: 10 }}>Your storefront face.</h3>
            <p className="jk-copy" style={{ marginBottom: 18 }}>Banner (image, video or GIF) + logo + social + primary category.</p>
            {userId && <BrandingSettingsForm userId={userId} brandName={displayName} />}
          </section>
        )}

        {activeTab === "orders" && (
          <section style={{ marginBottom: 24, padding: "32px 22px", border: "1px dashed var(--mist)", textAlign: "center" }}>
            <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Orders</div>
            <h3 className="jk-display jk-h3" style={{ fontStyle: "italic", marginBottom: 8 }}>Coming soon.</h3>
            <p className="jk-copy">Order tracking lives here once checkout is wired up.</p>
          </section>
        )}

        {activeTab === "account" && (
          <section style={{ marginBottom: 24, display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ padding: "20px 22px", border: "1px solid var(--mist)", background: "var(--cream)" }}>
              <div className="jk-eyebrow" style={{ marginBottom: 6 }}>Contact</div>
              <h3 className="jk-display jk-h3" style={{ fontStyle: "italic", marginBottom: 10 }}>Phone number.</h3>
              <label className="jk-field" style={{ maxWidth: 320, marginBottom: 14 }}>
                <span className="jk-label">Phone number</span>
                <input type="tel" className="jk-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
              </label>
              {phoneToast && (
                <div style={{ marginBottom: 14, padding: "8px 12px", background: "var(--ink)", color: "var(--cream)", fontSize: 11, letterSpacing: "0.1em" }}>
                  {phoneToast}
                </div>
              )}
              <button type="button" className="jk-btn-ghost" onClick={handleSavePhone} disabled={phoneBusy}>
                {phoneBusy ? "Saving…" : "Save phone number"}
              </button>

              {userId && (
                <MobileVerification
                  userId={userId}
                  phone={phone}
                  verifiedPhone={profile?.verified_phone ?? null}
                  onVerified={(v) => setProfile((p) => p ? { ...p, verified_phone: v } : p)}
                />
              )}
            </div>

            <AccountSecurityPanel email={profile?.email ?? null} />
          </section>
        )}

        {(activeTab === "bundles" || activeTab === "items") && (
        <section>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
            <div className="jk-tabs">
              {(["all", "pending", "approved", "rejected"] as const).map((t) => (
                <button key={t} className={`jk-tab${tab === t ? " active" : ""}`} onClick={() => setTab(t)} type="button">
                  {t} ({counts[t]})
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowManage((v) => !v)}
              className="jk-eyebrow"
              style={{ textDecoration: "underline", textUnderlineOffset: 3, background: "none", border: "none", cursor: "pointer" }}
            >
              {showManage ? "Hide" : "Manage covers and order"}
            </button>
          </div>

          {showManage && (
            <div style={{ marginBottom: 24, padding: "20px 0", borderTop: "1px solid var(--mist)" }}>
              <BundleManagerPanel ownerUserId={userId} />
            </div>
          )}

          {loading && (
            <p className="jk-copy" style={{ opacity: 0.5, padding: "40px 0", textAlign: "center" }}>Loading...</p>
          )}

          {(() => {
            // Which slice of products are we showing in this tab?
            const list = activeTab === "bundles" ? bundleItems : singleItems;
            const tabNoun = activeTab === "bundles" ? "bundles" : "items";

            if (!loading && list.length === 0) {
              return (
                <div style={{ textAlign: "center", padding: "60px 20px", border: "1px dashed var(--mist)" }}>
                  <h3 className="jk-display jk-h3" style={{ fontStyle: "italic", marginBottom: 10 }}>
                    {tab === "all" ? `No ${tabNoun} yet.` : `No ${tab} ${tabNoun}.`}
                  </h3>
                  <p className="jk-copy" style={{ margin: "0 auto 20px" }}>
                    {activeTab === "bundles"
                      ? "Build a cover look with matching accessories — the bundle card stacks them in 3D."
                      : "Standalone shoppable products go here. Add a single item from above."}
                  </p>
                  {tab === "all" && (
                    <button
                      className="jk-btn"
                      onClick={() => { setAddMode(activeTab === "bundles" ? "bundle" : "item"); setShowAdd(true); }}
                    >
                      + Add your first {activeTab === "bundles" ? "bundle" : "item"}
                    </button>
                  )}
                </div>
              );
            }

            if (loading || list.length === 0) return null;

            // === Bundles tab — 3D fanned card stack ===
            if (activeTab === "bundles") {
              return (
                // Generous row gap so the fan-out / auto-animation doesn't
                // clip the neighboring cards on phones.
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 16, paddingTop: 6 }}>
                  {list.map((b) => {
                    const c = coverFromProduct(b);
                    const accIds = (b.accessories || []) as string[];
                    const accThumbs = accIds
                      .map((id) => productsById.get(id))
                      .filter((p): p is Bundle => !!p)
                      .map((p) => coverFromProduct(p)?.url)
                      .filter((u): u is string => !!u)
                      .slice(0, 3);
                    return (
                      <BundleCardLook
                        key={b.id}
                        id={b.id}
                        name={b.short_title || b.name || "Untitled bundle"}
                        category={b.category}
                        price={b.price}
                        discount_price={b.discount_price}
                        coverUrl={c?.url ?? null}
                        coverIsVideo={c?.isVideo}
                        badge={b.badge}
                        accessoryThumbs={accThumbs}
                        itemCount={accIds.length + 1}
                        eyebrow={`${b.submission_status} · ${b.category || "Bundle"}`}
                        compact
                        overlay={
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleRemove(b.id); }}
                            aria-label="Remove bundle"
                            style={{
                              width: 28, height: 28, borderRadius: "50%",
                              border: "1px solid var(--cream)", background: "rgba(13,13,11,0.85)",
                              color: "var(--cream)", cursor: "pointer", fontSize: 14, padding: 0,
                              display: "inline-flex", alignItems: "center", justifyContent: "center",
                            }}
                          >×</button>
                        }
                      />
                    );
                  })}
                </div>
              );
            }

            // === Items tab — flat single-product grid ===
            return (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
                {list.map((b) => {
                  const c = coverFromProduct(b);
                  return (
                    <article key={b.id} style={{ border: "1px solid var(--mist)", background: "var(--cream)", overflow: "hidden", position: "relative" }}>
                      <div style={{ aspectRatio: "4/5", background: "var(--mist)", overflow: "hidden" }}>
                        {c && (c.isVideo
                          ? <video src={c.url} muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          : <img src={c.url} alt={b.name || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />)}
                      </div>
                      <div style={{ padding: "10px 12px" }}>
                        <div className="jk-eyebrow" style={{ opacity: 0.5, fontSize: 9 }}>{b.category || ""}</div>
                        <div style={{ fontFamily: "var(--serif)", fontSize: 14 }}>{b.short_title || b.name}</div>
                        <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 14, marginTop: 4 }}>
                          {b.discount_price != null ? `₹${b.discount_price}` : b.price != null ? `₹${b.price}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemove(b.id)}
                        style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: "50%", border: "1px solid var(--ink)", background: "var(--cream)", cursor: "pointer", fontSize: 12, padding: 0 }}
                        title="Remove"
                      >×</button>
                      <span style={{ position: "absolute", top: 6, left: 6, fontSize: 8, letterSpacing: "0.14em", textTransform: "uppercase", padding: "2px 6px", border: "1px solid var(--mist)", background: "var(--cream)" }}>
                        {b.submission_status}
                      </span>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </section>
        )}
      </div>
    </main>
  );
}
