// Search intelligence — AGGREGATE demand signals, never surveillance.
//
// What gets recorded (server-side, via POST /api/search-stats):
//   - the search text itself, normalized (trimmed, whitespace-collapsed,
//     lowercased, capped at 120 characters)
//   - how many results it produced (0 is the gold — that's the build list)
//   - the day bucket it happened in
// What NEVER gets recorded: IP addresses, user agents, session or person
// identifiers of any kind, and Concierge conversation content (the chat's
// no-logging promise is untouched — this is catalog search only).
//
// This module is the shared, isomorphic half: normalization + the client
// beacon. The server store lives in searchStatsStore.ts.

export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 120);
}

/** Fire-and-forget recording of one catalog search. Safe to call anywhere
 *  on the client; failures are silent by design (intelligence must never
 *  break search). Very short queries are ignored — they're keystrokes,
 *  not intent. */
export function recordSearch(rawQuery: string, resultCount: number): void {
  const q = normalizeQuery(rawQuery);
  if (q.length < 2) return;
  const body = JSON.stringify({ q, n: Math.max(0, Math.min(9999, Math.floor(resultCount) || 0)) });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/search-stats", new Blob([body], { type: "application/json" }));
    } else {
      void fetch("/api/search-stats", { method: "POST", body, keepalive: true }).catch(() => undefined);
    }
  } catch {
    // Intelligence is optional; search is not.
  }
}

/** Debounced recorder for search-as-you-type surfaces: one record per
 *  settled query, not one per keystroke. Returns a function to call with
 *  the current query + result count on every change. */
export function makeSearchRecorder(waitMs = 700): (rawQuery: string, resultCount: number) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastSent = "";
  return (rawQuery: string, resultCount: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const q = normalizeQuery(rawQuery);
      if (q === lastSent) return;
      lastSent = q;
      recordSearch(rawQuery, resultCount);
    }, waitMs);
  };
}
