"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { searchTools, getCategory, TOOLS } from "@/lib/registry";
import { makeSearchRecorder } from "@/lib/searchStats";
import { STACKS } from "@/lib/stacks";
import { STACK_ALIASES, aliasMatches } from "@/lib/aliases";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const results = useMemo(() => searchTools(query).slice(0, 10), [query]);
  const fullCount = useMemo(() => searchTools(query).length, [query]);
  // Stacks are apps too: matched on name/tagline + the alias dictionary
  // ("zoom" → the Party Line blueprint). Shown under the tools, in our
  // names only — aliases are match keywords, never display text.
  const stackResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return STACKS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.codename.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        aliasMatches(STACK_ALIASES[s.slug], q)
    ).slice(0, 4);
  }, [query]);

  // Search intelligence: record the settled query + its full result count
  // (aggregate only — see lib/searchStats.ts).
  const recorderRef = useRef(makeSearchRecorder());
  useEffect(() => {
    if (open) recorderRef.current(query, fullCount);
  }, [open, query, fullCount]);

  const openRef = useRef(false);
  const openPalette = () => {
    openRef.current = true;
    setQuery("");
    setIndex(0);
    setOpen(true);
  };
  const closePalette = () => {
    openRef.current = false;
    setOpen(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (openRef.current) closePalette();
        else openPalette();
      }
      if (e.key === "Escape") closePalette();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
  }, [open ]);

  const go = (slug: string) => {
    closePalette();
    router.push(`/tools/${slug}`);
  };

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-field px-3 py-2 font-display text-sm text-zinc-400 transition hover:bg-pane2"
        aria-label="Open tool search (Control K)"
      >
        <span className="hidden whitespace-nowrap sm:inline">Search tools…</span>
        <span className="whitespace-nowrap sm:hidden">Search</span>
        <kbd className="whitespace-nowrap rounded border border-line bg-pane2 px-1.5 font-mono text-xs text-zinc-300">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-24" role="dialog" aria-modal="true" aria-label="Tool search" onClick={closePalette}>
          <div className="w-full max-w-xl overflow-hidden rounded-xl border border-line bg-pane shadow-[0_0_50px_-12px_rgba(139,92,246,0.55)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center border-b border-line">
              <span aria-hidden className="pl-4 font-display text-base font-bold text-emerald-400">$</span>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
                if (e.key === "Enter" && results[index]) go(results[index].slug);
              }}
              placeholder={`Type to search ${TOOLS.length} tools…`}
              className="w-full bg-transparent px-3 py-3.5 font-display text-base text-zinc-100 outline-none placeholder:text-zinc-500"
              aria-label="Search tools"
            />
            </div>
            <ul className="max-h-80 overflow-y-auto py-2" role="listbox">
              {results.length === 0 && stackResults.length === 0 && <li className="px-4 py-3 text-sm text-zinc-500">No tools match.</li>}
              {results.map((t, i) => (
                <li key={t.slug}>
                  <button
                    type="button"
                    onClick={() => go(t.slug)}
                    onMouseEnter={() => setIndex(i)}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left ${i === index ? "bg-cyan-400/10" : ""}`}
                    role="option"
                    aria-selected={i === index}
                  >
                    <span>
                      <span className="block font-display text-sm font-semibold text-zinc-100">{t.name} <span className="ml-1 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: getCategory(t.category).color }}>{t.codename}</span></span>
                      <span className="block text-xs text-zinc-500">{t.description}</span>
                    </span>
                    <span className="ml-3 shrink-0 rounded-full bg-pane2 px-2 py-0.5 font-display text-xs text-zinc-400">{getCategory(t.category).name}</span>
                  </button>
                </li>
              ))}
              {stackResults.map((s) => (
                <li key={s.slug}>
                  <button
                    type="button"
                    onClick={() => { closePalette(); router.push(`/stacks/${s.slug}`); }}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left"
                  >
                    <span>
                      <span className="block font-display text-sm font-semibold text-zinc-100">{s.name} <span className="ml-1 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">{s.codename}</span></span>
                      <span className="block text-xs text-zinc-500">{s.tagline}</span>
                    </span>
                    <span className="ml-3 shrink-0 rounded-full bg-violet-400/10 px-2 py-0.5 font-display text-xs text-violet-300">Stack</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
