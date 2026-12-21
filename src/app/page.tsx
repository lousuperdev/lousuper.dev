"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CATEGORIES, TOOLS, getCategory, liveCategories, newestTools, searchTools, toolsByCategory, type ToolDef } from "@/lib/registry";
import { STACKS } from "@/lib/stacks";
import { KITS } from "@/lib/kits";
import { useFavorites, useRecent } from "@/lib/useLocalTools";
import { ToolCard } from "@/components/ToolCard";
import { WorkshopCard } from "@/components/WorkshopCard";
import { TipJarModule } from "@/components/TipJar";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { HeroConcierge } from "@/components/HeroConcierge";
import { makeSearchRecorder } from "@/lib/searchStats";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const { favorites, toggle } = useFavorites();
  const { recent } = useRecent();
  const searching = query.trim().length > 0;
  const results = useMemo(() => searchTools(query), [query]);
  // Search intelligence: record the settled query + result count
  // (aggregate only — see lib/searchStats.ts).
  const recorderRef = useRef(makeSearchRecorder());
  useEffect(() => {
    if (searching) recorderRef.current(query, results.length);
  }, [searching, query, results.length]);
  const favTools = TOOLS.filter((t) => favorites.includes(t.slug));
  const recentTools = recent.map((s) => TOOLS.find((t) => t.slug === s)).filter((t): t is ToolDef => Boolean(t));
  const live = liveCategories();
  const upcoming = CATEGORIES.filter((c) => toolsByCategory(c.id).length === 0);
  const fresh = newestTools(6);
  const featuredStack = STACKS.find((s) => s.featured);
  const showcase = newestTools(10);

  return (
    <div className="space-y-12">
      <section className="relative pt-6 text-center sm:pt-10">
        {/* Atmosphere: two drifting nebula blobs over a tilted grid floor.
            Pure CSS, transform/opacity only — spectacle that costs nothing. */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="animate-drift absolute -top-24 left-[6%] h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="animate-drift-late absolute -top-16 right-[4%] h-72 w-72 rounded-full bg-fuchsia-500/15 blur-3xl" />
          <div className="hero-floor absolute inset-x-0 bottom-[-38%] h-60 opacity-80" />
        </div>
        <div className="relative space-y-5">
          <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-fuchsia-400">
            $ insert coin — no sign-up, no cost
          </p>
          <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Every tool you reach for,{" "}
            <span className="animate-shine bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-violet-500 bg-[length:200%_auto] bg-clip-text text-transparent">
              in one place.
            </span>
          </h1>
          <p className="mx-auto max-w-xl text-base text-zinc-400">
            {TOOLS.length} free tools for developers, IT admins, DevOps, web, data, QA, and security work — and growing every week. No sign-up. Everything runs in your browser.
          </p>
          <HeroConcierge />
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
          <ul className="flex flex-wrap items-center justify-center gap-2 font-display text-xs font-medium text-zinc-300" aria-label="What this place is">
            {[
              `${TOOLS.length} tools`,
              `${live.length} workshops`,
              "$0 — free forever",
              "No sign-up",
              "Runs in your browser",
            ].map((chip) => (
              <li key={chip} className="rounded-full border border-line bg-pane/70 px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                {chip}
              </li>
            ))}
          </ul>
        </div>
        {/* The showcase conveyor: fresh tools gliding past, in their
            workshop colors. Decorative — the same tools are one search or
            one scroll away — so the duplicate track is hidden from AT. */}
        <div aria-hidden className="marquee-mask group relative mt-9 overflow-hidden">
          <div className="animate-marquee flex w-max gap-3 pr-3 group-hover:[animation-play-state:paused]">
            {[...showcase, ...showcase].map((t, i) => (
              <span
                key={`${t.slug}-${i}`}
                className="flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-pane/80 py-2 pl-3 pr-3.5 font-display text-xs text-zinc-300"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: getCategory(t.category).color, boxShadow: `0 0 8px ${getCategory(t.category).color}` }} />
                {t.name}
                <span className="font-semibold uppercase tracking-[0.14em]" style={{ color: getCategory(t.category).color }}>
                  {t.codename}
                </span>
              </span>
            ))}
          </div>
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

          <section id="workshops" aria-label="Workshops" className="scroll-mt-20">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-display text-lg font-bold text-zinc-100">
                <span className="text-emerald-400">$</span> Workshops
              </h2>
              <Link href="/catalog" className="font-display text-sm text-cyan-300 transition hover:text-cyan-200">
                Or browse all {TOOLS.length} tools →
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((cat) => (
                <WorkshopCard key={cat.id} category={cat} />
              ))}
            </div>
          </section>

          <section aria-label="New and featured">
            <h2 className="mb-4 font-display text-lg font-bold text-zinc-100">
              <span className="text-emerald-400">$</span> New &amp; featured
            </h2>
            {featuredStack && (
              <Link
                href={`/stacks/${featuredStack.slug}`}
                className="tilt-lite group relative mb-3 block overflow-hidden rounded-xl border border-fuchsia-500/40 bg-pane/80 p-4 hover:bg-pane"
              >
                <div className="relative space-y-2">
                  <p>
                    <span className="rounded-full bg-fuchsia-500/15 px-2.5 py-0.5 font-display text-xs font-semibold uppercase tracking-[0.2em] text-fuchsia-300 shadow-[inset_0_0_0_1px_rgba(232,121,249,0.45)]">
                      ★ Featured blueprint — Stacks
                    </span>
                  </p>
                  <h3 className="font-display text-base font-bold tracking-tight text-white">{featuredStack.name}</h3>
                  <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">{featuredStack.tagline}</p>
                  <p className="font-display text-sm font-semibold text-fuchsia-300">
                    Read the blueprint <span aria-hidden>→</span>
                  </p>
                </div>
              </Link>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {fresh.map((t) => (
                <ToolCard key={t.slug} tool={t} isFav={favorites.includes(t.slug)} onToggleFav={() => toggle(t.slug)} />
              ))}
            </div>
          </section>

          <section aria-label="More ways in">
            <h2 className="mb-4 font-display text-lg font-bold text-zinc-100">
              <span className="text-emerald-400">$</span> Beyond the toolbox
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Link
                href="/stacks"
                className="tilt-lite group relative block rounded-xl border border-line bg-pane/80 p-4 hover:bg-pane"
              >
                <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: "linear-gradient(90deg, #a78bfa, transparent)" }} />
                <h3 className="font-display text-base font-bold text-zinc-50">Stacks</h3>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                  {STACKS.length} self-hosting blueprints — run your own chat, storage, analytics, and social, on your server.
                </p>
                <p className="mt-3 font-display text-sm font-semibold text-violet-300">
                  Browse blueprints <span aria-hidden>→</span>
                </p>
              </Link>
              <Link
                href="/kits"
                className="tilt-lite group relative block rounded-xl border border-line bg-pane/80 p-4 hover:bg-pane"
              >
                <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: "linear-gradient(90deg, #fbbf24, transparent)" }} />
                <h3 className="font-display text-base font-bold text-zinc-50">Life-Event Kits</h3>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                  {KITS.length} curated kits for the big moments — moving house, weddings, tax season — tools plus an honest checklist.
                </p>
                <p className="mt-3 font-display text-sm font-semibold text-amber-300">
                  Open a kit <span aria-hidden>→</span>
                </p>
              </Link>
              <Link
                href="/collections"
                className="tilt-lite group relative block rounded-xl border border-line bg-pane/80 p-4 hover:bg-pane"
              >
                <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: "linear-gradient(90deg, #f472b6, transparent)" }} />
                <h3 className="font-display text-base font-bold text-zinc-50">Collections</h3>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                  Build a named shelf of your favorite tools and share it as a single link — the shelf travels inside the link.
                </p>
                <p className="mt-3 font-display text-sm font-semibold text-pink-300">
                  Build a shelf <span aria-hidden>→</span>
                </p>
              </Link>
            </div>
          </section>

          <TipJarModule />

          <NewsletterSignup />

          {upcoming.length > 0 && (
            <section className="rounded-xl border border-line bg-pane/60 p-5">
              <h2 className="mb-2 font-display text-base font-bold text-zinc-100">Coming to more workshops</h2>
              <p className="text-sm leading-relaxed text-zinc-400">
                {upcoming.map((c) => c.name).join(", ")} — new tools land here continuously on the road to 250+.{" "}
                <Link href="/request" className="text-cyan-400 underline">Tell us what to build next</Link>.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
