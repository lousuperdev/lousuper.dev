"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, TOOLS, getCategory, toolsByCategory, searchTools, type ToolDef } from "@/lib/registry";
import { useFavorites, useRecent } from "@/lib/useLocalTools";
import { CodenameBadge } from "@/components/CodenameBadge";

function ToolCard({ tool, isFav, onToggleFav }: { tool: ToolDef; isFav: boolean; onToggleFav: () => void }) {
  const color = getCategory(tool.category).color;
  return (
    <div className="group relative rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition duration-200 group-hover:opacity-100"
        style={{ border: `1px solid ${color}`, boxShadow: `0 0 28px -6px ${color}, inset 0 0 18px -12px ${color}` }}
      />
      <button
        type="button"
        onClick={onToggleFav}
        aria-label={isFav ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
        aria-pressed={isFav}
        className={`absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center text-lg leading-none ${isFav ? "text-amber-400" : "text-zinc-600 hover:text-amber-300"}`}
      >
        {isFav ? "★" : "☆"}
      </button>
      <Link href={`/tools/${tool.slug}`} className="relative block pr-8">
        <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />
        <h3 className="font-display text-[15px] font-bold text-zinc-50">{tool.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{tool.description}</p>
        <p className="mt-3">
          <CodenameBadge tool={tool} />
        </p>
      </Link>
    </div>
  );
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const { favorites, toggle } = useFavorites();
  const { recent } = useRecent();
  const searching = query.trim().length > 0;
  const results = useMemo(() => searchTools(query), [query]);
  const favTools = TOOLS.filter((t) => favorites.includes(t.slug));
  const recentTools = recent.map((s) => TOOLS.find((t) => t.slug === s)).filter((t): t is ToolDef => Boolean(t));
  const liveCategories = CATEGORIES.filter((c) => toolsByCategory(c.id).length > 0);
  const upcoming = CATEGORIES.filter((c) => toolsByCategory(c.id).length === 0);

  return (
    <div className="space-y-12">
      <section className="space-y-4 pt-4 text-center sm:pt-8">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-fuchsia-400">
          $ insert coin — no sign-up, no cost
        </p>
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Every tool you reach for,{" "}
          <span className="bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-violet-500 bg-clip-text text-transparent">
            in one place.
          </span>
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          {TOOLS.length} free tools for developers, IT admins, DevOps, web, data, QA, and security work — and growing every week. No sign-up. Everything runs in your browser.
        </p>
        <div className="mx-auto max-w-lg">
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-base font-bold text-emerald-400">
              $
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools — try “json”, “subnet”, “hash”…"
              /* 16px on purpose, spelled out in full: this field must never
                 render below 16px or iOS Safari auto-zooms the page on tap.
                 (Composing inputClass + text-base did NOT work — text-sm
                 sits later in the generated stylesheet and wins the tie.) */
              className="w-full rounded-lg border border-line bg-field px-3 py-3 pl-9 font-display text-base text-zinc-100 shadow-[0_0_24px_-10px_rgba(34,211,238,0.55)] outline-none placeholder-zinc-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
              aria-label="Search tools"
            />
          </div>
          <p className="mt-2 font-display text-xs text-zinc-500">Tip: press Ctrl/⌘ K anywhere for the quick launcher.</p>
        </div>
      </section>

      {searching ? (
        <section aria-label="Search results">
          <h2 className="mb-4 font-display text-lg font-bold text-zinc-100">
            <span className="text-emerald-400">$</span> {results.length} result{results.length === 1 ? "" : "s"}
          </h2>
          {results.length === 0 ? (
            <p className="text-sm text-zinc-400">
              Nothing matches yet. <Link href="/request" className="text-cyan-400 underline">Request it</Link> — the catalog grows from requests.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((t) => (
                <ToolCard key={t.slug} tool={t} isFav={favorites.includes(t.slug)} onToggleFav={() => toggle(t.slug)} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {favTools.length > 0 && (
            <section aria-label="Favorites">
              <h2 className="mb-4 font-display text-lg font-bold text-zinc-100">★ Your favorites</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {favTools.map((t) => (
                  <ToolCard key={t.slug} tool={t} isFav onToggleFav={() => toggle(t.slug)} />
                ))}
              </div>
            </section>
          )}
          {recentTools.length > 0 && (
            <section aria-label="Recently used">
              <h2 className="mb-4 font-display text-lg font-bold text-zinc-100">Recently used</h2>
              <div className="flex flex-wrap gap-2">
                {recentTools.map((t) => (
                  <Link
                    key={t.slug}
                    href={`/tools/${t.slug}`}
                    className="rounded-full border border-line bg-pane/70 px-3 py-1.5 font-display text-sm text-zinc-300 transition hover:border-cyan-400/60 hover:text-cyan-200"
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section id="workshops" aria-label="Workshops" className="scroll-mt-20 space-y-10">
            {liveCategories.map((cat) => (
              <div key={cat.id}>
                <div
                  className="mb-4 rounded-xl border border-line px-4 py-3"
                  style={{ background: `linear-gradient(100deg, ${cat.color}24, transparent 62%)` }}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h2 className="font-display text-lg font-bold" style={{ color: cat.color }}>
                      <span aria-hidden className="mr-2 text-zinc-500">~/</span>
                      {cat.name}
                    </h2>
                    <span className="font-display text-sm text-zinc-400">{cat.tagline}</span>
                  </div>
                  <span aria-hidden className="mt-2 block h-0.5 w-full rounded-full" style={{ background: `linear-gradient(90deg, ${cat.color}, transparent 55%)` }} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {toolsByCategory(cat.id).map((t) => (
                    <ToolCard key={t.slug} tool={t} isFav={favorites.includes(t.slug)} onToggleFav={() => toggle(t.slug)} />
                  ))}
                </div>
              </div>
            ))}
          </section>
          <section id="all-tools" className="scroll-mt-20 rounded-xl border border-line bg-pane/60 p-5">
            <h2 className="mb-2 font-display text-base font-bold text-zinc-100">Coming to more workshops</h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              {upcoming.map((c) => c.name).join(", ")} — new tools land here continuously on the road to 250+.{" "}
              <Link href="/request" className="text-cyan-400 underline">Tell us what to build next</Link>.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
