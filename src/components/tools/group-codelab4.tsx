"use client";

import { useEffect, useRef, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";
import Link from "next/link";
import { ActionButton, ErrorBox } from "@/components/ui";
import { loadEsbuildModule } from "@/lib/engines";

// Monaco's runtime assets are self-hosted (copied to public/monaco/vs by the
// build setup) so the editor never phones home to a CDN.
if (typeof window !== "undefined") {
  loader.config({ paths: { vs: typeof window !== "undefined" ? `${window.location.origin}/monaco/vs` : "/monaco/vs" } });
}

type LineLevel = "log" | "info" | "warn" | "error" | "system";
interface ConsoleLine {
  level: LineLevel;
  text: string;
}

const LEVEL_CLASS: Record<LineLevel, string> = {
  log: "text-zinc-200",
  info: "text-cyan-300",
  warn: "text-amber-300",
  error: "text-red-400",
  system: "italic text-zinc-500",
};

interface Starter {
  id: string;
  title: string;
  brief: string;
  code: string;
}

// Every starter is a COMPLETE module: it imports what it needs and calls
// createRoot itself. The playground's harness is deliberately trivial —
// transform the code with esbuild, inject it as a module script, done.
const STARTERS: Starter[] = [
  {
    id: "counter",
    title: "Counter",
    brief: "useState in its natural habitat: a counter with step buttons and a reset.",
    code: `import { useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
  const [count, setCount] = useState(0);
  const [step, setStep] = useState(1);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 24 }}>
      <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>Counter</h1>
      <p style={{ fontSize: 48, margin: "8px 0", fontVariantNumeric: "tabular-nums" }}>{count}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => setCount((c) => c - step)}>− {step}</button>
        <button onClick={() => setCount((c) => c + step)}>+ {step}</button>
        <button onClick={() => setCount(0)}>Reset</button>
      </div>
      <label style={{ display: "block", marginTop: 16 }}>
        Step:{" "}
        <input
          type="number"
          value={step}
          onChange={(e) => setStep(Number(e.target.value) || 0)}
          style={{ width: 64 }}
        />
      </label>
      <p style={{ color: "#a1a1aa" }}>Edit App.tsx and hit Run — the preview rebuilds from scratch.</p>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
`,
  },
  {
    id: "todo",
    title: "Todo list",
    brief: "Add, check off, and delete tasks. State lives in useState — refresh the preview and it starts over.",
    code: `import { useState } from "react";
import { createRoot } from "react-dom/client";

let nextId = 4;

function App() {
  const [draft, setDraft] = useState("");
  const [todos, setTodos] = useState([
    { id: 1, text: "Read the starter code", done: true },
    { id: 2, text: "Break something on purpose", done: false },
    { id: 3, text: "Fix it and hit Run again", done: false },
  ]);

  function add() {
    const text = draft.trim();
    if (!text) return;
    setTodos((prev) => [...prev, { id: nextId++, text, done: false }]);
    setDraft("");
  }

  function toggle(id) {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  function remove(id) {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  }

  const remaining = todos.filter((t) => !t.done).length;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 24, maxWidth: 420 }}>
      <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Todos</h1>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="What needs doing?"
          style={{ flex: 1 }}
        />
        <button onClick={add}>Add</button>
      </div>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {todos.map((t) => (
          <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
            <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} />
            <span style={{ flex: 1, textDecoration: t.done ? "line-through" : "none", color: t.done ? "#a1a1aa" : "inherit" }}>
              {t.text}
            </span>
            <button onClick={() => remove(t.id)} aria-label={"Delete " + t.text}>×</button>
          </li>
        ))}
      </ul>
      <p style={{ color: "#a1a1aa" }}>
        {remaining} of {todos.length} left to do
      </p>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
`,
  },
  {
    id: "sortable-table",
    title: "Sortable table",
    brief: "A data table baked into the code (no fetching — house rule). Click a column header to sort it.",
    code: `import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

const ROWS = [
  { tool: "React Playground", wing: "Code Lab", lines: 640, free: true },
  { tool: "PDF Merger", wing: "Everyday", lines: 210, free: true },
  { tool: "Compression Lab", wing: "Squeeze Play", lines: 980, free: true },
  { tool: "Watermarker", wing: "After Dark", lines: 340, free: true },
  { tool: "JSON Formatter", wing: "Code Lab", lines: 150, free: true },
  { tool: "Color Picker", wing: "Studio", lines: 275, free: true },
];

function App() {
  const [key, setKey] = useState("tool");
  const [dir, setDir] = useState(1);

  const sorted = useMemo(() => {
    const copy = [...ROWS];
    copy.sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
    return copy;
  }, [key, dir]);

  function sortBy(nextKey) {
    if (nextKey === key) {
      setDir((d) => -d);
    } else {
      setKey(nextKey);
      setDir(1);
    }
  }

  const arrow = (k) => (k === key ? (dir === 1 ? " ↑" : " ↓") : "");

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 24 }}>
      <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Tool inventory</h1>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead>
          <tr>
            <th onClick={() => sortBy("tool")} style={{ textAlign: "left", cursor: "pointer", padding: 8 }}>Tool{arrow("tool")}</th>
            <th onClick={() => sortBy("wing")} style={{ textAlign: "left", cursor: "pointer", padding: 8 }}>Wing{arrow("wing")}</th>
            <th onClick={() => sortBy("lines")} style={{ textAlign: "right", cursor: "pointer", padding: 8 }}>Lines{arrow("lines")}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.tool} style={{ borderTop: "1px solid #3f3f46" }}>
              <td style={{ padding: 8 }}>{r.tool}</td>
              <td style={{ padding: 8 }}>{r.wing}</td>
              <td style={{ padding: 8, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{r.lines}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ color: "#a1a1aa" }}>The data lives in the module — no network calls, nothing to leak.</p>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
`,
  },
];

const IMPORT_MAP =
  '{"imports":{"react":"/react-esm.js","react-dom":"/react-esm.js","react-dom/client":"/react-esm.js","react/jsx-runtime":"/react-esm.js"}}';

/**
 * Build the preview document. The import map MUST come before the user module
 * so bare "react" / "react-dom/client" imports resolve to the self-hosted
 * React runtime. console.* and window errors are forwarded to the parent.
 */
function buildPreviewSrcDoc(moduleCode: string): string {
  const prelude = [
    "var __fmt = function (v) {",
    '  if (typeof v === "string") return v;',
    "  if (v instanceof Error) return v.stack || v.message;",
    "  try { var s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }",
    "};",
    "var __send = function (level, text) {",
    '  parent.postMessage({ __reactor: true, type: level, level: level, message: text, text: text }, "*");',
    "};",
    'console.log = function () { __send("log", Array.prototype.map.call(arguments, __fmt).join(" ")); };',
    'console.info = function () { __send("info", Array.prototype.map.call(arguments, __fmt).join(" ")); };',
    'console.warn = function () { __send("warn", Array.prototype.map.call(arguments, __fmt).join(" ")); };',
    'console.error = function () { __send("error", Array.prototype.map.call(arguments, __fmt).join(" ")); };',
    'window.addEventListener("error", function (e) { __send("error", e.message || "Unknown error"); });',
    'window.addEventListener("unhandledrejection", function (e) { __send("error", "Unhandled rejection: " + __fmt(e.reason)); });',
  ].join("\n");
  const safeCode = moduleCode.replace(/<\/script>/gi, "<\\/script>");
  return [
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\">",
    '<script type="importmap">' + IMPORT_MAP + "</script>",
    "<style>",
    "  body { margin: 0; background: #0c0c0e; color: #e4e4e7; }",
    "  button { background: #27272a; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 6px; padding: 6px 12px; cursor: pointer; font: inherit; }",
    "  button:hover { background: #3f3f46; }",
    "  input { background: #18181b; color: #e4e4e7; border: 1px solid #3f3f46; border-radius: 6px; padding: 6px 10px; font: inherit; }",
    "</style>",
    "</head><body>",
    '<div id="root"></div>',
    "<script>\n" + prelude + "\n</script>",
    '<script type="module">\n' + safeCode + "\n</script>",
    "</body></html>",
  ].join("\n");
}

// esbuild-wasm initializes exactly once per page; the promise is shared so
// repeat Runs (and React's double-invocation in dev) never re-initialize.
let esbuildReady: Promise<typeof import("esbuild-wasm")> | null = null;

function loadEsbuild(): Promise<typeof import("esbuild-wasm")> {
  if (!esbuildReady) {
    esbuildReady = (async () => {
      const esbuild = await loadEsbuildModule();
      try {
        await esbuild.initialize({ wasmURL: "/esbuild.wasm" });
      } catch (err) {
        // A second initialize() throws — that just means we're already warm.
        if (!(err instanceof Error) || !/more than once|already/i.test(err.message)) throw err;
      }
      return esbuild;
    })();
    // If loading failed (e.g. wasm fetch blocked), let the next Run retry.
    esbuildReady.catch(() => {
      esbuildReady = null;
    });
  }
  return esbuildReady;
}

export function ReactPlayground() {
  const [starter, setStarter] = useState<Starter>(STARTERS[0]);
  const [code, setCode] = useState(STARTERS[0].code);
  const [srcDoc, setSrcDoc] = useState<string | null>(null);
  const [lines, setLines] = useState<ConsoleLine[]>([
    { level: "system", text: "Pick a starter, edit App.tsx, and hit Run. Console output from the preview lands here." },
  ]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Console + error relay from the preview iframe. Only messages from our own
  // iframe carrying the __reactor marker are accepted.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { __reactor?: boolean; level?: string; text?: string } | null;
      if (!data || data.__reactor !== true) return;
      const level: LineLevel =
        data.level === "warn" || data.level === "error" || data.level === "info" ? data.level : "log";
      setLines((prev) => [...prev, { level, text: data.text ?? "" }].slice(-500));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function selectStarter(next: Starter) {
    setStarter(next);
    setCode(next.code);
    setError(null);
  }

  async function run() {
    if (running) return;
    setRunning(true);
    setError(null);
    setLines([]);
    try {
      const esbuild = await loadEsbuild();
      const result = await esbuild.transform(code, {
        loader: "tsx",
        jsx: "automatic",
        format: "esm",
      });
      const warnings = result.warnings.map((w) => w.text).filter(Boolean);
      if (warnings.length > 0) {
        setLines((prev) => [...prev, ...warnings.map((text) => ({ level: "warn" as const, text }))]);
      }
      setSrcDoc(buildPreviewSrcDoc(result.code));
    } catch (err) {
      // esbuild transform failures carry formatted diagnostics in the message.
      setError(err instanceof Error ? err.message : "The transform failed for an unknown reason.");
    } finally {
      setRunning(false);
    }
  }

  function resetCode() {
    setCode(starter.code);
    setError(null);
  }

  function resetPreview() {
    setSrcDoc(null);
    setLines((prev) => [...prev, { level: "system", text: "Preview reset." }]);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-400">
        A real React 19 playground: your code is transformed in this tab by esbuild (WebAssembly, self-hosted) and run
        against a self-hosted React runtime in a sandboxed preview. Your code is the whole module — it imports what it
        needs and must call <code className="font-mono text-zinc-200">createRoot(...).render(...)</code> itself, exactly
        like a real entry file. Honest limits: this is React only, <strong className="text-zinc-200">not Next.js</strong>{" "}
        — no server components, no routing, no API routes, no server anything.
      </p>

      {/* Starters */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Starters">
        {STARTERS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={starter.id === s.id}
            onClick={() => selectStarter(s)}
            className={
              starter.id === s.id
                ? "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void transition"
                : "rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
            }
          >
            {s.title}
          </button>
        ))}
        <span className="ml-auto self-center text-xs text-zinc-500">{starter.brief}</span>
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        {/* Editor */}
        <div className="min-w-0 flex-1 space-y-3">
          <div className="overflow-hidden rounded-lg border border-line">
            <div className="border-b border-line bg-pane2 px-3 py-1.5 font-mono text-xs text-zinc-400">App.tsx</div>
            <Editor
              height="440px"
              path="App.tsx"
              language="typescript"
              value={code}
              theme="vs-dark"
              onChange={(value) => setCode(value ?? "")}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 2,
              }}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton primary onClick={() => void run()}>
              {running ? "Building…" : "Run"}
            </ActionButton>
            <ActionButton onClick={resetCode}>Reset code</ActionButton>
            <ActionButton onClick={resetPreview}>Reset preview</ActionButton>
            <ActionButton
              onClick={() => setLines([])}
            >
              Clear console
            </ActionButton>
          </div>

          <ErrorBox message={error} />
        </div>

        {/* Preview + console */}
        <div className="min-w-0 flex-1 space-y-3">
          <div className="overflow-hidden rounded-lg border border-line">
            <div className="border-b border-line bg-pane2 px-3 py-1.5 font-mono text-xs text-zinc-400">Preview</div>
            {srcDoc ? (
              <iframe
                ref={iframeRef}
                title="React Playground preview"
                sandbox="allow-scripts"
                srcDoc={srcDoc}
                className="h-[440px] w-full bg-[#0c0c0e]"
              />
            ) : (
              <div className="flex h-[440px] items-center justify-center bg-[#0c0c0e] p-6 text-center text-sm text-zinc-500">
                Nothing running yet — hit Run and your app renders here.
              </div>
            )}
          </div>

          <div
            className="h-48 overflow-y-auto rounded-lg border border-line bg-black p-3 font-mono text-xs leading-relaxed"
            aria-label="Console output"
          >
            {lines.length === 0 ? (
              <p className="italic text-zinc-600">Console is empty.</p>
            ) : (
              lines.map((line, i) => (
                <p key={i} className={"whitespace-pre-wrap break-words " + LEVEL_CLASS[line.level]}>
                  {line.text}
                </p>
              ))
            )}
          </div>
        </div>
      </div>

      <p className="border-t border-line pt-4 text-sm leading-relaxed text-zinc-400">
        Want the real thing — an actual Next.js app with routing, server components, and API routes? That needs a
        server, and running it on <em>your own</em> server is a blueprint, not a service: see the{" "}
        <Link href="/stacks" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-200">
          Stacks section
        </Link>{" "}
        for one-click Next.js stacks you deploy on infrastructure you control.
      </p>
    </div>
  );
}
