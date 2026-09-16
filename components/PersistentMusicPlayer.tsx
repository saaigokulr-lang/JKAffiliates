"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type MusicTrack = { url: string; name: string };

type MusicCtx = {
  /** What scope (creator id or "jk" for editorial) the playlist belongs to. */
  scope: string | null;
  tracks: MusicTrack[];
  playing: boolean;
  index: number;
  /** Load a new playlist for a different scope. No-op if the scope matches the current one. */
  setPlaylist: (scope: string, tracks: MusicTrack[]) => void;
  toggle: () => void;
  skip: (delta?: number) => void;
};

const Ctx = createContext<MusicCtx | null>(null);

/** Convenience hook for storefronts to register their playlist. */
export function useStorefrontMusic(scope: string | null, tracks: MusicTrack[] | null) {
  const ctx = useContext(Ctx);
  useEffect(() => {
    if (!ctx) return;
    if (!scope) return;
    ctx.setPlaylist(scope, (tracks || []).filter((t) => t && t.url));
  }, [ctx, scope, tracks]);
}

/**
 * Mount once in app/layout.tsx. The <audio> element lives here forever, so it
 * keeps playing as the user navigates from storefront → bundle → back. Each
 * storefront page calls `useStorefrontMusic(scope, tracks)` to register its
 * playlist; if the scope is the same as the currently-loaded one we don't
 * restart playback (no skip-back on click-through).
 */
export default function PersistentMusicPlayer({ children }: { children?: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [needsUnlock, setNeedsUnlock] = useState(false);
  // Storefront music should never start on its own — only once the visitor
  // has explicitly pressed play at least once. After that, skipping tracks
  // or a track ending is allowed to auto-advance into the next one.
  const everPlayedRef = useRef(false);

  const setPlaylist = useCallback((newScope: string, newTracks: MusicTrack[]) => {
    setScope((current) => {
      // Same scope already loaded → don't reset position
      if (current === newScope) return current;
      setTracks(newTracks);
      setIndex(0);
      // Reset here (a regular callback, not inside the effect below) so a
      // switch to a new storefront never carries over a stale "Playing"
      // label from whatever the previous store had going.
      setPlaying(false);
      setNeedsUnlock(false);
      everPlayedRef.current = false;
      return newScope;
    });
  }, []);

  // Whenever the index/scope changes, load the matching src. Only actually
  // start playback if the visitor already pressed play once this visit.
  // `playing`/`needsUnlock` are only ever set from the async play()
  // continuation below (or from setPlaylist/toggle) — never synchronously
  // in this effect body.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const track = tracks[index];
    if (!track) return;
    el.src = track.url;
    el.volume = 0.4;
    if (!everPlayedRef.current) return;
    el.play().then(() => { setPlaying(true); setNeedsUnlock(false); }).catch(() => {
      // Autoplay blocked — needs a user gesture
      setPlaying(false);
      setNeedsUnlock(true);
    });
  }, [tracks, index]);

  // Advance to next track when one ends
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onEnded = () => setIndex((i) => (i + 1) % Math.max(1, tracks.length));
    el.addEventListener("ended", onEnded);
    return () => el.removeEventListener("ended", onEnded);
  }, [tracks.length]);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      everPlayedRef.current = true;
      el.play().then(() => { setPlaying(true); setNeedsUnlock(false); }).catch(() => setNeedsUnlock(true));
    } else {
      el.pause(); setPlaying(false);
    }
  }, []);

  const skip = useCallback((delta = 1) => {
    setIndex((i) => {
      const n = tracks.length;
      if (n === 0) return 0;
      return ((i + delta) % n + n) % n;
    });
  }, [tracks.length]);

  const ctxValue = useMemo(
    () => ({ scope, tracks, playing, index, setPlaylist, toggle, skip }),
    [scope, tracks, playing, index, setPlaylist, toggle, skip]
  );

  return (
    <Ctx.Provider value={ctxValue}>
      <audio ref={audioRef} preload="none" />
      {tracks.length > 0 && (
        <MusicMiniPlayer
          name={tracks[index]?.name || ""}
          playing={playing}
          needsUnlock={needsUnlock}
          onToggle={toggle}
          onSkip={() => skip(1)}
          total={tracks.length}
          index={index}
        />
      )}
      {children}
    </Ctx.Provider>
  );
}

/** Fixed-position mini player with animated EQ bars while playing. */
function MusicMiniPlayer({
  name, playing, needsUnlock, onToggle, onSkip, total, index,
}: {
  name: string; playing: boolean; needsUnlock: boolean;
  onToggle: () => void; onSkip: () => void;
  total: number; index: number;
}) {
  return (
    <div style={{
      position: "fixed", bottom: 14, right: 14, zIndex: 1000,
      display: "flex", alignItems: "center", gap: 7,
      padding: "6px 9px",
      background: "var(--ink, #0d0d0b)", color: "var(--cream, #f8f6f2)",
      borderRadius: 24, boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
      fontFamily: "var(--sans, system-ui)", fontSize: 10,
      maxWidth: 250,
    }}>
      <style>{`
        @keyframes jk-eq-1 { 0%,100%{height:30%} 50%{height:90%} }
        @keyframes jk-eq-2 { 0%,100%{height:60%} 25%{height:30%} 75%{height:100%} }
        @keyframes jk-eq-3 { 0%,100%{height:80%} 33%{height:40%} 66%{height:55%} }
      `}</style>
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? "Pause" : "Play"}
        title={needsUnlock ? "Tap to enable storefront music" : (playing ? "Pause" : "Play")}
        style={{
          width: 21, height: 21, borderRadius: "50%",
          border: "1px solid rgba(248,246,242,0.4)", background: "transparent",
          color: "var(--cream, #f8f6f2)", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
          fontSize: 9, flexShrink: 0,
        }}
      >
        {playing ? "❚❚" : "▶"}
      </button>

      {/* Animated EQ bars — only animate when actually playing */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 1.5, height: 13, width: 16, flexShrink: 0 }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: 3,
              height: playing ? "60%" : "20%",
              background: "var(--cream, #f8f6f2)",
              opacity: 0.85,
              animation: playing ? `jk-eq-${i + 1} 0.${7 + i * 2}s ease-in-out infinite` : "none",
              transformOrigin: "bottom",
              transition: "height 0.2s",
            }}
          />
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ fontSize: 8, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.55 }}>
          {needsUnlock ? "Tap play for storefront music" : (playing ? "Playing" : "Paused")} · {index + 1}/{total}
        </span>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 10 }}>
          {name}
        </span>
      </div>

      {total > 1 && (
        <button
          type="button"
          onClick={onSkip}
          aria-label="Next track"
          title="Next track"
          style={{
            width: 19, height: 19, borderRadius: "50%",
            border: "1px solid rgba(248,246,242,0.25)", background: "transparent",
            color: "var(--cream, #f8f6f2)", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
            fontSize: 9, opacity: 0.7, flexShrink: 0,
          }}
        >
          ⏭
        </button>
      )}
    </div>
  );
}
