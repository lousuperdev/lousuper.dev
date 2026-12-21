"use client";

/**
 * THE MANTELPIECE — the Trophy Shelf. Shows the local arcade profile:
 * token balance, milestone badges, champion badges, and per-game
 * records. Everything on this page was earned on this device and
 * lives only on this device.
 */

import { useState, useSyncExternalStore } from "react";
import { TOOLS, getTool } from "@/lib/registry";
import {
  MILESTONE_BADGES,
  emptyProfile,
  loadProfile,
  saveProfile,
  totalPlays,
  totalWins,
  type ArcadeProfile,
} from "@/lib/arcade/profile";

// The profile is an external store (localStorage); useSyncExternalStore
// keeps the server render and first paint at "not loaded yet".
let shelfCache: ArcadeProfile | null = null;
const shelfListeners = new Set<() => void>();

function subscribeShelf(cb: () => void): () => void {
  shelfListeners.add(cb);
  return () => {
    shelfListeners.delete(cb);
  };
}

function getShelfSnapshot(): ArcadeProfile | null {
  if (shelfCache === null && typeof window !== "undefined") {
    shelfCache = loadProfile();
  }
  return shelfCache;
}

const getServerShelfSnapshot = (): ArcadeProfile | null => null;

export default function TrophyShelf() {
  const profile = useSyncExternalStore(subscribeShelf, getShelfSnapshot, getServerShelfSnapshot);
  const [confirming, setConfirming] = useState(false);

  if (!profile) {
    return <p className="text-base text-zinc-400">Polishing the trophies…</p>;
  }

  const arcadeTools = TOOLS.filter((t) => t.category === "the-arcade" && t.game);
  const playedSlugs = Object.keys(profile.plays).sort(
    (a, b) => (profile.best[b] ?? 0) - (profile.best[a] ?? 0)
  );
  const earnedIds = new Set(profile.badges.map((b) => b.id));
  const earnedMilestones = MILESTONE_BADGES.filter((b) => earnedIds.has(b.id));
  const lockedMilestones = MILESTONE_BADGES.filter((b) => !earnedIds.has(b.id));
  const champions = profile.badges.filter((b) => b.id.startsWith("win:"));

  return (
    <div className="space-y-8">
      <section aria-label="Token balance" className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-5">
        <p className="text-base text-amber-200/80">Tokens in your pocket</p>
        <p className="mt-1 font-display text-5xl font-black text-amber-300">{profile.tokens}</p>
        <p className="mt-2 text-base text-zinc-300">
          {profile.lifetimeTokens} earned all-time · {totalPlays(profile)} games finished · {totalWins(profile)} wins
        </p>
        <p className="mt-2 text-base text-zinc-400">
          Tokens and trophies live only in this browser, on this device. No account, no server, no
          leaderboard — clearing your browser data clears the shelf.
        </p>
      </section>

      <section aria-label="Milestone badges">
        <h3 className="font-display text-xl font-bold text-white">Milestone badges</h3>
        {earnedMilestones.length === 0 && (
          <p className="mt-2 text-base text-zinc-400">
            None yet — finish any game to earn your first token and the First Steps badge with it.
          </p>
        )}
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {earnedMilestones.map((b) => (
            <li key={b.id} className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4">
              <p className="text-base font-bold text-emerald-300">★ {b.name}</p>
              <p className="mt-1 text-base text-zinc-300">{b.blurb}</p>
            </li>
          ))}
          {lockedMilestones.map((b) => (
            <li key={b.id} className="rounded-xl border border-zinc-700 bg-zinc-900 p-4 opacity-70">
              <p className="text-base font-bold text-zinc-400">☆ {b.name}</p>
              <p className="mt-1 text-base text-zinc-400">{b.blurb} Not earned yet.</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Champion badges">
        <h3 className="font-display text-xl font-bold text-white">Champion badges</h3>
        <p className="mt-2 text-base text-zinc-400">
          Win a game and its champion badge joins the shelf — one per game in the cabinet.
        </p>
        {champions.length === 0 ? (
          <p className="mt-2 text-base text-zinc-400">No champions yet — pick a favorite and beat it.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {champions.map((b) => (
              <li key={b.id} className="rounded-full border border-fuchsia-400/50 bg-fuchsia-400/10 px-4 py-2 text-base font-semibold text-fuchsia-200">
                ★ {b.name}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Game records">
        <h3 className="font-display text-xl font-bold text-white">Your records</h3>
        {playedSlugs.length === 0 ? (
          <p className="mt-2 text-base text-zinc-400">
            Nothing on the shelf yet. The cabinet holds {arcadeTools.length} games — your first
            finish lands right here.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[480px] text-left text-base">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400">
                  <th scope="col" className="px-4 py-3 font-semibold">Game</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Played</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Won</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Best score</th>
                </tr>
              </thead>
              <tbody>
                {playedSlugs.map((slug) => (
                  <tr key={slug} className="border-b border-zinc-800/60 last:border-0">
                    <td className="px-4 py-3 font-semibold text-white">{getTool(slug)?.name ?? slug}</td>
                    <td className="px-4 py-3 text-zinc-300">{profile.plays[slug]}</td>
                    <td className="px-4 py-3 text-zinc-300">{profile.wins[slug] ?? 0}</td>
                    <td className="px-4 py-3 text-amber-300">{profile.best[slug] ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Start over">
        {confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-base text-zinc-300">Wipe the whole shelf — tokens, badges, records?</p>
            <button
              type="button"
              onClick={() => {
                const fresh = emptyProfile();
                saveProfile(fresh);
                shelfCache = fresh;
                shelfListeners.forEach((cb) => cb());
                setConfirming(false);
              }}
              className="min-h-11 rounded-lg bg-red-500 px-4 py-2 font-display text-base font-bold text-white hover:bg-red-400"
            >
              Yes, wipe it
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-11 rounded-lg border border-zinc-600 px-4 py-2 font-display text-base font-semibold text-zinc-200 hover:border-zinc-400"
            >
              Keep my shelf
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="min-h-11 rounded-lg border border-zinc-700 px-4 py-2 font-display text-base font-semibold text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
          >
            Clear my shelf and start over
          </button>
        )}
      </section>
    </div>
  );
}
