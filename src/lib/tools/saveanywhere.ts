// SAVE ANYWHERE — export hub logic + network clients.
//
// ARCHITECTURE (non-negotiable): every transfer goes from the visitor's
// browser DIRECTLY to their own destination. lousuper.dev's server never
// receives, relays, or stores user work or credentials. All
// tokens/passwords/keys live only in browser localStorage.

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Project, ProjectFile } from "./ide";

export type { Project, ProjectFile };

export const CORS_EXPLAINER =
  "This usually means CORS is blocking the browser: your server must send Access-Control-Allow-Origin for this origin — for Nextcloud, enable CORS for this origin in the server's CORS config / .htaccess or add the header in your reverse proxy.";

export class SaveError extends Error {
  hint?: string;
  status?: number;
  constructor(message: string, opts?: { hint?: string; status?: number }) {
    super(message);
    this.name = "SaveError";
    this.hint = opts?.hint;
    this.status = opts?.status;
  }
}

// ------------------------------------------------------------------ base64
export function base64EncodeUtf8(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  if (typeof btoa !== "undefined") return btoa(binary);
  // Node fallback (tests)
  return Buffer.from(bytes).toString("base64");
}
function basicAuth(user: string, pass: string): string {
  // btoa only handles latin1; encode utf8 first
  try { return `Basic ${btoa(unescape(encodeURIComponent(`${user}:${pass}`)))}`; }
  catch { return `Basic ${base64EncodeUtf8(`${user}:${pass}`)}`; }
}

// ------------------------------------------------------------------ GitHub payloads
export function githubContentsPayload(content: string, message: string, sha?: string) {
  const p: { message: string; content: string; sha?: string } = { message, content: base64EncodeUtf8(content) };
  if (sha) p.sha = sha;
  return p;
}
export function githubRepoPayload(name: string, description: string, isPrivate: boolean) {
  return { name, description, private: isPrivate, auto_init: false };
}
export function githubGistPayload(files: ProjectFile[], description: string, isPublic: boolean) {
  const out: Record<string, { content: string }> = {};
  for (const f of files) out[f.path] = { content: f.content };
  return { description, public: isPublic, files: out };
}

export function slugifyProjectName(name: string): string {
  const s = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s || "lousuper-project";
}
export const slugify = slugifyProjectName;

// ------------------------------------------------------------------ WebDAV helpers
export function webdavUrl(base: string, path: string): string {
  const b = base.replace(/\/+$/, "");
  const p = path.replace(/^\/+/, "");
  if (!p) return b;
  const encoded = p.split("/").map((seg) => encodeURIComponent(seg)).join("/");
  return `${b}/${encoded}`;
}

export interface PropfindEntry { href: string; isCollection: boolean }

export function parsePropfind(xml: string): PropfindEntry[] {
  if (!xml) return [];
  const entries: PropfindEntry[] = [];
  // Split on response elements (any prefix)
  const responseBlocks = xml.split(/<[^>]*:?response[\s>]/i).slice(1);
  if (responseBlocks.length === 0) {
    // Fallback: just hrefs
    const hrefRe = /<[^>]*:?href[^>]*>([^<]+)<\/[^>]*:?href>/gi;
    let m: RegExpExecArray | null;
    while ((m = hrefRe.exec(xml))) entries.push({ href: decodeXml(m[1].trim()), isCollection: false });
    return entries;
  }
  for (const block of responseBlocks) {
    const hrefMatch = block.match(/<[^>]*:?href[^>]*>([^<]+)<\/[^>]*:?href>/i);
    if (!hrefMatch) continue;
    const href = decodeXml(hrefMatch[1].trim());
    const isCollection = /<[^>]*:?resourcetype[^>]*>[\s\S]*?<[^>]*:?collection[\s/>]/i.test(block);
    entries.push({ href, isCollection });
  }
  return entries;
}
function decodeXml(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

export function parseS3ListXml(xml: string): string[] {
  const keys: string[] = [];
  const re = /<Key>([^<]+)<\/Key>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) keys.push(decodeXml(m[1]));
  return keys;
}
export const parseListObjectsV2 = parseS3ListXml;

// ------------------------------------------------------------------ SigV4
function toBytes(input: string | Uint8Array): Uint8Array {
  return typeof input === "string" ? new TextEncoder().encode(input) : input;
}
export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", toBytes(input) as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function hmac(key: string | Uint8Array, msg: string | Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", toBytes(key) as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, toBytes(msg) as BufferSource);
  return new Uint8Array(sig);
}
async function hmacHex(key: string | Uint8Array, msg: string): Promise<string> {
  const out = await hmac(key, msg);
  return [...out].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function formatAmzDate(d: Date): string {
  return d.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

export interface SignS3RequestInput {
  method: string;
  url: string;
  region: string;
  service?: string;
  accessKey: string;
  secretKey: string;
  bodyHash?: string;
  body?: string | Uint8Array;
  headers?: Record<string, string>;
  date?: Date | string;
}

export async function signS3Request(input: SignS3RequestInput): Promise<Record<string, string>> {
  const service = input.service ?? "s3";
  const method = input.method.toUpperCase();
  const url = new URL(input.url);
  const amzDate = typeof input.date === "string" ? input.date : input.date ? formatAmzDate(input.date) : formatAmzDate(new Date());
  const dateStamp = amzDate.slice(0, 8);

  let payloadHash: string;
  if (input.bodyHash) payloadHash = input.bodyHash;
  else if (input.body !== undefined) payloadHash = await sha256Hex(input.body);
  else payloadHash = await sha256Hex("");

  // Build headers map (lowercase keys)
  const headerMap = new Map<string, string>();
  if (input.headers) {
    for (const [k, v] of Object.entries(input.headers)) headerMap.set(k.toLowerCase(), v.trim());
  }
  headerMap.set("host", url.host);
  headerMap.set("x-amz-date", amzDate);
  if (service === "s3") headerMap.set("x-amz-content-sha256", payloadHash);

  const signedHeaderKeys = [...headerMap.keys()].sort();
  const canonicalHeaders = signedHeaderKeys.map((k) => `${k}:${headerMap.get(k)}\n`).join("");
  const signedHeaders = signedHeaderKeys.join(";");

  // Canonical URI: encode each segment, keep slashes; AWS expects URI-encoded twice except S3, but test vector is "/"
  const canonicalUri = url.pathname || "/";
  // Canonical query string
  const params: [string, string][] = [];
  url.searchParams.forEach((v, k) => params.push([k, v]));
  params.sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1));
  const canonicalQuery = params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

  const canonicalRequest = [method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const algorithm = "AWS4-HMAC-SHA256";
  const credentialScope = `${dateStamp}/${input.region}/${service}/aws4_request`;
  const stringToSign = [algorithm, amzDate, credentialScope, await sha256Hex(canonicalRequest)].join("\n");

  const kDate = await hmac(`AWS4${input.secretKey}`, dateStamp);
  const kRegion = await hmac(kDate, input.region);
  const kService = await hmac(kRegion, service);
  const kSigning = await hmac(kService, "aws4_request");
  const signature = await hmacHex(kSigning, stringToSign);

  const authorization = `${algorithm} Credential=${input.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const out: Record<string, string> = {};
  // Preserve original header casing for provided headers, plus canonical ones
  if (input.headers) for (const [k, v] of Object.entries(input.headers)) out[k] = v;
  out["Host"] = url.host;
  out["X-Amz-Date"] = amzDate;
  if (service === "s3") out["X-Amz-Content-Sha256"] = payloadHash;
  out["Authorization"] = authorization;
  return out;
}
// Alias for generic use
export const signRequest = signS3Request;

// ------------------------------------------------------------------ config storage
export interface GithubConfig { token: string }
export interface WebDavConfig { url: string; username: string; password: string }
export interface S3Config { endpoint: string; bucket: string; region: string; accessKey: string; secretKey: string }
export interface SaveAnywhereConfig { github?: GithubConfig; webdav?: WebDavConfig; s3?: S3Config }
export type DestinationKey = "github" | "webdav" | "s3";
export const SAVE_ANYWHERE_KEY = "lousuper:saveanywhere";
export const STORAGE_KEY = SAVE_ANYWHERE_KEY;

export function loadSaveAnywhereConfig(): SaveAnywhereConfig {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(SAVE_ANYWHERE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as SaveAnywhereConfig) : {};
  } catch { return {}; }
}
export function saveSaveAnywhereConfig(cfg: SaveAnywhereConfig): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(SAVE_ANYWHERE_KEY, JSON.stringify(cfg)); } catch { /* ignore */ }
}
export function saveDestinationConfig<K extends DestinationKey>(key: K, value: SaveAnywhereConfig[K]): void {
  const cur = loadSaveAnywhereConfig();
  saveSaveAnywhereConfig({ ...cur, [key]: value });
}
export function forgetSaveAnywhereDestination(key: DestinationKey): void {
  const cur = loadSaveAnywhereConfig();
  const next = { ...cur };
  delete next[key];
  saveSaveAnywhereConfig(next);
}
export const loadConfig = loadSaveAnywhereConfig;
export const saveConfig = saveSaveAnywhereConfig;
export const forgetConfig = forgetSaveAnywhereDestination;
export const forgetDestination = forgetSaveAnywhereDestination;
export const loadSaveAnywhere = loadSaveAnywhereConfig;
export const saveSaveAnywhere = saveSaveAnywhereConfig;

// ------------------------------------------------------------------ zip helpers
export function buildProjectZip(project: Project): Uint8Array {
  const data: Record<string, Uint8Array> = {};
  for (const f of project.files) data[f.path] = strToU8(f.content);
  return zipSync(data);
}
export function filesFromZip(bytes: Uint8Array): ProjectFile[] {
  const entries = unzipSync(bytes);
  const files: ProjectFile[] = [];
  for (const [path, data] of Object.entries(entries)) {
    if (path.endsWith("/")) continue;
    try { files.push({ path, content: strFromU8(data) }); } catch { /* skip binary */ }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

// ------------------------------------------------------------------ fetch helpers
type FetchFn = typeof fetch;
function mapGithubError(status: number, headers: Headers, bodyText: string): SaveError {
  if (status === 401) return new SaveError("GitHub token rejected (401). Check the token and try again.", { status });
  if (status === 403) {
    if (headers.get("x-ratelimit-remaining") === "0" || /rate limit/i.test(bodyText)) return new SaveError("GitHub rate limited (403). Wait a bit and try again.", { status });
    return new SaveError("GitHub refused the request (403). The token may lack Contents read/write permission.", { status, hint: "Use a fine-grained token with Contents read/write on your repos." });
  }
  if (status === 404) return new SaveError("Not found on GitHub (404).", { status });
  return new SaveError(`GitHub request failed (${status})${bodyText ? `: ${bodyText.slice(0, 200)}` : ""}`, { status });
}
async function ghFetch(token: string, url: string, init: RequestInit, fetchFn: FetchFn): Promise<Response> {
  let res: Response;
  try {
    res = await fetchFn(url, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(init.headers ?? {}) } });
  } catch (e) {
    throw new SaveError(e instanceof Error ? e.message : "Network error talking to GitHub.", { hint: CORS_EXPLAINER });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw mapGithubError(res.status, res.headers, text);
  }
  return res;
}

// ------------------------------------------------------------------ GitHub clients
export async function ghGetUser(token: string, fetchFn: FetchFn = fetch) {
  const res = await ghFetch(token, "https://api.github.com/user", { method: "GET" }, fetchFn);
  return (await res.json()) as { login: string; html_url?: string };
}
export async function ghCreateRepo(token: string, payload: ReturnType<typeof githubRepoPayload>, fetchFn: FetchFn = fetch) {
  const res = await ghFetch(token, "https://api.github.com/user/repos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }, fetchFn);
  return (await res.json()) as { html_url: string; full_name: string; owner: { login: string }; name: string };
}
export async function ghCreateGist(token: string, payload: ReturnType<typeof githubGistPayload>, fetchFn: FetchFn = fetch) {
  const res = await ghFetch(token, "https://api.github.com/gists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }, fetchFn);
  return (await res.json()) as { html_url: string };
}
export async function ghPutFile(token: string, owner: string, repo: string, path: string, payload: ReturnType<typeof githubContentsPayload>, fetchFn: FetchFn = fetch) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;
  try {
    const res = await ghFetch(token, url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }, fetchFn);
    return await res.json();
  } catch (e) {
    if (e instanceof SaveError && (e.status === 422 || e.status === 409)) {
      // File exists — fetch sha and retry
      const getRes = await ghFetch(token, url, { method: "GET" }, fetchFn);
      const data = (await getRes.json()) as { sha?: string };
      if (!data.sha) throw e;
      const retry = await ghFetch(token, url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, sha: data.sha }) }, fetchFn);
      return await retry.json();
    }
    throw e;
  }
}
export async function ghSaveProjectToRepo(token: string, project: Project, repoName: string, isPrivate: boolean, fetchFn: FetchFn = fetch): Promise<string> {
  const user = await ghGetUser(token, fetchFn);
  let repo: { html_url: string; owner: { login: string }; name: string };
  try {
    repo = await ghCreateRepo(token, githubRepoPayload(repoName, `Saved from lousuper.dev Code Lab — ${project.name}`, isPrivate), fetchFn);
  } catch (e) {
    if (e instanceof SaveError && e.status === 422) {
      repo = { html_url: `https://github.com/${user.login}/${repoName}`, owner: { login: user.login }, name: repoName };
    } else throw e;
  }
  const owner = repo.owner?.login ?? user.login;
  for (const f of project.files) {
    await ghPutFile(token, owner, repoName, f.path, githubContentsPayload(f.content, "Save from lousuper.dev Code Lab"), fetchFn);
  }
  return repo.html_url;
}

// ------------------------------------------------------------------ WebDAV clients
function webdavHeaders(cfg: WebDavConfig, extra?: Record<string, string>): Record<string, string> {
  return { Authorization: basicAuth(cfg.username, cfg.password), ...(extra ?? {}) };
}
async function webdavFetch(cfg: WebDavConfig, url: string, init: RequestInit, fetchFn: FetchFn): Promise<Response> {
  let res: Response;
  try { res = await fetchFn(url, init); }
  catch (e) { throw new SaveError(e instanceof Error ? e.message : "Network error talking to WebDAV server.", { hint: CORS_EXPLAINER }); }
  if (!res.ok) {
    if (res.status === 401) throw new SaveError("WebDAV credentials rejected (401).", { status: 401 });
    throw new SaveError(`WebDAV request failed (${res.status}).`, { status: res.status });
  }
  return res;
}
export async function webdavPut(cfg: WebDavConfig, path: string, body: BodyInit | Uint8Array, fetchFn: FetchFn = fetch): Promise<void> {
  const bodyInit = body instanceof Uint8Array ? (body as unknown as BodyInit) : body;
  await webdavFetch(cfg, webdavUrl(cfg.url, path), { method: "PUT", headers: webdavHeaders(cfg), body: bodyInit }, fetchFn);
}
export async function webdavGet(cfg: WebDavConfig, path: string, fetchFn: FetchFn = fetch): Promise<Uint8Array> {
  const res = await webdavFetch(cfg, webdavUrl(cfg.url, path), { method: "GET", headers: webdavHeaders(cfg) }, fetchFn);
  return new Uint8Array(await res.arrayBuffer());
}
export async function webdavList(cfg: WebDavConfig, path: string, fetchFn: FetchFn = fetch): Promise<PropfindEntry[]> {
  const res = await webdavFetch(cfg, webdavUrl(cfg.url, path), { method: "PROPFIND", headers: webdavHeaders(cfg, { Depth: "1", "Content-Type": "application/xml" }), body: '<?xml version="1.0"?><propfind xmlns="DAV:"><prop><displayname/><resourcetype/></prop></propfind>' }, fetchFn);
  return parsePropfind(await res.text());
}

// ------------------------------------------------------------------ S3 clients
export interface S3UrlParts { url: string }
export function s3ObjectUrl(cfg: S3Config, key: string): string {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const endpoint = (cfg.endpoint ?? "").replace(/\/+$/, "");
  if (endpoint) {
    // Path-style for custom endpoints (MinIO, R2, etc.)
    return `${endpoint}/${encodeURIComponent(cfg.bucket)}/${encodedKey}`;
  }
  // Virtual-host style for AWS
  return `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com/${encodedKey}`;
}
export function s3ListUrl(cfg: S3Config, prefix: string): string {
  const endpoint = (cfg.endpoint ?? "").replace(/\/+$/, "");
  const base = endpoint ? `${endpoint}/${encodeURIComponent(cfg.bucket)}` : `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com`;
  const qs = new URLSearchParams({ "list-type": "2" });
  if (prefix) qs.set("prefix", prefix);
  return `${base}?${qs.toString()}`;
}
async function s3Fetch(cfg: S3Config, method: string, url: string, body: Uint8Array | undefined, fetchFn: FetchFn, contentType?: string): Promise<Response> {
  const bodyHash = await sha256Hex(body ?? "");
  const headers: Record<string, string> = {};
  if (contentType) headers["Content-Type"] = contentType;
  const signed = await signS3Request({ method, url, region: cfg.region || "us-east-1", service: "s3", accessKey: cfg.accessKey, secretKey: cfg.secretKey, bodyHash, headers });
  let res: Response;
  try { res = await fetchFn(url, { method, headers: signed, body: body ? (body as unknown as BodyInit) : undefined }); }
  catch (e) { throw new SaveError(e instanceof Error ? e.message : "Network error talking to S3.", { hint: CORS_EXPLAINER }); }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 403) throw new SaveError("S3 credentials rejected or permission denied (403).", { status: 403 });
    if (res.status === 404) throw new SaveError("S3 object or bucket not found (404).", { status: 404 });
    throw new SaveError(`S3 request failed (${res.status})${text ? `: ${text.slice(0, 200)}` : ""}`, { status: res.status });
  }
  return res;
}
export async function s3Put(cfg: S3Config, key: string, bytes: Uint8Array, fetchFn: FetchFn = fetch): Promise<void> {
  await s3Fetch(cfg, "PUT", s3ObjectUrl(cfg, key), bytes, fetchFn, "application/octet-stream");
}
export async function s3Get(cfg: S3Config, key: string, fetchFn: FetchFn = fetch): Promise<Uint8Array> {
  const res = await s3Fetch(cfg, "GET", s3ObjectUrl(cfg, key), undefined, fetchFn);
  return new Uint8Array(await res.arrayBuffer());
}
export async function s3List(cfg: S3Config, prefix: string, fetchFn: FetchFn = fetch): Promise<string[]> {
  const res = await s3Fetch(cfg, "GET", s3ListUrl(cfg, prefix), undefined, fetchFn);
  return parseS3ListXml(await res.text());
}
