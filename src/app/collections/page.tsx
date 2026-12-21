"use client";

// Shared-shelf viewer for COLLECTIONS (THE SHELF).
//
// A collection link looks like /collections#c=<fragment>. The fragment
// is decoded on the client (fragments never reach a server), sanitized
// against the live registry, and rendered as a shelf of tool cards.
// Unknown slugs are reported honestly instead of silently dropped.

import { useState } from "react";
import Link from "next/link";
import { getCategory, getTool, type ToolDef } from "@/lib/registry";
import { collectionFromHash, decodeCollection } from "@/lib/collections";

interface ShelfState {
  name: string;
  tools: ToolDef[];
  missing: number;
  hadHash: boolean;
  broken: boolean;
}

function readShelf(): ShelfState {
  if (typeof window === "undefined") return { name: "", tools: [], missing: 0, hadHash: false, broken: false };
  const fragment = collectionFromHash(window.location.hash);
  if (!fragment) return { name: "", tools: [], missing: 0, hadHash: false, broken: false };
  const decoded = decodeCollection(fragment);
  if (!decoded) return { name: "", tools: [], missing: 0, hadHash: true, broken: true };
  const tools: ToolDef[] = [];
  let missing = 0;
  for (const slug of decoded.slugs) {
    const tool = getTool(slug);
    if (tool) tools.push(tool);
    else missing++;
  }
  return { name: decoded.name, tools, missing, hadHash: true, broken: false };
}

export default function CollectionsPage() {
  // Lazy initializer: the hash only exists on the client, and this page
  // is client-rendered, so reading it in the initializer is the honest
  // first render (no flash of the empty state for shared links).
  const [shelf] = useState<ShelfState>(readShelf);

  return (
    <div className="space-y-10">
      <section className="space-y-4 pt-4 text-center sm:pt-8">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-amber-400">
          The Shelf — collections travel inside their links
        </p>
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          {shelf.hadHash && !shelf.broken ? shelf.name : "Collections"}
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          A collection is a hand-picked shelf of lousuper.dev tools, packed into a single shareable link.
          No account, no server copy — the link itself is the shelf.
        </p>
      </section>

      {shelf.broken && (
        <section className="rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-center">
          <h2 className="font-display text-base font-bold text-red-200">That shelf link doesn&apos;t decode</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-red-200/80">
            The link looks truncated or corrupted — chat apps sometimes clip very long links. Ask whoever sent it
            to copy it again in full, or build your own shelf with the{" "}
            <Link href="/tools/collections" className="text-cyan-300 underline">Collections builder</Link>.
          </p>
        </section>
      )}

      {!shelf.hadHash && (
        <section className="mx-auto max-w-2xl rounded-xl border border-line bg-pane/60 p-5 text-center">
          <h2 className="font-display text-base font-bold text-zinc-100">You arrived without a shelf</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Collections are shared as links that end in <code className="font-mono text-zinc-200">#c=…</code> — the
            shelf rides in that fragment, which your browser never sends to a server. If someone meant to share a
            shelf with you, ask them for the full link. Or build your own: pick your favorite tools, name the
            shelf, and copy the link.
          </p>
          <p className="mt-4">
            <Link
              href="/tools/collections"
              className="inline-block rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-zinc-950 shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
            >
              Open the Collections builder
            </Link>
          </p>
        </section>
      )}

      {shelf.hadHash && !shelf.broken && (
        <section aria-label={shelf.name} className="space-y-4">
          {shelf.tools.length === 0 && shelf.missing === 0 && (
            <p className="text-center text-sm text-zinc-500">This shelf was shared empty — a bold curatorial choice.</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shelf.tools.map((tool) => {
              const cat = getCategory(tool.category);
              return (
                <Link
                  key={tool.slug}
                  href={`/tools/${tool.slug}`}
                  className="group relative block rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
                >
                  <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${cat.color}, transparent)` }} />
                  <h2 className="font-display text-[15px] font-bold text-zinc-50">{tool.name}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-400">{tool.description}</p>
                  <p className="mt-3 flex flex-wrap items-center gap-2">
                    <span
                      className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
                      style={{ color: cat.color, backgroundColor: `${cat.color}1f`, boxShadow: `inset 0 0 0 1px ${cat.color}55` }}
                    >
                      Codename: {tool.codename}
                    </span>
                    <span className="font-display text-[11px] uppercase tracking-wider text-zinc-500">{cat.name}</span>
                  </p>
                </Link>
              );
            })}
          </div>
          {shelf.missing > 0 && (
            <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
              {shelf.missing} tool{shelf.missing === 1 ? " in this collection isn't" : "s in this collection aren't"} in the catalog anymore — the shelf shows everything that still exists.
            </p>
          )}
          <p className="text-center text-sm text-zinc-500">
            Like this shelf?{" "}
            <Link href="/tools/collections" className="text-cyan-400 underline">Build your own</Link>{" "}
            and send the link to anyone.
          </p>
        </section>
      )}
    </div>
  );
}
