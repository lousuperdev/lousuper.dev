"use client";

// Interactive kit checklist with per-kit localStorage persistence.

import { useState } from "react";
import type { KitChecklistItem } from "@/lib/kits";

function storageKey(kitSlug: string) {
  return `lousuper:kit-checklist:${kitSlug}`;
}

function loadDone(kitSlug: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(kitSlug)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function KitChecklist({ kitSlug, items }: { kitSlug: string; items: KitChecklistItem[] }) {
  const [done, setDone] = useState<string[]>(() => loadDone(kitSlug));

  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    try {
      localStorage.setItem(storageKey(kitSlug), JSON.stringify(next));
    } catch {
      /* storage unavailable — the checklist still works for this visit */
    }
  };

  const reset = () => {
    setDone([]);
    try {
      localStorage.removeItem(storageKey(kitSlug));
    } catch {
      /* noop */
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">
        {done.length} of {items.length} done — progress is saved in this browser only.
        {done.length === items.length && items.length > 0 && " That's the whole list. Go you."}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-pane3">
        <div
          className="h-full rounded-full bg-cyan-400 transition-all duration-300"
          style={{ width: items.length ? `${(done.length / items.length) * 100}%` : "0%" }}
        />
      </div>
      <ul className="space-y-2">
        {items.map((item) => {
          const checked = done.includes(item.id);
          return (
            <li key={item.id}>
              <label
                className={`flex cursor-pointer gap-3 rounded-lg border px-4 py-3 transition ${checked ? "border-cyan-400/40 bg-cyan-400/5" : "border-line bg-pane/60 hover:bg-pane"}`}
              >
                <input type="checkbox" checked={checked} onChange={() => toggle(item.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-cyan-400" />
                <span>
                  <span className={`block text-sm font-medium ${checked ? "text-zinc-500 line-through" : "text-zinc-100"}`}>{item.label}</span>
                  {item.detail && <span className="mt-0.5 block text-sm leading-relaxed text-zinc-400">{item.detail}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {done.length > 0 && (
        <button type="button" onClick={reset} className="font-display text-xs text-zinc-500 underline transition hover:text-zinc-300">
          Reset checklist
        </button>
      )}
    </div>
  );
}
