"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { searchShortcuts } from "@/lib/cheatsheets";
import { KeyCombo } from "@/components/Keys";

/** KEY FINDER — the micro-tool proof of the class: type what you want to DO
    ("archive mail", "add a filter", "take a screenshot") and get the keys,
    across every cheat sheet on the shelf. */
export function ShortcutFinder() {
  const [query, setQuery] = useState("");
  const hits = useMemo(() => searchShortcuts(query), [query]);

  return (
    <div className="space-y-4">
      <div>
        <label className="sr-only" htmlFor="shortcut-finder-input">What do you want to do?</label>
        <input
          id="shortcut-finder-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type an action — “screenshot”, “archive”, “bold”, “new tab”…"
          className="min-h-12 w-full rounded-lg border border-line bg-pane px-4 py-3 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none"
        />
      </div>
      {query.trim().length >= 2 && (
        <p aria-live="polite" className="font-display text-xs text-zinc-500">
          {hits.length === 0
            ? "No shortcut on the shelf matches that yet — try the action's plain verb, like “save” or “find”."
            : `${hits.length} match${hits.length === 1 ? "" : "es"} across the shelf:`}
        </p>
      )}
      {hits.length > 0 && (
        <ul className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line">
          {hits.map((hit, i) => (
            <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-pane/40 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug text-zinc-100">{hit.shortcut.do}</span>
                <span className="mt-0.5 block font-display text-[11px] uppercase tracking-wider text-zinc-500">
                  <Link href={`/cheat-sheets/${hit.sheetSlug}`} className="text-cyan-300 transition hover:text-cyan-200">
                    {hit.sheetName}
                  </Link>{" "}
                  · {hit.category}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {hit.shortcut.win && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-display text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Win</span>
                    <KeyCombo combo={hit.shortcut.win} />
                  </span>
                )}
                {hit.shortcut.mac && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-display text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Mac</span>
                    <KeyCombo combo={hit.shortcut.mac} />
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
