"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Editor, { loader, type Monaco } from "@monaco-editor/react";
import Link from "next/link";
import { zipSync, unzipSync, strToU8 } from "fflate";
import { ActionButton, ErrorBox, inputClass } from "@/components/ui";
import { SaveAnywherePanel } from "@/components/SaveAnywhere";
import {
  LANGUAGE_LABELS,
  STARTERS,
  outputMatches,
  startersFor,
  type CodeLanguage,
  type Starter,
} from "@/lib/tools/codelab";
import {
  deleteProject as dbDeleteProject,
  fileName,
  isValidPath,
  languageForPath,
  loadProjectsOrSeed,
  normalizePath,
  saveProject as dbSaveProject,
  starterFilePath,
  type Project,
} from "@/lib/tools/ide";

// Monaco's runtime assets are self-hosted (copied to public/monaco/vs by the
// build setup) so the editor never phones home to a CDN.
if (typeof window !== "undefined") {
  loader.config({ paths: { vs: typeof window !== "undefined" ? `${window.location.origin}/monaco/vs` : "/monaco/vs" } });
}

const PROGRESS_KEY = "lousuper:code-lab-progress";
const LANGUAGES: CodeLanguage[] = ["javascript", "typescript", "python"];
const SCI_PACKAGES = ["numpy", "pandas", "matplotlib"] as const;
const MAX_IMPORT_BYTES = 5_000_000;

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

/** Build the sandboxed runner document for JS/TS: console.* is forwarded to the parent via postMessage. */
function buildRunnerSrcDoc(jsCode: string): string {
  const prelude = [
    "var __fmt = function (v) {",
    '  if (typeof v === "string") return v;',
    "  if (v instanceof Error) return v.stack || v.message;",
    "  try { var s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }",
    "};",
    "var __send = function (level, args) {",
    '  parent.postMessage({ __codelab: true, level: level, text: args.map(__fmt).join(" ") }, "*");',
    "};",
    'console.log = function () { __send("log", Array.prototype.slice.call(arguments)); };',
    'console.info = function () { __send("info", Array.prototype.slice.call(arguments)); };',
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
    '  parent.postMessage({ __codelab: true, level: "__done", text: "" }, "*");',
    "})();",
  ].join("\n");
  return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body><script>\n" + prelude + "\n" + body + "\n</script></body></html>";
}

/** "Neon Arcade" Monaco theme — defined before the first editor mounts. */
function defineNeonTheme(monaco: Monaco) {
  monaco.editor.defineTheme("neon-arcade", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "7a76b8", fontStyle: "italic" },
      { token: "keyword", foreground: "ff2ea6" },
      { token: "string", foreground: "fde047" },
      { token: "number", foreground: "fb923c" },
      { token: "type", foreground: "22d3ee" },
      { token: "identifier", foreground: "e4e4f5" },
      { token: "function", foreground: "a5b4fc" },
      { token: "delimiter", foreground: "a5a3c9" },
    ],
    colors: {
      "editor.background": "#0d0a26",
      "editor.foreground": "#e4e4f5",
      "editor.lineHighlightBackground": "#1a1440",
      "editorCursor.foreground": "#22d3ee",
      "editorLineNumber.foreground": "#55518a",
      "editorLineNumber.activeForeground": "#22d3ee",
      "editor.selectionBackground": "#3b2d7a",
      "editorIndentGuide.background1": "#241d55",
      "editorWidget.background": "#141033",
      "editorWidget.border": "#3b2d7a",
      "minimap.background": "#0d0a26",
    },
  });
}

// ------------------------------------------------------------- file tree

interface TreeNode {
  name: string;
  path: string;
  folder: boolean;
  children: TreeNode[];
}

function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const path of [...paths].sort()) {
    const parts = path.split("/");
    let level = root;
    let prefix = "";
    for (let i = 0; i < parts.length; i++) {
      prefix = prefix ? `${prefix}/${parts[i]}` : parts[i];
      const isFolder = i < parts.length - 1;
      let node = level.find((n) => n.path === prefix);
      if (!node) {
        node = { name: parts[i], path: prefix, folder: isFolder, children: [] };
        level.push(node);
      }
      level = node.children;
    }
  }
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (a.folder === b.folder ? a.name.localeCompare(b.name) : a.folder ? -1 : 1));
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(root);
  return root;
}

type RunKind = "js" | "ts" | "py" | null;

function runKindForPath(path: string): RunKind {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (["js", "jsx", "mjs", "cjs"].includes(ext)) return "js";
  if (["ts", "tsx"].includes(ext)) return "ts";
  if (ext === "py") return "py";
  return null;
}

type TreeEdit =
  | { kind: "new-file"; value: string }
  | { kind: "new-folder"; value: string }
  | { kind: "rename"; target: string; value: string }
  | { kind: "delete"; target: string; folder: boolean }
  | null;

const DUCK_UNAVAILABLE =
  "Muse Code's on-device engine isn't switched on yet — the open model it would run is too large to ship with the site, and lousuper.dev doesn't send your code to anyone else's AI. When a small enough open model lands, this panel wakes up.";
const DUCK_NOTE =
  "When it ships, a small on-device model will help with explanations, common fixes, and short snippets — it is not a senior engineer.";

export function CodeLabStudio() {
  // ---- project state
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [contents, setContents] = useState<Record<string, string>>({});
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activePath, setActivePath] = useState("");
  const [dirtyPaths, setDirtyPaths] = useState<string[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [treeEdit, setTreeEdit] = useState<TreeEdit>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [renamingProject, setRenamingProject] = useState<string | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);

  // ---- editor settings
  const [theme, setTheme] = useState<"neon-arcade" | "vs-dark" | "vs">("neon-arcade");
  const [fontSize, setFontSize] = useState(14);
  const [minimap, setMinimap] = useState(false);
  const [wordWrap, setWordWrap] = useState(false);

  // ---- console / running
  const [lines, setLines] = useState<ConsoleLine[]>([
    { level: "system", text: "Open a file, edit, and hit Run. Output lands here." },
  ]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pyState, setPyState] = useState<"idle" | "loading" | "ready">("idle");
  const [loadedPkgs, setLoadedPkgs] = useState<string[]>([]);
  const [loadingPkgs, setLoadingPkgs] = useState<string[]>([]);
  const [cmd, setCmd] = useState("");
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);

  // ---- starters
  const [language, setLanguage] = useState<CodeLanguage>("javascript");
  const [completed, setCompleted] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  });

  // ---- Muse Code (RUBBER DUCK) panel
  const [duckOpen, setDuckOpen] = useState(false);
  const [duckMessage, setDuckMessage] = useState<string | null>(null);
  const [duckPrompt, setDuckPrompt] = useState("");

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);
  const linesRef = useRef<ConsoleLine[]>(lines);
  const contentsRef = useRef<Record<string, string>>(contents);
  const projectIdRef = useRef(projectId);
  const projectsRef = useRef<Project[]>(projects);
  const savedContentsRef = useRef<Record<string, string>>({});
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runPathRef = useRef("");
  const runStartRef = useRef(0);
  const pendingPyRunRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cmdHistoryIdxRef = useRef(-1);
  const workerHandlerRef = useRef<(event: MessageEvent) => void>(() => {});

  const activeProject = projects.find((p) => p.id === projectId) ?? null;
  const paths = useMemo(() => Object.keys(contents), [contents]);
  const tree = useMemo(() => buildTree(paths), [paths]);
  const languageStarters = useMemo(() => startersFor(language), [language]);
  const runKind = runKindForPath(activePath);
  const activeStarter: Starter | undefined = useMemo(
    () => STARTERS.find((s) => starterFilePath(s) === activePath),
    [activePath],
  );
  const lastErrorLine = useMemo(() => [...lines].reverse().find((l) => l.level === "error")?.text, [lines]);

  useEffect(() => {
    contentsRef.current = contents;
  }, [contents]);
  useEffect(() => {
    projectIdRef.current = projectId;
  }, [projectId]);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  // ---------------------------------------------------------- persistence

  function persistNow() {
    const pid = projectIdRef.current;
    if (!pid) return;
    const current = projectsRef.current.find((p) => p.id === pid);
    if (!current) return;
    const files = Object.keys(contentsRef.current)
      .sort()
      .map((path) => ({ path, content: contentsRef.current[path] }));
    const updated: Project = { ...current, files, updatedAt: Date.now() };
    void dbSaveProject(updated);
    savedContentsRef.current = { ...contentsRef.current };
    setProjects((prev) => prev.map((p) => (p.id === pid ? updated : p)));
    setDirtyPaths([]);
    setSavedAt(updated.updatedAt);
  }

  function loadProjectIntoState(project: Project) {
    const map: Record<string, string> = {};
    for (const f of project.files) map[f.path] = f.content;
    savedContentsRef.current = { ...map };
    setContents(map);
    const first = project.files.find((f) => f.path === "README.md")?.path ?? project.files[0]?.path ?? "";
    setOpenTabs(first ? [first] : []);
    setActivePath(first);
    setDirtyPaths([]);
    setSavedAt(project.updatedAt || null);
    setTreeEdit(null);
    setConfirmDeleteProject(false);
    setRenamingProject(null);
  }

  // First load: projects from IndexedDB (seeded on a first visit).
  useEffect(() => {
    let cancelled = false;
    void loadProjectsOrSeed().then((list) => {
      if (cancelled || list.length === 0) return;
      setProjects(list);
      setProjectId(list[0].id);
      projectIdRef.current = list[0].id;
      loadProjectIntoState(list[0]);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced autosave (~800ms after the last edit) + dirty tracking.
  useEffect(() => {
    if (!ready) return;
    const dirty = Object.keys(contents).filter((p) => contents[p] !== savedContentsRef.current[p]);
    setDirtyPaths(dirty);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(persistNow, 800);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contents, ready]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  function switchProject(id: string) {
    if (id === projectIdRef.current) return;
    persistNow();
    const next = projectsRef.current.find((p) => p.id === id);
    if (!next) return;
    setProjectId(id);
    projectIdRef.current = id;
    loadProjectIntoState(next);
  }

  function createProject() {
    persistNow();
    const project: Project = {
      id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: `Untitled Project ${projectsRef.current.length + 1}`,
      files: [{ path: "main.js", content: 'console.log("Hello from your new project!");\n' }],
      updatedAt: Date.now(),
    };
    void dbSaveProject(project);
    setProjects((prev) => [project, ...prev]);
    setProjectId(project.id);
    projectIdRef.current = project.id;
    loadProjectIntoState(project);
  }

  function renameProject(name: string) {
    const trimmed = name.trim();
    setRenamingProject(null);
    if (!trimmed || !activeProject || trimmed === activeProject.name) return;
    const updated = { ...activeProject, name: trimmed, updatedAt: Date.now() };
    void dbSaveProject({ ...updated, files: Object.keys(contentsRef.current).sort().map((path) => ({ path, content: contentsRef.current[path] })) });
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? { ...p, name: trimmed } : p)));
  }

  function duplicateProject() {
    if (!activeProject) return;
    persistNow();
    const source = projectsRef.current.find((p) => p.id === projectIdRef.current);
    if (!source) return;
    const copy: Project = {
      ...source,
      id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: `${source.name} copy`,
      files: source.files.map((f) => ({ ...f })),
      updatedAt: Date.now(),
    };
    void dbSaveProject(copy);
    setProjects((prev) => [copy, ...prev]);
    setProjectId(copy.id);
    projectIdRef.current = copy.id;
    loadProjectIntoState(copy);
  }

  function removeProject() {
    const pid = projectIdRef.current;
    setConfirmDeleteProject(false);
    if (!pid) return;
    void dbDeleteProject(pid);
    const remaining = projectsRef.current.filter((p) => p.id !== pid);
    if (remaining.length === 0) {
      const fresh: Project = {
        id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name: "Untitled Project",
        files: [{ path: "main.js", content: 'console.log("Hello!");\n' }],
        updatedAt: Date.now(),
      };
      void dbSaveProject(fresh);
      setProjects([fresh]);
      setProjectId(fresh.id);
      projectIdRef.current = fresh.id;
      loadProjectIntoState(fresh);
      return;
    }
    setProjects(remaining);
    setProjectId(remaining[0].id);
    projectIdRef.current = remaining[0].id;
    loadProjectIntoState(remaining[0]);
  }

  // ------------------------------------------------------------ file ops

  function openFile(path: string) {
    setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
    setActivePath(path);
  }

  function closeTab(path: string) {
    setOpenTabs((prev) => {
      const next = prev.filter((p) => p !== path);
      if (activePath === path) {
        const idx = prev.indexOf(path);
        setActivePath(next[Math.min(idx, next.length - 1)] ?? "");
      }
      return next;
    });
  }

  function updateContent(path: string, value: string) {
    setContents((prev) => (prev[path] === value ? prev : { ...prev, [path]: value }));
  }

  function commitNewFile(raw: string) {
    const path = normalizePath(raw);
    setTreeEdit(null);
    if (!isValidPath(path)) {
      setError(`"${raw}" is not a usable file path.`);
      return;
    }
    if (path in contentsRef.current) {
      openFile(path);
      return;
    }
    setError(null);
    setContents((prev) => ({ ...prev, [path]: "" }));
    openFile(path);
  }

  function commitRename(target: string, raw: string, folder: boolean) {
    const next = normalizePath(raw);
    setTreeEdit(null);
    if (!isValidPath(next) || next === target) return;
    const affected = Object.keys(contentsRef.current).filter(
      (p) => p === target || (folder && p.startsWith(`${target}/`)),
    );
    const remap = (p: string) => (p === target ? next : `${next}${p.slice(target.length)}`);
    if (affected.some((p) => { const np = remap(p); return np !== p && np in contentsRef.current; })) {
      setError("That name is already taken by another file.");
      return;
    }
    setError(null);
    setContents((prev) => {
      const out: Record<string, string> = {};
      for (const [p, c] of Object.entries(prev)) out[affected.includes(p) ? remap(p) : p] = c;
      return out;
    });
    setOpenTabs((prev) => prev.map((p) => (affected.includes(p) ? remap(p) : p)));
    if (affected.includes(activePath)) setActivePath(remap(activePath));
  }

  function commitDelete(target: string, folder: boolean) {
    setTreeEdit(null);
    const affected = Object.keys(contentsRef.current).filter(
      (p) => p === target || (folder && p.startsWith(`${target}/`)),
    );
    setContents((prev) => {
      const out = { ...prev };
      for (const p of affected) delete out[p];
      return out;
    });
    setOpenTabs((prev) => prev.filter((p) => !affected.includes(p)));
    if (affected.includes(activePath)) {
      const remaining = Object.keys(contentsRef.current).filter((p) => !affected.includes(p));
      setActivePath(remaining[0] ?? "");
      if (remaining[0]) setOpenTabs((prev) => (prev.includes(remaining[0]) ? prev : [remaining[0]]));
    }
  }

  function openStarter(starter: Starter) {
    const path = starterFilePath(starter);
    if (!(path in contentsRef.current)) {
      setContents((prev) => ({ ...prev, [path]: starter.code }));
    }
    openFile(path);
    setNotice(null);
    setError(null);
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function exportZip() {
    if (!activeProject) return;
    const data: Record<string, Uint8Array> = {};
    for (const [path, content] of Object.entries(contentsRef.current)) data[path] = strToU8(content);
    const zipped = zipSync(data);
    downloadBlob(new Blob([zipped as unknown as BlobPart], { type: "application/zip" }), `${activeProject.name}.zip`);
  }

  function downloadCurrentFile() {
    if (!activePath) return;
    downloadBlob(new Blob([contentsRef.current[activePath] ?? ""], { type: "text/plain" }), fileName(activePath));
  }

  async function importZip(file: File) {
    if (file.size > MAX_IMPORT_BYTES) {
      setError("That .zip is over the ~5 MB import limit.");
      return;
    }
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
    } catch {
      setError("That file is not a readable .zip.");
      return;
    }
    const files: Project["files"] = [];
    let total = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    for (const [rawPath, data] of Object.entries(entries)) {
      if (rawPath.endsWith("/")) continue;
      const path = normalizePath(rawPath);
      if (!isValidPath(path)) continue;
      total += data.length;
      if (total > MAX_IMPORT_BYTES) {
        setError("That .zip unpacks to more than ~5 MB of text — too big to import.");
        return;
      }
      try {
        files.push({ path, content: decoder.decode(data) });
      } catch {
        // Binary file — imports are text-only, so it is skipped.
      }
    }
    if (files.length === 0) {
      setError("No text files were found in that .zip.");
      return;
    }
    persistNow();
    const project: Project = {
      id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name.replace(/\.zip$/i, "") || "Imported Project",
      files: files.sort((a, b) => a.path.localeCompare(b.path)),
      updatedAt: Date.now(),
    };
    void dbSaveProject(project);
    setProjects((prev) => [project, ...prev]);
    setProjectId(project.id);
    projectIdRef.current = project.id;
    loadProjectIntoState(project);
    setError(null);
    setNotice(`Imported "${project.name}" with ${files.length} file${files.length === 1 ? "" : "s"}.`);
  }

  // ------------------------------------------------------ console plumbing

  function appendLines(next: ConsoleLine[]) {
    const merged = [...linesRef.current, ...next].slice(-500);
    linesRef.current = merged;
    setLines(merged);
  }

  function evaluateCompletion() {
    const starter = STARTERS.find((s) => starterFilePath(s) === runPathRef.current);
    if (!starter) return;
    const output = linesRef.current
      .slice(runStartRef.current)
      .map((l) => l.text)
      .join("\n");
    if (outputMatches(output, starter.check)) {
      setCompleted((prev) => {
        if (prev.includes(starter.id)) return prev;
        const nextIds = [...prev, starter.id];
        try {
          localStorage.setItem(PROGRESS_KEY, JSON.stringify(nextIds));
        } catch {
          // ignore — completion still shows for this session
        }
        return nextIds;
      });
      setNotice(`Challenge complete — the output contains "${starter.check ?? ""}". Nice work.`);
    }
  }

  function finishRun() {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setRunning(false);
    evaluateCompletion();
  }

  // Sandboxed-iframe console relay for JavaScript / TypeScript runs.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { __codelab?: boolean; level?: string; text?: string } | null;
      if (!data || data.__codelab !== true) return;
      if (data.level === "__done") {
        finishRun();
        return;
      }
      const level: LineLevel =
        data.level === "warn" || data.level === "error" || data.level === "info" ? data.level : "log";
      appendLines([{ level, text: data.text ?? "" }]);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function armRunTimeout() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      appendLines([
        { level: "warn", text: "Still running after 10s — an infinite loop will spin until you reset the sandbox." },
      ]);
    }, 10000);
  }

  async function runJsCode(rawCode: string, path: string, clearFirst: boolean) {
    let js = rawCode;
    if (runKindForPath(path) === "ts") {
      try {
        // Lazy: the TypeScript compiler is heavy, so it only loads when a
        // TS run actually happens. It transpiles (types stripped, no type
        // checking) and the result runs as plain JavaScript in the sandbox.
        const ts = await import("typescript");
        js = ts.transpileModule(rawCode, {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2020,
            jsx: path.endsWith(".tsx") ? ts.JsxEmit.ReactJSX : undefined,
          },
        }).outputText;
      } catch {
        setError("The TypeScript transpiler failed to load. Check your connection and try again.");
        return;
      }
    }
    if (clearFirst) {
      linesRef.current = [];
      setLines([]);
    }
    runStartRef.current = linesRef.current.length;
    setError(null);
    setNotice(null);
    setRunning(true);
    armRunTimeout();
    const frame = iframeRef.current;
    if (frame) frame.srcdoc = buildRunnerSrcDoc(js);
  }

  // ------------------------------------------------------------- Pyodide

  function ensureWorker(): Worker {
    if (!workerRef.current) {
      const worker = new Worker("/pyodide-worker.js");
      worker.addEventListener("message", (event: MessageEvent) => workerHandlerRef.current(event));
      workerRef.current = worker;
    }
    return workerRef.current;
  }

  // The worker listener is registered once; this ref always points at the
  // freshest handler so it can use current state setters and refs.
  useEffect(() => {
    workerHandlerRef.current = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; packages?: string[]; error?: string; id?: number; lines?: { level: string; text: string }[] }
        | null;
      if (!data) return;
      if (data.type === "packagesLoaded") {
        const pkgs = data.packages ?? [];
        setLoadedPkgs((prev) => [...new Set([...prev, ...pkgs])]);
        setLoadingPkgs((prev) => prev.filter((p) => !pkgs.includes(p)));
        setPyState("ready");
        appendLines([{ level: "system", text: `Loaded Python package${pkgs.length === 1 ? "" : "s"}: ${pkgs.join(", ")}.` }]);
        return;
      }
      if (data.type === "packagesError") {
        const pkgs = data.packages ?? [];
        setLoadingPkgs((prev) => prev.filter((p) => !pkgs.includes(p)));
        appendLines([{ level: "error", text: `Could not load ${pkgs.join(", ")}: ${data.error ?? "unknown error"}` }]);
        return;
      }
      if (typeof data.id === "number" && pendingPyRunRef.current === data.id) {
        pendingPyRunRef.current = null;
        setPyState("ready");
        appendLines(
          (data.lines ?? []).map((l) => ({
            level: l.level === "error" ? ("error" as const) : ("log" as const),
            text: l.text,
          })),
        );
        if (data.error) appendLines([{ level: "error", text: data.error }]);
        finishRun();
      }
    };
  });

  function loadPackages(packages: string[]) {
    const fresh = packages.filter((p) => !loadedPkgs.includes(p) && !loadingPkgs.includes(p));
    if (fresh.length === 0) return;
    setLoadingPkgs((prev) => [...prev, ...fresh]);
    setPyState((prev) => (prev === "ready" ? prev : "loading"));
    appendLines([
      { level: "system", text: `Downloading Python package${fresh.length === 1 ? "" : "s"} (${fresh.join(", ")}) from the jsDelivr CDN…` },
    ]);
    ensureWorker().postMessage({ type: "loadPackages", packages: fresh });
  }

  function runPython(code: string) {
    linesRef.current = [];
    setLines([]);
    runStartRef.current = 0;
    setError(null);
    setNotice(null);
    setRunning(true);
    if (!workerRef.current) {
      setPyState((prev) => (prev === "ready" ? prev : "loading"));
      appendLines([{ level: "system", text: "Loading the Python runtime (one-time download from the jsDelivr CDN)…" }]);
    }
    const worker = ensureWorker();
    // Auto-load numpy / pandas / matplotlib when the code imports them — the
    // worker handles the loadPackages message before this run.
    const foundPkgs = SCI_PACKAGES.filter((pkg) => new RegExp(`^\\s*(?:import|from)\\s+${pkg}\\b`, "m").test(code));
    if (foundPkgs.length > 0) loadPackages(foundPkgs);
    const id = ++runIdRef.current;
    pendingPyRunRef.current = id;
    worker.postMessage({ id, code });
  }

  function run() {
    if (running || !activePath) return;
    runPathRef.current = activePath;
    const code = contentsRef.current[activePath] ?? "";
    if (runKind === "py") runPython(code);
    else if (runKind === "js" || runKind === "ts") void runJsCode(code, activePath, true);
  }

  function submitCommand() {
    const expr = cmd.trim();
    if (!expr) return;
    setCmd("");
    cmdHistoryIdxRef.current = -1;
    setCmdHistory((prev) => [expr, ...prev].slice(0, 50));
    if (expr === "clear") {
      linesRef.current = [];
      setLines([]);
      return;
    }
    appendLines([{ level: "system", text: `> ${expr}` }]);
    if (runKind === "js" || runKind === "ts") {
      runPathRef.current = activePath;
      // Evaluate the expression in the same sandbox and print its value.
      void runJsCode(`console.log((${expr}))`, activePath.endsWith(".ts") || activePath.endsWith(".tsx") ? "cmd.ts" : "cmd.js", false);
    } else if (runKind === "py") {
      appendLines([
        { level: "system", text: "The command line talks to the JavaScript sandbox — open a .js or .ts file to use it." },
      ]);
    } else {
      appendLines([{ level: "system", text: "Open a JavaScript or TypeScript file to evaluate expressions here." }]);
    }
  }

  function onCmdKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      submitCommand();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.min(cmdHistoryIdxRef.current + 1, cmdHistory.length - 1);
      if (cmdHistory[next]) {
        cmdHistoryIdxRef.current = next;
        setCmd(cmdHistory[next]);
      }
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = cmdHistoryIdxRef.current - 1;
      cmdHistoryIdxRef.current = next;
      setCmd(next >= 0 ? (cmdHistory[next] ?? "") : "");
    }
  }

  function resetSandbox() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (iframeRef.current) iframeRef.current.srcdoc = "<!DOCTYPE html><html><body></body></html>";
    setRunning(false);
    appendLines([{ level: "system", text: "Sandbox reset." }]);
  }

  function resetPython() {
    workerRef.current?.terminate();
    workerRef.current = null;
    pendingPyRunRef.current = null;
    setPyState("idle");
    setLoadedPkgs([]);
    setLoadingPkgs([]);
    setRunning(false);
    appendLines([{ level: "system", text: "Python runtime reset — the next run will load it again." }]);
  }

  // ------------------------------------------------------------ tree render

  function renderTreeNode(node: TreeNode, depth: number): React.ReactNode {
    const indent = { paddingLeft: `${depth * 14 + 8}px` };
    if (treeEdit?.kind === "delete" && treeEdit.target === node.path) {
      const count = node.folder
        ? paths.filter((p) => p === node.path || p.startsWith(`${node.path}/`)).length
        : 1;
      return (
        <div key={node.path} style={indent} className="flex items-center gap-1.5 py-1 text-xs text-red-200">
          <span className="min-w-0 flex-1 truncate">
            Delete {node.folder ? `folder "${node.name}" and its ${count} file${count === 1 ? "" : "s"}` : `"${node.name}"`}?
          </span>
          <button type="button" onClick={() => commitDelete(node.path, node.folder)} className="rounded bg-red-500/20 px-1.5 py-0.5 font-display font-semibold text-red-200 hover:bg-red-500/30">
            Delete
          </button>
          <button type="button" onClick={() => setTreeEdit(null)} className="rounded bg-pane3 px-1.5 py-0.5 text-zinc-300">
            Cancel
          </button>
        </div>
      );
    }
    if (treeEdit?.kind === "rename" && treeEdit.target === node.path) {
      return (
        <div key={node.path} style={indent} className="py-0.5">
          <input
            autoFocus
            className={inputClass + " py-1 font-mono text-xs"}
            value={treeEdit.value}
            onChange={(e) => setTreeEdit({ kind: "rename", target: node.path, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename(node.path, treeEdit.value, node.folder);
              if (e.key === "Escape") setTreeEdit(null);
            }}
            onBlur={() => commitRename(node.path, treeEdit.value, node.folder)}
            aria-label={`Rename ${node.name}`}
          />
        </div>
      );
    }
    const isCollapsed = collapsed.has(node.path);
    return (
      <div key={node.path}>
        <div
          style={indent}
          className={
            "group flex items-center gap-1 rounded py-1 pr-1 text-xs " +
            (!node.folder && node.path === activePath ? "bg-pane3 text-cyan-200" : "text-zinc-300 hover:bg-pane2")
          }
        >
          {node.folder ? (
            <button
              type="button"
              aria-label={isCollapsed ? `Expand ${node.name}` : `Collapse ${node.name}`}
              onClick={() =>
                setCollapsed((prev) => {
                  const next = new Set(prev);
                  if (next.has(node.path)) next.delete(node.path);
                  else next.add(node.path);
                  return next;
                })
              }
              className="w-4 shrink-0 text-zinc-500"
            >
              {isCollapsed ? "▸" : "▾"}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left font-mono"
            onClick={() => {
              if (node.folder) {
                setCollapsed((prev) => {
                  const next = new Set(prev);
                  if (next.has(node.path)) next.delete(node.path);
                  else next.add(node.path);
                  return next;
                });
              } else {
                openFile(node.path);
              }
            }}
          >
            {node.folder ? `${node.name}/` : node.name}
            {!node.folder && dirtyPaths.includes(node.path) ? <span className="text-amber-300"> •</span> : null}
          </button>
          <span className="hidden shrink-0 gap-1 group-hover:flex">
            <button
              type="button"
              aria-label={`Rename ${node.name}`}
              title="Rename"
              onClick={() => setTreeEdit({ kind: "rename", target: node.path, value: node.path })}
              className="px-0.5 text-zinc-500 hover:text-cyan-300"
            >
              ✎
            </button>
            <button
              type="button"
              aria-label={`Delete ${node.name}`}
              title="Delete"
              onClick={() => setTreeEdit({ kind: "delete", target: node.path, folder: node.folder })}
              className="px-0.5 text-zinc-500 hover:text-red-300"
            >
              ✕
            </button>
          </span>
        </div>
        {node.folder && !isCollapsed ? node.children.map((child) => renderTreeNode(child, depth + 1)) : null}
      </div>
    );
  }

  const completedCount = completed.length;

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-400">
        A real IDE in a tab — but no native debugger, no Docker, no background daemons. For those, run your own (see
        Stacks).
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-400/5 px-3 py-2 text-sm text-zinc-300">
        <span>
          Need to test an API? <span className="font-display font-semibold text-cyan-200">KNOCK KNOCK</span>, the API
          Client, lives in Developers →
        </span>
        <Link href="/tools/api-client" className="font-display font-semibold text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-200">
          Open the API Client
        </Link>
      </div>

      {/* Project toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {renamingProject !== null ? (
          <input
            autoFocus
            className={inputClass + " w-56 py-1.5 text-sm"}
            value={renamingProject}
            onChange={(e) => setRenamingProject(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") renameProject(renamingProject);
              if (e.key === "Escape") setRenamingProject(null);
            }}
            onBlur={() => renameProject(renamingProject)}
            aria-label="Project name"
          />
        ) : (
          <select
            value={projectId}
            onChange={(e) => switchProject(e.target.value)}
            className="rounded-lg border border-line bg-field px-3 py-2 font-display text-sm font-semibold text-zinc-100 outline-none focus:border-cyan-400"
            aria-label="Active project"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <ActionButton onClick={createProject}>New project</ActionButton>
        <ActionButton onClick={() => setRenamingProject(activeProject?.name ?? "")}>Rename</ActionButton>
        <ActionButton onClick={duplicateProject}>Duplicate</ActionButton>
        {confirmDeleteProject ? (
          <>
            <span className="text-sm text-red-300">Delete “{activeProject?.name}” for good?</span>
            <ActionButton onClick={removeProject}>Confirm delete</ActionButton>
            <ActionButton onClick={() => setConfirmDeleteProject(false)}>Cancel</ActionButton>
          </>
        ) : (
          <ActionButton onClick={() => setConfirmDeleteProject(true)}>Delete project</ActionButton>
        )}
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <ActionButton onClick={exportZip}>Export .zip</ActionButton>
        <ActionButton onClick={() => importRef.current?.click()}>Import .zip</ActionButton>
        <input
          ref={importRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          aria-label="Import project zip"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importZip(file);
          }}
        />
        <ActionButton onClick={downloadCurrentFile}>Download file</ActionButton>
        <span className="ml-auto font-mono text-xs text-zinc-400" role="status">
          {dirtyPaths.length > 0 ? "Unsaved changes…" : savedAt ? `Saved ✓ ${new Date(savedAt).toLocaleTimeString()}` : ""}
        </span>
      </div>

      <SaveAnywherePanel />

      {/* Editor settings */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-300">
        <label className="flex items-center gap-2">
          Theme
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as typeof theme)}
            className="rounded-md border border-line bg-field px-2 py-1 text-sm outline-none focus:border-cyan-400"
            aria-label="Editor theme"
          >
            <option value="neon-arcade">Neon Arcade</option>
            <option value="vs-dark">Dark (vs-dark)</option>
            <option value="vs">Light (vs)</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          Font
          <select
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="rounded-md border border-line bg-field px-2 py-1 text-sm outline-none focus:border-cyan-400"
            aria-label="Editor font size"
          >
            {[12, 13, 14, 15, 16, 17, 18].map((n) => (
              <option key={n} value={n}>
                {n}px
              </option>
            ))}
          </select>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={minimap} onChange={(e) => setMinimap(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
          Minimap
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={wordWrap} onChange={(e) => setWordWrap(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
          Word wrap
        </label>
        <button
          type="button"
          onClick={() => setDuckOpen((v) => !v)}
          aria-pressed={duckOpen}
          className={
            "ml-auto rounded-md px-3 py-1.5 font-display text-sm font-semibold transition " +
            (duckOpen ? "bg-fuchsia-400 text-void" : "border border-fuchsia-400/50 bg-pane2 text-fuchsia-300 hover:bg-pane3")
          }
        >
          🦆 Muse Code
        </button>
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        {/* Left column: files + starters */}
        <div className="flex w-full shrink-0 flex-col gap-4 lg:flex-row xl:w-72 xl:flex-col">
          <aside className="min-w-0 flex-1 rounded-lg border border-line bg-pane p-2 xl:flex-none" aria-label="Project files">
            <div className="flex items-center gap-2 px-1 pb-2">
              <h3 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Files</h3>
              <span className="ml-auto flex gap-2">
                <button type="button" onClick={() => setTreeEdit({ kind: "new-file", value: "" })} className="font-display text-xs text-cyan-300 hover:text-cyan-200">
                  + File
                </button>
                <button type="button" onClick={() => setTreeEdit({ kind: "new-folder", value: "" })} className="font-display text-xs text-cyan-300 hover:text-cyan-200">
                  + Folder
                </button>
              </span>
            </div>
            {treeEdit?.kind === "new-file" || treeEdit?.kind === "new-folder" ? (
              <div className="px-1 pb-2">
                <input
                  autoFocus
                  className={inputClass + " py-1 font-mono text-xs"}
                  value={treeEdit.value}
                  placeholder={treeEdit.kind === "new-file" ? "path/to/file.ts" : "folder name"}
                  onChange={(e) =>
                    setTreeEdit(
                      treeEdit.kind === "new-file"
                        ? { kind: "new-file", value: e.target.value }
                        : { kind: "new-folder", value: e.target.value },
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setTreeEdit(null);
                    if (e.key === "Enter") {
                      if (treeEdit.kind === "new-folder") {
                        const folder = normalizePath(treeEdit.value);
                        if (isValidPath(folder)) setTreeEdit({ kind: "new-file", value: `${folder}/` });
                      } else {
                        commitNewFile(treeEdit.value);
                      }
                    }
                  }}
                  aria-label={treeEdit.kind === "new-file" ? "New file path" : "New folder name"}
                />
                <p className="pt-1 text-[11px] leading-relaxed text-zinc-500">
                  {treeEdit.kind === "new-folder"
                    ? "Folders are implied by file paths — name the folder, then the file inside it."
                    : "Press Enter to create. Folders spring into existence from the path."}
                </p>
              </div>
            ) : null}
            <div className="max-h-80 overflow-y-auto">{tree.map((node) => renderTreeNode(node, 0))}</div>
          </aside>

          <aside className="min-w-0 flex-1 space-y-2 xl:flex-none" aria-label="Starters">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Starter language">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="tab"
                  aria-selected={language === lang}
                  onClick={() => setLanguage(lang)}
                  className={
                    "rounded-md px-2.5 py-1 font-display text-xs font-semibold transition " +
                    (language === lang ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-300 hover:bg-pane3")
                  }
                >
                  {LANGUAGE_LABELS[lang]}
                </button>
              ))}
              <span className="ml-auto font-mono text-[11px] text-zinc-500">
                {completedCount}/{STARTERS.length} done
              </span>
            </div>
            <div className="max-h-96 space-y-2 overflow-y-auto pr-0.5">
              {languageStarters.map((s) => {
                const done = completed.includes(s.id);
                const active = starterFilePath(s) === activePath;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => openStarter(s)}
                    className={
                      "block w-full rounded-lg border px-3 py-2.5 text-left transition " +
                      (active ? "border-cyan-400/60 bg-pane3" : "border-line bg-pane hover:bg-pane2")
                    }
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-medium text-zinc-100">{s.title}</span>
                      {done ? (
                        <span className="font-mono text-sm text-lime-400" aria-label="Completed">
                          ✓
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-cyan-300">Open as file →</span>
                      )}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{s.brief}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Editor + console */}
        <div className="min-w-0 flex-1 space-y-3">
          {/* Tabs */}
          <div className="flex flex-wrap items-end gap-1" role="tablist" aria-label="Open files">
            {openTabs.map((path) => (
              <span
                key={path}
                className={
                  "flex items-center gap-1.5 rounded-t-md border border-b-0 px-2.5 py-1.5 font-mono text-xs " +
                  (path === activePath ? "border-line bg-pane3 text-cyan-200" : "border-transparent text-zinc-400 hover:text-zinc-200")
                }
              >
                <button type="button" role="tab" aria-selected={path === activePath} onClick={() => setActivePath(path)}>
                  {fileName(path)}
                  {dirtyPaths.includes(path) ? <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-amber-300" aria-label="Unsaved changes" /> : null}
                </button>
                <button type="button" aria-label={`Close ${fileName(path)}`} onClick={() => closeTab(path)} className="text-zinc-500 hover:text-red-300">
                  ✕
                </button>
              </span>
            ))}
            {openTabs.length === 0 ? <span className="px-1 py-1.5 text-xs italic text-zinc-500">No files open — pick one from the tree.</span> : null}
          </div>

          <div className="overflow-hidden rounded-lg border border-line">
            {activePath ? (
              <Editor
                height="480px"
                path={activePath}
                language={languageForPath(activePath)}
                value={contents[activePath] ?? ""}
                theme={theme}
                beforeMount={defineNeonTheme}
                onChange={(value) => updateContent(activePath, value ?? "")}
                options={{
                  minimap: { enabled: minimap },
                  fontSize,
                  wordWrap: wordWrap ? "on" : "off",
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: activePath.endsWith(".py") ? 4 : 2,
                  padding: { top: 8 },
                }}
              />
            ) : (
              <div className="flex h-[480px] items-center justify-center bg-[#0d0a26] text-sm italic text-zinc-500">
                Create or open a file to start editing.
              </div>
            )}
          </div>

          {runKind === "ts" ? (
            <p className="text-xs leading-relaxed text-zinc-500">
              TypeScript runs honestly: on Run, the TypeScript compiler (loaded on demand) transpiles your code — types
              are stripped, not type-checked — and the resulting JavaScript executes in the sandbox. The editor still
              flags type errors as you type.
            </p>
          ) : null}
          {runKind === "py" && pyState === "loading" ? (
            <p className="text-xs leading-relaxed text-zinc-500">
              Loading the Python runtime — a one-time download from the jsDelivr CDN. Your code itself never leaves this
              browser tab.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <ActionButton primary onClick={run}>
              {running ? "Running…" : "Run"}
            </ActionButton>
            {activeStarter ? (
              <ActionButton
                onClick={() => {
                  updateContent(activePath, activeStarter.code);
                  setError(null);
                  setNotice(null);
                }}
              >
                Reset code
              </ActionButton>
            ) : null}
            <ActionButton
              onClick={() => {
                linesRef.current = [];
                setLines([]);
              }}
            >
              Clear console
            </ActionButton>
            {runKind === "py" ? (
              <ActionButton onClick={resetPython}>Reset Python runtime</ActionButton>
            ) : (
              <ActionButton onClick={resetSandbox}>Reset sandbox</ActionButton>
            )}
            {runKind === null && activePath ? (
              <span className="text-xs text-zinc-500">This file type doesn&apos;t run — .js, .ts, and .py files do.</span>
            ) : null}
          </div>

          {runKind === "py" ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span>Scientific packages (download on demand from jsDelivr):</span>
              {SCI_PACKAGES.map((pkg) => {
                const loaded = loadedPkgs.includes(pkg);
                const loading = loadingPkgs.includes(pkg);
                return (
                  <button
                    key={pkg}
                    type="button"
                    disabled={loaded || loading}
                    onClick={() => loadPackages([pkg])}
                    className={
                      "rounded-md border px-2 py-1 font-display font-semibold transition " +
                      (loaded
                        ? "border-lime-500/40 bg-lime-500/10 text-lime-300"
                        : "border-line bg-pane2 text-zinc-200 hover:bg-pane3 disabled:opacity-60")
                    }
                  >
                    {loaded ? `${pkg} ✓` : loading ? `Loading ${pkg}…` : `Load ${pkg === "numpy" ? "NumPy" : pkg}`}
                  </button>
                );
              })}
            </div>
          ) : null}

          <ErrorBox message={error} />
          {notice ? (
            <div role="status" className="rounded-lg border border-lime-500/40 bg-lime-500/10 px-3 py-2 text-sm text-lime-300">
              {notice}
            </div>
          ) : null}

          <div className="overflow-hidden rounded-lg border border-line bg-black" aria-label="Console output">
            <div className="h-56 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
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
            <div className="flex items-center gap-2 border-t border-line bg-pane px-3 py-2">
              <span className="font-mono text-xs text-cyan-300" aria-hidden="true">
                &gt;
              </span>
              <input
                value={cmd}
                onChange={(e) => setCmd(e.target.value)}
                onKeyDown={onCmdKeyDown}
                placeholder="Evaluate a JS expression — Enter to run, ↑/↓ for history, 'clear' to wipe"
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-600"
                aria-label="Console command line"
                spellCheck={false}
              />
            </div>
          </div>

          {activeStarter?.check ? (
            <p className="font-mono text-xs text-zinc-500">
              Goal: make the console print <span className="text-zinc-300">{activeStarter.check}</span>
              {completed.includes(activeStarter.id) ? <span className="text-lime-400"> — done ✓</span> : null}
            </p>
          ) : null}
        </div>

        {/* Muse Code — RUBBER DUCK */}
        {duckOpen ? (
          <aside className="w-full shrink-0 space-y-3 rounded-lg border border-fuchsia-400/40 bg-pane p-4 xl:w-80" aria-label="Muse Code panel">
            <div>
              <h3 className="font-display text-base font-bold text-fuchsia-300">Muse Code</h3>
              <p className="font-mono text-[11px] uppercase tracking-widest text-zinc-500">codename: RUBBER DUCK</p>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              A second pair of eyes for the file you&apos;re editing — explanations, common fixes, and short snippets,
              generated on-device so your code never leaves this tab.
            </p>
            <div className="space-y-2">
              <ActionButton onClick={() => setDuckMessage(DUCK_UNAVAILABLE)}>Explain this code</ActionButton>
              <ActionButton onClick={() => setDuckMessage(DUCK_UNAVAILABLE)}>Fix this error</ActionButton>
              {lastErrorLine ? (
                <p className="rounded-md border border-red-500/30 bg-red-500/5 px-2 py-1.5 font-mono text-[11px] leading-relaxed text-red-300">
                  Last error: {lastErrorLine}
                </p>
              ) : null}
              <label className="block space-y-1">
                <span className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
                  Write a function
                </span>
                <input
                  className={inputClass + " py-1.5 text-sm"}
                  value={duckPrompt}
                  onChange={(e) => setDuckPrompt(e.target.value)}
                  placeholder="e.g. debounce a function in TypeScript"
                />
              </label>
              <ActionButton onClick={() => setDuckMessage(DUCK_UNAVAILABLE)}>Insert at cursor</ActionButton>
            </div>
            {duckMessage ? (
              <div role="status" className="space-y-2 rounded-lg border border-fuchsia-400/30 bg-fuchsia-400/5 px-3 py-2.5 text-sm leading-relaxed text-zinc-200">
                <p>{duckMessage}</p>
                <p className="text-xs text-zinc-400">{DUCK_NOTE}</p>
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>

      {/* Hidden sandboxed runner for JavaScript / TypeScript */}
      <iframe
        ref={iframeRef}
        title="Code Lab sandbox runner"
        sandbox="allow-scripts"
        aria-hidden="true"
        tabIndex={-1}
        className="hidden"
      />

      <p className="border-t border-line pt-4 text-sm leading-relaxed text-zinc-400">
        Want a full IDE in the browser on your own server? That&apos;s a blueprint, not a service — see the{" "}
        <Link href="/stacks" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-200">
          Stacks section
        </Link>
        .
      </p>
    </div>
  );
}
