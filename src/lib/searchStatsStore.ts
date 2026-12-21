// Server-side store for search intelligence (see searchStats.ts for the
// privacy contract). Aggregates only: per day, per normalized query —
// { count, zero, results } where `zero` counts searches that matched
// nothing and `results` sums result counts (for a rough average).
//
// Persistence: a single JSON file, written atomically (tmp + rename).
// Location: SEARCH_STATS_FILE env, defaulting to .data/search-stats.json
// under the app directory. For the counters to survive deploys, that path
// must live on a persistent volume (Coolify: mount a persistent storage
// volume at the app's .data directory, or point SEARCH_STATS_FILE at one).

import { promises as fs } from "node:fs";
import path from "node:path";
import { normalizeQuery } from "./searchStats";

export interface QueryStat {
  count: number;
  zero: number;
  results: number;
}

export interface SearchStatsData {
  version: 1;
  days: Record<string, Record<string, QueryStat>>;
}

const EMPTY: SearchStatsData = { version: 1, days: {} };

export function statsFilePath(): string {
  return process.env.SEARCH_STATS_FILE ?? path.join(process.cwd(), ".data", "search-stats.json");
}

function dayBucket(now = new Date()): string {
  return now.toISOString().slice(0, 10); // UTC day, YYYY-MM-DD
}

let cache: SearchStatsData | null = null;
let writeChain: Promise<void> = Promise.resolve();

async function load(): Promise<SearchStatsData> {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(statsFilePath(), "utf8");
    const parsed = JSON.parse(raw) as SearchStatsData;
    cache = parsed && parsed.version === 1 && parsed.days ? parsed : structuredClone(EMPTY);
  } catch {
    cache = structuredClone(EMPTY);
  }
  return cache;
}

async function persist(data: SearchStatsData): Promise<void> {
  const file = statsFilePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  await fs.writeFile(tmp, JSON.stringify(data), "utf8");
  await fs.rename(tmp, file);
}

/** Record one search. Serialized through a write chain so concurrent
 *  requests can't interleave a read-modify-write. */
export async function recordSearchServer(rawQuery: string, resultCount: number): Promise<void> {
  const q = normalizeQuery(rawQuery);
  if (q.length < 2) return;
  const n = Math.max(0, Math.min(9999, Math.floor(resultCount) || 0));
  writeChain = writeChain.then(async () => {
    const data = await load();
    const day = dayBucket();
    const bucket = (data.days[day] ??= {});
    const entry = (bucket[q] ??= { count: 0, zero: 0, results: 0 });
    entry.count += 1;
    if (n === 0) entry.zero += 1;
    entry.results += n;
    // Keep the file bounded: retain the most recent 90 day-buckets.
    const days = Object.keys(data.days).sort();
    for (const old of days.slice(0, Math.max(0, days.length - 90))) delete data.days[old];
    await persist(data);
  });
  await writeChain;
}

export async function readStats(): Promise<SearchStatsData> {
  // Read through the chain so a readout never races a half-applied write.
  await writeChain;
  return load();
}

export interface RankedQuery {
  query: string;
  count: number;
  zero: number;
  avgResults: number;
  lastDay: string;
}

/** Ranked digest across all retained days: top queries overall, and the
 *  zero-result build list (queries that matched nothing at least once,
 *  ranked by how often they came up empty). */
export function digest(data: SearchStatsData): { top: RankedQuery[]; zeroResults: RankedQuery[]; totalSearches: number; days: number } {
  const merged = new Map<string, RankedQuery>();
  let totalSearches = 0;
  for (const [day, queries] of Object.entries(data.days)) {
    for (const [query, stat] of Object.entries(queries)) {
      totalSearches += stat.count;
      const cur = merged.get(query) ?? { query, count: 0, zero: 0, avgResults: 0, lastDay: day };
      cur.count += stat.count;
      cur.zero += stat.zero;
      cur.avgResults += stat.results;
      if (day > cur.lastDay) cur.lastDay = day;
      merged.set(query, cur);
    }
  }
  const all = [...merged.values()].map((r) => ({ ...r, avgResults: r.count ? Math.round((r.avgResults / r.count) * 10) / 10 : 0 }));
  return {
    top: [...all].sort((a, b) => b.count - a.count).slice(0, 50),
    zeroResults: all.filter((r) => r.zero > 0).sort((a, b) => b.zero - a.zero || b.count - a.count).slice(0, 50),
    totalSearches,
    days: Object.keys(data.days).length,
  };
}
