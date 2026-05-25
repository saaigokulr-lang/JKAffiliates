"use client";

import { useEffect, useRef, useState } from "react";

type Track = { url: string; name: string };

/**
 * Auto-advancing looping audio player for /store/[creatorId].
 * Browsers block autoplay until first user interaction — we render a clear
 * "Play music" button until the user clicks once, then the playlist loops
 * forever (when one track ends, advance to next; after the last, back to 0).
 */
export default function StorefrontPlayer({ tracks }: { tracks: Track[] }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || tracks.length === 0) return;
    const handleEnded = () => {
      setIndex((i) => (i + 1) % tracks.length);
    };
    el.addEventListener("ended", handleEnded);
    return () => el.removeEventListener("ended", handleEnded);
  }, [tracks.length]);

  useEffect(() => {
    if (!started) return;
    const el = audioRef.current;
    if (!el) return;
    el.src = tracks[index]?.url || "";
    el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [index, started, tracks]);

  const start = () => {
    if (tracks.length === 0) return;
    setStarted(true);
    setIndex(0);
  };

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) el.play().then(() => setPlaying(true)).catch(() => {});
    else { el.pause(); setPlaying(false); }
  };

  if (tracks.length === 0) return null;

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "8px 14px", border: "1px solid var(--mist)", background: "var(--cream)" }}>
      <audio ref={audioRef} preload="none" />
      {!started ? (
        <button onClick={start} className="jk-back" style={{ color: "var(--ink)" }}>
          ♪ Play storefront music
        </button>
      ) : (
        <>
          <button onClick={toggle} className="jk-back" style={{ color: "var(--ink)" }}>
            {playing ? "⏸ Pause" : "▶ Play"}
          </button>
          <span className="jk-eyebrow">
            {tracks[index]?.name || ""} · {index + 1}/{tracks.length}
          </span>
          <button
            onClick={() => setIndex((i) => (i + 1) % tracks.length)}
            className="jk-back"
            style={{ color: "var(--ink)" }}
            title="Skip"
          >
            ⏭
          </button>
        </>
      )}
    </div>
  );
}
