"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-client";

const STORE_CATEGORIES = [
  { value: "all", label: "All / Mixed" },
  { value: "clothing", label: "Clothing" },
  { value: "accessories", label: "Accessories" },
  { value: "beauty", label: "Beauty & Skincare" },
  { value: "home", label: "Home & Lifestyle" },
  { value: "fitness", label: "Fitness & Sports" },
  { value: "tech", label: "Tech & Gadgets" },
];

const SOCIALS = [
  { key: "instagram", icon: "📷", placeholder: "https://instagram.com/yourhandle" },
  { key: "youtube",   icon: "▶",  placeholder: "https://youtube.com/@yourchannel" },
  { key: "tiktok",    icon: "♪",  placeholder: "https://tiktok.com/@yourhandle" },
  { key: "twitter",   icon: "𝕏",  placeholder: "https://twitter.com/yourhandle" },
  { key: "website",   icon: "🔗", placeholder: "https://yourwebsite.com" },
  { key: "spotify",   icon: "♬",  placeholder: "https://open.spotify.com/playlist/..." },
];

/**
 * Storefront branding — banner, logo, category, socials. Lives inline in the
 * dashboard's Cover tab (see CreatorDashboard) rather than behind a
 * slide-over, so it reads like the rest of the page instead of a modal.
 */
export default function BrandingSettingsForm({ userId, brandName }: {
  userId: string;
  brandName: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const bannerRef = useRef<HTMLInputElement | null>(null);
  const logoRef   = useRef<HTMLInputElement | null>(null);

  const [bannerUrl, setBannerUrl] = useState("");
  const [logoUrl,   setLogoUrl]   = useState("");
  const [category,  setCategory]  = useState("all");
  const [social,    setSocial]    = useState<Record<string, string>>({});
  const [busy,      setBusy]      = useState<string | null>(null);
  const [toast,     setToast]     = useState("");
  const [loading,   setLoading]   = useState(true);

  const init = (displayName: string) =>
    displayName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "JK";

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("store_banner_url, store_logo_url, store_category, social_links")
      .eq("id", userId)
      .maybeSingle();
    if (data) {
      setBannerUrl(data.store_banner_url || "");
      setLogoUrl(data.store_logo_url || "");
      setCategory(data.store_category || "all");
      setSocial((data.social_links as Record<string, string>) || {});
    }
    setLoading(false);
  }, [supabase, userId]);

  useEffect(() => { load(); }, [load]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const uploadImg = async (file: File, type: "banner" | "logo") => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${type}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("storefront-media")
      .upload(path, file, { upsert: true, contentType: file.type || "image/jpeg" });
    if (error) throw error;
    return supabase.storage.from("storefront-media").getPublicUrl(path).data.publicUrl;
  };

  const handleBanner = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy("banner");
    try {
      const url = await uploadImg(files[0], "banner");
      setBannerUrl(url);
      await supabase.from("profiles").update({ store_banner_url: url, updated_at: new Date().toISOString() }).eq("id", userId);
      flash("Banner updated ✓");
    } catch (e: unknown) { flash(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(null); if (bannerRef.current) bannerRef.current.value = ""; }
  };

  const handleLogo = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy("logo");
    try {
      const url = await uploadImg(files[0], "logo");
      setLogoUrl(url);
      await supabase.from("profiles").update({ store_logo_url: url, updated_at: new Date().toISOString() }).eq("id", userId);
      flash("Logo updated ✓");
    } catch (e: unknown) { flash(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(null); if (logoRef.current) logoRef.current.value = ""; }
  };

  const handleSave = async () => {
    setBusy("branding");
    const { error } = await supabase.from("profiles").update({
      store_category: category,
      social_links: social,
      updated_at: new Date().toISOString(),
    }).eq("id", userId);
    setBusy(null);
    flash(error ? error.message : "Settings saved ✓");
  };

  const sectionHead: React.CSSProperties = {
    fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase",
    color: "var(--stone)", fontWeight: 300, marginBottom: 14, marginTop: 26,
    borderBottom: "1px solid var(--mist)", paddingBottom: 8,
  };

  if (loading) {
    return <p className="jk-copy" style={{ opacity: 0.5, padding: "20px 0" }}>Loading…</p>;
  }

  return (
    <div>
      {toast && (
        <div style={{ marginBottom: 16, padding: "10px 14px", background: "var(--ink)", color: "var(--cream)", fontSize: 11, letterSpacing: "0.1em" }}>
          {toast}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 28 }}>
        {/* ── STORE BANNER ── */}
        <div>
          <div style={{ ...sectionHead, marginTop: 0 }}>Store banner</div>
          <div style={{ position: "relative", height: 110, background: "var(--ink)", overflow: "hidden", marginBottom: 10 }}>
            {bannerUrl ? (
              <img src={bannerUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
            ) : (
              <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 52, color: "#f8f6f2", opacity: 0.28, letterSpacing: "-0.02em" }}>
                  {init(brandName)}
                </span>
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label className="jk-btn-ghost" style={{ cursor: "pointer", padding: "9px 18px", fontSize: 9 }}>
              {busy === "banner" ? "Uploading…" : bannerUrl ? "Replace" : "+ Upload banner"}
              <input ref={bannerRef} type="file" accept="image/*" onChange={(e) => handleBanner(e.target.files)} style={{ display: "none" }} disabled={busy === "banner"} />
            </label>
            {bannerUrl && (
              <button type="button" className="jk-back" style={{ color: "#8a2418" }}
                onClick={async () => { await supabase.from("profiles").update({ store_banner_url: null }).eq("id", userId); setBannerUrl(""); flash("Banner removed"); }}>
                Remove
              </button>
            )}
          </div>
          <p className="jk-copy" style={{ fontSize: 10, marginTop: 6, opacity: 0.45 }}>1200×300px recommended · JPG/PNG/WebP/GIF</p>
        </div>

        {/* ── STORE LOGO ── */}
        <div>
          <div style={{ ...sectionHead, marginTop: 0 }}>Store logo / avatar</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", overflow: "hidden", background: "var(--ink)", flexShrink: 0, border: "2px solid var(--mist)" }}>
              {logoUrl ? (
                <img src={logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: 18, color: "#f8f6f2", fontFamily: "var(--serif)", fontStyle: "italic" }}>{init(brandName)}</span>
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <label className="jk-btn-ghost" style={{ cursor: "pointer", padding: "9px 18px", fontSize: 9 }}>
                {busy === "logo" ? "Uploading…" : logoUrl ? "Replace" : "+ Upload logo"}
                <input ref={logoRef} type="file" accept="image/*" onChange={(e) => handleLogo(e.target.files)} style={{ display: "none" }} disabled={busy === "logo"} />
              </label>
              {logoUrl && (
                <button type="button" className="jk-back" style={{ color: "#8a2418" }}
                  onClick={async () => { await supabase.from("profiles").update({ store_logo_url: null }).eq("id", userId); setLogoUrl(""); flash("Logo removed"); }}>
                  Remove
                </button>
              )}
            </div>
          </div>
          <p className="jk-copy" style={{ fontSize: 10, opacity: 0.45 }}>400×400px square · JPG/PNG</p>
        </div>
      </div>

      {/* ── STORE CATEGORY ── */}
      <div style={sectionHead}>Store category</div>
      <select value={category} onChange={(e) => setCategory(e.target.value)} className="jk-input" style={{ maxWidth: 280, cursor: "pointer" }}>
        {STORE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>

      {/* ── SOCIAL + SPOTIFY ── */}
      <div style={sectionHead}>Social links &amp; Spotify</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10 }}>
        {SOCIALS.map(({ key, icon, placeholder }) => (
          <div key={key} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 22, textAlign: "center", fontSize: 14, flexShrink: 0 }}>{icon}</span>
            <input
              type="url"
              value={social[key] || ""}
              onChange={(e) => setSocial((p) => ({ ...p, [key]: e.target.value }))}
              placeholder={placeholder}
              className="jk-input"
              style={{ fontSize: 12, minWidth: 0 }}
            />
          </div>
        ))}
      </div>
      {social.spotify && (
        <p className="jk-copy" style={{ fontSize: 10, marginTop: 8, opacity: 0.55 }}>
          ✓ Spotify playlist will show on your public store page.
        </p>
      )}

      <button type="button" className="jk-btn" onClick={handleSave} disabled={busy === "branding"} style={{ marginTop: 22 }}>
        {busy === "branding" ? "Saving…" : "Save store settings"}
      </button>
    </div>
  );
}
