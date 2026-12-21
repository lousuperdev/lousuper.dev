"use client";

import { useMemo, useRef, useState } from "react";
import { analyzeError } from "@/lib/tools/errors";
import { parseCsv } from "@/lib/tools/json";
import { columnStats, rowsToCsv, compareCells } from "@/lib/tools/csv";
import {
  ActionButton,
  CopyButton,
  DownloadButton,
  ErrorBox,
  Field,
  StatGrid,
  inputClass,
  textareaClass,
} from "@/components/ui";

// ------------------------------------------------------------- Error Decoder

const SAMPLE_ERROR = `TypeError: Cannot read properties of undefined (reading 'name')
    at UserCard (app/components/UserCard.tsx:14:22)
    at renderWithHooks (react-dom.development.js:14985:18)
    at Page (app/page.tsx:31:5)`;

export function ErrorDecoder() {
  const [input, setInput] = useState(SAMPLE_ERROR);
  const analysis = useMemo(() => (input.trim() ? analyzeError(input) : null), [input]);
  return (
    <div className="space-y-5">
      <Field label="Paste an error message or a full stack trace">
        <textarea
          className={textareaClass}
          rows={7}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="TypeError: Cannot read properties of undefined…"
          spellCheck={false}
        />
      </Field>
      {analysis && (
        <div className="space-y-5">
          <div className="rounded-lg border border-line bg-void p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 font-display text-xs font-semibold text-red-300">
                {analysis.errorName ?? "Error"}
              </span>
              <span className="rounded-full bg-pane2 px-2.5 py-0.5 font-display text-xs text-zinc-300">
                {analysis.language === "javascript" ? "JavaScript / TypeScript" : analysis.language === "python" ? "Python" : "Generic / system"}
              </span>
              {analysis.matchedPatternId && (
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-display text-xs text-emerald-300">Pattern matched</span>
              )}
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-white">{analysis.title}</h3>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-zinc-300">{analysis.summary}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <section>
              <h4 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-amber-300">Likely causes</h4>
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
                {analysis.causes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-emerald-300">How to fix it</h4>
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
                {analysis.fixes.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </section>
          </div>
          {analysis.frames.length > 0 && (
            <section>
              <h4 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
                Your stack, decoded — start at the top
              </h4>
              <ol className="space-y-1 font-mono text-xs">
                {analysis.frames.map((f, i) => (
                  <li key={i} className="rounded-md border border-line bg-field px-3 py-1.5 text-zinc-300">
                    <span className="text-zinc-500">{i + 1}.</span>{" "}
                    {f.func && <span className="text-cyan-300">{f.func}</span>}
                    {f.func && " → "}
                    <span>{f.file}</span>
                    {f.line !== undefined && <span className="text-zinc-500"> :{f.line}{f.column !== undefined ? `:${f.column}` : ""}</span>}
                    {i === 0 && <span className="ml-2 font-display text-[10px] font-bold uppercase tracking-widest text-red-300">← it died here</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------------------- API Client

interface HeaderRow {
  key: string;
  value: string;
  enabled: boolean;
}

interface ApiResponse {
  status: number;
  statusText: string;
  ms: number;
  size: number;
  headers: [string, string][];
  body: string;
  isJson: boolean;
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

// Saved request collections — localStorage only, this browser only.
interface SavedApiRequest {
  name: string;
  method: string;
  url: string;
  headers: HeaderRow[];
  body: string;
}

interface ApiCollection {
  name: string;
  requests: SavedApiRequest[];
}

const API_COLLECTIONS_KEY = "lousuper:api-collections";

function loadApiCollections(): ApiCollection[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(API_COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is ApiCollection =>
        typeof c === "object" &&
        c !== null &&
        typeof (c as ApiCollection).name === "string" &&
        Array.isArray((c as ApiCollection).requests),
    );
  } catch {
    return [];
  }
}

export function ApiClient() {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("https://lousuper.dev/api/whoami");
  const [rows, setRows] = useState<HeaderRow[]>([
    { key: "Accept", value: "application/json", enabled: true },
    { key: "", value: "", enabled: true },
  ]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [failure, setFailure] = useState<"cors" | "other" | null>(null);
  const [collections, setCollections] = useState<ApiCollection[]>(loadApiCollections);
  const [collectionName, setCollectionName] = useState("My collection");
  const [saveName, setSaveName] = useState("");
  const [showSave, setShowSave] = useState(false);

  function persistCollections(next: ApiCollection[]) {
    setCollections(next);
    try {
      localStorage.setItem(API_COLLECTIONS_KEY, JSON.stringify(next));
    } catch {
      // ignore — collections still work for this session
    }
  }

  function saveCurrentRequest() {
    const name = saveName.trim();
    const target = collectionName.trim() || "My collection";
    if (!name) return;
    const request: SavedApiRequest = {
      name,
      method,
      url,
      headers: rows.map((r) => ({ ...r })),
      body,
    };
    const existing = collections.find((c) => c.name === target);
    const next = existing
      ? collections.map((c) => (c.name === target ? { ...c, requests: [...c.requests, request] } : c))
      : [...collections, { name: target, requests: [request] }];
    persistCollections(next);
    setSaveName("");
    setShowSave(false);
  }

  function loadSavedRequest(request: SavedApiRequest) {
    setMethod(request.method);
    setUrl(request.url);
    setRows(request.headers.length > 0 ? request.headers.map((r) => ({ ...r })) : [{ key: "", value: "", enabled: true }]);
    setBody(request.body);
    setResponse(null);
    setFailure(null);
  }

  function deleteSavedRequest(collection: string, index: number) {
    persistCollections(
      collections
        .map((c) => (c.name === collection ? { ...c, requests: c.requests.filter((_, i) => i !== index) } : c))
        .filter((c) => c.requests.length > 0),
    );
  }

  const setRow = (i: number, patch: Partial<HeaderRow>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function send() {
    setSending(true);
    setResponse(null);
    setFailure(null);
    const headers = new Headers();
    for (const r of rows) if (r.enabled && r.key.trim()) headers.set(r.key.trim(), r.value);
    const started = performance.now();
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: method === "GET" || method === "HEAD" ? undefined : body || undefined,
      });
      const text = await res.text();
      let pretty = text;
      let isJson = false;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
        isJson = true;
      } catch {
        /* not JSON — show raw */
      }
      setResponse({
        status: res.status,
        statusText: res.statusText,
        ms: Math.round(performance.now() - started),
        size: new Blob([text]).size,
        headers: [...res.headers.entries()],
        body: method === "HEAD" ? "" : pretty,
        isJson,
      });
    } catch {
      // fetch only throws on network-level failure. From a browser tab the
      // overwhelmingly common cause is CORS, so explain that first.
      setFailure("cors");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="rounded-lg border border-line bg-field px-3 py-2 font-display text-sm font-bold text-cyan-300 outline-none focus:border-cyan-400"
          aria-label="HTTP method"
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <input
          className={inputClass + " font-mono"}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/things"
          spellCheck={false}
          aria-label="Request URL"
        />
        <ActionButton primary onClick={send}>{sending ? "Sending…" : "Send"}</ActionButton>
      </div>

      <section className="space-y-2">
        <h3 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Headers</h3>
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={r.enabled}
              onChange={(e) => setRow(i, { enabled: e.target.checked })}
              aria-label={`Enable header ${i + 1}`}
              className="h-4 w-4 accent-cyan-400"
            />
            <input className={inputClass + " font-mono"} placeholder="Header name" value={r.key} onChange={(e) => setRow(i, { key: e.target.value })} spellCheck={false} />
            <input className={inputClass + " font-mono"} placeholder="Value" value={r.value} onChange={(e) => setRow(i, { value: e.target.value })} spellCheck={false} />
            <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="px-1 text-zinc-500 transition hover:text-red-300" aria-label={`Remove header ${i + 1}`}>✕</button>
          </div>
        ))}
        <button type="button" onClick={() => setRows((rs) => [...rs, { key: "", value: "", enabled: true }])} className="font-display text-xs text-cyan-300 hover:text-cyan-200">
          + Add header
        </button>
      </section>

      {method !== "GET" && method !== "HEAD" && (
        <Field label="Request body">
          <textarea className={textareaClass} rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder='{"hello": "world"}' spellCheck={false} />
        </Field>
      )}

      {failure && (
        <div role="alert" className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-200">
          <p className="font-display font-bold">The request failed before a response arrived.</p>
          <p>
            The most common cause from a browser tab is <strong>CORS</strong>: the server at that URL did not include an
            <code className="mx-1 rounded bg-void px-1 font-mono text-xs">Access-Control-Allow-Origin</code>
            header allowing this page to read its responses, so your browser blocked it. The server may be perfectly healthy —
            desktop tools like curl and Postman do not enforce CORS, which is why the same URL can work there and fail here.
          </p>
          <p className="text-amber-300/80">
            Other possibilities: the host is down, the URL is wrong, or the network dropped it. Try the URL in a new tab to check whether the host answers at all.
          </p>
        </div>
      )}

      {response && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 font-display text-sm font-bold ${response.status < 300 ? "bg-emerald-500/15 text-emerald-300" : response.status < 500 ? "bg-amber-500/15 text-amber-300" : "bg-red-500/15 text-red-300"}`}>
              {response.status} {response.statusText}
            </span>
            <span className="font-display text-xs text-zinc-400">{response.ms} ms</span>
            <span className="font-display text-xs text-zinc-400">{response.size.toLocaleString()} bytes</span>
            {response.isJson && <span className="font-display text-xs text-zinc-400">JSON (pretty-printed)</span>}
            <span className="ml-auto"><CopyButton text={response.body} label="Copy body" /></span>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h4 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Response headers</h4>
              <dl className="space-y-1 font-mono text-xs">
                {response.headers.map(([k, v]) => (
                  <div key={k} className="rounded-md border border-line bg-field px-2.5 py-1.5">
                    <dt className="inline text-cyan-300">{k}:</dt> <dd className="inline break-all text-zinc-300">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <h4 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Response body</h4>
              <pre className="max-h-96 overflow-auto rounded-lg border border-line bg-void p-3 font-mono text-xs leading-relaxed text-zinc-200">{response.body || "(empty body)"}</pre>
            </div>
          </div>
        </section>
      )}
      <section className="space-y-3 border-t border-line pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
            Saved collections
          </h3>
          <span className="text-xs text-zinc-500">Stored in this browser only (localStorage).</span>
          <span className="ml-auto flex items-center gap-2">
            <input
              className={inputClass + " w-44 py-1.5 text-sm"}
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              placeholder="Collection name"
              aria-label="Collection to save into"
            />
            {showSave ? (
              <>
                <input
                  autoFocus
                  className={inputClass + " w-44 py-1.5 text-sm"}
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveCurrentRequest();
                    if (e.key === "Escape") setShowSave(false);
                  }}
                  placeholder="Request name"
                  aria-label="Name for this saved request"
                />
                <ActionButton primary onClick={saveCurrentRequest}>Save</ActionButton>
                <ActionButton onClick={() => setShowSave(false)}>Cancel</ActionButton>
              </>
            ) : (
              <ActionButton onClick={() => setShowSave(true)}>Save current request</ActionButton>
            )}
          </span>
        </div>
        {collections.length === 0 ? (
          <p className="text-sm italic text-zinc-500">
            No saved requests yet — build a request above and save it into a collection to reuse it later.
          </p>
        ) : (
          collections.map((collection) => (
            <div key={collection.name} className="space-y-1.5">
              <h4 className="font-display text-sm font-semibold text-zinc-200">{collection.name}</h4>
              {collection.requests.map((request, i) => (
                <div key={i} className="flex items-center gap-2 rounded-md border border-line bg-field px-2.5 py-1.5">
                  <span className="rounded bg-cyan-400/10 px-1.5 py-0.5 font-display text-[11px] font-bold text-cyan-300">
                    {request.method}
                  </span>
                  <button
                    type="button"
                    onClick={() => loadSavedRequest(request)}
                    className="min-w-0 flex-1 truncate text-left font-mono text-xs text-zinc-200 hover:text-cyan-200"
                    title={`Load ${request.name}`}
                  >
                    {request.name} <span className="text-zinc-500">— {request.url}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedRequest(collection.name, i)}
                    className="px-1 text-zinc-500 transition hover:text-red-300"
                    aria-label={`Delete saved request ${request.name}`}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

// -------------------------------------------------------------- CSV Explorer

const SAMPLE_CSV = `name,role,level,salary,city
Ada Lovelace,Engineer,9,142000,London
Grace Hopper,Engineer,10,158000,New York
Alan Turing,Scientist,9,131000,London
Edsger Dijkstra,Scientist,8,124000,Austin
Margaret Hamilton,Engineer,10,161000,Boston
Katherine Johnson,Scientist,9,138000,Hampton
Radia Perlman,Engineer,8,127000,Seattle
Barbara Liskov,Scientist,10,155000,Boston`;

const MAX_RENDER_ROWS = 250;

export function CsvExplorer() {
  const [text, setText] = useState(SAMPLE_CSV);
  const [hasHeader, setHasHeader] = useState(true);
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    const all = parseCsv(text).filter((r) => r.length > 1 || (r[0] ?? "") !== "");
    if (all.length === 0) return { headers: [] as string[], rows: [] as string[][] };
    const width = Math.max(...all.map((r) => r.length));
    const norm = all.map((r) => [...r, ...Array(Math.max(0, width - r.length)).fill("")]);
    if (hasHeader) {
      const headers = norm[0].map((h, i) => h || `Column ${i + 1}`);
      return { headers, rows: norm.slice(1) };
    }
    return { headers: Array.from({ length: width }, (_, i) => `Column ${i + 1}`), rows: norm };
  }, [text, hasHeader]);

  const stats = useMemo(() => columnStats(parsed.headers, parsed.rows), [parsed]);

  const visible = useMemo(() => {
    let rows = parsed.rows;
    const f = filter.trim().toLowerCase();
    if (f) rows = rows.filter((r) => r.some((c) => c.toLowerCase().includes(f)));
    if (sort) {
      rows = [...rows].sort((a, b) => compareCells(a[sort.col] ?? "", b[sort.col] ?? "") * sort.dir);
    }
    return rows;
  }, [parsed.rows, filter, sort]);

  const exported = useMemo(() => rowsToCsv(parsed.headers, visible), [parsed.headers, visible]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="CSV data — paste it, or load a file">
          <textarea className={textareaClass} rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
              e.target.value = "";
            }}
          />
          <ActionButton onClick={() => fileRef.current?.click()}>Open a .csv file…</ActionButton>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            First row is a header
          </label>
          <DownloadButton text={exported} filename="export.csv" mime="text/csv" label="Download filtered CSV" />
          <CopyButton text={exported} label="Copy filtered CSV" />
        </div>
      </div>

      {parsed.headers.length === 0 ? (
        <ErrorBox message="No rows parsed yet — paste CSV data with at least two columns." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input className={inputClass + " max-w-xs"} placeholder="Filter rows — any column…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter rows" />
            <p className="font-display text-xs text-zinc-500">
              {visible.length.toLocaleString()} of {parsed.rows.length.toLocaleString()} rows · {parsed.headers.length} columns
              {visible.length > MAX_RENDER_ROWS && ` · rendering the first ${MAX_RENDER_ROWS}`}
            </p>
          </div>
          <div className="max-h-[480px] overflow-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 bg-pane2">
                <tr>
                  {parsed.headers.map((h, i) => (
                    <th key={i} className="border-b border-line px-3 py-2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
                      <button type="button" className="flex items-center gap-1 hover:text-white" onClick={() => setSort((s) => (s?.col === i ? { col: i, dir: s.dir === 1 ? -1 : 1 } : { col: i, dir: 1 }))} aria-label={`Sort by ${h}`}>
                        {h} {sort?.col === i ? (sort.dir === 1 ? "↑" : "↓") : <span className="text-zinc-600">↕</span>}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, MAX_RENDER_ROWS).map((row, ri) => (
                  <tr key={ri} className="odd:bg-field/60 hover:bg-pane2/60">
                    {parsed.headers.map((_, ci) => (
                      <td key={ci} className="max-w-[260px] truncate border-b border-line/50 px-3 py-1.5 text-zinc-200">{row[ci] ?? ""}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section>
            <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Column statistics</h3>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
                  <tr>
                    {["Column", "Type", "Empty", "Unique", "Min", "Max", "Mean", "Longest"].map((h) => (
                      <th key={h} className="px-3 py-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.map((s) => (
                    <tr key={s.index} className="odd:bg-field/60">
                      <td className="px-3 py-1.5 text-zinc-100">{s.name}</td>
                      <td className="px-3 py-1.5 text-cyan-300">{s.kind}</td>
                      <td className="px-3 py-1.5">{s.empty}</td>
                      <td className="px-3 py-1.5">{s.unique}</td>
                      <td className="px-3 py-1.5">{s.min !== undefined ? s.min.toLocaleString() : "—"}</td>
                      <td className="px-3 py-1.5">{s.max !== undefined ? s.max.toLocaleString() : "—"}</td>
                      <td className="px-3 py-1.5">{s.mean !== undefined ? s.mean.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}</td>
                      <td className="px-3 py-1.5">{s.longest !== undefined ? `${s.longest} chars` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Speed Test

interface SpeedResults {
  pingMs: number | null;
  downloadMbps: number | null;
  uploadMbps: number | null;
}

function mbps(bytes: number, ms: number): number {
  return Math.round(((bytes * 8) / (ms / 1000) / 1_000_000) * 10) / 10;
}

export function SpeedTest() {
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("");
  const [results, setResults] = useState<SpeedResults>({ pingMs: null, downloadMbps: null, uploadMbps: null });
  const [failed, setFailed] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setFailed(null);
    setResults({ pingMs: null, downloadMbps: null, uploadMbps: null });
    try {
      // Ping: several tiny round trips, keep the median.
      setPhase("Pinging…");
      const pings: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await fetch(`/api/speedtest/ping?x=${Date.now()}-${i}`, { cache: "no-store" });
        pings.push(performance.now() - t0);
      }
      pings.sort((a, b) => a - b);
      const ping = Math.round(pings[Math.floor(pings.length / 2)] * 10) / 10;
      setResults((r) => ({ ...r, pingMs: ping }));

      // Download: warm-up, then a bigger stream timed with a reader so the
      // clock stops when the bytes actually arrive.
      setPhase("Measuring download…");
      await downloadOnce(1_000_000);
      const dl = await downloadOnce(12_000_000);
      setResults((r) => ({ ...r, downloadMbps: dl }));

      // Upload: POST random payloads of growing size.
      setPhase("Measuring upload…");
      await uploadOnce(500_000);
      const ul = await uploadOnce(4_000_000);
      setResults((r) => ({ ...r, uploadMbps: ul }));
      setPhase("Done.");
    } catch {
      setFailed("The test could not reach the speed endpoints on this server. If you are offline or behind a strict proxy, that is the result in itself.");
      setPhase("");
    } finally {
      setRunning(false);
    }
  }

  async function downloadOnce(bytes: number): Promise<number> {
    const t0 = performance.now();
    const res = await fetch(`/api/speedtest/download?bytes=${bytes}`, { cache: "no-store" });
    if (!res.body) throw new Error("no body");
    const reader = res.body.getReader();
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
    }
    return mbps(received, performance.now() - t0);
  }

  async function uploadOnce(bytes: number): Promise<number> {
    const payload = new Uint8Array(bytes);
    for (let offset = 0; offset < bytes; offset += 65536) {
      crypto.getRandomValues(payload.subarray(offset, offset + 65536));
    }
    const t0 = performance.now();
    const res = await fetch("/api/speedtest/upload", { method: "POST", body: payload as unknown as BodyInit });
    if (!res.ok) throw new Error("upload rejected");
    return mbps(bytes, performance.now() - t0);
  }

  const fmt = (v: number | null, unit: string) => (v === null ? "—" : `${v.toLocaleString()} ${unit}`);
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <ActionButton primary onClick={run}>{running ? "Testing…" : "Start speed test"}</ActionButton>
        {phase && <p className="font-display text-sm text-zinc-400" role="status">{phase}</p>}
      </div>
      {failed && <ErrorBox message={failed} />}
      <StatGrid
        stats={[
          { label: "Ping (median)", value: fmt(results.pingMs, "ms") },
          { label: "Download", value: fmt(results.downloadMbps, "Mbps") },
          { label: "Upload", value: fmt(results.uploadMbps, "Mbps") },
          { label: "Measured against", value: "lousuper.dev server" },
        ]}
      />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        This measures your connection to <em>this site&apos;s</em> server — a real route your traffic actually takes —
        instead of a dedicated speed-test network with a node picked to flatter the result. Short tests and browser
        overhead mean very fast connections (500 Mbps+) will read low; treat the number as a floor, not a ceiling.
      </p>
    </div>
  );
}

// -------------------------------------------------------------- What's My IP

interface WhoAmI {
  ip: string;
  forwardedFor?: string;
  method: string;
  headers: Record<string, string>;
}

export function WhatsMyIp() {
  const [data, setData] = useState<WhoAmI | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function lookup() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/whoami", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as WhoAmI);
    } catch {
      setError("Could not reach the whoami endpoint. If it stays down, the mirror is fogged — try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  const clientFacts: { label: string; value: string }[] = [];
  if (typeof window !== "undefined") {
    clientFacts.push(
      { label: "Browser timezone", value: Intl.DateTimeFormat().resolvedOptions().timeZone },
      { label: "Browser language", value: navigator.language },
      { label: "Screen", value: `${window.screen.width} × ${window.screen.height}` },
      { label: "Platform (as reported)", value: navigator.platform || "not reported" }
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <ActionButton primary onClick={lookup}>{loading ? "Looking…" : data ? "Look again" : "Show me what servers see"}</ActionButton>
      </div>
      {error && <ErrorBox message={error} />}
      {data && (
        <>
          <div className="rounded-lg border border-line bg-void p-4">
            <p className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">Your public IP, as seen by this server</p>
            <p className="mt-1 break-all font-mono text-2xl font-bold text-cyan-300 sm:text-3xl">{data.ip}</p>
            {data.forwardedFor && data.forwardedFor !== data.ip && (
              <p className="mt-1 font-mono text-xs text-zinc-500">Forwarding chain: {data.forwardedFor}</p>
            )}
          </div>
          <section>
            <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Headers your browser sent</h3>
            <dl className="space-y-1 font-mono text-xs">
              {Object.entries(data.headers).map(([k, v]) => (
                <div key={k} className="rounded-md border border-line bg-field px-3 py-1.5">
                  <dt className="inline text-cyan-300">{k}:</dt> <dd className="inline break-all text-zinc-300">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">What your browser reports locally</h3>
            <StatGrid stats={clientFacts} />
          </section>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
            Every site you visit sees the top half of this card automatically — no permission needed, no cookie required.
            A VPN changes the IP; it does not hide the rest.
          </p>
        </>
      )}
    </div>
  );
}
