"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import type { ToolDef } from "@/lib/registry";
import { getCategory, toolsByCategory } from "@/lib/registry";
import { TOOL_COMPONENTS } from "@/components/tools";
import { CodenameBadge } from "@/components/CodenameBadge";
import { TipJarPrompt } from "@/components/TipJar";
import { CategoryIconTile } from "@/components/icons";
import { AgeGate } from "@/components/AgeGate";
import { MusicPlayerBar } from "@/components/MusicPlayer";
import { useFavorites, useRecent } from "@/lib/useLocalTools";

function jsonLd(tool: ToolDef): Record<string, unknown>[] {
  const blocks: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: `${tool.name} (${tool.codename})`,
      description: tool.description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (browser)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ];
  if (tool.howTo?.length) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: `How to use the ${tool.name}`,
      step: tool.howTo.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
    });
  }
  if (tool.faq?.length) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: tool.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  }
  return blocks;
}

export function ToolPage({ tool }: { tool: ToolDef }) {
  const Component = TOOL_COMPONENTS[tool.slug];
  const { favorites, toggle } = useFavorites();
  const { push } = useRecent();
  const isFav = favorites.includes(tool.slug);

  useEffect(() => {
    push(tool.slug);
  }, [tool.slug, push]);

  if (!Component) return null;
  const category = getCategory(tool.category);

  return (
    <div className="space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
          <Link href="/" className="transition hover:text-cyan-300">~/tools</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">{tool.slug}</span>
        </nav>
        <div className="mt-3 flex items-center gap-3.5">
          <CategoryIconTile categoryId={tool.category} color={category.color} size="lg" />
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{tool.name}</h1>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <span
            className="rounded-full px-2.5 py-0.5 font-display text-xs font-semibold"
            style={{ color: category.color, backgroundColor: `${category.color}1f`, boxShadow: `inset 0 0 0 1px ${category.color}66` }}
          >
            {category.name}
          </span>
          <button
            type="button"
            onClick={() => toggle(tool.slug)}
            aria-pressed={isFav}
            className={`min-h-9 rounded-full border px-3 py-2 font-display text-xs font-medium transition ${isFav ? "border-amber-400/60 bg-amber-400/10 text-amber-300" : "border-line text-zinc-300 hover:bg-pane2"}`}
          >
            {isFav ? "★ Favorited" : "☆ Add to favorites"}
          </button>
        </div>
        <p className="mt-2">
          <CodenameBadge tool={tool} />
        </p>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">{tool.description}</p>
      </div>
      <div
        className="relative overflow-hidden rounded-xl border border-line bg-pane/50 p-4 sm:p-6"
        style={{ boxShadow: `0 0 44px -18px ${category.color}` }}
      >
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{ background: `linear-gradient(90deg, ${category.color}, ${category.color}00 65%)` }}
        />
        {/* Several tools seed their initial state from randomness or the
            current time; the Suspense boundary keeps static prerendering
            from evaluating those values on the server. */}
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading tool…</p>}>
          {tool.category === "after-dark" ? (
            <AgeGate>
              <Component />
            </AgeGate>
          ) : (
            <Component />
          )}
        </Suspense>
      </div>
      <p className="font-display text-xs text-zinc-600">
        {tool.privacyNote ?? "Runs entirely in your browser — nothing you enter is uploaded or stored."}
      </p>
      <TipJarPrompt />
      <p className="font-display text-xs text-zinc-600">
        Something broken here?{" "}
        <Link href={`/feedback?tool=${tool.slug}`} className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-2 transition hover:text-cyan-200">
          Report a bug
        </Link>{" "}
        — it takes a minute, and bug reports are read first.
      </p>
      {/* The Music workshop's player bar: the engine lives outside React,
          so playback continues while the visitor browses the workshop. */}
      {tool.category === "music" && <MusicPlayerBar />}
      {tool.howTo && tool.howTo.length > 0 && (
        <section aria-label={`How to use the ${tool.name}`} className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6">
          <h2 className="font-display text-base font-bold text-white">How to use it</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
            {tool.howTo.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      {tool.faq && tool.faq.length > 0 && (
        <section aria-label={`${tool.name} questions`} className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6">
          <h2 className="font-display text-base font-bold text-white">Questions</h2>
          <dl className="mt-3 space-y-4">
            {tool.faq.map((f, i) => (
              <div key={i}>
                <dt className="text-sm font-semibold text-zinc-100">{f.q}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-zinc-400">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {/* Related-tools rail: no tool page is a dead end. Same-workshop
          neighbors first, then the workshop and catalog doors. */}
      <section aria-label="Related tools" className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-display text-base font-bold text-white">Keep going</h2>
          <Link href={`/workshops/${category.id}`} className="font-display text-sm text-cyan-300 transition hover:text-cyan-200">
            All of {category.name} →
          </Link>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {toolsByCategory(tool.category)
            .filter((t) => t.slug !== tool.slug)
            .slice(0, 6)
            .map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/tools/${t.slug}`}
                  className="flex items-center gap-2.5 rounded-lg border border-line bg-pane px-3 py-2.5 transition hover:border-cyan-400/50"
                >
                  <CategoryIconTile categoryId={t.category} color={category.color} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-sm font-medium text-zinc-100">{t.name}</span>
                    <span className="block text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: category.color }}>{t.codename}</span>
                  </span>
                </Link>
              </li>
            ))}
        </ul>
        <p className="mt-3 text-sm text-zinc-500">
          Or browse the <Link href="/catalog" className="text-cyan-300 underline">full catalog</Link> — every tool, one page.
        </p>
      </section>
      {jsonLd(tool).map((block, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(block) }} />
      ))}
    </div>
  );
}
