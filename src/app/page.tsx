"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, TOOLS, toolsByCategory, searchTools, type ToolDef } from "@/lib/registry";
import { useFavorites, useRecent } from "@/lib/useLocalTools";
import { inputClass } from "@/components/ui";

function ToolCard({ tool, isFav, onToggleFav }: { tool: ToolDef; isFav: boolean; onToggleFav: () => void }) {
  return (
    <div className="group relative rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition hover:border-cyan-500/50 hover:bg-zinc-900">
      <button
        type="button"
        onClick={onToggleFav}
        aria-label={isFav ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
        aria-pressed={isFav}
        className={`absolute right-3 top-3 text-lg leading-none ${isFav ? "text-amber-400" : "text-zinc-600 hover:text-amber-300"}`}
      >
        {isFav ? "★" : "☆"}
      </button>
      <Link href={`/tools/${tool.slug}`} className="block pr-6">
        <h3 className="font-semibold text-zinc-100 group-hover:text-cyan-300">{tool.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{tool.description}</p>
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
        <h1 className="mx-auto max-w-2xl text-4xl font-black tracking-tight text-white sm:text-5xl">
          Every tool you reach for, <span className="text-cyan-400">in one place.</span>
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          {TOOLS.length} free tools for developers, IT admins, DevOps, web, data, QA, and security work — and growing every week. No sign-up. Everything runs in your browser.
        </p>
        <div className="mx-auto max-w-lg">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools — try “json”, “subnet”, “hash”…"
            className={inputClass + " py-3 text-base"}
            aria-label="Search tools"
          />
          <p className="mt-2 text-xs text-zinc-500">Tip: press Ctrl/⌘ K anywhere for the quick launcher.</p>
        </div>
      </section>

      {searching ? (
        <section aria-label="Search results">
          <h2 className="mb-4 text-lg font-semibold text-zinc-100">{results.length} result{results.length === 1 ? "" : "s"}</h2>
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
              <h2 className="mb-4 text-lg font-semibold text-zinc-100">★ Your favorites</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {favTools.map((t) => (
                  <ToolCard key={t.slug} tool={t} isFav onToggleFav={() => toggle(t.slug)} />
                ))}
              </div>
            </section>
          )}
          {recentTools.length > 0 && (
            <section aria-label="Recently used">
              <h2 className="mb-4 text-lg font-semibold text-zinc-100">Recently used</h2>
              <div className="flex flex-wrap gap-2">
                {recentTools.map((t) => (
                  <Link key={t.slug} href={`/tools/${t.slug}`} className="rounded-full border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-cyan-500/60 hover:text-cyan-200">
                    {t.name}
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section id="workshops" aria-label="Workshops" className="scroll-mt-20 space-y-10">
            {liveCategories.map((cat) => (
              <div key={cat.id}>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="text-lg font-semibold text-zinc-100">{cat.name}</h2>
                  <span className="text-sm text-zinc-500">{cat.tagline}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {toolsByCategory(cat.id).map((t) => (
                    <ToolCard key={t.slug} tool={t} isFav={favorites.includes(t.slug)} onToggleFav={() => toggle(t.slug)} />
                  ))}
                </div>
              </div>
            ))}
          </section>
          <section id="all-tools" className="scroll-mt-20 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
            <h2 className="mb-2 text-base font-semibold text-zinc-100">Coming to more workshops</h2>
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
