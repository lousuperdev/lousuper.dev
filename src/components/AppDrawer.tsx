"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { TOOLS, getCategory, searchTools } from "@/lib/registry";
import { STACKS, type StackDef } from "@/lib/stacks";
import { STACK_ALIASES, aliasMatches } from "@/lib/aliases";
import { CategoryIconTile } from "@/components/icons";
import { makeSearchRecorder } from "@/lib/searchStats";

// THE APP DRAWER — the fast path. A waffle button in the header opens a
// FLAT grid of every app on the site (tools + stacks): no grouping, no
// sections, one tap launches. Louis's rule, kept literally: flat.
// Full-screen sheet on phones, a right-hand panel on larger screens.

function WaffleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      {[4, 12, 20].map((cy) =>
        [4, 12, 20].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.1} />)
      )}
    </svg>
  );
}

function StackGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="#a78bfa" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  );
}

function stackMatchesQuery(s: StackDef, q: string): boolean {
  if (!q) return true;
  return (
    s.name.toLowerCase().includes(q) ||
    s.codename.toLowerCase().includes(q) ||
    s.tagline.toLowerCase().includes(q) ||
    aliasMatches(STACK_ALIASES[s.slug], q)
  );
}

export function AppDrawer() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef(makeSearchRecorder());

  const q = query.trim().toLowerCase();
  const tools = useMemo(() => (q ? searchTools(query) : TOOLS), [q, query]);
  const stacks = useMemo(() => STACKS.filter((s) => stackMatchesQuery(s, q)), [q]);

  useEffect(() => {
    if (open && q) recorderRef.current(query, tools.length + stacks.length);
  }, [open, q, query, tools.length, stacks.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      clearTimeout(t);
    };
  }, [open ]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open the app drawer — every app, one tap away"
        aria-haspopup="dialog"
        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-field text-zinc-300 transition hover:border-cyan-400/60 hover:text-cyan-200"
      >
        <WaffleIcon />
      </button>

      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="App drawer">
          <div aria-hidden className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-0 flex flex-col bg-abyss sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[27rem] sm:border-l sm:border-line sm:shadow-2xl">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <div className="min-w-0 flex-1">
                <label htmlFor="drawer-filter" className="sr-only">
                  Filter apps
                </label>
                <input
                  ref={inputRef}
                  id="drawer-filter"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter apps — try “excel”, “zoom”, “invoice”…"
                  /* text-base on purpose: never below 16px (iOS focus zoom). */
                  className="w-full rounded-lg border border-line bg-field px-3.5 py-3 font-display text-base text-zinc-100 outline-none placeholder-zinc-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
                />
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close the app drawer"
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-field font-display text-lg text-zinc-300 transition hover:bg-pane2"
              >
                ✕
              </button>
            </div>

            <p className="px-4 pt-3 font-display text-xs text-zinc-500">
              {tools.length + stacks.length} apps — flat, one tap launches. No groups, no hunting.
            </p>

            <div className="flex-1 overflow-y-auto p-4">
              {tools.length + stacks.length === 0 ? (
                <p className="text-sm leading-relaxed text-zinc-400">
                  Nothing matches that yet.{" "}
                  <Link href="/request" onClick={() => setOpen(false)} className="text-cyan-300 underline">
                    Request it
                  </Link>{" "}
                  — the catalog grows from requests, and empty searches like this one are exactly what we read.
                </p>
              ) : (
                <ul className="grid grid-cols-3 gap-2.5">
                  {tools.map((t) => {
                    const cat = getCategory(t.category);
                    return (
                      <li key={t.slug}>
                        <Link
                          href={`/tools/${t.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex min-h-[6.5rem] flex-col items-center gap-2 rounded-xl border border-line bg-pane/70 px-2 py-3 text-center transition hover:border-cyan-400/50 hover:bg-pane"
                        >
                          <CategoryIconTile categoryId={t.category} color={cat.color} size="md" />
                          <span className="line-clamp-2 font-display text-xs font-medium leading-tight text-zinc-200">{t.name}</span>
                          <span className="sr-only">({cat.name})</span>
                        </Link>
                      </li>
                    );
                  })}
                  {stacks.map((s) => (
                    <li key={s.slug}>
                      <Link
                        href={`/stacks/${s.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex min-h-[6.5rem] flex-col items-center gap-2 rounded-xl border border-violet-400/30 bg-pane/70 px-2 py-3 text-center transition hover:border-violet-300/60 hover:bg-pane"
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-violet-400/10 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.35)]">
                          <StackGlyph />
                        </span>
                        <span className="line-clamp-2 font-display text-xs font-medium leading-tight text-zinc-200">{s.name}</span>
                        <span className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-300">Stack</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
