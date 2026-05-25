"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-client";
import BundleCardLook from "./BundleCardLook";

type MediaItem = { url: string; type?: string; order?: number };

export type StorefrontProfile = {
  id: string;
  brand_name: string | null;
  full_name: string | null;
  about: string | null;
  role: string | null;
  city: string | null;
  country: string | null;
  store_logo_url: string | null;
  store_banner_url: string | null;
  social_links: Record<string, string> | null;
  store_category: string | null;
  music_playlist: Array<{ url: string; name: string }> | null;
  follower_count: number;
};

export type StorefrontProduct = {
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
  media_gallery: MediaItem[] | null;
  badge: string | null;
  is_main_look: boolean | null;
  accessories?: string[] | null;
  like_count: number;
};

const MAIN_CATEGORIES = ["Bundles", "Dress", "Footwear", "Accessories", "Beauty"] as const;
type MainCategory = typeof MAIN_CATEGORIES[number];

function mapToMainCategory(raw: string | null): Exclude<MainCategory, "Bundles"> | "Other" {
  const c = (raw || "").toLowerCase();
  if (!c) return "Other";
  if (["dress","dresses","top","tops","shirt","skirt","skirts","jeans","pants","kurta","saree","sarees","lehenga","suit","gown","jumpsuit","romper","blouse","tunic","mini dress","midi","maxi","flare dress"].some((k) => c.includes(k))) return "Dress";
  if (["footwear","footware","shoe","shoes","boot","boots","heel","heels","sandal","sandals","flat","flats","sneaker","sneakers","loafer","loafers","ankle boot","knee length boot","strappy heel"].some((k) => c.includes(k))) return "Footwear";
  if (["accessor","bag","bags","handbag","clutch","clutches","jewel","jewell","necklace","earring","earrings","bangles","bangle","bracelet","ring","rings","watch","watches","belt","belts","scarf","sunglass","sunglasses","tote","wallet"].some((k) => c.includes(k))) return "Accessories";
  if (["beauty","face","facial","skincare","makeup","cream","serum","lipstick","fragrance","perfume","mascara","lash","brow","hair"].some((k) => c.includes(k))) return "Beauty";
  return "Other";
}

function cover(p: StorefrontProduct): { url: string; isVideo: boolean } | null {
  let raw: MediaItem[] | null = p.media_gallery;
  if (typeof raw === "string") { try { raw = JSON.parse(raw as unknown as string); } catch { raw = null; } }
  const gal = Array.isArray(raw) ? raw.filter((m) => m?.url).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : [];
  if (gal.length > 0) return { url: gal[0].url, isVideo: gal[0].type === "video" || /\.(mp4|webm|ogg)$/i.test(gal[0].url) };
  const f = p.thumbnail_url || p.media_url;
  if (f) return { url: f, isVideo: /\.(mp4|webm|ogg)$/i.test(f) };
  return null;
}

function initials(name: string | null): string {
  if (!name) return "JK";
  const t = name.trim();
  if (t.toLowerCase().startsWith("jk affiliates") || t.toLowerCase() === "jk") return "JK";
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function effectivePrice(p: StorefrontProduct): number {
  return p.discount_price ?? p.price ?? 0;
}

function toSpotifyEmbed(url: string): string | null {
  const m = url.match(/open\.spotify\.com\/(playlist|track|album|artist)\/([A-Za-z0-9]+)/);
  if (!m) return null;
  return `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`;
}

function AutoPlayer({ tracks }: { tracks: Array<{ url: string; name: string }> }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [idx, setIdx] = useState(0);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!tracks.length || !audioRef.current) return;
    audioRef.current.volume = 0.35;
    audioRef.current.play().then(() => { setPlaying(true); setStarted(true); }).catch(() => {});
  }, [tracks]);
  if (!tracks.length) return null;
  const track = tracks[idx];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(13,13,11,0.06)", padding: "6px 12px", borderRadius: 20, fontSize: 11 }}>
      <audio ref={audioRef} src={track.url} onEnded={() => setIdx((i) => (i + 1) % tracks.length)} style={{ display: "none" }} />
      <button type="button" onClick={() => {
        if (!audioRef.current) return;
        if (playing) { audioRef.current.pause(); setPlaying(false); }
        else { audioRef.current.play().then(() => { setPlaying(true); setStarted(true); }); }
      }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 14, padding: 0, color: "var(--ink)" }}>
        {playing ? "PAUSE" : "PLAY"}
      </button>
      <span style={{ opacity: 0.7, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {!started ? "Play music" : track.name || "Track"}
      </span>
      {tracks.length > 1 && (
        <button type="button" onClick={() => { setIdx((i) => (i + 1) % tracks.length); if (audioRef.current) { audioRef.current.load(); audioRef.current.play().catch(() => {}); } }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, opacity: 0.6, color: "var(--ink)" }}>SKIP</button>
      )}
    </div>
  );
}

function InspireButton({ creatorId, initial }: { creatorId: string; initial: number }) {
  const supabase = useMemo(() => createClient(), []);
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState(initial);
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      setUserId(auth.user.id);
      const { data } = await supabase.from("store_follows").select("id").eq("follower_id", auth.user.id).eq("creator_id", creatorId).maybeSingle();
      setFollowing(!!data);
    })();
  }, [creatorId, supabase]);
  const toggle = async () => {
    if (!userId) { window.location.href = `/login?redirect=/store/${creatorId}`; return; }
    if (following) {
      await supabase.from("store_follows").delete().eq("follower_id", userId).eq("creator_id", creatorId);
      setFollowing(false); setCount((c) => Math.max(0, c - 1));
    } else {
      await supabase.from("store_follows").insert({ follower_id: userId, creator_id: creatorId });
      setFollowing(true); setCount((c) => c + 1);
    }
  };
  return (
    <button type="button" onClick={toggle} style={{
      display: "inline-flex", alignItems: "center", gap: 8,
      padding: "10px 22px", border: following ? "1px solid var(--mist)" : "1px solid var(--ink)",
      cursor: "pointer", background: following ? "var(--mist)" : "var(--ink)",
      color: following ? "var(--ink)" : "var(--cream)",
      fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 14, transition: "background 0.2s",
    }}>
      {following ? "Inspired" : "Inspire"}
      <span style={{ fontSize: 11, opacity: 0.6 }}>{count > 0 ? count : ""}</span>
    </button>
  );
}

function LikeButton({ productId, initial }: { productId: string; initial: number }) {
  const supabase = useMemo(() => createClient(), []);
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initial);
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      setUserId(auth.user.id);
      const { data } = await supabase.from("product_likes").select("id").eq("user_id", auth.user.id).eq("product_id", productId).maybeSingle();
      setLiked(!!data);
    })();
  }, [productId, supabase]);
  const toggle = async () => {
    if (!userId) return;
    if (liked) {
      await supabase.from("product_likes").delete().eq("user_id", userId).eq("product_id", productId);
      setLiked(false); setCount((c) => Math.max(0, c - 1));
    } else {
      await supabase.from("product_likes").insert({ user_id: userId, product_id: productId });
      setLiked(true); setCount((c) => c + 1);
    }
  };
  return (
    <button type="button" onClick={toggle} style={{
      background: "none", border: "none", cursor: "pointer",
      display: "flex", alignItems: "center", gap: 4, fontSize: 12,
      color: liked ? "#c0392b" : "var(--stone)", padding: "4px 0",
    }} title={liked ? "Unlike" : "Like"}>
      {liked ? "♥" : "♡"} {count > 0 ? count : ""}
    </button>
  );
}

export default function StorefrontView({
  profile, products, isJK = false,
}: {
  profile: StorefrontProfile;
  products: StorefrontProduct[];
  isJK?: boolean;
}) {
  const tracks = profile.music_playlist?.filter((t) => t?.url) ?? [];
  const displayName = profile.brand_name || profile.full_name || "A curated edit.";
  const location = [profile.city, profile.country].filter(Boolean).join(", ");

  const bundles = useMemo(() => products.filter((p) => p.is_main_look === true), [products]);
  const standalones = useMemo(
    () => products.filter((p) => p.is_main_look !== true),
    [products]
  );

  const byId = useMemo(() => {
    const m = new Map<string, StorefrontProduct>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  const allCategoryProducts = useMemo(() => [...bundles, ...standalones], [bundles, standalones]);
  const mainTabs = useMemo(() => {
    const present: Set<MainCategory> = new Set();
    if (bundles.length > 0) present.add("Bundles");
    for (const p of allCategoryProducts) {
      const m = mapToMainCategory(p.category);
      if (m !== "Other") present.add(m);
    }
    return MAIN_CATEGORIES.filter((t) => present.has(t));
  }, [bundles.length, allCategoryProducts]);

  const subCategoriesFor = (main: MainCategory): string[] => {
    if (main === "Bundles") return [];
    const set = new Set<string>();
    for (const p of allCategoryProducts) {
      if (mapToMainCategory(p.category) !== main) continue;
      const raw = (p.category || "").trim();
      if (raw) set.add(raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  };

  const [activeTab, setActiveTab] = useState<string>(bundles.length > 0 ? "Bundles" : (mainTabs[0] || "Dress"));
  const [activeSub, setActiveSub] = useState<string>("");
  useEffect(() => { setActiveSub(""); }, [activeTab]);
  useEffect(() => {
    if (mainTabs.length > 0 && !mainTabs.includes(activeTab as MainCategory) && activeTab !== "All") {
      setActiveTab(mainTabs[0]);
    }
  }, [mainTabs, activeTab]);

  const allPrices = useMemo(() => products.map(effectivePrice).filter((n) => n > 0), [products]);
  const minPriceAvailable = allPrices.length ? Math.floor(Math.min(...allPrices)) : 0;
  const maxPriceAvailable = allPrices.length ? Math.ceil(Math.max(...allPrices)) : 10000;
  const [maxPrice, setMaxPrice] = useState<number>(maxPriceAvailable);
  useEffect(() => { setMaxPrice(maxPriceAvailable); }, [maxPriceAvailable]);
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const base = activeTab === "Bundles"
      ? bundles
      : allCategoryProducts.filter((p) => mapToMainCategory(p.category) === activeTab);
    return base.filter((p) => {
      if (activeTab !== "Bundles" && activeSub) {
        const cat = (p.category || "").toLowerCase();
        if (cat !== activeSub.toLowerCase()) return false;
      }
      if (effectivePrice(p) > maxPrice) return false;
      if (term) {
        const hay = `${p.name || ""} ${p.short_title || ""} ${p.category || ""} ${p.description || ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [activeTab, activeSub, bundles, allCategoryProducts, maxPrice, search]);

  return (
    <div>
      {/* Banner */}
      <div style={{ position: "relative", width: "100%", height: 260, background: "var(--ink)", overflow: "hidden" }}>
        {profile.store_banner_url ? (
          /\.(mp4|webm|ogg)$/i.test(profile.store_banner_url) ? (
            <video src={profile.store_banner_url} muted loop autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.9 }} />
          ) : (
            <img src={profile.store_banner_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.9 }} />
          )
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 100, color: "#f8f6f2", opacity: 0.28 }}>
              {initials(displayName)}
            </span>
          </div>
        )}
        <Link href="/stores" style={{
          position: "absolute", top: 16, left: 16,
          background: "rgba(248,246,242,0.92)", color: "var(--ink)",
          padding: "6px 14px", fontSize: 10, textDecoration: "none",
          letterSpacing: "0.18em", textTransform: "uppercase", fontFamily: "var(--sans)",
        }}>
          {"←"} Stores
        </Link>
      </div>

      {/* Profile row */}
      <div style={{ padding: "0 24px 0", marginTop: -42, display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
        <div style={{ width: 84, height: 84, borderRadius: "50%", border: "3px solid var(--cream)", background: "var(--mist)", overflow: "hidden", flexShrink: 0, zIndex: 2, position: "relative" }}>
          {profile.store_logo_url ? (
            <img src={profile.store_logo_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <div style={{ width: "100%", height: "100%", background: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 26, color: "var(--cream)", fontFamily: "var(--serif)", fontStyle: "italic" }}>{initials(displayName)}</span>
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", paddingBottom: 6 }}>
          {/* music handled by PersistentMusicPlayer in root layout */}
          {!isJK && <InspireButton creatorId={profile.id} initial={profile.follower_count} />}
        </div>
      </div>

      {/* Store info */}
      <div style={{ padding: "14px 24px 20px" }}>
        <h1 className="jk-display jk-h2" style={{ fontStyle: "italic", margin: 0 }}>{displayName}</h1>
        <div className="jk-eyebrow" style={{ marginTop: 4, opacity: 0.55 }}>
          {profile.role}{location ? ` · ${location}` : ""}
        </div>
        {profile.about && <p className="jk-copy" style={{ marginTop: 10, maxWidth: 560 }}>{profile.about}</p>}
        <div style={{ display: "flex", gap: 20, marginTop: 14, flexWrap: "wrap" }}>
          <span className="jk-eyebrow">{standalones.length + bundles.length} items{bundles.length > 0 ? ` · ${bundles.length} bundle${bundles.length !== 1 ? "s" : ""}` : ""}</span>
          {!isJK && <span className="jk-eyebrow">{profile.follower_count} inspired</span>}
        </div>

        {/* Spotify embed */}
        {(() => {
          const spotifyUrl = profile.social_links?.spotify;
          if (!spotifyUrl) return null;
          const embedUrl = toSpotifyEmbed(spotifyUrl);
          if (!embedUrl) return null;
          return (
            <div style={{ marginTop: 20 }}>
              <div className="jk-eyebrow" style={{ marginBottom: 8, opacity: 0.5 }}>Playlist</div>
              <iframe
                src={embedUrl}
                width="100%"
                height="80"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                style={{ border: "none", borderRadius: 0, maxWidth: 560 }}
              />
            </div>
          );
        })()}
      </div>

      {/* Filter bar */}
      <div style={{ borderTop: "1px solid var(--mist)", borderBottom: "1px solid var(--mist)", padding: "12px 24px", display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", background: "var(--parchment)" }}>
        <input
          type="search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items, categories..."
          style={{ flex: "1 1 220px", maxWidth: 360, padding: "9px 14px", border: "1px solid var(--mist)", background: "var(--cream)", fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink)", outline: "none" }}
        />
        {allPrices.length > 0 && (
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11, color: "var(--stone)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
            Max {"₹"}{maxPrice.toLocaleString()}
            <input type="range" min={minPriceAvailable} max={maxPriceAvailable}
              step={Math.max(1, Math.floor((maxPriceAvailable - minPriceAvailable) / 50))}
              value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))}
              style={{ width: 180, accentColor: "var(--ink)" }} />
          </label>
        )}
      </div>

      {/* Main category tabs */}
      <div style={{ borderBottom: "1px solid var(--mist)", padding: "0 24px", display: "flex", gap: 0, overflowX: "auto", background: "var(--cream)" }}>
        {mainTabs.map((t) => (
          <button key={t} type="button" onClick={() => setActiveTab(t)} style={{
            background: "none", border: "none", cursor: "pointer",
            padding: "16px 22px", fontSize: 12,
            fontWeight: activeTab === t ? 500 : 300,
            letterSpacing: "0.16em", textTransform: "uppercase",
            color: activeTab === t ? "var(--ink)" : "var(--stone)",
            borderBottom: activeTab === t ? "2px solid var(--ink)" : "2px solid transparent",
            whiteSpace: "nowrap", transition: "all 0.15s",
          }}>
            {t === "Bundles" ? `✦ ${t} (${bundles.length})` : t}
          </button>
        ))}
      </div>

      {/* Sub-category chips */}
      {activeTab !== "Bundles" && subCategoriesFor(activeTab as MainCategory).length > 1 && (
        <div style={{ padding: "12px 24px", display: "flex", gap: 8, flexWrap: "wrap", background: "var(--cream)", borderBottom: "1px solid var(--mist)" }}>
          <button type="button" onClick={() => setActiveSub("")} style={{
            padding: "5px 12px", fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase",
            border: activeSub === "" ? "1px solid var(--ink)" : "1px solid var(--mist)",
            background: activeSub === "" ? "var(--ink)" : "transparent",
            color: activeSub === "" ? "var(--cream)" : "var(--stone)",
            cursor: "pointer", fontFamily: "var(--sans)",
          }}>All {activeTab.toLowerCase()}</button>
          {subCategoriesFor(activeTab as MainCategory).map((sub) => (
            <button key={sub} type="button" onClick={() => setActiveSub(sub)} style={{
              padding: "5px 12px", fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase",
              border: activeSub === sub ? "1px solid var(--ink)" : "1px solid var(--mist)",
              background: activeSub === sub ? "var(--ink)" : "transparent",
              color: activeSub === sub ? "var(--cream)" : "var(--stone)",
              cursor: "pointer", fontFamily: "var(--sans)",
            }}>{sub}</button>
          ))}
        </div>
      )}

      {/* Grid */}
      <div style={{ padding: "24px" }}>
        {visible.length === 0 ? (
          <div style={{ textAlign: "center", padding: "80px 0", border: "1px dashed var(--mist)" }}>
            <p className="jk-copy" style={{ opacity: 0.6 }}>
              {activeTab === "Bundles" ? "No bundles in this view yet." : "Nothing in this category yet."}
            </p>
          </div>
        ) : activeTab === "Bundles" ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 28 }}>
            {visible.map((b) => {
              const c = cover(b);
              const accIds = (b.accessories || []) as string[];
              const accThumbs = accIds
                .map((id) => byId.get(id))
                .filter((p): p is StorefrontProduct => !!p)
                .map((p) => cover(p)?.url)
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
                  description={b.description}
                  badge={b.badge}
                  accessoryThumbs={accThumbs}
                  itemCount={(accIds.length || 0) + 1}
                  eyebrow={`${profile.role === "designer" ? "Designer" : profile.role === "affiliate" ? "Stylist" : "Curated"} bundle`}
                />
              );
            })}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 20 }}>
            {visible.map((p) => {
              const img = cover(p);
              const isBundle = p.is_main_look === true;
              const shopHref = isBundle ? `/bundle/${p.id}` : (p.amazon_link || "#");
              const hasDiscount = p.discount_price != null && p.price != null && p.price > p.discount_price;
              const savePct = hasDiscount ? Math.round(((p.price! - p.discount_price!) / p.price!) * 100) : null;
              return (
                <article key={p.id} style={{ border: "1px solid var(--mist)", background: "var(--cream)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                  <a href={shopHref} target={isBundle ? "_self" : "_blank"} rel="noopener noreferrer" style={{ display: "block", textDecoration: "none" }}>
                    <div style={{ aspectRatio: "4/5", overflow: "hidden", background: "var(--mist)", position: "relative" }}>
                      {img?.isVideo ? (
                        <video src={img.url} muted loop playsInline autoPlay style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : img ? (
                        <img src={img.url} alt={p.name || ""} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <span style={{ fontSize: 11, opacity: 0.3, textTransform: "uppercase", letterSpacing: "0.1em" }}>No image</span>
                        </div>
                      )}
                      {p.badge && (
                        <span style={{ position: "absolute", top: 8, left: 8, background: "var(--ink)", color: "var(--cream)", fontSize: 8, padding: "3px 8px", letterSpacing: "0.18em", textTransform: "uppercase", fontFamily: "var(--sans)" }}>{p.badge}</span>
                      )}
                      {isBundle && (
                        <span style={{ position: "absolute", bottom: 8, right: 8, background: "rgba(13,13,11,0.75)", color: "var(--cream)", fontSize: 8, padding: "3px 8px", letterSpacing: "0.14em", textTransform: "uppercase" }}>
                          Bundle
                        </span>
                      )}
                    </div>
                  </a>

                  {/* Text content */}
                  <div style={{ padding: "10px 14px 0", display: "flex", flexDirection: "column", flex: 1 }}>
                    {p.category && (
                      <div style={{ fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.45, marginBottom: 4 }}>{p.category}</div>
                    )}
                    <div style={{ fontFamily: "var(--serif)", fontSize: 14, lineHeight: 1.25, marginBottom: 4 }}>
                      {p.short_title || p.name}
                    </div>
                    {p.description && (
                      <p style={{ fontSize: 10, color: "var(--stone)", lineHeight: 1.45, margin: "0 0 8px", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                        {p.description}
                      </p>
                    )}

                    {/* Price pinned to bottom */}
                    <div style={{ marginTop: "auto", paddingTop: 8, paddingBottom: 10 }}>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 16 }}>
                          {p.discount_price != null
                            ? `₹${p.discount_price.toLocaleString()}`
                            : p.price != null
                            ? `₹${p.price.toLocaleString()}`
                            : ""}
                        </span>
                        {hasDiscount && (
                          <span style={{ fontSize: 11, textDecoration: "line-through", opacity: 0.4, fontFamily: "var(--serif)" }}>
                            {"₹"}{p.price!.toLocaleString()}
                          </span>
                        )}
                        {savePct && (
                          <span style={{ fontSize: 8, letterSpacing: "0.14em", textTransform: "uppercase", background: "var(--ink)", color: "var(--cream)", padding: "2px 6px", fontFamily: "var(--sans)" }}>
                            -{savePct}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div style={{ padding: "0 14px 12px", borderTop: "1px solid var(--mist)", display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 8 }}>
                    <LikeButton productId={p.id} initial={p.like_count} />
                    <a href={shopHref} target={isBundle ? "_self" : "_blank"} rel="noopener noreferrer" className="jk-eyebrow" style={{ fontSize: 10, textDecoration: "underline", textUnderlineOffset: 3 }}>
                      {isBundle ? "View look ↗" : "Buy ↗"}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
