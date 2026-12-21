"use client";

import { useMemo, useState } from "react";
import { zipSync, unzipSync, strToU8 } from "fflate";
import { ActionButton, CopyButton, ErrorBox, Field, inputClass } from "@/components/ui";
import {
  Md5, Sha1, Sha256, normalizeChecksum, formatSize,
  detectFileType, imageDimensions, fileExtension,
  planRenames, planParts, partFileName, validateManifest,
  type RenameOptions, type SplitManifest,
} from "@/lib/tools/filetools";

const hintClass = "text-sm text-zinc-400";
const monoClass = "font-mono text-sm break-all";

function dl(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const CHUNK = 4 * 1024 * 1024;

async function hashBlob(blob: Blob, onProgress?: (fraction: number) => void): Promise<{ md5: string; sha1: string; sha256: string }> {
  const md5 = new Md5(), sha1 = new Sha1(), sha256 = new Sha256();
  let offset = 0;
  while (offset < blob.size) {
    const slice = blob.slice(offset, Math.min(blob.size, offset + CHUNK));
    const bytes = new Uint8Array(await slice.arrayBuffer());
    md5.update(bytes); sha1.update(bytes); sha256.update(bytes);
    offset += bytes.length;
    onProgress?.(blob.size === 0 ? 1 : offset / blob.size);
  }
  if (blob.size === 0) { md5.update(new Uint8Array(0)); }
  return { md5: md5.digestHex(), sha1: sha1.digestHex(), sha256: sha256.digestHex() };
}

async function sha256Blob(blob: Blob): Promise<string> {
  const h = new Sha256();
  let offset = 0;
  while (offset < blob.size) {
    const slice = blob.slice(offset, Math.min(blob.size, offset + CHUNK));
    h.update(new Uint8Array(await slice.arrayBuffer()));
    offset += CHUNK;
  }
  return h.digestHex();
}

/* ------------------------------ Batch Renamer ----------------------------- */

export function BatchRenamer() {
  const [files, setFiles] = useState<File[]>([]);
  const [opts, setOpts] = useState<RenameOptions>({ find: "", replace: "", matchCase: false, caseMode: "keep", prefix: "", suffix: "", numbering: "none", numberStart: 1, numberPadding: 3, newExtension: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => planRenames(files.map((f) => f.name), opts), [files, opts]);
  const problems = plan.filter((r) => r.problem).length;
  const totalSize = files.reduce((s, f) => s + f.size, 0);
  const set = (patch: Partial<RenameOptions>) => setOpts((o) => ({ ...o, ...patch }));

  async function downloadZip() {
    setError(null);
    if (problems > 0) { setError(`Fix the ${problems} flagged name${problems === 1 ? "" : "s"} first — the plan above says what's wrong with each.`); return; }
    if (totalSize > 200 * 1024 * 1024) { setError(`This batch is ${formatSize(totalSize)}. The ZIP is built in memory, so batches over about 200 MB belong in the Save-to-folder option instead (Chrome/Edge) or in smaller batches.`); return; }
    setBusy(true);
    try {
      const data: Record<string, Uint8Array> = {};
      for (let i = 0; i < files.length; i++) data[plan[i].newName] = new Uint8Array(await files[i].arrayBuffer());
      dl(new Blob([zipSync(data) as BlobPart], { type: "application/zip" }), "renamed-files.zip");
    } catch { setError("Could not build the ZIP — the batch may be too large for this device's memory. Try Save to folder, or split the batch."); }
    finally { setBusy(false); }
  }

  async function saveToFolder() {
    setError(null);
    if (problems > 0) { setError(`Fix the ${problems} flagged name${problems === 1 ? "" : "s"} first.`); return; }
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
    if (!picker) { setError("This browser can't write straight to a folder (that's Chrome and Edge on a computer). Use Download as ZIP instead."); return; }
    setBusy(true);
    try {
      const dir = await picker();
      for (let i = 0; i < files.length; i++) {
        const handle = await dir.getFileHandle(plan[i].newName, { create: true });
        const writable = await (handle as FileSystemFileHandle & { createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }).createWritable();
        await writable.write(files[i]);
        await writable.close();
      }
    } catch (e) { if (e instanceof DOMException && e.name === "AbortError") { /* user cancelled the picker */ } else setError("Saving to the folder failed partway — check which files landed and re-run for the rest."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <Field label="Files to rename">
        <input type="file" multiple className={inputClass} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
      </Field>
      <p className={hintClass}>Only the names are read until you download — contents are never touched during planning. Practical ceiling: batches up to ~200 MB for the ZIP download; larger batches can go straight to a folder in Chrome/Edge.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Find in names"><input className={inputClass} value={opts.find} onChange={(e) => set({ find: e.target.value })} placeholder="IMG_" /></Field>
        <Field label="Replace with"><input className={inputClass} value={opts.replace} onChange={(e) => set({ replace: e.target.value })} placeholder="holiday-" /></Field>
        <Field label="Letter case">
          <select className={inputClass} value={opts.caseMode} onChange={(e) => set({ caseMode: e.target.value as RenameOptions["caseMode"] })}>
            <option value="keep">Keep as-is</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option><option value="title">Title Case</option>
          </select>
        </Field>
        <Field label="Numbering">
          <select className={inputClass} value={opts.numbering} onChange={(e) => set({ numbering: e.target.value as RenameOptions["numbering"] })}>
            <option value="none">None</option><option value="prefix">Number first (001_name)</option><option value="suffix">Number last (name_001)</option>
          </select>
        </Field>
        <Field label="Prefix"><input className={inputClass} value={opts.prefix} onChange={(e) => set({ prefix: e.target.value })} /></Field>
        <Field label="Suffix"><input className={inputClass} value={opts.suffix} onChange={(e) => set({ suffix: e.target.value })} /></Field>
        <Field label="Start numbers at"><input type="number" className={inputClass} value={opts.numberStart} onChange={(e) => set({ numberStart: Number(e.target.value) || 0 })} /></Field>
        <Field label="New extension (blank = keep, - = remove)"><input className={inputClass} value={opts.newExtension} onChange={(e) => set({ newExtension: e.target.value })} placeholder="jpg" /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" checked={opts.matchCase} onChange={(e) => set({ matchCase: e.target.checked })} /> Find is case-sensitive
      </label>
      {error && <ErrorBox message={error} />}
      {files.length > 0 && (
        <>
          <div className="max-h-80 overflow-auto rounded-lg border border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-zinc-400"><th className="p-2">Current name</th><th className="p-2">New name</th><th className="p-2">Status</th></tr></thead>
              <tbody>
                {plan.map((row, i) => (
                  <tr key={i} className="border-t border-zinc-800/60">
                    <td className="p-2 font-mono text-xs break-all">{row.oldName}</td>
                    <td className="p-2 font-mono text-xs break-all">{row.newName}</td>
                    <td className="p-2 text-xs">{row.problem ? <span className="text-red-300">{row.problem}</span> : row.newName === row.oldName ? <span className="text-zinc-500">unchanged</span> : <span className="text-emerald-300">ready</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-3">
            <ActionButton onClick={downloadZip}>{busy ? "Working…" : "Download renamed ZIP"}</ActionButton>
            <ActionButton onClick={saveToFolder}>Save to a folder (Chrome/Edge)</ActionButton>
          </div>
          <p className={hintClass}>Your originals are never renamed in place — a browser can&apos;t do that. You get renamed copies; delete the originals when you&apos;re happy.</p>
        </>
      )}
    </div>
  );
}

/* ------------------------------ File Checksum ----------------------------- */

export function FileChecksum() {
  const [mode, setMode] = useState<"file" | "text">("file");
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ md5: string; sha1: string; sha256: string; label: string } | null>(null);
  const [expected, setExpected] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function hashFile(file: File) {
    setError(null); setResult(null); setProgress(0);
    try {
      const hashes = await hashBlob(file, setProgress);
      setResult({ ...hashes, label: `${file.name} (${formatSize(file.size)})` });
    } catch { setError("That file couldn't be read — it may have been moved or deleted after you picked it. Choose it again."); }
    finally { setProgress(null); }
  }

  async function hashText() {
    const bytes = strToU8(text);
    const md5 = new Md5(), sha1 = new Sha1(), sha256 = new Sha256();
    md5.update(bytes); sha1.update(bytes); sha256.update(bytes);
    setResult({ md5: md5.digestHex(), sha1: sha1.digestHex(), sha256: sha256.digestHex(), label: `Text (${bytes.length} bytes, UTF-8)` });
  }

  const wanted = normalizeChecksum(expected);
  const verdict = (hash: string) => {
    if (!wanted) return null;
    return wanted === hash ? <span className="text-emerald-300 font-semibold">✓ MATCH</span> : <span className="text-zinc-500">no match</span>;
  };
  const anyMatch = result && wanted && (wanted === result.md5 || wanted === result.sha1 || wanted === result.sha256);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton onClick={() => setMode("file")}>Hash a file</ActionButton>
        <ActionButton onClick={() => setMode("text")}>Hash text</ActionButton>
      </div>
      {mode === "file" ? (
        <Field label="File to hash">
          <input type="file" className={inputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void hashFile(f); }} />
        </Field>
      ) : (
        <>
          <Field label="Text to hash"><textarea className={inputClass} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text…" /></Field>
          <ActionButton onClick={hashText}>Hash this text</ActionButton>
        </>
      )}
      <p className={hintClass}>Files are read in 4 MB slices, so even a multi-gigabyte ISO never sits in memory — hashing just takes as long as your disk and CPU need. Practical ceiling: about 2 GB per file in this tab. MD5 and SHA-1 are included because the world still publishes them; for proof a file wasn&apos;t tampered with, trust SHA-256.</p>
      {progress !== null && <p className={hintClass}>Hashing… {Math.round(progress * 100)}%</p>}
      {error && <ErrorBox message={error} />}
      {result && (
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">{result.label}</p>
          {([["MD5", result.md5], ["SHA-1", result.sha1], ["SHA-256", result.sha256]] as const).map(([name, hash]) => (
            <div key={name} className="rounded-lg border border-zinc-800 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-zinc-200">{name}</span>
                <span className="flex items-center gap-2"><span className="text-xs">{verdict(hash)}</span><CopyButton text={hash} /></span>
              </div>
              <p className={monoClass}>{hash}</p>
            </div>
          ))}
          <Field label="Check against an expected checksum (optional)">
            <input className={inputClass} value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Paste the checksum the download page published…" />
          </Field>
          {wanted && (
            <p className="text-sm">{anyMatch
              ? <span className="text-emerald-300 font-semibold">✓ Verdict: MATCH — your file is byte-for-byte identical to the one that checksum came from.</span>
              : <span className="text-red-300 font-semibold">✗ Verdict: NO MATCH — none of the three digests equals what you pasted. Double-check you copied the whole checksum and picked the right file; if both are right, the file differs from the published one.</span>}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- Splitter & Joiner ---------------------------- */

export function FileSplitterJoiner() {
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [partMB, setPartMB] = useState(25);
  const [splitResult, setSplitResult] = useState<{ manifest: SplitManifest; urls: { name: string; url: string; size: number }[] } | null>(null);
  const [manifest, setManifest] = useState<SplitManifest | null>(null);
  const [joinFiles, setJoinFiles] = useState<File[]>([]);
  const [joinVerdict, setJoinVerdict] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function runSplit() {
    setError(null); setSplitResult(null);
    if (!splitFile) { setError("Choose a file to split first."); return; }
    const partSize = Math.round(partMB * 1024 * 1024);
    let plan;
    try { plan = planParts(splitFile.size, partSize, splitFile.name); }
    catch (e) { setError(e instanceof Error ? e.message : "That split can't be planned."); return; }
    setBusy(true); setStatus(`Hashing ${plan.length} parts…`);
    try {
      const parts: SplitManifest["parts"] = [];
      const urls: { name: string; url: string; size: number }[] = [];
      for (const part of plan) {
        const blob = splitFile.slice(part.start, part.end);
        const hash = await sha256Blob(blob);
        parts.push({ name: part.name, size: part.end - part.start, sha256: hash });
        urls.push({ name: part.name, url: URL.createObjectURL(blob), size: part.end - part.start });
      }
      const whole = await sha256Blob(splitFile);
      setSplitResult({ manifest: { tool: "lousuper.dev/split-decision", version: 1, name: splitFile.name, size: splitFile.size, partSize, sha256: whole, parts }, urls });
      setStatus(null);
    } catch { setError("Splitting failed while reading the file — it may have changed on disk. Pick it again and retry."); setStatus(null); }
    finally { setBusy(false); }
  }

  async function loadManifest(file: File) {
    setError(null);
    try { setManifest(validateManifest(JSON.parse(await file.text()))); }
    catch (e) { setManifest(null); setError(e instanceof Error ? e.message : "That manifest couldn't be read."); }
  }

  async function runJoin() {
    setError(null); setJoinVerdict(null);
    if (!manifest) { setError("Load the manifest (.json) that came with the parts first — it's the map and the proof."); return; }
    const byName = new Map(joinFiles.map((f) => [f.name, f]));
    const missing = manifest.parts.filter((p) => !byName.has(p.name));
    if (missing.length > 0) { setError(`Missing ${missing.length} part${missing.length === 1 ? "" : "s"}: ${missing.slice(0, 4).map((p) => p.name).join(", ")}${missing.length > 4 ? "…" : ""}. Select every part file and try again.`); return; }
    setBusy(true); setStatus("Checking every part against the manifest…");
    try {
      const ordered: File[] = [];
      for (const part of manifest.parts) {
        const f = byName.get(part.name)!;
        if (f.size !== part.size) { setError(`${part.name} is ${formatSize(f.size)} but the manifest says ${formatSize(part.size)} — that part is incomplete or from a different set.`); setStatus(null); return; }
        const hash = await sha256Blob(f);
        if (hash !== part.sha256) { setError(`${part.name} doesn't match its manifest hash — that part is damaged or swapped. Ask for that one part again; the rest are fine.`); setStatus(null); return; }
        ordered.push(f);
      }
      setStatus("Parts verified — checking the rebuilt file…");
      const joined = new Blob(ordered);
      const whole = await sha256Blob(joined);
      if (whole !== manifest.sha256) { setJoinVerdict("✗ The parts each verified, but the rebuilt file's whole-file hash doesn't match the manifest. That's not supposed to happen — don't trust this copy; re-download the set."); setStatus(null); return; }
      setJoinVerdict(`✓ Verified: ${manifest.parts.length} parts rebuilt ${manifest.name} (${formatSize(manifest.size)}) and the SHA-256 matches the manifest exactly.`);
      dl(joined, manifest.name);
      setStatus(null);
    } catch { setError("Joining failed while reading the parts — one may have changed on disk. Re-select and retry."); setStatus(null); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-zinc-100">Split a file</h3>
        <Field label="File to split"><input type="file" className={inputClass} onChange={(e) => setSplitFile(e.target.files?.[0] ?? null)} /></Field>
        <Field label="Size of each part (MB)"><input type="number" min={1} className={inputClass} value={partMB} onChange={(e) => setPartMB(Math.max(1, Number(e.target.value) || 1))} /></Field>
        <ActionButton onClick={runSplit}>{busy ? "Working…" : "Split it"}</ActionButton>
        <p className={hintClass}>Parts are lazy slices of the original — splitting never loads the whole file into memory. Send the parts however you like (they pair well with THE HANDOFF), and always send the manifest too: it carries each part&apos;s SHA-256 so damage is caught at join time, naming the exact part. Practical ceiling: 999 parts; joining rebuilds one file in the browser, comfortable to about 2 GB.</p>
        {splitResult && (
          <div className="space-y-2">
            <p className="text-sm text-emerald-300">Split into {splitResult.urls.length} parts.</p>
            <div className="flex flex-wrap gap-2">
              <ActionButton onClick={() => dl(new Blob([JSON.stringify(splitResult.manifest, null, 2)], { type: "application/json" }), `${splitResult.manifest.name}.split.json`)}>Download the manifest (send this too!)</ActionButton>
              {splitResult.urls.map((u) => (
                <a key={u.name} href={u.url} download={u.name} className="rounded-md border border-zinc-700 px-3 py-2 text-sm text-cyan-300">{u.name} ({formatSize(u.size)})</a>
              ))}
            </div>
          </div>
        )}
      </section>
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-zinc-100">Join parts back</h3>
        <Field label="Manifest (.split.json)"><input type="file" accept=".json,application/json" className={inputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadManifest(f); }} /></Field>
        <Field label="All the part files"><input type="file" multiple className={inputClass} onChange={(e) => setJoinFiles(Array.from(e.target.files ?? []))} /></Field>
        <ActionButton onClick={runJoin}>{busy ? "Working…" : "Verify and join"}</ActionButton>
        {joinVerdict && <p className="text-sm text-emerald-300">{joinVerdict}</p>}
      </section>
      {status && <p className={hintClass}>{status}</p>}
      {error && <ErrorBox message={error} />}
    </div>
  );
}

/* ------------------------------ Archive Studio ---------------------------- */

export function ArchiveStudio() {
  const [mode, setMode] = useState<"create" | "extract">("create");
  const [files, setFiles] = useState<File[]>([]);
  const [zipName, setZipName] = useState("archive");
  const [compress, setCompress] = useState(true);
  const [entries, setEntries] = useState<{ name: string; data: Uint8Array }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const total = files.reduce((s, f) => s + f.size, 0);

  async function create() {
    setError(null);
    if (files.length === 0) { setError("Add at least one file first."); return; }
    if (total > 300 * 1024 * 1024) { setError(`That's ${formatSize(total)} of files. A ZIP is assembled in memory here, so the honest ceiling is about 300 MB — split the job into a few archives.`); return; }
    setBusy(true);
    try {
      const data: Record<string, Uint8Array> = {};
      for (const f of files) data[f.name] = new Uint8Array(await f.arrayBuffer());
      const name = (zipName.trim() || "archive").replace(/\.zip$/i, "");
      dl(new Blob([zipSync(data, { level: compress ? 6 : 0 }) as BlobPart], { type: "application/zip" }), `${name}.zip`);
    } catch { setError("Building the ZIP failed — most likely the batch is too big for this device's memory. Try fewer or smaller files."); }
    finally { setBusy(false); }
  }

  async function extract(file: File) {
    setError(null); setEntries(null);
    if (file.size > 300 * 1024 * 1024) { setError(`That archive is ${formatSize(file.size)}. Extraction happens in memory here, so the honest ceiling is about 300 MB — a desktop archive tool is the right call for bigger jobs.`); return; }
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const unzipped = unzipSync(bytes);
      const list = Object.entries(unzipped).filter(([name]) => !name.endsWith("/")).map(([name, data]) => ({ name, data }));
      if (list.length === 0) { setError("That ZIP opened, but it contains no files — only folders, or nothing at all."); return; }
      setEntries(list);
    } catch { setError("That file couldn't be opened as a ZIP. It may be corrupt, password-protected (encrypted ZIPs aren't supported here), or a different format wearing a .zip name — THE REAL DEAL (the file inspector) can tell you what it really is."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton onClick={() => setMode("create")}>Make a ZIP</ActionButton>
        <ActionButton onClick={() => setMode("extract")}>Open a ZIP</ActionButton>
      </div>
      {mode === "create" ? (
        <>
          <Field label="Files to pack"><input type="file" multiple className={inputClass} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /></Field>
          {files.length > 0 && <p className={hintClass}>{files.length} file{files.length === 1 ? "" : "s"}, {formatSize(total)} before packing.</p>}
          <Field label="Archive name"><input className={inputClass} value={zipName} onChange={(e) => setZipName(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={compress} onChange={(e) => setCompress(e.target.checked)} /> Compress (smaller ZIP; uncheck to store files as-is, faster for photos/video)
          </label>
          <ActionButton onClick={create}>{busy ? "Packing…" : "Build and download the ZIP"}</ActionButton>
        </>
      ) : (
        <>
          <Field label="ZIP file to open"><input type="file" accept=".zip,application/zip" className={inputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void extract(f); }} /></Field>
          {busy && <p className={hintClass}>Opening…</p>}
          {entries && (
            <div className="space-y-2">
              <p className="text-sm text-zinc-300">{entries.length} file{entries.length === 1 ? "" : "s"} inside, {formatSize(entries.reduce((s, e) => s + e.data.length, 0))} unpacked.</p>
              {entries.map((entry) => (
                <div key={entry.name} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 p-2">
                  <span className="font-mono text-xs break-all">{entry.name}</span>
                  <span className="flex items-center gap-2 text-xs text-zinc-400">{formatSize(entry.data.length)}
                    <button className="rounded-md border border-zinc-700 px-2 py-1 text-cyan-300" onClick={() => dl(new Blob([entry.data as BlobPart]), entry.name.split("/").pop() || "file")}>Download</button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <p className={hintClass}>ZIP is the universal format and the one this studio speaks. RAR and 7z files can be identified by THE REAL DEAL, but opening them needs a desktop tool — no clean in-browser library exists for them, and this page won&apos;t pretend otherwise.</p>
      {error && <ErrorBox message={error} />}
    </div>
  );
}

/* ------------------------------ File Inspector ---------------------------- */

export function FileInspector() {
  const [report, setReport] = useState<null | {
    name: string; size: number; browserMime: string; detected: string | null; detectedMime: string | null;
    verdict: string; verdictGood: boolean | null; dims: { width: number; height: number } | null; note?: string; hex: string;
  }>(null);
  const [error, setError] = useState<string | null>(null);

  async function inspect(file: File) {
    setError(null);
    try {
      const head = new Uint8Array(await file.slice(0, 262144).arrayBuffer());
      const detected = detectFileType(head, file.size);
      const ext = fileExtension(file.name);
      const dims = detected ? imageDimensions(head, detected.mime) : null;
      let verdict = "No signature matched — the honest answer is “unknown.” The hex below is the evidence; a desktop tool like TrID keeps a far bigger signature library.";
      let verdictGood: boolean | null = null;
      if (detected) {
        if (!ext) { verdict = `No extension to check against — the bytes say: ${detected.type}.`; verdictGood = true; }
        else if (detected.extensions.includes(ext)) { verdict = `✓ The extension (.${ext}) agrees with the bytes: ${detected.type}.`; verdictGood = true; }
        else { verdict = `⚠ MISMATCH — the name claims .${ext}, but the bytes say: ${detected.type}. Trust the bytes. (Some mismatches are innocent — a .dat that's really a ZIP — but an executable wearing a document's name is how malware travels.)`; verdictGood = false; }
      }
      const hexDump = Array.from(head.subarray(0, 48), (b) => b.toString(16).padStart(2, "0")).join(" ");
      setReport({ name: file.name, size: file.size, browserMime: file.type || "(browser didn't say)", detected: detected?.type ?? null, detectedMime: detected?.mime ?? null, verdict, verdictGood, dims, note: detected?.note, hex: hexDump });
    } catch { setError("That file couldn't be read — it may have been moved after you picked it. Choose it again."); }
  }

  return (
    <div className="space-y-4">
      <Field label="File to inspect">
        <input type="file" className={inputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void inspect(f); }} />
      </Field>
      <p className={hintClass}>Only the first 256 KB are ever read — the signature lives at the front of the file, so this works on a file of any size, instantly. Nothing is uploaded.</p>
      {error && <ErrorBox message={error} />}
      {report && (
        <div className="space-y-3 rounded-lg border border-zinc-800 p-4">
          <p className="text-sm"><span className="text-zinc-400">Name:</span> <span className="font-mono text-xs break-all">{report.name}</span></p>
          <p className="text-sm"><span className="text-zinc-400">Size:</span> {formatSize(report.size)}</p>
          <p className="text-sm"><span className="text-zinc-400">Browser&apos;s guess (from the name):</span> {report.browserMime}</p>
          <p className="text-sm"><span className="text-zinc-400">What the bytes say:</span> {report.detected ?? "Unknown format"}{report.detectedMime ? ` (${report.detectedMime})` : ""}</p>
          {report.dims && <p className="text-sm"><span className="text-zinc-400">Dimensions:</span> {report.dims.width} × {report.dims.height} px</p>}
          {report.note && <p className="text-sm text-zinc-300">{report.note}</p>}
          <p className={`text-sm font-medium ${report.verdictGood === true ? "text-emerald-300" : report.verdictGood === false ? "text-amber-300" : "text-zinc-300"}`}>{report.verdict}</p>
          <p className="text-xs text-zinc-400">First bytes (hex):</p>
          <p className={monoClass}>{report.hex}</p>
        </div>
      )}
    </div>
  );
}
