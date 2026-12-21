"use client";

// COLLECTIONS (THE SHELF) — builder tool.
//
// Pick tools from the whole catalog, name the shelf, and share it as a
// single link: /collections#c=<fragment>. The fragment is the storage
// (see src/lib/collections.ts) — no account, no server, no database.
// Your own saved shelves live in this browser's local storage.

import { useMemo, useState } from "react";
import Link from "next/link";
import { ActionButton, CopyButton, Field, inputClass } from "@/components/ui";
import { CATEGORIES, TOOLS, getCategory, getTool, type ToolDef } from "@/lib/registry";
import { encodeCollection } from "@/lib/collections";

const STORAGE_KEY = "lousuper:collections";

interface SavedCollection {
  name: string;
  slugs: string[];
  savedAt: string;
}

function loadSaved(): SavedCollection[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is SavedCollection =>
        typeof c === "object" && c !== null &&
        typeof (c as SavedCollection).name === "string" &&
        Array.isArray((c as SavedCollection).slugs),
    );
  } catch {
    return [];
  }
}

function persistSaved(list: SavedCollection[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

function ToolCard({ tool }: { tool: ToolDef }) {
  const cat = getCategory(tool.category);
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group relative block rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
    >
      <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${cat.color}, transparent)` }} />
      <h3 className="font-display text-[15px] font-bold text-zinc-50">{tool.name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-zinc-400">{tool.description}</p>
      <p className="mt-3">
        <span
          className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
          style={{ color: cat.color, backgroundColor: `${cat.color}1f`, boxShadow: `inset 0 0 0 1px ${cat.color}55` }}
        >
          Codename: {tool.codename}
        </span>
      </p>
    </Link>
  );
}

export function CollectionsBuilder() {
  const [name, setName] = useState("My shelf");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [saved, setSaved] = useState<SavedCollection[]>(loadSaved);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined" || selected.length === 0) return "";
    return `${window.location.origin}/collections#c=${encodeCollection(name, selected)}`;
  }, [name, selected]);

  const toggle = (slug: string) =>
    setSelected((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));

  const save = () => {
    if (selected.length === 0) return;
    const entry: SavedCollection = { name: name.trim() || "Untitled shelf", slugs: [...selected], savedAt: new Date().toISOString() };
    const next = [entry, ...saved].slice(0, 24);
    setSaved(next);
    persistSaved(next);
  };

  const load = (c: SavedCollection) => {
    setName(c.name);
    setSelected(c.slugs.filter((s) => getTool(s)));
  };

  const remove = (index: number) => {
    const next = saved.filter((_, i) => i !== index);
    setSaved(next);
    persistSaved(next);
  };

  const q = query.trim().toLowerCase();
  const matches = (t: ToolDef) =>
    !q || t.name.toLowerCase().includes(q) || t.codename.toLowerCase().includes(q) || t.keywords.some((k) => k.toLowerCase().includes(q));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label="Name your collection">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Moving day essentials" />
        </Field>
        <Field label="Find a tool">
          <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the catalog…" />
        </Field>
      </div>

      <div className="space-y-5">
        {CATEGORIES.map((cat) => {
          const tools = TOOLS.filter((t) => t.category === cat.id && matches(t));
          if (tools.length === 0) return null;
          return (
            <section key={cat.id} aria-label={cat.name}>
              <h3 className="mb-2 font-display text-sm font-bold" style={{ color: cat.color }}>
                {cat.name}
                <span className="ml-2 font-normal text-zinc-500">{cat.tagline}</span>
              </h3>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {tools.map((t) => {
                  const on = selected.includes(t.slug);
                  return (
                    <label
                      key={t.slug}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition ${on ? "border-cyan-400/60 bg-cyan-400/10 text-zinc-100" : "border-line bg-pane/60 text-zinc-300 hover:bg-pane"}`}
                    >
                      <input type="checkbox" checked={on} onChange={() => toggle(t.slug)} className="h-4 w-4 shrink-0 accent-cyan-400" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{t.name}</span>
                        <span className="block truncate text-xs text-zinc-500">{t.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <section aria-label="Shelf preview" className="space-y-3 rounded-xl border border-line bg-pane/40 p-4">
        <h3 className="font-display text-base font-bold text-zinc-100">
          {name.trim() || "Untitled shelf"}{" "}
          <span className="text-sm font-normal text-zinc-500">— {selected.length} tool{selected.length === 1 ? "" : "s"} on the shelf</span>
        </h3>
        {selected.length === 0 ? (
          <p className="text-sm text-zinc-500">Tick tools above and they appear here, exactly as your visitors will see them.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {selected.map((slug) => {
              const tool = getTool(slug);
              return tool ? <ToolCard key={slug} tool={tool} /> : null;
            })}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <CopyButton text={shareUrl} label="Copy share link" />
          <ActionButton onClick={save}>Save to my shelves</ActionButton>
          <ActionButton onClick={() => setSelected([])}>Clear selection</ActionButton>
          {shareUrl && <span className="break-all font-mono text-xs text-zinc-500">{shareUrl}</span>}
        </div>
        <p className="text-xs text-zinc-500">
          The whole shelf travels inside the link (after the #) — it is never sent to a server, so the link itself is the storage. Anyone you send it to sees exactly this shelf.
        </p>
      </section>

      {saved.length > 0 && (
        <section aria-label="Your saved collections" className="space-y-2">
          <h3 className="font-display text-base font-bold text-zinc-100">Your saved collections</h3>
          <p className="text-sm text-zinc-500">Stored only in this browser (local storage key lousuper:collections).</p>
          <ul className="space-y-2">
            {saved.map((c, i) => (
              <li key={`${c.savedAt}-${i}`} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-pane/60 px-3 py-2">
                <span className="font-medium text-zinc-100">{c.name}</span>
                <span className="text-sm text-zinc-500">{c.slugs.length} tools · saved {c.savedAt.slice(0, 10)}</span>
                <span className="ml-auto flex gap-2">
                  <ActionButton onClick={() => load(c)}>Load</ActionButton>
                  <ActionButton onClick={() => remove(i)}>Delete</ActionButton>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
