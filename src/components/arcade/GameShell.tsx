"use client";

// The shared chrome every Arcade game inherits: token/best HUD, sound
// toggle, pause, restart, and the finish line that banks tokens, records
// high scores, and awards badges into the on-device profile.

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  loadProfile,
  recordResult,
  saveProfile,
  type ArcadeProfile,
  type EarnedBadge,
  type GameResult,
} from "@/lib/arcade/profile";
import { setSfxMuted, sfx } from "@/lib/arcade/sound";

interface ArcadeContextValue {
  /** Call exactly once when a run ends. Banks tokens + badges. */
  finish: (result: GameResult) => void;
  paused: boolean;
  /** The on-device profile (null until mounted). */
  profile: ArcadeProfile | null;
}

const ArcadeContext = createContext<ArcadeContextValue>({ finish: () => {}, paused: false, profile: null });

export function useArcade(): ArcadeContextValue {
  return useContext(ArcadeContext);
}

interface Toast {
  tokens: number;
  badges: EarnedBadge[];
  won: boolean;
  newBest: boolean;
}

// The profile is an external store (localStorage), read through
// useSyncExternalStore so the server render and first paint agree on
// "not loaded yet" and the real profile swaps in after mount.
let profileCache: ArcadeProfile | null = null;
const profileListeners = new Set<() => void>();

function subscribeProfile(cb: () => void): () => void {
  profileListeners.add(cb);
  return () => {
    profileListeners.delete(cb);
  };
}

function getProfileSnapshot(): ArcadeProfile | null {
  if (profileCache === null && typeof window !== "undefined") {
    profileCache = loadProfile();
  }
  return profileCache;
}

const getServerProfileSnapshot = (): ArcadeProfile | null => null;

function storeProfile(p: ArcadeProfile): void {
  profileCache = p;
  saveProfile(p);
  profileListeners.forEach((cb) => cb());
}

export function GameShell({
  slug,
  gameName,
  onRestart,
  children,
}: {
  slug: string;
  gameName: string;
  /** The game's own reset — the shell calls it from the Restart button. */
  onRestart?: () => void;
  children: ReactNode;
}) {
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const [paused, setPaused] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (profile) setSfxMuted(profile.muted);
  }, [profile]);

  const finish = useCallback(
    (result: GameResult) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      sfx(result.won ? "win" : "lose");
      const base = getProfileSnapshot() ?? loadProfile();
      const outcome = recordResult(base, slug, gameName, result, Date.now());
      storeProfile(outcome.profile);
      setToast({ tokens: outcome.tokensEarned, badges: outcome.newBadges, won: result.won, newBest: outcome.isNewBest });
    },
    [slug, gameName]
  );

  const restart = useCallback(() => {
    finishedRef.current = false;
    setToast(null);
    setPaused(false);
    sfx("click");
    onRestart?.();
  }, [onRestart]);

  const toggleMute = useCallback(() => {
    const prev = getProfileSnapshot();
    if (!prev) return;
    const next = { ...prev, muted: !prev.muted };
    storeProfile(next);
    setSfxMuted(next.muted);
  }, []);

  const best = profile?.best[slug];
  const btn =
    "min-h-11 rounded-md border border-line bg-pane2 px-3.5 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3";

  return (
    <ArcadeContext.Provider value={{ finish, paused, profile }}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-pane2 px-3.5 font-display text-sm text-amber-300">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
            {profile ? `${profile.tokens} tokens` : "… tokens"}
          </span>
          {best !== undefined && (
            <span className="inline-flex min-h-11 items-center rounded-md border border-line bg-pane2 px-3.5 font-display text-sm text-zinc-300">
              Best: {best}
            </span>
          )}
          <span className="flex-1" />
          <button type="button" className={btn} onClick={() => { setPaused((v) => !v); sfx("click"); }} aria-pressed={paused}>
            {paused ? "Resume" : "Pause"}
          </button>
          <button type="button" className={btn} onClick={toggleMute} aria-pressed={profile?.muted ?? false}>
            {profile?.muted ? "Sound: off" : "Sound: on"}
          </button>
          <button type="button" className={btn} onClick={restart}>
            Restart
          </button>
        </div>

        <div className="relative">
          {children}
          {paused && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/70 backdrop-blur-[2px]">
              <p className="font-display text-2xl font-bold text-white">Paused</p>
              <button type="button" className={btn} onClick={() => setPaused(false)}>
                Resume game
              </button>
            </div>
          )}
        </div>

        {toast && (
          <div role="status" className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3">
            <p className="font-display text-sm font-semibold text-amber-200">
              {toast.won ? "You won!" : "Game over."} +{toast.tokens} tokens banked
              {toast.newBest ? " — new personal best!" : ""}
            </p>
            {toast.badges.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 text-sm text-zinc-200">
                {toast.badges.map((b) => (
                  <li key={b.id}>
                    <span aria-hidden>🏅</span> Badge earned: <strong>{b.name}</strong> — {b.blurb}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-1.5 text-xs text-zinc-400">
              Tokens, scores, and badges live only on this device — see them all on the Trophy Shelf.
            </p>
          </div>
        )}
      </div>
    </ArcadeContext.Provider>
  );
}
