"use client";

import Link from "next/link";
import { CHEAT_SHEETS, formatVerified, sheetShortcutCount } from "@/lib/cheatsheets";
import { ShortcutFinder } from "@/components/ShortcutFinder";

/** OPEN BOOK — the Cheat Sheets hub as it appears in the tools catalog: the
    whole shelf at a glance, each card leading to the sheet's own page where
    it lives as a full, printable document. */
export function CheatSheetsHub() {
  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-zinc-300">
        Ten living sheets, every shortcut verified against the maker&rsquo;s own documentation, every sheet stamped with
        the version it covers and the date it was checked. Pick a sheet to open the full, printable version:
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {CHEAT_SHEETS.map((sheet) => (
          <li key={sheet.slug}>
            <Link
              href={`/cheat-sheets/${sheet.slug}`}
              className="block rounded-lg border border-line bg-pane px-3.5 py-3 transition hover:border-yellow-300/50"
            >
              <span className="block font-display text-sm font-semibold text-zinc-50">{sheet.name} Cheat Sheet</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-zinc-400">{sheet.blurb}</span>
              <span className="mt-1.5 block font-display text-[11px] uppercase tracking-wider text-zinc-500">
                {sheetShortcutCount(sheet)} shortcuts · verified {formatVerified(sheet.verified)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-zinc-400">
        Not sure which app owns the shortcut you half-remember? Search by what it does in the{" "}
        <Link href="/tools/shortcut-finder" className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-2 transition hover:text-cyan-200">
          Shortcut Finder
        </Link>
        .
      </p>
    </div>
  );
}

/** KEY FINDER — the micro-tool: type an action, get the keys, across every
    cheat sheet on the shelf. Small, single-job, and exactly the kind of tool
    that makes a job simpler. */
export function ShortcutFinderTool() {
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-zinc-300">
        Every sheet on the shelf, searched by what the shortcut <em>does</em> — because nobody remembers keys,
        everybody remembers jobs.
      </p>
      <ShortcutFinder />
    </div>
  );
}
