"use client";

import { useEffect, useState } from "react";
import { ActionButton, ErrorBox, inputClass, labelClass } from "@/components/ui";
import { listProjects, newProjectId, saveProject, type Project } from "@/lib/tools/ide";
import {
  SaveError,
  buildProjectZip,
  filesFromZip,
  forgetSaveAnywhereDestination,
  ghCreateGist,
  ghSaveProjectToRepo,
  githubGistPayload,
  loadSaveAnywhereConfig,
  s3Get,
  s3List,
  s3Put,
  saveDestinationConfig,
  slugifyProjectName,
  webdavGet,
  webdavList,
  webdavPut,
  type PropfindEntry,
  type S3Config,
  type WebDavConfig,
} from "@/lib/tools/saveanywhere";

interface Status { kind: "idle" | "working" | "success" | "error"; text: string; hint?: string; url?: string }
const idle: Status = { kind: "idle", text: "" };

function StatusLine({ s }: { s: Status }) {
  if (s.kind === "idle") return null;
  if (s.kind === "error") return <div><ErrorBox message={s.text} />{s.hint ? <p className="mt-1 text-xs text-zinc-400">{s.hint}</p> : null}</div>;
  return (
    <p role="status" className={`text-sm ${s.kind === "success" ? "text-lime-300" : "text-zinc-400"}`}>
      {s.text}{" "}
      {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="text-cyan-300 underline underline-offset-2">Open →</a> : null}
    </p>
  );
}
async function importZipBytes(bytes: Uint8Array, nameHint: string, setStatus: (s: Status) => void, setProjects: (fn: (prev: Project[]) => Project[]) => void): Promise<void> {
  const files = filesFromZip(bytes);
  if (files.length === 0) { setStatus({ kind: "error", text: "No text files found in that .zip." }); return; }
  const p: Project = { id: newProjectId(), name: nameHint.replace(/\.zip$/i, "") || "Imported Project", files, updatedAt: Date.now() };
  await saveProject(p);
  setProjects((prev) => [p, ...prev]);
  setStatus({ kind: "success", text: `Imported as a new local project "${p.name}" with ${files.length} file(s). It now appears in the project picker above.` });
}

function errStatus(e: unknown): Status {
  if (e instanceof SaveError) return { kind: "error", text: e.message, hint: e.hint };
  return { kind: "error", text: e instanceof Error ? e.message : "Something went wrong." };
}

type DirHandle = { getDirectoryHandle: (n: string, o?: { create?: boolean }) => Promise<DirHandle>; getFileHandle: (n: string, o?: { create?: boolean }) => Promise<{ createWritable: () => Promise<{ write: (d: string) => Promise<void>; close: () => Promise<void> }> }> };

export function SaveAnywherePanel() {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [savedCfg] = useState(loadSaveAnywhereConfig);

  // GitHub
  const [ghToken, setGhToken] = useState(savedCfg.github?.token ?? "");
  const [repoName, setRepoName] = useState("");
  const [repoPrivate, setRepoPrivate] = useState(true);
  const [gistPublic, setGistPublic] = useState(false);
  const [ghStatus, setGhStatus] = useState<Status>(idle);

  // WebDAV
  const [davUrl, setDavUrl] = useState(savedCfg.webdav?.url ?? "");
  const [davUser, setDavUser] = useState(savedCfg.webdav?.username ?? "");
  const [davPass, setDavPass] = useState(savedCfg.webdav?.password ?? "");
  const [davStatus, setDavStatus] = useState<Status>(idle);
  const [davFiles, setDavFiles] = useState<PropfindEntry[]>([]);

  // S3
  const [s3Endpoint, setS3Endpoint] = useState(savedCfg.s3?.endpoint ?? "");
  const [s3Bucket, setS3Bucket] = useState(savedCfg.s3?.bucket ?? "");
  const [s3Region, setS3Region] = useState(savedCfg.s3?.region ?? "us-east-1");
  const [s3Access, setS3Access] = useState(savedCfg.s3?.accessKey ?? "");
  const [s3Secret, setS3Secret] = useState(savedCfg.s3?.secretKey ?? "");
  const [s3Status, setS3Status] = useState<Status>(idle);
  const [s3Keys, setS3Keys] = useState<string[]>([]);

  const [localStatus, setLocalStatus] = useState<Status>(idle);
  const [hasDirPicker] = useState(() => typeof window !== "undefined" && "showDirectoryPicker" in window);

  const project = projects.find((p) => p.id === projectId) ?? null;

  useEffect(() => {
    void listProjects().then((list) => {
      setProjects(list);
      if (list[0]) { setProjectId(list[0].id); setRepoName(slugifyProjectName(list[0].name)); }
    });
  }, []);

  const davCfg = (): WebDavConfig => ({ url: davUrl.trim(), username: davUser, password: davPass });
  const s3Cfg = (): S3Config => ({ endpoint: s3Endpoint.trim(), bucket: s3Bucket.trim(), region: s3Region.trim() || "us-east-1", accessKey: s3Access.trim(), secretKey: s3Secret });

  // ---- GitHub actions
  async function saveToGithub() {
    if (!project) return;
    setGhStatus({ kind: "working", text: "Saving files to GitHub, one commit per file…" });
    try {
      const url = await ghSaveProjectToRepo(ghToken.trim(), project, repoName.trim() || slugifyProjectName(project.name), repoPrivate);
      setGhStatus({ kind: "success", text: "Saved to GitHub.", url });
    } catch (e) { setGhStatus(errStatus(e)); }
  }
  async function saveAsGist() {
    if (!project) return;
    setGhStatus({ kind: "working", text: "Creating gist…" });
    try {
      const gist = await ghCreateGist(ghToken.trim(), githubGistPayload(project.files, `Saved from lousuper.dev Code Lab — ${project.name}`, gistPublic));
      setGhStatus({ kind: "success", text: "Saved as a gist.", url: gist.html_url });
    } catch (e) { setGhStatus(errStatus(e)); }
  }

  // ---- WebDAV actions
  async function davSaveZip() {
    if (!project) return;
    setDavStatus({ kind: "working", text: "Uploading .zip over WebDAV…" });
    try { await webdavPut(davCfg(), `${slugifyProjectName(project.name)}.zip`, buildProjectZip(project)); setDavStatus({ kind: "success", text: "Saved project .zip to WebDAV." }); }
    catch (e) { setDavStatus(errStatus(e)); }
  }
  async function davSaveFiles() {
    if (!project) return;
    setDavStatus({ kind: "working", text: "Uploading files individually…" });
    try {
      const base = slugifyProjectName(project.name);
      for (const f of project.files) await webdavPut(davCfg(), `${base}/${f.path}`, f.content);
      setDavStatus({ kind: "success", text: `Saved ${project.files.length} file(s) individually to WebDAV.` });
    } catch (e) { setDavStatus(errStatus(e)); }
  }
  async function davList() {
    setDavStatus({ kind: "working", text: "Listing WebDAV folder…" });
    try { const entries = await webdavList(davCfg(), ""); setDavFiles(entries); setDavStatus({ kind: "success", text: `Found ${entries.length} entr${entries.length === 1 ? "y" : "ies"}.` }); }
    catch (e) { setDavStatus(errStatus(e)); }
  }
  async function davLoad(href: string) {
    setDavStatus({ kind: "working", text: "Downloading and importing…" });
    try {
      // href may be absolute path; strip up to base path if possible, else use href filename
      let path = href;
      try { path = decodeURIComponent(new URL(href, davUrl).pathname); } catch { /* keep */ }
      const basePath = (() => { try { return new URL(davUrl).pathname.replace(/\/+$/, ""); } catch { return ""; } })();
      if (basePath && path.startsWith(basePath)) path = path.slice(basePath.length).replace(/^\//, "");
      const bytes = await webdavGet(davCfg(), path);
      await importZipBytes(bytes, path.split("/").pop() ?? "WebDAV Project", setDavStatus, setProjects);
    } catch (e) { setDavStatus(errStatus(e)); }
  }

  // ---- S3 actions
  async function s3SaveZip() {
    if (!project) return;
    setS3Status({ kind: "working", text: "Uploading .zip to S3…" });
    try { await s3Put(s3Cfg(), `${slugifyProjectName(project.name)}.zip`, buildProjectZip(project)); setS3Status({ kind: "success", text: "Saved project .zip to S3." }); }
    catch (e) { setS3Status(errStatus(e)); }
  }
  async function s3ListKeys() {
    setS3Status({ kind: "working", text: "Listing bucket…" });
    try { const keys = await s3List(s3Cfg(), ""); setS3Keys(keys); setS3Status({ kind: "success", text: `Found ${keys.length} object(s).` }); }
    catch (e) { setS3Status(errStatus(e)); }
  }
  async function s3Load(key: string) {
    setS3Status({ kind: "working", text: "Downloading and importing…" });
    try { const bytes = await s3Get(s3Cfg(), key); await importZipBytes(bytes, key.split("/").pop() ?? "S3 Project", setS3Status, setProjects); }
    catch (e) { setS3Status(errStatus(e)); }
  }

  // ---- Local folder
  async function saveToFolder() {
    if (!project) return;
    setLocalStatus({ kind: "working", text: "Writing files to the folder you picked…" });
    try {
      const picker = (window as unknown as { showDirectoryPicker: () => Promise<DirHandle> }).showDirectoryPicker;
      const root = await picker();
      for (const f of project.files) {
        const parts = f.path.split("/");
        let dir = root;
        for (const seg of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(seg, { create: true });
        const fh = await dir.getFileHandle(parts[parts.length - 1], { create: true });
        const w = await fh.createWritable();
        await w.write(f.content);
        await w.close();
      }
      setLocalStatus({ kind: "success", text: `Wrote ${project.files.length} file(s) to the picked folder.` });
    } catch (e) { setLocalStatus(errStatus(e)); }
  }

  const sectionClass = "rounded-lg border border-line bg-pane p-3 space-y-3";
  const hClass = "font-display text-sm font-semibold text-zinc-100";

  return (
    <section className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-400/5">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-2 px-3 py-2.5 text-left">
        <span className="font-display text-sm font-bold tracking-wide text-zinc-100">SAVE ANYWHERE</span>
        <span className="rounded bg-fuchsia-400 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-widest text-void">ESCAPE HATCH</span>
        <span className="ml-auto text-xs text-zinc-400">{open ? "Hide ▾" : "Show ▸"}</span>
      </button>
      {open ? (
        <div className="space-y-4 px-3 pb-3">
          <p className="rounded-md border border-cyan-400/30 bg-cyan-400/5 px-3 py-2 text-sm leading-relaxed text-zinc-300">
            Saves go straight from your browser to your own accounts. lousuper.dev&apos;s server never sees your files or your keys — credentials live only in this browser, and Forget wipes them.
          </p>
          <div>
            <label className={labelClass} htmlFor="saveanywhere-project">Project to export</label>
            <select id="saveanywhere-project" value={projectId} onChange={(e) => { setProjectId(e.target.value); const p = projects.find((x) => x.id === e.target.value); if (p) setRepoName(slugifyProjectName(p.name)); }} className="rounded-lg border border-line bg-field px-3 py-2 font-display text-sm font-semibold text-zinc-100 outline-none focus:border-cyan-400" aria-label="Project to export">
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {projects.length === 0 ? <p className="mt-1 text-xs text-zinc-500">No projects found yet.</p> : null}
          </div>

          {/* GitHub */}
          <div className={sectionClass}>
            <h3 className={hClass}>GitHub</h3>
            <div>
              <label className={labelClass} htmlFor="sa-gh-token">Personal access token</label>
              <input id="sa-gh-token" type="password" className={inputClass} value={ghToken} onChange={(e) => setGhToken(e.target.value)} autoComplete="off" />
              <p className="mt-1 text-xs text-zinc-500">Create a fine-grained token with Contents read/write on your repos at github.com → Settings → Developer settings.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="sa-gh-repo">Repository name</label>
              <input id="sa-gh-repo" className={inputClass} value={repoName} onChange={(e) => setRepoName(e.target.value)} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={repoPrivate} onChange={(e) => setRepoPrivate(e.target.checked)} className="h-4 w-4 accent-cyan-400" /> Private repository</label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={gistPublic} onChange={(e) => setGistPublic(e.target.checked)} className="h-4 w-4 accent-cyan-400" /> Public gist (unchecked = secret gist)</label>
            <div className="flex flex-wrap gap-2">
              <ActionButton onClick={() => { saveDestinationConfig("github", { token: ghToken }); setGhStatus({ kind: "success", text: "Token remembered in this browser only." }); }}>Remember</ActionButton>
              <ActionButton onClick={() => { forgetSaveAnywhereDestination("github"); setGhToken(""); setGhStatus({ kind: "success", text: "Token forgotten from this browser." }); }}>Forget</ActionButton>
              <ActionButton primary onClick={() => void saveToGithub()}>Save project to GitHub</ActionButton>
              <ActionButton onClick={() => void saveAsGist()}>Save as Gist</ActionButton>
            </div>
            <StatusLine s={ghStatus} />
          </div>

          {/* WebDAV */}
          <div className={sectionClass}>
            <h3 className={hClass}>WebDAV <span className="font-normal text-zinc-400">(Nextcloud, ownCloud, any WebDAV server)</span></h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className={labelClass} htmlFor="sa-dav-url">Base URL</label><input id="sa-dav-url" className={inputClass} value={davUrl} onChange={(e) => setDavUrl(e.target.value)} placeholder="https://cloud.example.com/remote.php/dav/files/you/" /></div>
              <div><label className={labelClass} htmlFor="sa-dav-user">Username</label><input id="sa-dav-user" className={inputClass} value={davUser} onChange={(e) => setDavUser(e.target.value)} autoComplete="off" /></div>
              <div><label className={labelClass} htmlFor="sa-dav-pass">Password / app password</label><input id="sa-dav-pass" type="password" className={inputClass} value={davPass} onChange={(e) => setDavPass(e.target.value)} autoComplete="off" /></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionButton onClick={() => { saveDestinationConfig("webdav", davCfg()); setDavStatus({ kind: "success", text: "WebDAV details remembered in this browser only." }); }}>Remember</ActionButton>
              <ActionButton onClick={() => { forgetSaveAnywhereDestination("webdav"); setDavUrl(""); setDavUser(""); setDavPass(""); setDavStatus({ kind: "success", text: "WebDAV details forgotten from this browser." }); }}>Forget</ActionButton>
              <ActionButton primary onClick={() => void davSaveZip()}>Save project (.zip)</ActionButton>
              <ActionButton onClick={() => void davSaveFiles()}>Save files individually</ActionButton>
              <ActionButton onClick={() => void davList()}>List files</ActionButton>
            </div>
            <StatusLine s={davStatus} />
            {davFiles.length > 0 ? (
              <ul className="space-y-1 text-sm text-zinc-300">
                {davFiles.map((f) => (
                  <li key={f.href} className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-mono text-xs">{f.href}{f.isCollection ? " (folder)" : ""}</span>{!f.isCollection && f.href.endsWith(".zip") ? <ActionButton onClick={() => void davLoad(f.href)}>Load</ActionButton> : null}</li>
                ))}
              </ul>
            ) : null}
            <p className="text-xs text-zinc-500">Load imports a .zip back into a new local project.</p>
          </div>

          {/* S3 */}
          <div className={sectionClass}>
            <h3 className={hClass}>S3-compatible storage</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass} htmlFor="sa-s3-endpoint">Endpoint (blank = AWS)</label><input id="sa-s3-endpoint" className={inputClass} value={s3Endpoint} onChange={(e) => setS3Endpoint(e.target.value)} placeholder="https://… (custom endpoints use path-style)" /></div>
              <div><label className={labelClass} htmlFor="sa-s3-bucket">Bucket</label><input id="sa-s3-bucket" className={inputClass} value={s3Bucket} onChange={(e) => setS3Bucket(e.target.value)} /></div>
              <div><label className={labelClass} htmlFor="sa-s3-region">Region</label><input id="sa-s3-region" className={inputClass} value={s3Region} onChange={(e) => setS3Region(e.target.value)} /></div>
              <div><label className={labelClass} htmlFor="sa-s3-access">Access key</label><input id="sa-s3-access" className={inputClass} value={s3Access} onChange={(e) => setS3Access(e.target.value)} autoComplete="off" /></div>
              <div><label className={labelClass} htmlFor="sa-s3-secret">Secret key</label><input id="sa-s3-secret" type="password" className={inputClass} value={s3Secret} onChange={(e) => setS3Secret(e.target.value)} autoComplete="off" /></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionButton onClick={() => { saveDestinationConfig("s3", s3Cfg()); setS3Status({ kind: "success", text: "S3 details remembered in this browser only." }); }}>Remember</ActionButton>
              <ActionButton onClick={() => { forgetSaveAnywhereDestination("s3"); setS3Endpoint(""); setS3Bucket(""); setS3Access(""); setS3Secret(""); setS3Status({ kind: "success", text: "S3 details forgotten from this browser." }); }}>Forget</ActionButton>
              <ActionButton primary onClick={() => void s3SaveZip()}>Save project (.zip)</ActionButton>
              <ActionButton onClick={() => void s3ListKeys()}>List files</ActionButton>
            </div>
            <StatusLine s={s3Status} />
            {s3Keys.length > 0 ? (
              <ul className="space-y-1 text-sm text-zinc-300">
                {s3Keys.map((k) => (
                  <li key={k} className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-mono text-xs">{k}</span>{k.endsWith(".zip") ? <ActionButton onClick={() => void s3Load(k)}>Load</ActionButton> : null}</li>
                ))}
              </ul>
            ) : null}
            <p className="text-xs text-zinc-500">Load imports a .zip back into a new local project. Custom endpoints use path-style URLs; blank endpoint uses AWS virtual-host style.</p>
          </div>

          {/* Local folder */}
          {hasDirPicker ? (
            <div className={sectionClass}>
              <h3 className={hClass}>Local folder</h3>
              <p className="text-sm text-zinc-400">Write the project straight to a folder on this device — no account, no network.</p>
              <ActionButton primary onClick={() => void saveToFolder()}>Pick a folder &amp; save project files</ActionButton>
              <StatusLine s={localStatus} />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
export default SaveAnywherePanel;
