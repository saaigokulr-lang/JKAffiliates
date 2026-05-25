"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-client";

export type Track = { url: string; name: string };

/**
 * Creator-facing music manager — uploads .mp3/.wav/.ogg files to the
 * storefront-audio bucket (per-user folder) and persists the playlist into
 * profiles.music_playlist. Public viewers on /store/[creatorId] play the
 * resulting tracklist on loop.
 */
export default function StorefrontMusic() {
  const supabase = useMemo(() => createClient(), []);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    setUserId(auth.user.id);
    const { data: prof } = await supabase
      .from("profiles")
      .select("music_playlist")
      .eq("id", auth.user.id)
      .maybeSingle();
    const raw = (prof?.music_playlist as Track[] | null) || [];
    setTracks(raw.filter((t) => t && t.url));
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const persist = async (next: Track[]) => {
    if (!userId) return;
    const { error } = await supabase
      .from("profiles")
      .update({ music_playlist: next, updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) return setToast(error.message);
    setTracks(next);
  };

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !userId) return;
    setBusy(true);
    try {
      const additions: Track[] = [];
      for (const f of Array.from(files)) {
        const ext = f.name.split(".").pop() || "mp3";
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage.from("storefront-audio").upload(path, f, {
          upsert: false,
          contentType: f.type || "audio/mpeg",
        });
        if (error) throw error;
        const { data } = supabase.storage.from("storefront-audio").getPublicUrl(path);
        additions.push({ url: data.publicUrl, name: f.name.replace(/\.[^.]+$/, "") });
      }
      const next = [...tracks, ...additions];
      await persist(next);
      setToast(`${additions.length} track${additions.length === 1 ? "" : "s"} added.`);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const removeTrack = async (idx: number) => {
    const next = tracks.filter((_, i) => i !== idx);
    await persist(next);
    setToast("Track removed.");
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= tracks.length) return;
    const next = [...tracks];
    const [it] = next.splice(idx, 1);
    next.splice(target, 0, it);
    await persist(next);
  };

  return (
    <div className="jk-card" style={{ background: "var(--cream)" }}>
      <div className="jk-eyebrow">Storefront music</div>
      <h3 className="jk-display jk-h3" style={{ marginTop: 8, fontStyle: "italic" }}>The soundtrack of your store.</h3>
      <p className="jk-copy" style={{ marginTop: 10 }}>
        Add one track or a whole set. Shoppers on your /store page hear them loop while they browse.
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 14 }}>
        <label className="jk-btn-ghost" style={{ cursor: "pointer" }}>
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
        {tracks.length > 0 && (
          <span className="jk-eyebrow" style={{ alignSelf: "center" }}>
            {tracks.length} track{tracks.length === 1 ? "" : "s"} · plays on loop
          </span>
        )}
      </div>

      {toast && (
        <div className="jk-info-msg" style={{ marginTop: 12, cursor: "pointer" }} onClick={() => setToast("")}>{toast}</div>
      )}

      {tracks.length > 0 && (
        <ol style={{ marginTop: 18, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
          {tracks.map((t, idx) => (
            <li key={t.url} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: "1px solid var(--mist)", background: "var(--parchment)" }}>
              <span className="jk-eyebrow" style={{ minWidth: 22 }}>{String(idx + 1).padStart(2, "0")}</span>
              <span style={{ flex: 1, fontFamily: "var(--serif)", fontSize: 15 }}>{t.name}</span>
              <audio src={t.url} controls preload="metadata" style={{ height: 32 }} />
              <button className="jk-back" onClick={() => move(idx, -1)} disabled={idx === 0} title="Up">↑</button>
              <button className="jk-back" onClick={() => move(idx, 1)} disabled={idx === tracks.length - 1} title="Down">↓</button>
              <button className="jk-back" style={{ color: "#8a2418" }} onClick={() => removeTrack(idx)} title="Remove">×</button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
