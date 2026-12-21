"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as acorn from "acorn";
import Editor, { loader } from "@monaco-editor/react";
import { ActionButton, ErrorBox, Field, StatGrid, labelClass } from "@/components/ui";
import {
  DEFAULT_JS_SNIPPET,
  DEFAULT_SQL_QUERY,
  SAMPLE_DATASETS,
  SORT_ALGORITHMS,
  SQL_CHALLENGES,
  countOps,
  resultsEqual,
  shuffledArray,
  sortingSteps,
  summarizeNode,
  type SortAlgorithm,
  type SqlResultSet,
} from "@/lib/tools/codelab2";

// Monaco's runtime assets are self-hosted (see group-codelab.tsx).
if (typeof window !== "undefined") {
  loader.config({ paths: { vs: typeof window !== "undefined" ? `${window.location.origin}/monaco/vs` : "/monaco/vs" } });
}

// ---------------------------------------------------------------------------
// SqlPlayground — THIRD DEGREE
// ---------------------------------------------------------------------------

const SQL_PROGRESS_KEY = "lousuper:sql-challenges";

// Structural minimum of the sql.js Database API this component uses, so the
// lazily-loaded module never has to be imported at module scope.
interface DbLike {
  exec: (sql: string) => SqlResultSet[];
  close: () => void;
}

export function SqlPlayground() {
  const [datasetId, setDatasetId] = useState(SAMPLE_DATASETS[0].id);
  const [query, setQuery] = useState(DEFAULT_SQL_QUERY);
  const [db, setDb] = useState<DbLike | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [result, setResult] = useState<SqlResultSet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sqlStaticRef = useRef<unknown>(null);
  const dbRef = useRef<DbLike | null>(null);
  const [completed, setCompleted] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(SQL_PROGRESS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  });

  // Build (or rebuild) the in-memory database for a dataset.
  async function buildDb(id: string) {
    try {
      if (!sqlStaticRef.current) {
        const initSqlJs = (await import("sql.js")).default;
        sqlStaticRef.current = await initSqlJs({ locateFile: () => "/sql-wasm.wasm" });
      }
      const SQL = sqlStaticRef.current as { Database: new () => DbLike };
      const dataset = SAMPLE_DATASETS.find((d) => d.id === id) ?? SAMPLE_DATASETS[0];
      const next = new SQL.Database();
      // sql.js Database.run executes a script with no result sets.
      (next as unknown as { run: (sql: string) => void }).run(dataset.sql);
      dbRef.current?.close();
      dbRef.current = next;
      setDb(next);
      setDbError(null);
    } catch {
      setDbError("The SQLite engine (sql.js) failed to load. Check your connection and reload the page.");
    }
  }

  useEffect(() => {
    void buildDb(SAMPLE_DATASETS[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickDataset(id: string) {
    setDatasetId(id);
    setResult(null);
    setError(null);
    setMeta(null);
    setNotice(null);
    void buildDb(id);
  }

  useEffect(() => {
    return () => dbRef.current?.close();
  }, []);

  function run() {
    if (!db) return;
    setError(null);
    setNotice(null);
    const started = performance.now();
    try {
      const sets = db.exec(query);
      const last = sets.length > 0 ? sets[sets.length - 1] : { columns: [], values: [] };
      setResult(last);
      const ms = Math.max(0.1, performance.now() - started);
      setMeta(`${last.values.length} row${last.values.length === 1 ? "" : "s"} in ${ms.toFixed(1)} ms`);
      // Challenge check: compare against the check query on this dataset.
      for (const challenge of SQL_CHALLENGES) {
        if (challenge.datasetId !== datasetId || completed.includes(challenge.id)) continue;
        try {
          const expected = db.exec(challenge.checkSql);
          if (resultsEqual(sets, expected)) {
            const nextIds = [...completed, challenge.id];
            setCompleted(nextIds);
            try {
              localStorage.setItem(SQL_PROGRESS_KEY, JSON.stringify(nextIds));
            } catch {
              // ignore — completion still shows for this session
            }
            setNotice(`Challenge complete: “${challenge.title}” ✓`);
          }
        } catch {
          // A broken check query should never break the user's run.
        }
      }
    } catch (err) {
      setResult(null);
      setMeta(null);
      setError(err instanceof Error ? err.message : "That query could not be run.");
    }
  }

  const datasetChallenges = SQL_CHALLENGES.filter((c) => c.datasetId === datasetId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56">
          <Field label="Sample dataset">
            <select
              value={datasetId}
              onChange={(e) => pickDataset(e.target.value)}
              className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400"
            >
              {SAMPLE_DATASETS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <span className="pb-2 font-mono text-xs text-zinc-400">
          {completed.length} of {SQL_CHALLENGES.length} challenges complete
        </span>
      </div>

      <ErrorBox message={dbError} />

      <div className="overflow-hidden rounded-lg border border-line">
        <Editor
          height="260px"
          language="sql"
          value={query}
          theme="vs-dark"
          onChange={(value) => setQuery(value ?? "")}
          options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, automaticLayout: true }}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={run}>
          {db ? "Run query" : "Loading SQLite…"}
        </ActionButton>
      </div>

      <ErrorBox message={error} />
      {notice ? (
        <div role="status" className="rounded-lg border border-lime-500/40 bg-lime-500/10 px-3 py-2 text-sm text-lime-300">
          {notice}
        </div>
      ) : null}
      {meta ? <p className="font-mono text-xs text-zinc-400">{meta}</p> : null}

      {result ? (
        result.columns.length === 0 ? (
          <p className="text-sm text-zinc-400">The query ran but returned no result set (for example, a CREATE or INSERT).</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="bg-pane2">
                  {result.columns.map((col) => (
                    <th key={col} className="px-3 py-2 font-semibold text-zinc-200">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.values.map((row, i) => (
                  <tr key={i} className="border-t border-line">
                    {row.map((cell, j) => (
                      <td key={j} className="px-3 py-1.5 text-zinc-300">
                        {cell === null || cell === undefined ? <span className="italic text-zinc-500">NULL</span> : String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      <div className="space-y-2">
        <h3 className="font-display text-sm font-semibold text-zinc-100">Challenges on this dataset</h3>
        {datasetChallenges.map((c) => (
          <div key={c.id} className="rounded-lg border border-line bg-pane px-3 py-2.5">
            <p className="flex items-center justify-between gap-2 font-display text-sm font-medium text-zinc-100">
              {c.title}
              {completed.includes(c.id) ? (
                <span className="font-mono text-sm text-lime-400" aria-label="Completed">
                  ✓
                </span>
              ) : null}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">{c.prompt}</p>
          </div>
        ))}
        <p className="text-xs text-zinc-500">
          A challenge completes automatically when your query returns exactly the right rows — column names don&apos;t matter, the
          data does. Progress is saved in this browser only.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// AstExplorer — FAMILY TREE
// ---------------------------------------------------------------------------

function AstTreeNode({ node, depth }: { node: unknown; depth: number }) {
  const summary = useMemo(() => summarizeNode(node), [node]);
  const [open, setOpen] = useState(depth < 3);
  const hasChildren = summary.children.length > 0;
  return (
    <div className="font-mono text-xs leading-relaxed">
      <button
        type="button"
        onClick={() => hasChildren && setOpen((v) => !v)}
        className="flex flex-wrap items-baseline gap-x-2 text-left"
        aria-expanded={hasChildren ? open : undefined}
      >
        <span className="w-4 shrink-0 text-zinc-500">{hasChildren ? (open ? "▾" : "▸") : "·"}</span>
        <span className="font-semibold text-cyan-300">{summary.type}</span>
        {summary.props.map(([k, v]) => (
          <span key={k} className="text-zinc-400">
            {k}: <span className="text-amber-300">{v}</span>
          </span>
        ))}
      </button>
      {hasChildren && open ? (
        <div className="ml-4 border-l border-line pl-3">
          {summary.children.map((child, i) => (
            <div key={`${child.key}-${i}`}>
              <span className="text-[10px] uppercase tracking-widest text-zinc-600">{child.key}</span>
              <AstTreeNode node={child.node} depth={depth + 1} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function tryParse(source: string): { ast: unknown; count: number | null; error: string | null } {
  try {
    const tree = acorn.parse(source, { ecmaVersion: "latest", sourceType: "module" });
    let count = 0;
    const walk = (n: unknown): void => {
      const s = summarizeNode(n);
      count++;
      for (const c of s.children) walk(c.node);
    };
    walk(tree);
    return { ast: tree, count, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "That code could not be parsed.";
    return { ast: null, count: null, error: `Parse error: ${message}. Fix the syntax and the tree will come back.` };
  }
}

export function AstExplorer() {
  const [code, setCode] = useState(DEFAULT_JS_SNIPPET);
  const [initial] = useState(() => tryParse(DEFAULT_JS_SNIPPET));
  const [ast, setAst] = useState<unknown>(initial.ast);
  const [error, setError] = useState<string | null>(initial.error);
  const [nodeCount, setNodeCount] = useState<number | null>(initial.count);

  function parse(source: string) {
    const r = tryParse(source);
    setAst(r.ast);
    setNodeCount(r.count);
    setError(r.error);
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-line">
        <Editor
          height="300px"
          language="javascript"
          value={code}
          theme="vs-dark"
          onChange={(value) => setCode(value ?? "")}
          options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, automaticLayout: true }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton primary onClick={() => parse(code)}>
          Parse
        </ActionButton>
        <ActionButton
          onClick={() => {
            setCode(DEFAULT_JS_SNIPPET);
            parse(DEFAULT_JS_SNIPPET);
          }}
        >
          Reset snippet
        </ActionButton>
        {nodeCount !== null ? <span className="font-mono text-xs text-zinc-400">{nodeCount} nodes</span> : null}
      </div>
      <ErrorBox message={error} />
      {ast !== null && !error ? (
        <div className="max-h-[560px] overflow-auto rounded-lg border border-line bg-pane p-3">
          <AstTreeNode node={ast} depth={0} />
        </div>
      ) : null}
      <p className="text-xs leading-relaxed text-zinc-500">
        Parsed locally with acorn (ecmaVersion: latest). Position metadata (loc / range) is hidden so the tree shows structure, not
        bookkeeping. Click a node type to collapse or expand its children.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SortingVisualizer — PHOTO FINISH
// ---------------------------------------------------------------------------

export function SortingVisualizer() {
  const [size, setSize] = useState(28);
  const [base, setBase] = useState<number[]>(() => shuffledArray(28));
  const [selected, setSelected] = useState<SortAlgorithm[]>(["bubble", "quick"]);
  const [speed, setSpeed] = useState(30); // ms per step
  const [indices, setIndices] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState(false);
  const [firstFinished, setFirstFinished] = useState<SortAlgorithm | null>(null);

  const stepsMap = useMemo(() => {
    const map = new Map<SortAlgorithm, ReturnType<typeof sortingSteps>>();
    for (const algo of selected) map.set(algo, sortingSteps(algo, base));
    return map;
  }, [selected, base]);

  const allDone = selected.length > 0 && selected.every((a) => (indices[a] ?? 0) >= (stepsMap.get(a)?.length ?? 1) - 1);

  useEffect(() => {
    if (!playing || allDone) return;
    const timer = setInterval(() => {
      setIndices((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const algo of selected) {
          const steps = stepsMap.get(algo);
          if (!steps) continue;
          const cur = prev[algo] ?? 0;
          if (cur < steps.length - 1) {
            next[algo] = cur + 1;
            changed = true;
            if (cur + 1 === steps.length - 1) {
              setFirstFinished((f) => f ?? algo);
            }
          }
        }
        if (!changed) setPlaying(false);
        return next;
      });
    }, speed);
    return () => clearInterval(timer);
  }, [playing, allDone, speed, selected, stepsMap]);

  function shuffle(nextSize: number = size) {
    setBase(shuffledArray(nextSize));
    setIndices({});
    setFirstFinished(null);
    setPlaying(false);
  }

  function toggleAlgo(algo: SortAlgorithm) {
    setSelected((prev) => {
      if (prev.includes(algo)) {
        if (prev.length <= 2) return prev; // a race needs at least 2
        return prev.filter((a) => a !== algo);
      }
      if (prev.length >= 4) return prev; // at most 4 racers
      return [...prev, algo];
    });
    setIndices({});
    setFirstFinished(null);
    setPlaying(false);
  }

  const winner = useMemo(() => {
    if (!allDone || selected.length === 0) return null;
    let best: SortAlgorithm | null = null;
    let bestSteps = Infinity;
    for (const algo of selected) {
      const len = stepsMap.get(algo)?.length ?? Infinity;
      if (len < bestSteps) {
        bestSteps = len;
        best = algo;
      }
    }
    return best;
  }, [allDone, selected, stepsMap]);

  const labelOf = (a: SortAlgorithm) => SORT_ALGORITHMS.find((x) => x.id === a)?.label ?? a;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Algorithms in the race">
        {SORT_ALGORITHMS.map(({ id, label }) => {
          const active = selected.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => toggleAlgo(id)}
              className={
                active
                  ? "rounded-md bg-cyan-400 px-3 py-1.5 font-display text-sm font-semibold text-void transition"
                  : "rounded-md border border-line bg-pane2 px-3 py-1.5 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
              }
            >
              {label}
            </button>
          );
        })}
        <span className="self-center font-mono text-xs text-zinc-500">pick 2–4 racers</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="sort-size">
            Array size: {size}
          </label>
          <input
            id="sort-size"
            type="range"
            min={10}
            max={60}
            value={size}
            onChange={(e) => {
              const next = Number(e.target.value);
              setSize(next);
              shuffle(next);
            }}
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="sort-speed">
            Step delay: {speed} ms
          </label>
          <input
            id="sort-speed"
            type="range"
            min={5}
            max={200}
            step={5}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
        <div className="flex items-end gap-2">
          <ActionButton primary onClick={() => (allDone ? shuffle() : setPlaying((p) => !p))}>
            {allDone ? "Race again (shuffle)" : playing ? "Pause" : "Race!"}
          </ActionButton>
          <ActionButton onClick={() => shuffle()}>Shuffle</ActionButton>
          <ActionButton
            onClick={() => {
              setIndices({});
              setFirstFinished(null);
              setPlaying(false);
            }}
          >
            Reset
          </ActionButton>
        </div>
      </div>

      {winner ? (
        <div role="status" className="rounded-lg border border-lime-500/40 bg-lime-500/10 px-3 py-2 text-sm text-lime-300">
          Photo finish: <strong>{labelOf(winner)}</strong> wins with the fewest steps ({(stepsMap.get(winner)?.length ?? 0) - 1}).
          {firstFinished && firstFinished !== winner
            ? ` ${labelOf(firstFinished)} crossed the line first on the clock, but needed more steps.`
            : " It also crossed the line first."}
        </div>
      ) : null}

      <div className={`grid gap-4 ${selected.length > 2 ? "lg:grid-cols-2" : "sm:grid-cols-2"}`}>
        {selected.map((algo) => {
          const steps = stepsMap.get(algo) ?? [];
          const idx = Math.min(indices[algo] ?? 0, Math.max(0, steps.length - 1));
          const step = steps[idx] ?? { array: base, compared: null, swapped: false };
          const ops = countOps(steps.slice(0, idx + 1));
          const done = idx >= steps.length - 1 && steps.length > 0;
          const max = 100;
          return (
            <section key={algo} className="rounded-lg border border-line bg-pane p-3" aria-label={`${labelOf(algo)} visualizer`}>
              <header className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-zinc-100">
                  {labelOf(algo)} {done ? <span className="text-lime-400">— finished ✓</span> : null}
                </h3>
                <span className="font-mono text-[11px] text-zinc-400">
                  step {idx} / {Math.max(0, steps.length - 1)} · {ops.comparisons} comparisons · {ops.swaps} swaps
                </span>
              </header>
              <div className="flex h-40 items-end gap-px" aria-hidden="true">
                {step.array.map((value, i) => {
                  const compared = step.compared !== null && (step.compared[0] === i || step.compared[1] === i);
                  return (
                    <div
                      key={i}
                      style={{ height: `${(value / max) * 100}%` }}
                      className={
                        "min-w-0 flex-1 rounded-t-sm " +
                        (compared ? (step.swapped ? "bg-amber-400" : "bg-cyan-300") : done ? "bg-lime-500/70" : "bg-indigo-400/80")
                      }
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <StatGrid
        stats={selected.map((algo) => ({
          label: `${labelOf(algo)} total steps`,
          value: String(Math.max(0, (stepsMap.get(algo)?.length ?? 1) - 1)),
        }))}
      />
      <p className="text-xs leading-relaxed text-zinc-500">
        Every racer sorts the exact same starting array. Cyan bars are being compared; amber bars just moved. The winner is the
        algorithm that needs the fewest recorded steps — big-O in a photo finish.
      </p>
    </div>
  );
}
