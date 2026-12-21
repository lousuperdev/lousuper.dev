"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  TOOLS,
  getCategory,
  liveCategories,
  searchTools,
  toolsByCategory,
  type CategoryId,
  type ToolDef,
} from "@/lib/registry";
import { useFavorites } from "@/lib/useLocalTools";
import { makeSearchRecorder } from "@/lib/searchStats";
import { ToolCard } from "@/components/ToolCard";

type Grouping = "workshop" | "az";
type Filter = CategoryId | "all";

export function CatalogBrowser() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [grouping, setGrouping] = useState<Grouping>("workshop");
  const { favorites, toggle } = useFavorites();

  const live = useMemo(() => liveCategories(), []);
  const searching = query.trim().length > 0;

  const matches = useMemo(() => {
    const found = searchTools(query);
    return filter === "all" ? found : found.filter((t) => t.category === filter);
  }, [query, filter]);

  // Search intelligence: record the settled query + its unfiltered result
  // count (aggregate only — see lib/searchStats.ts).
  const recorderRef = useRef(makeSearchRecorder());
  const rawCount = useMemo(() => searchTools(query).length, [query]);
  useEffect(() => {
    recorderRef.current(query, rawCount);
  }, [query, rawCount]);

  const card = (t: ToolDef) => (
    <ToolCard key={t.slug} tool={t} isFav={favorites.includes(t.slug)} onToggleFav={() => toggle(t.slug)} />
  );

  // Grouped-by-workshop view only makes sense unfiltered and unsearched;
  // every other state is one flat grid.
  const grouped = grouping === "workshop" && filter === "all" && !searching;
  const flat = useMemo(() => {
    if (grouping === "az" && !searching) return [...matches].sort((a, b) => a.name.localeCompare(b.name));
    return matches;
  }, [matches, grouping, searching]);

  return (
    <div className="space-y-8">
      <div className="mx-auto max-w-lg">
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-base font-bold text-emerald-400">
            $
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search every tool — name, codename, keyword…"
            /* 16px on purpose, spelled out in full: this field must never
               render below 16px or iOS Safari auto-zooms the page on tap.
               Same rule as the homepage hero field. */
            className="w-full rounded-lg border border-line bg-field px-3 py-3 pl-9 font-display text-base text-zinc-100 shadow-[0_0_24px_-10px_rgba(34,211,238,0.55)] outline-none placeholder-zinc-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
            aria-label="Search the catalog"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by workshop">
          <button
            type="button"
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
            className={`min-h-11 rounded-full border px-3.5 py-2.5 font-display text-sm transition ${
              filter === "all"
                ? "border-cyan-400/70 bg-cyan-400/10 text-cyan-200"
                : "border-line bg-pane/70 text-zinc-300 hover:text-cyan-200"
            }`}
          >
            All workshops · {TOOLS.length}
          </button>
          {live.map((cat) => {
            const active = filter === cat.id;
            const count = toolsByCategory(cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilter(active ? "all" : cat.id)}
                aria-pressed={active}
                className="min-h-11 rounded-full border px-3.5 py-2.5 font-display text-sm transition"
                style={
                  active
                    ? { borderColor: `${cat.color}b3`, backgroundColor: `${cat.color}1f`, color: cat.color }
                    : { borderColor: "var(--color-line)", backgroundColor: "rgba(23,18,51,0.7)", color: "#d4d4d8" }
                }
              >
                {cat.name} · {count}
              </button>
            );
          })}
        </div>
        {filter === "all" && (
          <div className="flex items-center gap-2" role="group" aria-label="Grouping">
            <span className="font-display text-xs uppercase tracking-widest text-zinc-500">Group</span>
            {(
              [
                ["workshop", "By workshop"],
                ["az", "A–Z"],
              ] as [Grouping, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setGrouping(value)}
                aria-pressed={grouping === value}
                className={`min-h-11 rounded-md border px-3 py-2.5 font-display text-xs transition ${
                  grouping === value
                    ? "border-cyan-400/70 bg-cyan-400/10 text-cyan-200"
                    : "border-line bg-pane/70 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="font-display text-sm text-zinc-400" role="status">
        <span className="text-emerald-400">$</span> {matches.length} tool{matches.length === 1 ? "" : "s"}
        {filter !== "all" && <> in {getCategory(filter).name}</>}
        {searching && <> matching “{query.trim()}”</>}
      </p>

      {matches.length === 0 ? (
        <p className="text-sm text-zinc-400">
          Nothing matches yet. <Link href="/request" className="text-cyan-400 underline">Request it</Link> — the catalog grows from requests.
        </p>
      ) : grouped ? (
        <div className="space-y-10">
          {live.map((cat) => (
            <section key={cat.id} aria-label={cat.name}>
              <div className="mb-4 rounded-xl border border-line bg-pane/60 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="font-display text-lg font-bold text-zinc-50">
                    <span aria-hidden className="mr-2 text-zinc-500">~/</span>
                    {cat.name}
                  </h2>
                  <Link href={`/workshops/${cat.id}`} className="font-display text-sm text-zinc-300 transition hover:text-cyan-200">
                    Workshop page →
                  </Link>
                </div>
                <span aria-hidden className="mt-2 block h-0.5 w-full rounded-full" style={{ background: `linear-gradient(90deg, ${cat.color}, transparent 55%)` }} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{toolsByCategory(cat.id).map(card)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{flat.map(card)}</div>
      )}
    </div>
  );
}
