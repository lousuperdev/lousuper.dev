// The Arcade profile: tokens, high scores, and badges — 100% local.
// Everything lives in this browser's localStorage. There is no account, no
// server copy, and no leaderboard: your trophies are yours because they
// never leave your device. All award math is pure functions so it can be
// unit-tested without a browser.

export interface GameResult {
  /** The game's own score for this run (points, ms saved, pairs found…). */
  score: number;
  /** True when the run counts as a win (solitaire cleared, AI beaten…). */
  won: boolean;
}

export interface EarnedBadge {
  id: string;
  name: string;
  blurb: string;
  earnedAt: number;
}

export interface ArcadeProfile {
  tokens: number;
  lifetimeTokens: number;
  plays: Record<string, number>;
  wins: Record<string, number>;
  best: Record<string, number>;
  badges: EarnedBadge[];
  muted: boolean;
}

export const PROFILE_KEY = "lousuper-arcade-profile-v1";

export function emptyProfile(): ArcadeProfile {
  return { tokens: 0, lifetimeTokens: 0, plays: {}, wins: {}, best: {}, badges: [], muted: false };
}

/** Token award for one finished game. Finishing always pays something —
    showing up is worth tokens; winning pays properly. */
export function tokensForResult(result: GameResult): number {
  const scorePart = Math.max(0, Math.floor(result.score));
  if (result.won) return 20 + Math.min(30, Math.floor(scorePart / 25));
  return 4 + Math.min(10, Math.floor(scorePart / 50));
}

export interface MilestoneBadge {
  id: string;
  name: string;
  blurb: string;
  test: (p: ArcadeProfile) => boolean;
}

/** Collection-wide badges, in the order they are checked. */
export const MILESTONE_BADGES: MilestoneBadge[] = [
  { id: "first-steps", name: "First Steps", blurb: "Finished your first game in the Arcade.", test: (p) => totalPlays(p) >= 1 },
  { id: "first-win", name: "First Win", blurb: "Won a game. The trophy shelf is officially open.", test: (p) => totalWins(p) >= 1 },
  { id: "regular", name: "Arcade Regular", blurb: "Finished 10 games.", test: (p) => totalPlays(p) >= 10 },
  { id: "marathon", name: "Marathon Runner", blurb: "Finished 50 games.", test: (p) => totalPlays(p) >= 50 },
  { id: "century", name: "Century Club", blurb: "Finished 100 games.", test: (p) => totalPlays(p) >= 100 },
  { id: "token-250", name: "Token Collector", blurb: "Earned 250 lifetime tokens.", test: (p) => p.lifetimeTokens >= 250 },
  { id: "token-1000", name: "Token Tycoon", blurb: "Earned 1,000 lifetime tokens.", test: (p) => p.lifetimeTokens >= 1000 },
  { id: "variety-5", name: "Variety Pack", blurb: "Won 5 different games.", test: (p) => Object.keys(p.wins).length >= 5 },
  { id: "variety-15", name: "Renaissance Player", blurb: "Won 15 different games.", test: (p) => Object.keys(p.wins).length >= 15 },
  { id: "variety-30", name: "Arcade Completionist", blurb: "Won 30 different games.", test: (p) => Object.keys(p.wins).length >= 30 },
];

export function totalPlays(p: ArcadeProfile): number {
  return Object.values(p.plays).reduce((a, b) => a + b, 0);
}

export function totalWins(p: ArcadeProfile): number {
  return Object.values(p.wins).reduce((a, b) => a + b, 0);
}

export interface RecordOutcome {
  profile: ArcadeProfile;
  tokensEarned: number;
  newBadges: EarnedBadge[];
  isNewBest: boolean;
}

/** Pure: fold one finished game into the profile. `gameName` is the display
    name used for the per-game champion badge. */
export function recordResult(
  prev: ArcadeProfile,
  slug: string,
  gameName: string,
  result: GameResult,
  now: number
): RecordOutcome {
  const tokensEarned = tokensForResult(result);
  const p: ArcadeProfile = {
    ...prev,
    tokens: prev.tokens + tokensEarned,
    lifetimeTokens: prev.lifetimeTokens + tokensEarned,
    plays: { ...prev.plays, [slug]: (prev.plays[slug] ?? 0) + 1 },
    wins: result.won ? { ...prev.wins, [slug]: (prev.wins[slug] ?? 0) + 1 } : { ...prev.wins },
    best: { ...prev.best },
    badges: [...prev.badges],
  };
  const prevBest = prev.best[slug];
  const isNewBest = prevBest === undefined || result.score > prevBest;
  if (isNewBest) p.best[slug] = result.score;

  const newBadges: EarnedBadge[] = [];
  const have = new Set(p.badges.map((b) => b.id));
  const award = (id: string, name: string, blurb: string) => {
    if (have.has(id)) return;
    const badge = { id, name, blurb, earnedAt: now };
    p.badges.push(badge);
    newBadges.push(badge);
    have.add(id);
  };
  if (result.won) {
    award(`win:${slug}`, `${gameName} Champion`, `Won a game of ${gameName}.`);
  }
  for (const m of MILESTONE_BADGES) {
    if (m.test(p)) award(m.id, m.name, m.blurb);
  }
  return { profile: p, tokensEarned, newBadges, isNewBest };
}

/** Tolerant load: any corrupt or partial stored value falls back to a
    fresh profile rather than breaking the Arcade. */
export function parseProfile(raw: string | null): ArcadeProfile {
  if (!raw) return emptyProfile();
  try {
    const data = JSON.parse(raw) as Partial<ArcadeProfile>;
    const base = emptyProfile();
    return {
      tokens: typeof data.tokens === "number" ? data.tokens : 0,
      lifetimeTokens: typeof data.lifetimeTokens === "number" ? data.lifetimeTokens : 0,
      plays: data.plays && typeof data.plays === "object" ? data.plays : base.plays,
      wins: data.wins && typeof data.wins === "object" ? data.wins : base.wins,
      best: data.best && typeof data.best === "object" ? data.best : base.best,
      badges: Array.isArray(data.badges) ? data.badges : [],
      muted: data.muted === true,
    };
  } catch {
    return emptyProfile();
  }
}

export function loadProfile(): ArcadeProfile {
  if (typeof window === "undefined") return emptyProfile();
  try {
    return parseProfile(window.localStorage.getItem(PROFILE_KEY));
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(p: ArcadeProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked — the game still plays; trophies just don't persist.
  }
}
