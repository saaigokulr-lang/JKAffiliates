"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-client";
import Link from "next/link";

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

export default function DashboardSettingsPanel({ onClose, userId, brandName }: {
  onClose: () => void;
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
  const [phone,     setPhone]     = useState("");
  const [busy,      setBusy]      = useState<string | null>(null);
  const [toast,     setToast]     = useState("");

  // password reset
  const [newPass,   setNewPass]   = useState("");
  const [confirmPass, setConfirmPass] = useState("");

  const init = (displayName: string) =>
    displayName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "JK";

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select("store_banner_url, store_logo_url, store_category, social_links, phone")
      .eq("id", userId)
      .maybeSingle();
    if (!data) return;
    setBannerUrl(data.store_banner_url || "");
    setLogoUrl(data.store_logo_url || "");
    setCategory(data.store_category || "all");
    setSocial((data.social_links as Record<string, string>) || {});
    setPhone(data.phone || "");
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

  const handleSaveBranding = async () => {
    setBusy("branding");
    const { error } = await supabase.from("profiles").update({
      store_category: category,
      social_links: social,
      updated_at: new Date().toISOString(),
    }).eq("id", userId);
    setBusy(null);
    flash(error ? error.message : "Settings saved ✓");
  };

  const handleSaveAccount = async () => {
    if (newPass && newPass !== confirmPass) { flash("Passwords don't match"); return; }
    setBusy("account");
    try {
      if (phone.trim()) {
        const { error } = await supabase.from("profiles").update({ phone: phone.trim(), updated_at: new Date().toISOString() }).eq("id", userId);
        if (error) throw error;
      }
      if (newPass.trim()) {
        const { error } = await supabase.auth.updateUser({ password: newPass });
        if (error) throw error;
        setNewPass(""); setConfirmPass("");
      }
      flash("Account updated ✓");
    } catch (e: unknown) { flash(e instanceof Error ? e.message : "Update failed"); }
    finally { setBusy(null); }
  };

  const panelStyle: React.CSSProperties = {
    position: "fixed", top: 0, right: 0, bottom: 0,
    width: "min(420px, 100vw)",
    background: "var(--cream)", borderLeft: "1px solid var(--mist)",
    zIndex: 200, overflowY: "auto",
    boxShadow: "-8px 0 40px rgba(0,0,0,0.12)",
    display: "flex", flexDirection: "column",
  };

  const sectionHead: React.CSSProperties = {
    fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase",
    color: "var(--stone)", fontWeight: 300, marginBottom: 16, marginTop: 28,
    borderBottom: "1px solid var(--mist)", paddingBottom: 8,
  };

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{ position: "fixed", inset: 0, background: "rgba(13,13,11,0.4)", zIndex: 199, backdropFilter: "blur(2px)" }}
      />

      {/* Panel */}
      <div style={panelStyle}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px", borderBottom: "1px solid var(--mist)", position: "sticky", top: 0, background: "var(--cream)", zIndex: 1 }}>
          <div>
            <div className="jk-eyebrow">Settings</div>
            <div style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 18, marginTop: 3 }}>Your store.</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {userId && (
              <Link href={`/store/${userId}`} target="_blank" className="jk-eyebrow" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
                Preview ↗
              </Link>
            )}
            <button type="button" onClick={onClose} style={{ background: "none", border: "1px solid var(--mist)", width: 32, height: 32, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>
              ×
            </button>
          </div>
        </div>

        <div style={{ padding: "4px 24px 40px", flex: 1 }}>
          {toast && (
            <div style={{ marginTop: 16, padding: "10px 14px", background: "var(--ink)", color: "var(--cream)", fontSize: 11, letterSpacing: "0.1em" }}>
              {toast}
            </div>
          )}

          {/* ── STORE BANNER ── */}
          <div style={sectionHead}>Store banner</div>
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
          <p className="jk-copy" style={{ fontSize: 10, marginTop: 6, opacity: 0.45 }}>1200×300px recommended · JPG/PNG/WebP</p>

          {/* ── STORE LOGO ── */}
          <div style={sectionHead}>Store logo / avatar</div>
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

          {/* ── STORE CATEGORY ── */}
          <div style={sectionHead}>Store category</div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="jk-input" style={{ maxWidth: 280, cursor: "pointer" }}>
            {STORE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>

          {/* ── SOCIAL + SPOTIFY ── */}
          <div style={sectionHead}>Social links & Spotify</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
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

          <button type="button" className="jk-btn" onClick={handleSaveBranding} disabled={busy === "branding"} style={{ marginTop: 20 }}>
            {busy === "branding" ? "Saving…" : "Save store settings"}
          </button>

          {/* ── ACCOUNT ── */}
          <div style={sectionHead}>Account</div>

          <label className="jk-field" style={{ marginBottom: 14 }}>
            <span className="jk-label">Phone number</span>
            <input type="tel" className="jk-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
          </label>

          <label className="jk-field" style={{ marginBottom: 14 }}>
            <span className="jk-label">New password</span>
            <input type="password" className="jk-input" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Leave blank to keep current" autoComplete="new-password" />
          </label>

          {newPass && (
            <label className="jk-field" style={{ marginBottom: 14 }}>
              <span className="jk-label">Confirm password</span>
              <input type="password" className="jk-input" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="Re-enter new password" autoComplete="new-password" />
            </label>
          )}

          <button type="button" className="jk-btn" onClick={handleSaveAccount} disabled={busy === "account"}>
            {busy === "account" ? "Saving…" : "Save account"}
          </button>
        </div>
      </div>
    </>
  );
}
