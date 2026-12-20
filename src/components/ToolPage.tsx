"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import type { ToolDef } from "@/lib/registry";
import { getCategory } from "@/lib/registry";
import { TOOL_COMPONENTS } from "@/components/tools";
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
        <Link href="/" className="text-sm text-zinc-500 transition hover:text-cyan-300">← All tools</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{tool.name}</h1>
          <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-300">{category.name}</span>
          <button
            type="button"
            onClick={() => toggle(tool.slug)}
            aria-pressed={isFav}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${isFav ? "border-amber-400/60 bg-amber-400/10 text-amber-300" : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"}`}
          >
            {isFav ? "★ Favorited" : "☆ Add to favorites"}
          </button>
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">{tool.description}</p>
      </div>
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-6">
        {/* Several tools seed their initial state from randomness or the
            current time; the Suspense boundary keeps static prerendering
            from evaluating those values on the server. */}
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading tool…</p>}>
          <Component />
        </Suspense>
      </div>
      <p className="text-xs text-zinc-600">Runs entirely in your browser — nothing you enter is uploaded or stored.</p>
    </div>
  );
}
