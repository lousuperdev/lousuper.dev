"use client";

import { useEffect, useRef, useState } from "react";
import Editor, { loader } from "@monaco-editor/react";
import Link from "next/link";
import { parse as acornParse } from "acorn";
import {
  ActionButton,
  CopyButton,
  ErrorBox,
  Field,
  StatGrid,
  inputClass,
  labelClass,
} from "@/components/ui";
import {
  analyzeError,
  analyzeJsAst,
  applySafeFixes,
  ATTACK_INPUTS,
  computeLineStats,
  detectSmells,
  gradeCode,
  isSuspicious,
  lineDiff,
  severityCounts,
  type AttackResult,
  type DebugLanguage,
  type ErrorAnalysis,
  type IndentStyle,
  type LineStats,
  type Smell,
} from "@/lib/tools/debugtrio";

// Monaco's runtime assets are self-hosted (copied to public/monaco/vs by the
// build setup) so the editor never phones home to a CDN.
if (typeof window !== "undefined") {
  loader.config({ paths: { vs: typeof window !== "undefined" ? `${window.location.origin}/monaco/vs` : "/monaco/vs" } });
}

const LANGUAGE_OPTIONS: { id: DebugLanguage; label: string }[] = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
];

function LanguageTabs({
  value,
  onChange,
  languages,
}: {
  value: DebugLanguage;
  onChange: (lang: DebugLanguage) => void;
  languages: DebugLanguage[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Language">
      {LANGUAGE_OPTIONS.filter((o) => languages.includes(o.id)).map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={
            value === o.id
              ? "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void transition"
              : "rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function EditorPane({
  language,
  value,
  onChange,
  height = "340px",
  readOnly = false,
}: {
  language: DebugLanguage;
  value: string;
  onChange?: (value: string) => void;
  height?: string;
  readOnly?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <Editor
        height={height}
        language={language}
        value={value}
        theme="vs-dark"
        onChange={onChange ? (v) => onChange(v ?? "") : undefined}
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          readOnly,
          tabSize: language === "python" ? 4 : 2,
        }}
      />
    </div>
  );
}

type ConsoleLevel = "log" | "warn" | "error" | "system";
interface ConsoleLine {
  level: ConsoleLevel;
  text: string;
}

const LEVEL_CLASS: Record<ConsoleLevel, string> = {
  log: "text-zinc-200",
  warn: "text-amber-300",
  error: "text-red-400",
  system: "italic text-zinc-500",
};

function ConsolePane({ lines, running }: { lines: ConsoleLine[]; running: boolean }) {
  return (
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
      {running ? <p className="italic text-zinc-500">…running</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TypeScript: strip types with the real compiler, loaded on demand (same
// approach as the Code Lab studio — transpile only, no type checking).
// ---------------------------------------------------------------------------

async function transpileTs(code: string): Promise<string> {
  const ts = await import("typescript");
  return ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
}

// ---------------------------------------------------------------------------
// ESLint in the browser. ESLint v10 ships a universal entry
// ("eslint/universal", MIT) whose Linter is environment-agnostic; the import
// is dynamic and cached, and every caller falls back gracefully if it ever
// fails to load — the tools then run on acorn + the lib's own checks.
// ---------------------------------------------------------------------------

export interface LintMessageLike {
  ruleId: string | null;
  severity: 1 | 2;
  message: string;
  line: number;
  column: number;
  fatal?: boolean;
}

interface LinterLike {
  verify(code: string, config: unknown): LintMessageLike[];
  verifyAndFix(
    code: string,
    config: unknown,
  ): { fixed: boolean; output: string; messages: LintMessageLike[] };
}

let linterPromise: Promise<LinterLike | null> | null = null;
function loadLinter(): Promise<LinterLike | null> {
  if (!linterPromise) {
    linterPromise = import("eslint/universal")
      .then((mod) => new (mod as unknown as { Linter: new () => LinterLike }).Linter())
      .catch(() => null);
  }
  return linterPromise;
}

const EXAMINE_LINT_CONFIG = {
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
  rules: {
    "no-unused-vars": "warn",
    eqeqeq: "error",
    "no-empty": "warn",
    "no-console": "off", // console usage is censused separately as a smell
    "no-undef": "off", // browser/Node globals are unknowable here; acorn + the editor cover names
    "no-redeclare": "warn",
    "no-constant-condition": "warn",
    "no-unreachable": "warn",
    "no-dupe-keys": "error",
    "use-isnan": "warn",
    "no-self-compare": "warn",
  },
};

const FIX_LINT_CONFIG = {
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
  rules: {
    ...EXAMINE_LINT_CONFIG.rules,
    semi: ["error", "always"],
    "no-trailing-spaces": "error",
    "eol-last": ["error", "always"],
  },
};

// ---------------------------------------------------------------------------
// Sandboxed JS runner (iframe + postMessage console capture, the Code Lab
// pattern) — used by Fix My Code's "run the fix" check.
// ---------------------------------------------------------------------------

function buildRunSrcDoc(jsCode: string, tag: string): string {
  const prelude = [
    "var __fmt = function (v) {",
    '  if (typeof v === "string") return v;',
    "  if (v instanceof Error) return v.stack || v.message;",
    "  try { var s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }",
    "};",
    "var __send = function (level, args) {",
    '  parent.postMessage({ __debugtrio: "' + tag + '", level: level, text: args.map(__fmt).join(" ") }, "*");',
    "};",
    'console.log = function () { __send("log", Array.prototype.slice.call(arguments)); };',
    'console.info = function () { __send("log", Array.prototype.slice.call(arguments)); };',
    'console.warn = function () { __send("warn", Array.prototype.slice.call(arguments)); };',
    'console.error = function () { __send("error", Array.prototype.slice.call(arguments)); };',
    'window.addEventListener("error", function (e) { __send("error", [e.message || "Unknown error"]); });',
  ].join("\n");
  const safeCode = jsCode.replace(/<\/script>/gi, "<\\/script>");
  const body = [
    ";(async function () {",
    "  try {",
    safeCode,
    "  } catch (err) { console.error(err); }",
    '  parent.postMessage({ __debugtrio: "' + tag + '", level: "__done", text: "" }, "*");',
    "})();",
  ].join("\n");
  return (
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body><script>\n" +
    prelude +
    "\n" +
    body +
    "\n</script></body></html>"
  );
}

/** Shared message-listener plumbing for a sandboxed run iframe. */
function useSandboxRunner(tag: string) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [running, setRunning] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { __debugtrio?: string; level?: string; text?: string } | null;
      if (!data || data.__debugtrio !== tag) return;
      if (data.level === "__done") {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setRunning(false);
        return;
      }
      const level: ConsoleLevel =
        data.level === "warn" || data.level === "error" ? data.level : "log";
      setLines((prev) => [...prev, { level, text: data.text ?? "" }].slice(-500));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [tag]);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  function run(jsCode: string) {
    setLines([]);
    setRunning(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setLines((prev) => [
        ...prev,
        { level: "warn", text: "Still running after 10s — an infinite loop will spin until the next run replaces it." },
      ]);
      setRunning(false);
    }, 10000);
    const frame = iframeRef.current;
    if (frame) frame.srcdoc = buildRunSrcDoc(jsCode, tag);
  }

  return { iframeRef, lines, setLines, running, run };
}

function SandboxFrame({ iframeRef, title }: { iframeRef: React.RefObject<HTMLIFrameElement | null>; title: string }) {
  return (
    <iframe
      ref={iframeRef}
      title={title}
      sandbox="allow-scripts"
      aria-hidden="true"
      tabIndex={-1}
      className="hidden"
    />
  );
}

// ---------------------------------------------------------------------------
// Pyodide in a Blob-URL worker. This workstream's own worker (the shared
// public/pyodide-worker.js belongs to the Code Lab); the runtime itself
// downloads once from the jsDelivr CDN, exactly like the studio's Python.
// The worker is generic: callers pass a Python driver that reads globals
// and returns a JSON string, or use mode "run" for plain execution.
// ---------------------------------------------------------------------------

const PYODIDE_WORKER_SCRIPT = [
  "let pyodidePromise = null;",
  "let stdoutBuf = [];",
  "self.onmessage = async function (e) {",
  "  const msg = e.data;",
  "  try {",
  "    if (!pyodidePromise) {",
  '      importScripts("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js");',
  "      pyodidePromise = loadPyodide();",
  "    }",
  "    const pyodide = await pyodidePromise;",
  '    if (msg.mode === "run") {',
  "      stdoutBuf = [];",
  "      pyodide.setStdout({ batched: function (s) { stdoutBuf.push(s); } });",
  "      pyodide.setStderr({ batched: function (s) { stdoutBuf.push(s); } });",
  "      let error = null;",
  "      try { pyodide.runPython(msg.code); } catch (err) { error = String(err && err.message ? err.message : err); }",
  "      self.postMessage({ id: msg.id, ok: true, payload: { lines: stdoutBuf, error: error } });",
  "      return;",
  "    }",
  "    const globals = msg.globals || {};",
  "    const keys = Object.keys(globals);",
  "    for (let i = 0; i < keys.length; i++) pyodide.globals.set(keys[i], globals[keys[i]]);",
  "    const out = pyodide.runPython(msg.driver);",
  "    self.postMessage({ id: msg.id, ok: true, payload: { json: out } });",
  "  } catch (err) {",
  "    self.postMessage({ id: msg.id, ok: false, error: String(err && err.message ? err.message : err) });",
  "  }",
  "};",
].join("\n");

export interface PyRunPayload {
  lines: string[];
  error: string | null;
}

interface PyPending {
  resolve: (payload: { json?: string } & Partial<PyRunPayload>) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

function usePyodideWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(new Map<number, PyPending>());
  const idRef = useRef(0);
  const [pyState, setPyState] = useState<"idle" | "loading" | "ready">("idle");

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  function ensureWorker(): Worker {
    if (workerRef.current) return workerRef.current;
    const blob = new Blob([PYODIDE_WORKER_SCRIPT], { type: "text/javascript" });
    const worker = new Worker(URL.createObjectURL(blob));
    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { id: number; ok: boolean; payload?: { json?: string } & Partial<PyRunPayload>; error?: string }
        | null;
      if (!data) return;
      const pending = pendingRef.current.get(data.id);
      if (!pending) return;
      pendingRef.current.delete(data.id);
      clearTimeout(pending.timer);
      setPyState("ready");
      if (data.ok) pending.resolve(data.payload ?? {});
      else pending.reject(new Error(data.error ?? "Python worker failed"));
    };
    workerRef.current = worker;
    return worker;
  }

  function killWorker(reason: string) {
    workerRef.current?.terminate();
    workerRef.current = null;
    setPyState("idle");
    for (const pending of pendingRef.current.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error(reason));
    }
    pendingRef.current.clear();
  }

  function call(
    msg: { mode: "run"; code: string } | { mode: "driver"; driver: string; globals: Record<string, unknown> },
    timeoutMs = 60000,
  ): Promise<{ json?: string } & Partial<PyRunPayload>> {
    const worker = ensureWorker();
    setPyState((prev) => (prev === "ready" ? prev : "loading"));
    const id = ++idRef.current;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // A stuck Pyodide (infinite loop) cannot be interrupted — kill the
        // worker so the next call starts from a clean runtime.
        killWorker("Python timed out and the runtime was reset. Your next run starts fresh.");
        reject(new Error("Python timed out — the runtime was reset."));
      }, timeoutMs);
      pendingRef.current.set(id, { resolve, reject, timer });
      worker.postMessage({ id, ...msg });
    });
  }

  return { call, pyState };
}

// Python driver: syntax check (compile) + AST metrics via the ast module.
const PY_EXAMINE_DRIVER = `
import ast, json
_result = {"ok": True, "error": None, "functionCount": 0, "maxNesting": 0, "longestFunctionLines": 0}
try:
    compile(USER_CODE, "<input>", "exec")
    _tree = ast.parse(USER_CODE)
    _funcs = [n for n in ast.walk(_tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
    _result["functionCount"] = len(_funcs)
    _spans = [((n.end_lineno or n.lineno) - n.lineno + 1) for n in _funcs]
    _result["longestFunctionLines"] = max(_spans) if _spans else 0
    _CONTROL = (ast.If, ast.For, ast.While, ast.Try, ast.With, ast.AsyncFor, ast.AsyncWith)
    def _depth(node, d):
        best = d
        for child in ast.iter_child_nodes(node):
            nd = d + 1 if isinstance(child, _CONTROL) else d
            r = _depth(child, nd)
            if r > best:
                best = r
        return best
    _result["maxNesting"] = _depth(_tree, 0)
except SyntaxError as e:
    _result["ok"] = False
    _result["error"] = {"message": e.msg or str(e), "line": e.lineno, "col": e.offset}
except Exception as e:
    _result["ok"] = False
    _result["error"] = {"message": type(e).__name__ + ": " + str(e), "line": None, "col": None}
json.dumps(_result)
`;

// Python driver: run the Break My Code assault set against one function.
const PY_ATTACK_DRIVER = `
import json, math
_results = []
_ns = {}
_load_error = None
try:
    exec(USER_CODE, _ns)
except Exception as e:
    _load_error = type(e).__name__ + ": " + str(e)
_fn = _ns.get(FN_NAME)
_attacks = json.loads(ATTACKS_JSON)
def _tag(r):
    if r is None:
        return "None"
    if isinstance(r, bool):
        return "bool"
    if isinstance(r, float):
        if math.isnan(r):
            return "NaN"
        if math.isinf(r):
            return "Infinity" if r > 0 else "-Infinity"
    return type(r).__name__
if _load_error is not None:
    _results = [{"attackId": a["id"], "status": "threw", "detail": "Code failed to load: " + _load_error} for a in _attacks]
elif _fn is None:
    _results = [{"attackId": a["id"], "status": "threw", "detail": "NameError: name '" + FN_NAME + "' is not defined"} for a in _attacks]
else:
    for a in _attacks:
        try:
            _val = eval(a["expr"], _ns)
            _r = _fn(_val)
            _d = repr(_r)
            if len(_d) > 200:
                _d = _d[:200] + "…"
            _results.append({"attackId": a["id"], "status": "ok", "detail": _d, "resultTag": _tag(_r)})
        except Exception as e:
            _results.append({"attackId": a["id"], "status": "threw", "detail": type(e).__name__ + ": " + str(e)})
json.dumps(_results)
`;

const SEVERITY_CLASS: Record<Smell["severity"], string> = {
  high: "border-red-500/40 bg-red-500/10 text-red-300",
  medium: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  low: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
};

function SmellList({ smells }: { smells: Smell[] }) {
  if (smells.length === 0) {
    return <p className="text-sm text-zinc-400">The comb found no smells from its pattern list. Clean sweep.</p>;
  }
  return (
    <ul className="space-y-2">
      {smells.map((s) => (
        <li key={s.id} className="rounded-lg border border-line bg-pane px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={"rounded border px-1.5 py-0.5 font-display text-[11px] font-semibold uppercase tracking-wider " + SEVERITY_CLASS[s.severity]}>
              {s.severity}
            </span>
            <span className="font-display text-sm font-medium text-zinc-100">{s.label}</span>
            <span className="font-mono text-xs text-zinc-400">
              ×{s.count} — line{s.lines.length === 1 ? "" : "s"} {s.lines.join(", ")}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-zinc-400">{s.why}</p>
        </li>
      ))}
    </ul>
  );
}

function ErrorPatternCard({ analysis, source }: { analysis: ErrorAnalysis; source: string }) {
  return (
    <div className="rounded-lg border border-line bg-pane px-3 py-2.5">
      <p className="font-display text-sm font-medium text-zinc-100">
        {analysis.title}{" "}
        <span className="font-mono text-xs font-normal text-zinc-500">
          (matched from {source}
          {analysis.errorName ? ` · ${analysis.errorName}` : ""})
        </span>
      </p>
      <p className="mt-1 text-sm leading-relaxed text-zinc-400">{analysis.summary}</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Likely causes</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-zinc-300">
            {analysis.causes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Concrete fixes</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-zinc-300">
            {analysis.fixes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1) Code Examiner — FINE-TOOTH COMB
// ---------------------------------------------------------------------------

interface ExamineReport {
  syntaxOk: boolean;
  syntaxError?: string;
  functionCount: number;
  maxNestingDepth: number;
  longestFunctionLines: number;
  lineStats: LineStats;
  smells: Smell[];
  lint: LintMessageLike[] | null;
  lintNote?: string;
  tsNote: boolean;
  gradeScore: number;
  gradeLetter: string;
  gradeBlurb: string;
}

const EXAMINER_STARTERS: Record<DebugLanguage, string> = {
  javascript: `// Paste your own code, or comb through this specimen.
var total = 0;

function addPrices(items) {
  for (var i = 0; i < items.length; i++) {
    if (items[i].price == undefined) {
      continue;
    }
    total = total + items[i].price;
  }
  return total;
}

function loadUser(id) {
  try {
    return fetchUser(id);
  } catch (e) {}
}

// TODO: handle the empty-cart case before launch
console.log("debug total:", addPrices([{ price: 3 }, { price: 4 }]));
`,
  typescript: `// TypeScript is stripped to JavaScript before the comb runs.
interface Item {
  price?: number;
}

var total = 0;

function addPrices(items: Item[]): number {
  for (const item of items) {
    if (item.price == undefined) continue;
    total = total + item.price;
  }
  return total;
}

console.log(addPrices([{ price: 3 }, {}]));
`,
  python: `# Paste your own code, or comb through this specimen.
def average(numbers=[]):
    total = 0
    for n in numbers:
        total = total + n
    print("running total:", total)
    return total / len(numbers)

def load(path):
    try:
        return open(path).read()
    except:
        return None

# FIXME: average() blows up on an empty list
print(average([1, 2, 3]))
`,
};

export function CodeExaminer() {
  const [language, setLanguage] = useState<DebugLanguage>("javascript");
  const [code, setCode] = useState(EXAMINER_STARTERS.javascript);
  const [report, setReport] = useState<ExamineReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { call: callPy, pyState } = usePyodideWorker();

  function selectLanguage(next: DebugLanguage) {
    setLanguage(next);
    setCode(EXAMINER_STARTERS[next]);
    setReport(null);
    setError(null);
  }

  async function examine() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const lineStats = computeLineStats(code, language);
    const smells = detectSmells(code, language);

    try {
      if (language === "python") {
        const payload = await callPy({
          mode: "driver",
          driver: PY_EXAMINE_DRIVER,
          globals: { USER_CODE: code },
        });
        const parsed = JSON.parse(payload.json ?? "{}") as {
          ok: boolean;
          error: { message: string; line: number | null; col: number | null } | null;
          functionCount: number;
          maxNesting: number;
          longestFunctionLines: number;
        };
        const grade = gradeCode({
          syntaxOk: parsed.ok,
          lintErrors: 0,
          lintWarnings: 0,
          smells,
        });
        setReport({
          syntaxOk: parsed.ok,
          syntaxError: parsed.ok
            ? undefined
            : `SyntaxError: ${parsed.error?.message ?? "could not parse"}${
                parsed.error?.line ? ` (line ${parsed.error.line}${parsed.error.col ? `, column ${parsed.error.col}` : ""})` : ""
              }`,
          functionCount: parsed.functionCount,
          maxNestingDepth: parsed.maxNesting,
          longestFunctionLines: parsed.longestFunctionLines,
          lineStats,
          smells,
          lint: null,
          lintNote:
            "Python has no ESLint equivalent in this comb — the syntax verdict and AST metrics come from CPython itself (via Pyodide), and the smell census below is pattern-based.",
          tsNote: false,
          gradeScore: grade.score,
          gradeLetter: grade.letter,
          gradeBlurb: grade.blurb,
        });
      } else {
        let js = code;
        if (language === "typescript") {
          try {
            js = await transpileTs(code);
          } catch {
            setError("The TypeScript transpiler failed to load. Check your connection and try again.");
            return;
          }
        }
        let syntaxOk = true;
        let syntaxError: string | undefined;
        let metrics = { functionCount: 0, maxNestingDepth: 0, longestFunctionLines: 0 };
        try {
          const ast = acornParse(js, {
            ecmaVersion: "latest",
            sourceType: "module",
            locations: true,
          });
          metrics = analyzeJsAst(ast);
        } catch (err) {
          syntaxOk = false;
          const e = err as Error & { loc?: { line: number; column: number } };
          syntaxError = `SyntaxError: ${e.message}${e.loc ? ` (line ${e.loc.line}, column ${e.loc.column + 1})` : ""}`;
        }

        let lint: LintMessageLike[] | null = null;
        let lintNote: string | undefined;
        const linter = await loadLinter();
        if (linter) {
          try {
            lint = linter.verify(js, EXAMINE_LINT_CONFIG);
          } catch {
            lint = null;
            lintNote = "ESLint's Linter loaded but refused this input, so the report below rests on the acorn parse and the pattern census alone.";
          }
        } else {
          lintNote =
            "ESLint's browser Linter could not be loaded in this browser, so this report rests on the acorn parse and the pattern census alone — no lint rules were run.";
        }

        const grade = gradeCode({
          syntaxOk,
          lintErrors: lint?.filter((m) => m.severity === 2).length ?? 0,
          lintWarnings: lint?.filter((m) => m.severity === 1).length ?? 0,
          smells,
        });
        setReport({
          syntaxOk,
          syntaxError,
          functionCount: metrics.functionCount,
          maxNestingDepth: metrics.maxNestingDepth,
          longestFunctionLines: metrics.longestFunctionLines,
          lineStats,
          smells,
          lint,
          lintNote,
          tsNote: language === "typescript",
          gradeScore: grade.score,
          gradeLetter: grade.letter,
          gradeBlurb: grade.blurb,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The examination failed unexpectedly.");
    } finally {
      setBusy(false);
    }
  }

  const counts = report ? severityCounts(report.smells) : null;

  return (
    <div className="space-y-4">
      <LanguageTabs value={language} onChange={selectLanguage} languages={["javascript", "typescript", "python"]} />
      <EditorPane language={language} value={code} onChange={setCode} height="360px" />

      <div className="flex flex-wrap items-center gap-2">
        <ActionButton primary onClick={() => void examine()}>
          {busy ? "Combing…" : "Run the fine-tooth comb"}
        </ActionButton>
        {language === "python" && pyState === "loading" ? (
          <span className="text-xs text-zinc-500">
            Loading the Python runtime — a one-time download from the jsDelivr CDN. Your code never leaves this tab.
          </span>
        ) : null}
      </div>

      <ErrorBox message={error} />

      {report ? (
        <div className="space-y-4">
          <div
            role="status"
            className={
              "rounded-lg border px-3 py-2.5 " +
              (report.syntaxOk
                ? "border-lime-500/40 bg-lime-500/10 text-lime-200"
                : "border-red-500/40 bg-red-500/10 text-red-200")
            }
          >
            <p className="font-display text-sm font-semibold">
              {report.syntaxOk
                ? `Syntax: valid — it parses. Grade ${report.gradeLetter} (${report.gradeScore}/100).`
                : `Syntax: invalid — ${report.syntaxError ?? "parse failed"}`}
            </p>
            <p className="mt-0.5 text-sm opacity-90">{report.gradeBlurb}</p>
            {report.tsNote ? (
              <p className="mt-1 text-xs opacity-80">
                TypeScript note: types were stripped with the TypeScript compiler before parsing and linting, so
                positions in lint findings refer to the stripped JavaScript, which can differ from your source by a
                line here and there.
              </p>
            ) : null}
          </div>

          <StatGrid
            stats={[
              { label: "Total lines", value: String(report.lineStats.totalLines) },
              { label: "Code lines", value: String(report.lineStats.codeLines) },
              { label: "Comment lines", value: String(report.lineStats.commentLines) },
              { label: "Blank lines", value: String(report.lineStats.blankLines) },
              { label: "Functions", value: String(report.functionCount) },
              { label: "Max nesting depth", value: String(report.maxNestingDepth) },
              { label: "Longest function (lines)", value: String(report.longestFunctionLines) },
              {
                label: "Smells (high/med/low)",
                value: counts ? `${counts.high} / ${counts.medium} / ${counts.low}` : "0 / 0 / 0",
              },
            ]}
          />

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">
              Lint{report.lint ? ` — ESLint, ${report.lint.length} finding${report.lint.length === 1 ? "" : "s"}` : ""}
            </h3>
            {report.lintNote ? (
              <p className="mb-2 text-xs leading-relaxed text-zinc-500">{report.lintNote}</p>
            ) : null}
            {report.lint && report.lint.length > 0 ? (
              <ul className="space-y-1.5">
                {report.lint.map((m, i) => (
                  <li key={i} className="rounded-lg border border-line bg-pane px-3 py-2 font-mono text-xs text-zinc-300">
                    <span className={m.severity === 2 ? "text-red-300" : "text-amber-300"}>
                      {m.severity === 2 ? "error" : "warn"}
                    </span>{" "}
                    line {m.line}, col {m.column} — {m.message}
                    {m.ruleId ? <span className="text-zinc-500"> ({m.ruleId})</span> : null}
                  </li>
                ))}
              </ul>
            ) : report.lint ? (
              <p className="text-sm text-zinc-400">ESLint&apos;s curated rule set found nothing to flag.</p>
            ) : null}
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">Smell census</h3>
            <p className="mb-2 text-xs leading-relaxed text-zinc-500">
              Pattern-based checks — fast and honest, but a string or comment that merely looks like code can trip
              them. Treat a surprising hit as a pointer, not a verdict.
            </p>
            <SmellList smells={report.smells} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2) Fix My Code — DUCT TAPE
// ---------------------------------------------------------------------------

const FIXER_STARTERS: Record<DebugLanguage, string> = {
  javascript: `function greet(name) {
\tconst message = "Hello, " + name
\tconsole.log(message)
\treturn message
}

function add(a, b) {
\treturn a + b
}

console.log(greet("world"), add(2, 3))`,
  typescript: `function greet(name: string): string {
  const message = "Hello, " + name
  console.log(message)
  return message
}

console.log(greet("world"))`,
  python: `def greet(name):
    message = "Hello, " + name
    print(message)
    return message

print(greet("world"))`,
};

export function FixMyCode() {
  const [language, setLanguage] = useState<DebugLanguage>("javascript");
  const [code, setCode] = useState(FIXER_STARTERS.javascript);
  const [errorText, setErrorText] = useState("");
  const [indent, setIndent] = useState<IndentStyle>("spaces2");
  const [fixed, setFixed] = useState<string | null>(null);
  const [appliedNotes, setAppliedNotes] = useState<string[]>([]);
  const [fixing, setFixing] = useState(false);
  const [fixedReadOnly, setFixedReadOnly] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { iframeRef, lines, setLines, running, run } = useSandboxRunner("fixrun");
  const { call: callPy, pyState } = usePyodideWorker();
  const [pyRunning, setPyRunning] = useState(false);

  function selectLanguage(next: DebugLanguage) {
    setLanguage(next);
    setCode(FIXER_STARTERS[next]);
    setFixed(null);
    setAppliedNotes([]);
    setError(null);
  }

  async function fix() {
    if (fixing) return;
    setFixing(true);
    setError(null);
    try {
      const safe = applySafeFixes(code, language === "python" && indent === "spaces2" ? "spaces4" : indent);
      let output = safe.output;
      const notes = [...safe.applied];

      if (language === "typescript") {
        notes.push(
          "ESLint autofix skipped for TypeScript: its parser here is JavaScript-only, and stripping your types just to lint would rewrite the code you get back. The safe whitespace fixes above still applied.",
        );
      } else if (language === "javascript") {
        const linter = await loadLinter();
        if (linter) {
          try {
            const result = linter.verifyAndFix(output, FIX_LINT_CONFIG);
            if (result.fixed) notes.push("ESLint autofix applied (semicolons, trailing spaces, final newline)");
            else notes.push("ESLint ran its autofix pass — nothing further to fix");
            output = result.output;
          } catch {
            notes.push("ESLint's autofix refused this input (it may not parse) — only the safe built-in fixes were applied.");
          }
        } else {
          notes.push("ESLint's browser Linter could not be loaded, so only the safe built-in fixes were applied.");
        }
      } else {
        notes.push("Python gets the safe built-in fixes only — there is no ESLint for Python, and this tool does not fake one.");
      }

      if (output === code && notes.every((n) => !n.startsWith("ESLint autofix applied"))) {
        notes.push("Net result: your code is unchanged — it was already clean by these measures.");
      }
      setFixed(output);
      setAppliedNotes(notes);
    } finally {
      setFixing(false);
    }
  }

  async function runCode() {
    const target = fixed ?? code;
    setError(null);
    if (language === "python") {
      setPyRunning(true);
      setLines([{ level: "system", text: "Running the Python runtime…" }]);
      try {
        const payload = await callPy({ mode: "run", code: target });
        const out: ConsoleLine[] = (payload.lines ?? []).map((text) => ({ level: "log" as const, text }));
        if (payload.error) out.push({ level: "error", text: payload.error });
        if (out.length === 0) out.push({ level: "system", text: "(no output)" });
        setLines(out);
      } catch (err) {
        setError(err instanceof Error ? err.message : "The Python run failed.");
      } finally {
        setPyRunning(false);
      }
      return;
    }
    let js = target;
    if (language === "typescript") {
      try {
        js = await transpileTs(target);
      } catch {
        setError("The TypeScript transpiler failed to load. Check your connection and try again.");
        return;
      }
    }
    run(js);
  }

  const diff = fixed !== null ? lineDiff(code, fixed) : [];
  const diffShown = diff.slice(0, 400);
  const errorAnalysis = errorText.trim() ? analyzeError(errorText) : null;
  const codeAnalysisRaw = analyzeError(code);
  const codeAnalysis = codeAnalysisRaw.matchedPatternId ? codeAnalysisRaw : null;

  return (
    <div className="space-y-4">
      <LanguageTabs value={language} onChange={selectLanguage} languages={["javascript", "typescript", "python"]} />
      <EditorPane language={language} value={code} onChange={setCode} height="300px" />

      <Field label="Error message (optional — paste what it screamed at you)">
        <textarea
          value={errorText}
          onChange={(e) => setErrorText(e.target.value)}
          rows={3}
          placeholder="TypeError: Cannot read properties of undefined (reading 'map')…"
          className="w-full rounded-lg border border-line bg-field p-3 font-mono text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
        />
      </Field>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className={labelClass} htmlFor="duct-tape-indent">
            Indent style for safe fixes
          </label>
          <select
            id="duct-tape-indent"
            value={indent}
            onChange={(e) => setIndent(e.target.value as IndentStyle)}
            className={inputClass + " w-auto"}
          >
            <option value="spaces2">2 spaces</option>
            <option value="spaces4">4 spaces</option>
            <option value="tabs">Tabs</option>
          </select>
        </div>
        <ActionButton primary onClick={() => void fix()}>
          {fixing ? "Taping…" : "Apply duct tape (auto-fix)"}
        </ActionButton>
        <ActionButton onClick={() => void runCode()}>
          {running || pyRunning ? "Running…" : fixed !== null ? "Run the fixed code" : "Run my code"}
        </ActionButton>
        {language === "python" && pyState === "loading" ? (
          <span className="text-xs text-zinc-500">Loading the Python runtime (one-time jsDelivr download)…</span>
        ) : null}
      </div>

      <ErrorBox message={error} />
      <ConsolePane lines={lines} running={running || pyRunning} />
      <SandboxFrame iframeRef={iframeRef} title="Fix My Code sandbox runner" />

      {fixed !== null ? (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold text-zinc-100">Layer (a) — the repaired code</h3>
          {appliedNotes.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-400">
              {appliedNotes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : null}
          <div
            className="max-h-80 overflow-y-auto rounded-lg border border-line bg-black p-3 font-mono text-xs leading-relaxed"
            aria-label="Diff of original versus fixed code"
          >
            {diffShown.map((line, i) => (
              <p
                key={i}
                className={
                  "whitespace-pre-wrap break-words " +
                  (line.type === "added"
                    ? "bg-lime-500/10 text-lime-200"
                    : line.type === "removed"
                      ? "bg-red-500/10 text-red-200"
                      : "text-zinc-500")
                }
              >
                {line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  "}
                {line.text}
              </p>
            ))}
            {diff.length > diffShown.length ? (
              <p className="italic text-zinc-500">…diff truncated at 400 lines; the full fixed code is below.</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
              Fixed code {fixedReadOnly ? "(read-only)" : "(editable)"}
            </span>
            <button
              type="button"
              onClick={() => setFixedReadOnly((v) => !v)}
              className="rounded-md border border-line bg-pane2 px-3 py-1.5 font-display text-xs font-medium text-zinc-200 transition hover:bg-pane3"
            >
              {fixedReadOnly ? "Make editable" : "Make read-only"}
            </button>
            <CopyButton text={fixed} label="Copy fixed code" />
            <ActionButton
              onClick={() => {
                setCode(fixed);
                setFixed(null);
                setAppliedNotes([]);
              }}
            >
              Replace my code with the fix
            </ActionButton>
          </div>
          <EditorPane language={language} value={fixed} onChange={setFixed} height="260px" readOnly={fixedReadOnly} />
          <p className="text-xs leading-relaxed text-zinc-500">
            Nothing above touched your original until you say so: the fix lives in its own pane, and only the
            explicit “Replace my code with the fix” button swaps it in.
          </p>
        </div>
      ) : null}

      <div className="space-y-3">
        <h3 className="font-display text-sm font-semibold text-zinc-100">Layer (b) — what the error actually means</h3>
        {errorAnalysis ? (
          <ErrorPatternCard analysis={errorAnalysis} source="your pasted error" />
        ) : (
          <p className="text-sm text-zinc-400">
            Paste an error message above and the PANIC BUTTON pattern library will explain it here — what it means,
            likely causes, concrete fixes.
          </p>
        )}
        {codeAnalysis && codeAnalysis.matchedPatternId !== errorAnalysis?.matchedPatternId ? (
          <ErrorPatternCard analysis={codeAnalysis} source="a pattern spotted in your code" />
        ) : null}
        <p className="text-sm text-zinc-400">
          This layer is the same library that powers the standalone{" "}
          <Link href="/tools/error-decoder" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-200">
            Error Decoder
          </Link>{" "}
          — paste a full stack trace there for the frame-by-frame treatment.
        </p>
      </div>

      <div className="space-y-2 rounded-lg border border-dashed border-line bg-pane px-3 py-3">
        <h3 className="font-display text-sm font-semibold text-zinc-100">Layer (c) — Muse Code (AI repair pass)</h3>
        <p className="text-sm leading-relaxed text-zinc-400">
          Status: <span className="text-zinc-200">unavailable, honestly.</span> A code model good enough to trust
          with repairs is gigabytes of weights — too large to ship to a browser tab — and lousuper.dev&apos;s house
          rule is no hosted AI, so your code is never uploaded to someone else&apos;s model either. This layer does
          not exist yet, and nothing here pretends otherwise. Layers (a) and (b) above are real and fully working.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3) Break My Code — WRECKING BALL
// ---------------------------------------------------------------------------

function buildAttackSrcDoc(userCode: string, fnName: string, attacks: { id: string; expr: string }[]): string {
  const prelude = [
    "var __tag = function (v) {",
    '  if (v === undefined) return "undefined";',
    '  if (v === null) return "null";',
    '  if (typeof v === "number") {',
    '    if (Number.isNaN(v)) return "NaN";',
    '    if (v === Infinity) return "Infinity";',
    '    if (v === -Infinity) return "-Infinity";',
    '    return "number";',
    "  }",
    '  if (typeof v === "bigint") return "bigint";',
    '  if (Array.isArray(v)) return "array";',
    "  return typeof v;",
    "};",
    "var __ser = function (v) {",
    '  if (v === undefined) return "undefined";',
    '  if (typeof v === "number" && !Number.isFinite(v)) return String(v);',
    '  if (typeof v === "bigint") return v.toString() + "n";',
    '  if (typeof v === "function") return "[function]";',
    "  var seen = [];",
    "  try {",
    "    var s = JSON.stringify(v, function (k, val) {",
    '      if (typeof val === "number" && !Number.isFinite(val)) return String(val);',
    '      if (typeof val === "bigint") return val.toString() + "n";',
    '      if (val === undefined) return "undefined";',
    '      if (typeof val === "object" && val !== null) {',
    '        if (seen.indexOf(val) !== -1) return "[circular]";',
    "        seen.push(val);",
    "      }",
    "      return val;",
    "    });",
    "    if (s === undefined) return String(v);",
    '    return s.length > 200 ? s.slice(0, 200) + "…" : s;',
    "  } catch (e) { return String(v); }",
    "};",
    "var __attacks = " + JSON.stringify(attacks) + ";",
  ].join("\n");
  const safeCode = userCode.replace(/<\/script>/gi, "<\\/script>");
  const driver = [
    ";(async function () {",
    "  var __results = [];",
    "  var __fn = (typeof " + fnName + ' !== "undefined") ? ' + fnName + " : undefined;",
    "  for (var i = 0; i < __attacks.length; i++) {",
    "    var a = __attacks[i];",
    '    if (typeof __fn !== "function") {',
    '      __results.push({ attackId: a.id, status: "threw", detail: "ReferenceError: ' +
      fnName +
      ' is not defined (or is not a function)" });',
    "      continue;",
    "    }",
    "    try {",
    '      var input = eval("(" + a.expr + ")");',
    "      var r = __fn(input);",
    '      if (r && typeof r.then === "function") {',
    "        r = await Promise.race([r, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('__attack_timeout')); }, 1500); })]);",
    "      }",
    '      __results.push({ attackId: a.id, status: "ok", detail: __ser(r), resultTag: __tag(r) });',
    "    } catch (e) {",
    '      if (e && e.message === "__attack_timeout") {',
    '        __results.push({ attackId: a.id, status: "timeout", detail: "Promise did not settle within 1500 ms" });',
    "      } else {",
    '        __results.push({ attackId: a.id, status: "threw", detail: ((e && e.name) ? e.name + ": " : "") + ((e && e.message) || String(e)) });',
    "      }",
    "    }",
    "  }",
    '  parent.postMessage({ __debugtrio: "attack-results", results: __results }, "*");',
    "})();",
  ].join("\n");
  return (
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body><script>\n" +
    prelude +
    "\n" +
    safeCode +
    "\n" +
    driver +
    "\n</script></body></html>"
  );
}

const BREAKER_STARTERS: Record<"javascript" | "python", string> = {
  javascript: `// The wrecking ball swings at ONE function. This one looks innocent…
function double(x) {
  return x * 2;
}
`,
  python: `# The wrecking ball swings at ONE function. This one looks innocent…
def double(x):
    return x * 2
`,
};

const FN_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function BreakMyCode() {
  const [language, setLanguage] = useState<"javascript" | "python">("javascript");
  const [code, setCode] = useState(BREAKER_STARTERS.javascript);
  const [fnName, setFnName] = useState("double");
  const [results, setResults] = useState<AttackResult[] | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAttacksRef = useRef<{ id: string; expr: string }[]>([]);
  const { call: callPy, pyState } = usePyodideWorker();

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { __debugtrio?: string; results?: AttackResult[] } | null;
      if (!data || data.__debugtrio !== "attack-results" || !Array.isArray(data.results)) return;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setResults(data.results);
      setRunning(false);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  function selectLanguage(next: "javascript" | "python") {
    setLanguage(next);
    setCode(BREAKER_STARTERS[next]);
    setResults(null);
    setError(null);
  }

  async function swing() {
    if (running) return;
    setError(null);
    setResults(null);
    const name = fnName.trim();
    if (!FN_NAME_RE.test(name)) {
      setError("The function name must be a plain identifier (letters, digits, underscores — e.g. double, parse_age).");
      return;
    }
    setRunning(true);

    if (language === "python") {
      const attacks = ATTACK_INPUTS.filter((a) => a.pyExpr).map((a) => ({ id: a.id, expr: a.pyExpr as string }));
      try {
        const payload = await callPy(
          {
            mode: "driver",
            driver: PY_ATTACK_DRIVER,
            globals: {
              USER_CODE: code,
              FN_NAME: name,
              ATTACKS_JSON: JSON.stringify(attacks),
            },
          },
          90000,
        );
        const parsed = JSON.parse(payload.json ?? "[]") as AttackResult[];
        setResults(parsed);
      } catch (err) {
        setError(err instanceof Error ? err.message : "The Python assault failed.");
      } finally {
        setRunning(false);
      }
      return;
    }

    const attacks = ATTACK_INPUTS.filter((a) => a.jsExpr).map((a) => ({ id: a.id, expr: a.jsExpr as string }));
    pendingAttacksRef.current = attacks;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      // The harness never reported back (a synchronous infinite loop in the
      // function will do that) — score every attack as a timeout.
      setResults(
        pendingAttacksRef.current.map((a) => ({
          attackId: a.id,
          status: "timeout" as const,
          detail: "The sandbox never answered — a synchronous infinite loop in the function is the usual cause.",
        })),
      );
      setRunning(false);
      const frame = iframeRef.current;
      if (frame) frame.srcdoc = "<!DOCTYPE html><html><body></body></html>";
    }, 45000);
    const frame = iframeRef.current;
    if (frame) frame.srcdoc = buildAttackSrcDoc(code, name, attacks);
  }

  const labelFor = (id: string) => ATTACK_INPUTS.find((a) => a.id === id)?.label ?? id;
  const total = results?.length ?? 0;
  const survived = results?.filter((r) => r.status === "ok").length ?? 0;
  const failures = results?.filter((r) => r.status !== "ok") ?? [];
  const suspicious = results?.filter((r) => r.status === "ok" && isSuspicious(r.resultTag)) ?? [];
  const cleanPasses = results?.filter((r) => r.status === "ok" && !isSuspicious(r.resultTag)) ?? [];

  return (
    <div className="space-y-4">
      <LanguageTabs
        value={language}
        onChange={(l) => selectLanguage(l === "python" ? "python" : "javascript")}
        languages={["javascript", "python"]}
      />
      <EditorPane language={language} value={code} onChange={setCode} height="260px" />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-64 max-w-full">
          <Field label="Function to attack">
            <input
              value={fnName}
              onChange={(e) => setFnName(e.target.value)}
              placeholder="double"
              className={inputClass}
            />
          </Field>
        </div>
        <ActionButton primary onClick={() => void swing()}>
          {running ? "Swinging…" : "Swing the wrecking ball"}
        </ActionButton>
        {language === "python" && pyState === "loading" ? (
          <span className="text-xs text-zinc-500">Loading the Python runtime (one-time jsDelivr download)…</span>
        ) : null}
      </div>
      <p className="text-sm leading-relaxed text-zinc-400">
        The ball throws a fixed set of {ATTACK_INPUTS.length} hostile inputs at your function — zeros, nulls, NaNs,
        giant numbers, empty everything, a 10,000-character string, an emoji flood. That cap of{" "}
        {ATTACK_INPUTS.length} is deliberate: enough to find the soft spots without turning your tab into a bonfire.
        Promises get 1500&nbsp;ms per call before they count as a timeout.
      </p>

      <ErrorBox message={error} />
      <SandboxFrame iframeRef={iframeRef} title="Break My Code sandbox runner" />

      {results ? (
        <div className="space-y-4">
          <div
            role="status"
            className={
              "rounded-lg border px-3 py-2.5 " +
              (failures.length === 0 && suspicious.length === 0
                ? "border-lime-500/40 bg-lime-500/10 text-lime-200"
                : "border-amber-500/40 bg-amber-500/10 text-amber-200")
            }
          >
            <p className="font-display text-base font-semibold">
              Survived {survived} of {total} attacks
              {suspicious.length > 0 ? ` — but ${suspicious.length} of those "survivals" look suspicious` : ""}
              {failures.length > 0 ? ` · ${failures.length} failure${failures.length === 1 ? "" : "s"}` : ""}
            </p>
          </div>

          {failures.length > 0 ? (
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">Where it broke</h3>
              <ul className="space-y-2">
                {failures.map((r) => {
                  const analysis = analyzeError(r.detail);
                  return (
                    <li key={r.attackId} className="rounded-lg border border-red-500/30 bg-pane px-3 py-2.5">
                      <p className="font-mono text-xs text-zinc-300">
                        <span className="text-red-300">{r.status === "timeout" ? "TIMEOUT" : "THREW"}</span> — input:{" "}
                        {labelFor(r.attackId)}
                      </p>
                      <p className="mt-1 break-words font-mono text-xs text-red-200">{r.detail}</p>
                      {analysis.matchedPatternId ? (
                        <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                          <span className="text-zinc-200">{analysis.title}.</span> {analysis.summary}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {suspicious.length > 0 ? (
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">Survived, but suspicious</h3>
              <ul className="space-y-2">
                {suspicious.map((r) => (
                  <li key={r.attackId} className="rounded-lg border border-amber-500/30 bg-pane px-3 py-2.5">
                    <p className="font-mono text-xs text-zinc-300">
                      <span className="text-amber-300">SUSPICIOUS</span> — input: {labelFor(r.attackId)} → returned{" "}
                      <span className="text-amber-200">{r.resultTag}</span>
                    </p>
                    <p className="mt-1 break-words font-mono text-xs text-zinc-400">{r.detail}</p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                      It did not crash — it quietly handed back {r.resultTag}. Silent nonsense like this is often
                      worse than an honest exception, because it flows downstream and poisons later math.
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {cleanPasses.length > 0 ? (
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">Clean passes</h3>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {cleanPasses.map((r) => (
                  <li key={r.attackId} className="rounded-lg border border-line bg-pane px-3 py-2 font-mono text-xs text-zinc-400">
                    <span className="text-lime-300">OK</span> — {labelFor(r.attackId)} →{" "}
                    <span className="break-words text-zinc-300">{r.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
