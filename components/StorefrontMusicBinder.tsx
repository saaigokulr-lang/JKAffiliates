"use client";

import { useStorefrontMusic, type MusicTrack } from "./PersistentMusicPlayer";

/**
 * Tiny invisible binder. Drop into any server-rendered storefront page so
 * the persistent player picks up the creator's playlist. `scope` should be
 * stable per store (creator id or "jk"). Same scope across nav = no restart.
 */
export default function StorefrontMusicBinder({
  scope,
  tracks,
}: {
  scope: string | null;
  tracks: MusicTrack[] | null;
}) {
  useStorefrontMusic(scope, tracks);
  return null;
}
