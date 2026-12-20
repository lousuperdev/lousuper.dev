"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { searchTools, getCategory } from "@/lib/registry";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const results = useMemo(() => searchTools(query).slice(0, 10), [query]);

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
        className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-400 transition hover:bg-zinc-800"
        aria-label="Open tool search (Control K)"
      >
        <span>Search tools…</span>
        <kbd className="rounded border border-zinc-600 bg-zinc-800 px-1.5 font-mono text-[11px] text-zinc-300">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-24" role="dialog" aria-modal="true" aria-label="Tool search" onClick={closePalette}>
          <div className="w-full max-w-xl overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
                if (e.key === "Enter" && results[index]) go(results[index].slug);
              }}
              placeholder="Type to search 27 tools…"
              className="w-full border-b border-zinc-800 bg-transparent px-4 py-3.5 text-base text-zinc-100 outline-none placeholder:text-zinc-500"
              aria-label="Search tools"
            />
            <ul className="max-h-80 overflow-y-auto py-2" role="listbox">
              {results.length === 0 && <li className="px-4 py-3 text-sm text-zinc-500">No tools match.</li>}
              {results.map((t, i) => (
                <li key={t.slug}>
                  <button
                    type="button"
                    onClick={() => go(t.slug)}
                    onMouseEnter={() => setIndex(i)}
                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left ${i === index ? "bg-cyan-500/10" : ""}`}
                    role="option"
                    aria-selected={i === index}
                  >
                    <span>
                      <span className="block text-sm font-medium text-zinc-100">{t.name}</span>
                      <span className="block text-xs text-zinc-500">{t.description}</span>
                    </span>
                    <span className="ml-3 shrink-0 rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400">{getCategory(t.category).name}</span>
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
