"use client";

import { useMemo, useState } from "react";
import type { CheatSheet } from "@/lib/cheatsheets";
import { KeyCombo } from "@/components/Keys";

type Platform = "both" | "win" | "mac";

const PLATFORM_LABELS: Record<Platform, string> = {
  both: "Windows + Mac",
  win: "Windows only",
  mac: "Mac only",
};

/** The interactive sheet: live search across the sheet's actions and keys, a
    platform filter, and a print button. The print stylesheet on the sheet
    page strips the site chrome so what comes out of the printer is the sheet
    itself, light on dark ink. */
export function CheatSheetTable({ sheet, accent }: { sheet: CheatSheet; accent: string }) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Platform>("both");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sheet.categories
      .map((category) => ({
        ...category,
        shortcuts: category.shortcuts.filter((sc) => {
          if (platform === "win" && !sc.win) return false;
          if (platform === "mac" && !sc.mac) return false;
          if (!q) return true;
          const haystack = `${sc.do} ${sc.win ?? ""} ${sc.mac ?? ""} ${category.label}`.toLowerCase();
          return q.split(/\s+/).every((t) => haystack.includes(t));
        }),
      }))
      .filter((category) => category.shortcuts.length > 0);
  }, [sheet, query, platform]);

  const shownCount = visible.reduce((n, c) => n + c.shortcuts.length, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <label className="sr-only" htmlFor={`sheet-search-${sheet.slug}`}>Search this sheet</label>
        <input
          id={`sheet-search-${sheet.slug}`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search actions or keys — try “filter” or “Ctrl”…"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-pane px-3 py-2 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none"
        />
        <div role="group" aria-label="Platform" className="flex overflow-hidden rounded-lg border border-line">
          {(Object.keys(PLATFORM_LABELS) as Platform[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatform(p)}
              aria-pressed={platform === p}
              className={`min-h-11 px-3 py-2 font-display text-xs font-medium transition ${platform === p ? "bg-pane3 text-white" : "bg-pane text-zinc-400 hover:bg-pane2"}`}
            >
              {PLATFORM_LABELS[p]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-11 rounded-lg border border-line bg-pane px-3 py-2 font-display text-xs font-medium text-zinc-200 transition hover:bg-pane2"
        >
          Print this sheet
        </button>
      </div>
      <p aria-live="polite" className="font-display text-xs text-zinc-500 print:hidden">
        Showing {shownCount} shortcut{shownCount === 1 ? "" : "s"}
        {query ? ` matching “${query}”` : ""}{platform !== "both" ? ` for ${PLATFORM_LABELS[platform]}` : ""}.
      </p>

      {visible.length === 0 && (
        <p className="rounded-lg border border-line bg-pane/60 p-4 text-sm text-zinc-400">
          Nothing on this sheet matches that search. Try fewer words, or the action&rsquo;s plain name — “save”, “find”, “undo”.
        </p>
      )}

      {visible.map((category) => (
        <section key={category.id} aria-label={category.label} className="overflow-hidden rounded-xl border border-line">
          <h3
            className="border-b border-line bg-pane2 px-4 py-2.5 font-display text-sm font-bold text-white"
            style={{ boxShadow: `inset 3px 0 0 ${accent}` }}
          >
            {category.label}
          </h3>
          <table className="w-full text-left text-sm">
            <thead className="sr-only">
              <tr><th>Action</th><th>Windows</th><th>Mac</th></tr>
            </thead>
            <tbody>
              {category.shortcuts.map((sc, i) => (
                <tr key={i} className="border-b border-line/60 last:border-0 odd:bg-pane/40">
                  <td className="min-w-0 px-4 py-2.5 align-top leading-snug text-zinc-200">{sc.do}</td>
                  <td className="w-[30%] px-2 py-2.5 align-top">
                    {sc.win ? <KeyCombo combo={sc.win} /> : <span className="text-zinc-600">—</span>}
                  </td>
                  <td className="w-[30%] px-2 py-2.5 align-top">
                    {sc.mac ? <KeyCombo combo={sc.mac} /> : <span className="text-zinc-600">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
