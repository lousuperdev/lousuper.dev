// CODE LAB IDE — multi-file project model + browser persistence.
// Projects live in IndexedDB (db "lousuper-ide", store "projects") with a
// localStorage fallback when IndexedDB is unavailable or throws. Nothing
// here touches a server: projects exist only in the visitor's browser.

import { STARTERS, type Starter } from "./codelab";

export interface ProjectFile {
  path: string;
  content: string;
}

export interface Project {
  id: string;
  name: string;
  files: ProjectFile[];
  updatedAt: number;
}

// ------------------------------------------------------------ path helpers

const EXTENSION_LANGUAGES: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  py: "python",
  json: "json",
  css: "css",
  html: "html",
  htm: "html",
  md: "markdown",
  markdown: "markdown",
  sql: "sql",
};

/** Monaco language id for a file path, by extension. */
export function languageForPath(path: string): string {
  const name = fileName(path);
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return "plaintext";
  return EXTENSION_LANGUAGES[name.slice(dot + 1).toLowerCase()] ?? "plaintext";
}

/** Tidy a user-typed path: forward slashes, no leading ./ or /, no doubles. */
export function normalizePath(raw: string): string {
  let p = raw.trim().replace(/\\/g, "/");
  p = p.replace(/\/{2,}/g, "/");
  while (p.startsWith("./")) p = p.slice(2);
  p = p.replace(/^\//, "").replace(/\/$/, "");
  return p;
}

/** A path is usable when it is non-empty, relative, and has no dot segments. */
export function isValidPath(path: string): boolean {
  if (!path || path.length > 200) return false;
  if (/[^\x20-\x7E]/.test(path)) return false;
  return path.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

/** Last segment of a path ("src/app.ts" -> "app.ts"). */
export function fileName(path: string): string {
  const idx = path.lastIndexOf("/");
  return idx === -1 ? path : path.slice(idx + 1);
}

/** First free "name copy.ext" / "name copy 2.ext" variant of a path. */
export function duplicatePath(path: string, existing: string[]): string {
  const taken = new Set(existing);
  const slash = path.lastIndexOf("/");
  const dir = slash === -1 ? "" : path.slice(0, slash + 1);
  const name = fileName(path);
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  for (let n = 1; ; n++) {
    const candidate = `${dir}${stem} copy${n === 1 ? "" : ` ${n}`}${ext}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export function newProjectId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Project-relative path a starter opens as, e.g. "python/fizzbuzz.py". */
export function starterFilePath(starter: Starter): string {
  const folder =
    starter.language === "python" ? "python" : starter.language === "typescript" ? "typescript" : "javascript";
  const ext = starter.language === "python" ? "py" : starter.language === "typescript" ? "ts" : "js";
  const base = starter.id.replace(/^(js|ts|py)-/, "");
  return `${folder}/${base}.${ext}`;
}

// ------------------------------------------------------------- persistence

const DB_NAME = "lousuper-ide";
const STORE_NAME = "projects";
const LS_KEY = "lousuper:ide-projects";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

async function idbAll(): Promise<Project[]> {
  const db = await openDb();
  try {
    return await idbRequest(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll());
  } finally {
    db.close();
  }
}

async function idbGet(id: string): Promise<Project | undefined> {
  const db = await openDb();
  try {
    return await idbRequest(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id));
  } finally {
    db.close();
  }
}

async function idbPut(project: Project): Promise<void> {
  const db = await openDb();
  try {
    await idbRequest(db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put(project));
  } finally {
    db.close();
  }
}

async function idbDelete(id: string): Promise<void> {
  const db = await openDb();
  try {
    await idbRequest(db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(id));
  } finally {
    db.close();
  }
}

// localStorage fallback — same shape, one JSON array under a single key.

function lsAll(): Project[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Project[]) : [];
  } catch {
    return [];
  }
}

function lsWrite(projects: Project[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(projects));
  } catch {
    // Quota or private mode — the session copy in memory still works.
  }
}

function isProjectShape(value: unknown): value is Project {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Partial<Project>;
  return (
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    Array.isArray(p.files) &&
    p.files.every(
      (f) => typeof f === "object" && f !== null && typeof f.path === "string" && typeof f.content === "string",
    )
  );
}

function clean(projects: unknown[]): Project[] {
  return projects
    .filter(isProjectShape)
    .map((p) => ({ ...p, updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0 }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** All saved projects, most recently edited first. */
export async function listProjects(): Promise<Project[]> {
  try {
    return clean(await idbAll());
  } catch {
    return clean(lsAll());
  }
}

export async function getProject(id: string): Promise<Project | null> {
  try {
    const found = await idbGet(id);
    return found && isProjectShape(found) ? found : null;
  } catch {
    return lsAll().find((p) => p.id === id) ?? null;
  }
}

/** Insert or replace a project (matched by id). */
export async function saveProject(project: Project): Promise<void> {
  try {
    await idbPut(project);
  } catch {
    lsWrite([...lsAll().filter((p) => p.id !== project.id), project]);
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    await idbDelete(id);
  } catch {
    lsWrite(lsAll().filter((p) => p.id !== id));
  }
}

// ------------------------------------------------------------------- seed

const STARTER_README = `# Starter Project

Welcome to your first Code Lab project. Every starter exercise lives here as
a real file — open one from the tree, edit it, and hit **Run**.

- \`javascript/\`, \`typescript/\`, \`python/\` — the guided starters.
- Your edits autosave to this browser (IndexedDB). Nothing is uploaded.
- Export the project as a .zip from the toolbar to move it anywhere.

Make the console print each starter's goal text to earn its checkmark.
`;

/** The seed project: one file per starter, plus a README. */
export function buildStarterProject(): Project {
  const files: ProjectFile[] = STARTERS.map((s) => ({ path: starterFilePath(s), content: s.code }));
  files.push({ path: "README.md", content: STARTER_README });
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { id: newProjectId(), name: "Starter Project", files, updatedAt: Date.now() };
}

/**
 * Load all projects; when none exist yet, create and persist the seed
 * "Starter Project" so a first visit opens onto a working IDE.
 */
export async function loadProjectsOrSeed(): Promise<Project[]> {
  const existing = await listProjects();
  if (existing.length > 0) return existing;
  const seed = buildStarterProject();
  await saveProject(seed);
  return [seed];
}
