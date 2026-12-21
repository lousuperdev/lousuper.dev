"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import type { ToolDef } from "@/lib/registry";
import { getCategory } from "@/lib/registry";
import { TOOL_COMPONENTS } from "@/components/tools";
import { CodenameBadge } from "@/components/CodenameBadge";
import { useFavorites, useRecent } from "@/lib/useLocalTools";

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
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{tool.name}</h1>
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
            className={`rounded-full border px-3 py-1 font-display text-xs font-medium transition ${isFav ? "border-amber-400/60 bg-amber-400/10 text-amber-300" : "border-line text-zinc-300 hover:bg-pane2"}`}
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
        className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6"
        style={{ boxShadow: `0 0 40px -18px ${category.color}` }}
      >
        {/* Several tools seed their initial state from randomness or the
            current time; the Suspense boundary keeps static prerendering
            from evaluating those values on the server. */}
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading tool…</p>}>
          <Component />
        </Suspense>
      </div>
      <p className="font-display text-xs text-zinc-600">
        {tool.privacyNote ?? "Runs entirely in your browser — nothing you enter is uploaded or stored."}
      </p>
    </div>
  );
}
