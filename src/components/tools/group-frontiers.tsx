"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, Field, StatGrid, inputClass } from "@/components/ui";
import { ERROR_CATEGORIES, countEntries, findCode, searchAll, type ErrorCodeEntry, type Severity } from "@/lib/tools/errorcodes";
import { SERVICES, normalizeStatus, type NormalizedStatus } from "@/lib/tools/weather";

// ------------------------------------------------------- Error Code Universe

const SEV_CLASS: Record<Severity, string> = {
  info: "bg-cyan-500/15 text-cyan-300",
  warning: "bg-amber-500/15 text-amber-300",
  serious: "bg-red-500/15 text-red-300",
};

function ResultCard({ entry, context }: { entry: ErrorCodeEntry; context?: string }) {
  return (
    <article className="rounded-lg border border-line bg-pane p-4">
      <div className="flex flex-wrap items-center gap-2">
        <code className="font-mono text-lg font-bold text-white">{entry.code}</code>
        <span className="font-display text-sm text-zinc-200">{entry.title}</span>
        <span className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-widest ${SEV_CLASS[entry.severity]}`}>{entry.severity}</span>
        {context && <span className="font-display text-[11px] uppercase tracking-widest text-zinc-500">{context}</span>}
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-300">{entry.meaning}</p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Common causes</h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-zinc-300">{entry.causes.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
        <div>
          <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Try this</h4>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm text-zinc-300">{entry.fixes.map((f) => <li key={f}>{f}</li>)}</ol>
        </div>
      </div>
    </article>
  );
}

export function ErrorCodeUniverse() {
  const [catId, setCatId] = useState(ERROR_CATEGORIES[0].id);
  const cat = ERROR_CATEGORIES.find((c) => c.id === catId) ?? ERROR_CATEGORIES[0];
  const [brandId, setBrandId] = useState(cat.brands[0].id);
  const brand = cat.brands.find((b) => b.id === brandId) ?? cat.brands[0];
  const [query, setQuery] = useState("");
  const [globalQuery, setGlobalQuery] = useState("");
  const results = useMemo(() => findCode(cat.id, brand.id, query), [cat.id, brand.id, query]);
  const globalHits = useMemo(() => searchAll(globalQuery), [globalQuery]);
  const counts = useMemo(() => countEntries(), []);

  return (
    <div className="space-y-5">
      <Field label="Search every category (code or title)">
        <input className={inputClass + " font-mono"} value={globalQuery} onChange={(e) => setGlobalQuery(e.target.value)} placeholder="Try P0420, E3, or 0x00000124…" spellCheck={false} />
      </Field>
      {globalQuery.trim() ? (
        <div className="space-y-3">
          <p className="text-sm text-zinc-400">{globalHits.length} match{globalHits.length === 1 ? "" : "es"} across the library.</p>
          {globalHits.map((h) => <ResultCard key={`${h.categoryId}-${h.brandId}-${h.entry.code}`} entry={h.entry} context={`${h.categoryLabel} · ${h.brandLabel}`} />)}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            {ERROR_CATEGORIES.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === cat.id}
                onClick={() => { setCatId(c.id); setBrandId(c.brands[0].id); setQuery(""); }}
                className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${c.id === cat.id ? "bg-pane3 text-white" : "border border-line text-zinc-400"}`}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Brand / family">
              <select value={brand.id} onChange={(e) => { setBrandId(e.target.value); setQuery(""); }} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Brand">
                {cat.brands.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
            </Field>
            <div className="min-w-56 flex-1">
              <Field label={`Code — live search in ${brand.label}`}>
                <input className={inputClass + " font-mono"} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a code or part of its title…" spellCheck={false} />
              </Field>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {brand.entries.map((x) => (
              <button key={x.code} type="button" onClick={() => setQuery(x.code)} className="rounded-md border border-line bg-pane2 px-2.5 py-1 font-mono text-xs text-zinc-200 hover:bg-pane3">{x.code}</button>
            ))}
          </div>
          <div className="space-y-3">
            {results.length === 0 && <p className="text-sm text-zinc-400">No verified entry matches that in {brand.label} yet. Try the global search above — or a shorter fragment of the code.</p>}
            {results.map((x) => <ResultCard key={x.code} entry={x} />)}
          </div>
        </>
      )}
      <p className="text-sm text-zinc-500">Currently {counts.codes} codes across {counts.categories} categories — the library grows by verified additions only. Codes can mean different things on different models; your device&apos;s manual is the final word for your exact model.</p>
    </div>
  );
}

// ---------------------------------------------------------- Internet Weather

type TileState =
  | { phase: "loading" }
  | { phase: "link-only" }
  | { phase: "error" }
  | { phase: "ok"; status: NormalizedStatus };

const DOT: Record<string, string> = { operational: "bg-emerald-400", degraded: "bg-amber-400", partial: "bg-orange-400", major: "bg-red-400", unknown: "bg-zinc-500", loading: "bg-zinc-500 animate-pulse" };

export function InternetWeather() {
  const [tiles, setTiles] = useState<Record<string, TileState>>(() => Object.fromEntries(SERVICES.map((s) => [s.id, s.feedUrl ? { phase: "loading" } : { phase: "link-only" }])));
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      await Promise.all(SERVICES.map(async (s) => {
        if (!s.feedUrl) return; // link-only tiles are set at init and never change
        try {
          const res = await fetch(s.feedUrl, { mode: "cors", cache: "no-store" });
          if (!res.ok) throw new Error(String(res.status));
          const json: unknown = await res.json();
          if (!cancelled) setTiles((t) => ({ ...t, [s.id]: { phase: "ok", status: normalizeStatus(json) } }));
        } catch {
          if (!cancelled) setTiles((t) => ({ ...t, [s.id]: { phase: "error" } }));
        }
      }));
      if (!cancelled) {
        setLastChecked(new Date());
        setRefreshing(false);
      }
    };
    loadRef.current = load;
    void load();
    const id = setInterval(() => { void load(); }, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  const read = SERVICES.filter((s) => tiles[s.id]?.phase === "ok");
  const unreadable = SERVICES.filter((s) => tiles[s.id]?.phase === "error").length;
  const okStatuses = read.map((s) => (tiles[s.id] as { status: NormalizedStatus }).status);
  const anyMajor = okStatuses.some((x) => x.state === "major" || x.state === "partial");
  const allClear = read.length > 0 && okStatuses.every((x) => x.state === "operational");
  const banner = anyMajor ? "Something's burning" : allClear ? "All clear across the board" : read.length === 0 ? "No feeds read yet" : "Some services are having a wobble";

  return (
    <div className="space-y-5">
      <div className={`rounded-lg border px-4 py-3 ${anyMajor ? "border-red-500/40 bg-red-500/10" : allClear ? "border-emerald-500/40 bg-emerald-500/10" : "border-line bg-pane"}`} role="status">
        <p className="font-display text-lg font-bold text-white">{banner}</p>
        <p className="mt-1 text-sm text-zinc-300">
          {read.length} of {SERVICES.filter((s) => s.feedUrl).length} live feeds read
          {unreadable > 0 && <> — {unreadable} feed{unreadable === 1 ? " couldn't" : "s couldn't"} be read — check their pages</>}
          {" · "}{SERVICES.filter((s) => !s.feedUrl).length} services are link-only (no public Statuspage feed).
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton primary onClick={() => { setRefreshing(true); void loadRef.current(); }}>{refreshing ? "Checking…" : "Refresh now"}</ActionButton>
        <p className="text-sm text-zinc-400">
          {lastChecked ? `Last checked ${lastChecked.toLocaleTimeString()} · ` : ""}Auto-refreshes every 60 seconds.
        </p>
      </div>
      <StatGrid stats={[
        { label: "Feeds read", value: String(read.length) },
        { label: "Operational", value: String(okStatuses.filter((x) => x.state === "operational").length) },
        { label: "Active incidents (read feeds)", value: String(okStatuses.reduce((n, x) => n + x.activeIncidents, 0)) },
        { label: "Unreadable", value: String(unreadable) },
      ]} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((s) => {
          const t = tiles[s.id] ?? { phase: "loading" as const };
          return (
            <article key={s.id} className="rounded-lg border border-line bg-pane p-4">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.phase === "ok" ? DOT[t.status.state] : DOT.loading}`} aria-hidden />
                <h3 className="font-display text-sm font-semibold text-white">{s.name}</h3>
              </div>
              {t.phase === "loading" && <p className="mt-2 text-sm text-zinc-400">Reading their feed…</p>}
              {t.phase === "ok" && (
                <>
                  <p className="mt-2 text-sm text-zinc-200">{t.status.label}</p>
                  <p className="mt-1 text-xs text-zinc-500">{t.status.activeIncidents} active incident{t.status.activeIncidents === 1 ? "" : "s"} reported by their feed</p>
                  {t.status.incidentTitles.length > 0 && (<ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-300">{t.status.incidentTitles.map((title) => <li key={title}>{title}</li>)}</ul>)}
                  {t.status.affectedComponents.length > 0 && (<p className="mt-2 text-xs text-zinc-400">Affected: {t.status.affectedComponents.join(", ")}</p>)}
                </>
              )}
              {t.phase === "error" && <p className="mt-2 text-sm text-amber-300">Couldn&apos;t read the feed from your browser — open their status page.</p>}
              {t.phase === "link-only" && <p className="mt-2 text-sm text-zinc-400">No public feed this board can read — check the official page.</p>}
              <a href={s.statusPageUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block font-display text-xs font-semibold text-cyan-300 hover:text-cyan-200">Official status page ↗</a>
            </article>
          );
        })}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">Every reading above came straight from that service&apos;s own public status feed, fetched by your browser just now. If a feed cannot be reached from your network, the tile says so instead of guessing — a status board that invents calm weather is worse than no board at all.</p>
    </div>
  );
}
