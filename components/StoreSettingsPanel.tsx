"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-client";
import Link from "next/link";

type SocialLinks = {
  instagram?: string;
  youtube?: string;
  tiktok?: string;
  twitter?: string;
  website?: string;
};

const STORE_CATEGORIES = [
  { value: "all", label: "All / Mixed" },
  { value: "clothing", label: "Clothing" },
  { value: "accessories", label: "Accessories" },
  { value: "beauty", label: "Beauty & Skincare" },
  { value: "home", label: "Home & Lifestyle" },
  { value: "fitness", label: "Fitness & Sports" },
  { value: "tech", label: "Tech & Gadgets" },
];

const SOCIAL_PLACEHOLDERS: Record<keyof SocialLinks, string> = {
  instagram: "https://instagram.com/yourhandle",
  youtube: "https://youtube.com/@yourchannel",
  tiktok: "https://tiktok.com/@yourhandle",
  twitter: "https://twitter.com/yourhandle",
  website: "https://yourwebsite.com",
};

const SOCIAL_ICONS: Record<keyof SocialLinks, string> = {
  instagram: "📷",
  youtube: "▶",
  tiktok: "♪",
  twitter: "𝕏",
  website: "🔗",
};

/**
 * Store Settings Panel — banner, logo, social links, category.
 * Reads + writes to profiles table. Images uploaded to storefront-media bucket.
 */
export default function StoreSettingsPanel() {
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState<string>("");
  const [bannerUrl, setBannerUrl] = useState<string>("");
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [social, setSocial] = useState<SocialLinks>({});
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState<"banner" | "logo" | "saving" | null>(null);
  const [toast, setToast] = useState("");
  const [storeId, setStoreId] = useState<string>("");

  const bannerRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    setUserId(auth.user.id);
    setStoreId(auth.user.id);
    const { data: prof } = await supabase
      .from("profiles")
      .select("brand_name, store_banner_url, store_logo_url, social_links, store_category")
      .eq("id", auth.user.id)
      .maybeSingle();
    if (!prof) return;
    setBrandName(prof.brand_name || "");
    setBannerUrl(prof.store_banner_url || "");
    setLogoUrl(prof.store_logo_url || "");
    setSocial((prof.social_links as SocialLinks) || {});
    setCategory(prof.store_category || "all");
  }, [supabase]);

  useEffect(() => { load(); }, [load]);

  const uploadImage = async (file: File, type: "banner" | "logo"): Promise<string | null> => {
    if (!userId) return null;
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${type}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("storefront-media")
      .upload(path, file, { upsert: true, contentType: file.type || "image/jpeg" });
    if (error) { setToast(error.message); return null; }
    const { data } = supabase.storage.from("storefront-media").getPublicUrl(path);
    return data.publicUrl;
  };

  const handleBanner = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy("banner");
    try {
      const url = await uploadImage(files[0], "banner");
      if (!url) return;
      setBannerUrl(url);
      await supabase.from("profiles").update({ store_banner_url: url, updated_at: new Date().toISOString() }).eq("id", userId!);
      setToast("Banner updated.");
      if (bannerRef.current) bannerRef.current.value = "";
    } finally { setBusy(null); }
  };

  const handleLogo = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy("logo");
    try {
      const url = await uploadImage(files[0], "logo");
      if (!url) return;
      setLogoUrl(url);
      await supabase.from("profiles").update({ store_logo_url: url, updated_at: new Date().toISOString() }).eq("id", userId!);
      setToast("Logo updated.");
      if (logoRef.current) logoRef.current.value = "";
    } finally { setBusy(null); }
  };

  const handleSave = async () => {
    if (!userId) return;
    setBusy("saving");
    const { error } = await supabase.from("profiles").update({
      social_links: social,
      store_category: category,
      updated_at: new Date().toISOString(),
    }).eq("id", userId);
    setBusy(null);
    setToast(error ? error.message : "Store settings saved.");
  };

  const removeBanner = async () => {
    if (!userId) return;
    await supabase.from("profiles").update({ store_banner_url: null, updated_at: new Date().toISOString() }).eq("id", userId);
    setBannerUrl("");
    setToast("Banner removed.");
  };

  const removeLogo = async () => {
    if (!userId) return;
    await supabase.from("profiles").update({ store_logo_url: null, updated_at: new Date().toISOString() }).eq("id", userId);
    setLogoUrl("");
    setToast("Logo removed.");
  };

  return (
    <div className="jk-card" style={{ background: "var(--cream)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
        <div>
          <div className="jk-eyebrow">Store branding</div>
          <h3 className="jk-display jk-h3" style={{ marginTop: 8, fontStyle: "italic" }}>
            Your public face.
          </h3>
          <p className="jk-copy" style={{ marginTop: 10 }}>
            Customise what shoppers see when they land on your store — banner, logo, category and social links.
          </p>
        </div>
        {storeId && (
          <Link
            href={`/store/${storeId}`}
            target="_blank"
            className="jk-eyebrow"
            style={{ textDecoration: "underline", textUnderlineOffset: 3, whiteSpace: "nowrap" }}
          >
            Preview store →
          </Link>
        )}
      </div>

      {toast && (
        <div className="jk-info-msg" style={{ marginBottom: 16, cursor: "pointer" }} onClick={() => setToast("")}>{toast}</div>
      )}

      {/* ── Banner ── */}
      <div style={{ marginBottom: 24 }}>
        <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Store banner</div>
        <div style={{ position: "relative", width: "100%", height: 140, background: "var(--ink)", overflow: "hidden", borderRadius: 2 }}>
          {bannerUrl ? (
            /\.(mp4|webm|ogg)$/i.test(bannerUrl) ? (
              <video src={bannerUrl} muted loop autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
            ) : (
              <img src={bannerUrl} alt="Banner" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
            )
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 48, color: "var(--cream)", fontFamily: "var(--serif)", fontStyle: "italic", opacity: 0.12 }}>
                {brandName.slice(0, 2).toUpperCase() || "JK"}
              </span>
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
          <label className="jk-btn-ghost" style={{ cursor: "pointer" }}>
            {busy === "banner" ? "Uploading..." : bannerUrl ? "Replace banner" : "+ Upload banner"}
            <input
              ref={bannerRef}
              type="file"
              accept="image/*,video/mp4,video/webm,.mp4,.webm,.gif"
              onChange={(e) => handleBanner(e.target.files)}
              style={{ display: "none" }}
              disabled={busy === "banner"}
            />
          </label>
          {bannerUrl && (
            <button type="button" className="jk-back" style={{ color: "#8a2418" }} onClick={removeBanner}>
              Remove
            </button>
          )}
        </div>
        <p className="jk-copy" style={{ fontSize: 11, marginTop: 6, opacity: 0.5 }}>
          Recommended: 1200×300px or wider. JPG/PNG/WebP/MP4/WEBM/GIF — video banners auto-loop muted.
        </p>
      </div>

      {/* ── Logo ── */}
      <div style={{ marginBottom: 24 }}>
        <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Store logo / avatar</div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 72, height: 72, borderRadius: "50%", background: "var(--mist)", overflow: "hidden", border: "2px solid var(--mist)", flexShrink: 0 }}>
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <div style={{ width: "100%", height: "100%", background: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: 20, color: "var(--cream)", fontFamily: "var(--serif)", fontStyle: "italic" }}>
                  {brandName.slice(0, 2).toUpperCase() || "JK"}
                </span>
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <label className="jk-btn-ghost" style={{ cursor: "pointer" }}>
              {busy === "logo" ? "Uploading..." : logoUrl ? "Replace logo" : "+ Upload logo"}
              <input
                ref={logoRef}
                type="file"
                accept="image/*,image/gif,.gif"
                onChange={(e) => handleLogo(e.target.files)}
                style={{ display: "none" }}
                disabled={busy === "logo"}
              />
            </label>
            {logoUrl && (
              <button type="button" className="jk-back" style={{ color: "#8a2418" }} onClick={removeLogo}>
                Remove
              </button>
            )}
          </div>
        </div>
        <p className="jk-copy" style={{ fontSize: 11, marginTop: 8, opacity: 0.5 }}>
          Square image, 400×400px or larger. JPG/PNG.
        </p>
      </div>

      {/* ── Store Category ── */}
      <div style={{ marginBottom: 24 }}>
        <div className="jk-eyebrow" style={{ marginBottom: 8 }}>Primary category</div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          style={{
            width: "100%", maxWidth: 320, padding: "10px 12px",
            border: "1px solid var(--mist)", background: "var(--parchment)",
            fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink)",
          }}
        >
          {STORE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <p className="jk-copy" style={{ fontSize: 11, marginTop: 6, opacity: 0.5 }}>
          Shown on your store card in the /stores directory.
        </p>
      </div>

      {/* ── Social Links ── */}
      <div style={{ marginBottom: 24 }}>
        <div className="jk-eyebrow" style={{ marginBottom: 12 }}>Social links</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {(Object.keys(SOCIAL_PLACEHOLDERS) as Array<keyof SocialLinks>).map((key) => (
            <div key={key} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 24, textAlign: "center", fontSize: 15 }}>{SOCIAL_ICONS[key]}</span>
              <input
                type="url"
                value={social[key] || ""}
                onChange={(e) => setSocial((prev) => ({ ...prev, [key]: e.target.value }))}
                placeholder={SOCIAL_PLACEHOLDERS[key]}
                style={{
                  flex: 1, padding: "9px 12px",
                  border: "1px solid var(--mist)", background: "var(--parchment)",
                  fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink)",
                  minWidth: 0,
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* ── Save button ── */}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button
          type="button"
          className="jk-btn"
          onClick={handleSave}
          disabled={busy === "saving"}
        >
          {busy === "saving" ? "Saving..." : "Save store settings"}
        </button>
        {toast && <span className="jk-eyebrow" style={{ color: "var(--ink)" }}>{toast}</span>}
      </div>
    </div>
  );
}
