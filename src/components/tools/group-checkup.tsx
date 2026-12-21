"use client";

import { useMemo, useRef, useState } from "react";
import {
  Sha256,
  parseIceCandidate,
  webrtcFindings,
  hibpRange,
  hibpFinding,
  analyzeHeaders,
  headerGrade,
  parseObservatory,
  inspectDownload,
  summarizeFindings,
  type IceAddress,
  type DownloadReport,
} from "@/lib/tools/checkup";
import { defangUrl } from "@/lib/tools/security";
import type { LabFinding } from "@/lib/tools/seclab";
import { FindingsList } from "./group-seclab";
import { ActionButton, ErrorBox, Field, StatGrid, inputClass, textareaClass } from "@/components/ui";

type CheckId = "webrtc" | "fingerprint" | "breach" | "filehash" | "sitegrade" | "download";
type CheckState = "idle" | "running" | "done";

const CHECK_TITLES: Record<CheckId, string> = {
  webrtc: "1 · What your browser gives away (WebRTC)",
  fingerprint: "2 · Your browser fingerprint",
  breach: "3 · Has this password been burned?",
  filehash: "4 · File reputation — hash it here, look it up there",
  sitegrade: "5 · Grade your own site",
  download: "6 · Download inspector",
};

function CheckCard({ id, state, children }: { id: CheckId; state: CheckState; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-pane p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-zinc-100">{CHECK_TITLES[id]}</h3>
        <span className={state === "done" ? "rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300" : state === "running" ? "rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300" : "rounded-full bg-pane2 px-2.5 py-0.5 text-xs text-zinc-400"}>
          {state === "done" ? "Done" : state === "running" ? "Running…" : "Not run"}
        </span>
      </div>
      {children}
    </section>
  );
}

// ------------------------------------------------------------ Fingerprint --
const FONT_CANDIDATES = ["Arial", "Verdana", "Tahoma", "Trebuchet MS", "Times New Roman", "Georgia", "Garamond", "Courier New", "Comic Sans MS", "Impact", "Helvetica", "Menlo", "Monaco", "Consolas", "Segoe UI", "Roboto", "Ubuntu", "DejaVu Sans", "Calibri", "Cambria"];

interface FingerprintData {
  rows: { label: string; value: string }[];
  canvasHash: string;
  fontsFound: string[];
}

function collectFingerprint(): FingerprintData {
  const rows: { label: string; value: string }[] = [];
  const nav = navigator;
  rows.push({ label: "User agent", value: nav.userAgent });
  rows.push({ label: "Platform", value: nav.platform || "—" });
  rows.push({ label: "Languages", value: nav.languages?.join(", ") || nav.language });
  rows.push({ label: "Timezone", value: Intl.DateTimeFormat().resolvedOptions().timeZone });
  rows.push({ label: "Screen", value: `${screen.width}×${screen.height} @ ${screen.colorDepth}-bit color` });
  rows.push({ label: "CPU threads (reported)", value: String(nav.hardwareConcurrency ?? "—") });
  rows.push({ label: "Device memory (reported)", value: (nav as Navigator & { deviceMemory?: number }).deviceMemory ? `${(nav as Navigator & { deviceMemory?: number }).deviceMemory} GB` : "Not reported" });
  rows.push({ label: "Touch points", value: String(nav.maxTouchPoints) });
  rows.push({ label: "Cookies enabled", value: String(nav.cookieEnabled) });
  rows.push({ label: "Do Not Track", value: nav.doNotTrack ?? "Not set" });

  // Canvas fingerprint: the classic text+shapes render, hashed locally.
  const canvas = document.createElement("canvas");
  canvas.width = 280; canvas.height = 60;
  const ctx = canvas.getContext("2d");
  let canvasHash = "unavailable";
  if (ctx) {
    ctx.fillStyle = "#f60"; ctx.fillRect(100, 5, 80, 20);
    ctx.fillStyle = "#069"; ctx.font = "14px 'Arial'";
    ctx.fillText("lousuper.dev checkup 🎩", 8, 22);
    ctx.fillStyle = "rgba(102,204,0,0.7)"; ctx.font = "16px 'Georgia'";
    ctx.fillText("fingerprint surface", 8, 45);
    ctx.beginPath(); ctx.arc(40, 40, 12, 0, Math.PI * 2); ctx.fillStyle = "#ff00ff"; ctx.fill();
    const canvasHasher = new Sha256();
    canvasHasher.update(new TextEncoder().encode(canvas.toDataURL()));
    canvasHash = canvasHasher.digestHex().slice(0, 16);
    rows.push({ label: "Canvas fingerprint (first 16 of its hash)", value: canvasHash });
  }
  // WebGL renderer strings.
  try {
    const gl = document.createElement("canvas").getContext("webgl") as WebGLRenderingContext | null;
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const vendor = ext ? String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR));
      const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      rows.push({ label: "WebGL vendor", value: vendor });
      rows.push({ label: "WebGL renderer", value: renderer });
    }
  } catch { /* WebGL blocked — itself a signal, noted by absence. */ }
  // Font presence by text metrics against generic fallbacks.
  const fontsFound: string[] = [];
  const probe = document.createElement("canvas").getContext("2d");
  if (probe) {
    const text = "mmmmmmmmmmlliWwQq09";
    const bases = ["monospace", "sans-serif", "serif"].map((base) => {
      probe.font = `72px ${base}`;
      return probe.measureText(text).width;
    });
    for (const font of FONT_CANDIDATES) {
      const found = ["monospace", "sans-serif", "serif"].some((base, i) => {
        probe.font = `72px "${font}", ${base}`;
        return probe.measureText(text).width !== bases[i];
      });
      if (found) fontsFound.push(font);
    }
  }
  rows.push({ label: "Fonts detected", value: fontsFound.length ? `${fontsFound.length} of ${FONT_CANDIDATES.length} probed` : "None of the probed set" });
  return { rows, canvasHash, fontsFound };
}

// ----------------------------------------------------------------- Main ----
export function TheCheckup() {
  const [states, setStates] = useState<Record<CheckId, CheckState>>({ webrtc: "idle", fingerprint: "idle", breach: "idle", filehash: "idle", sitegrade: "idle", download: "idle" });
  const [findings, setFindings] = useState<Partial<Record<CheckId, LabFinding[]>>>({});
  const setState = (id: CheckId, s: CheckState) => setStates((prev) => ({ ...prev, [id]: s }));
  const setFinding = (id: CheckId, f: LabFinding[]) => { setFindings((prev) => ({ ...prev, [id]: f })); setState(id, "done"); };

  // WebRTC
  const [iceAddresses, setIceAddresses] = useState<IceAddress[]>([]);
  const runWebrtc = async () => {
    setState("webrtc", "running");
    const found = new Map<string, IceAddress>();
    try {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }] });
      pc.createDataChannel("checkup");
      const done = new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 3500);
        pc.onicecandidate = (e) => {
          if (!e.candidate) { clearTimeout(timer); resolve(); return; }
          const parsed = parseIceCandidate(e.candidate.candidate);
          if (parsed) found.set(`${parsed.ip}:${parsed.port}:${parsed.kind}`, parsed);
        };
      });
      await pc.setLocalDescription(await pc.createOffer());
      await done;
      pc.close();
    } catch { /* findings below report the empty result honestly */ }
    const list = [...found.values()];
    setIceAddresses(list);
    setFinding("webrtc", webrtcFindings(list));
  };

  // Fingerprint
  const [fp, setFp] = useState<FingerprintData | null>(null);
  const runFingerprint = () => {
    setState("fingerprint", "running");
    const data = collectFingerprint();
    setFp(data);
    setFinding("fingerprint", [
      { severity: "warn", title: `${data.rows.length + data.fontsFound.length} signals any website can compute without asking`, detail: "Nothing here required a permission prompt. Combined, signals like these are often unique enough to recognize your browser across sites — that is browser fingerprinting, and this is the raw material." },
      { severity: "good", title: "None of it left this page", detail: "The readout above was computed and displayed locally. It was not transmitted, stored, or logged — you can verify with your network tab open: this check makes no requests." },
    ]);
  };

  // Breach (HIBP k-anonymity)
  const [breachPw, setBreachPw] = useState("");
  const [breachError, setBreachError] = useState<string | null>(null);
  const runBreach = async () => {
    if (!breachPw) return;
    setState("breach", "running");
    setBreachError(null);
    try {
      const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(breachPw));
      const sha1 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join("");
      const prefix = sha1.slice(0, 5);
      const suffix = sha1.slice(5);
      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, { headers: { "Add-Padding": "true" } });
      if (!res.ok) throw new Error(`Have I Been Pwned answered ${res.status}.`);
      const count = hibpRange(await res.text(), suffix);
      setFinding("breach", [hibpFinding(count)]);
    } catch (e) {
      setState("breach", "idle");
      setBreachError(e instanceof Error ? `The lookup failed: ${e.message} Your password never left the browser — only the first 5 characters of its SHA-1 hash are ever sent, and that didn't even complete.` : "The lookup failed.");
    }
  };

  // File reputation (local streaming hash)
  const [fileHash, setFileHash] = useState<{ name: string; size: number; sha256: string } | null>(null);
  const [hashProgress, setHashProgress] = useState<number | null>(null);
  const hashFile = async (file: File) => {
    setState("filehash", "running");
    setFileHash(null);
    setHashProgress(0);
    const hasher = new Sha256();
    const reader = file.stream().getReader();
    let read = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) { hasher.update(value); read += value.length; setHashProgress(Math.round((read / file.size) * 100)); }
    }
    const sha256 = hasher.digestHex();
    setFileHash({ name: file.name, size: file.size, sha256 });
    setHashProgress(null);
    setFinding("filehash", [
      { severity: "good", title: "The file never left this device", detail: "It was hashed here, in a stream, chunk by chunk. The links below look the HASH up — a fingerprint, not the file — and only open if you click them." },
    ]);
  };

  // Own-site grade
  const [domain, setDomain] = useState("");
  const [observatoryNote, setObservatoryNote] = useState<string | null>(null);
  const [headerPaste, setHeaderPaste] = useState("");
  const [grade, setGrade] = useState<{ letter: string; score: number } | null>(null);
  const runSiteGrade = async () => {
    const host = domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!host) return;
    setState("sitegrade", "running");
    setObservatoryNote("Asking Mozilla Observatory to grade it…");
    setGrade(null);
    try {
      const post = await fetch(`https://observatory-api.mdn.network/api/v2/scan?host=${encodeURIComponent(host)}`, { method: "POST" });
      if (!post.ok) throw new Error(`Observatory answered ${post.status}`);
      let parsed = parseObservatory(await post.json());
      for (let i = 0; i < 8 && !parsed; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const get = await fetch(`https://observatory-api.mdn.network/api/v2/scan?host=${encodeURIComponent(host)}`);
        if (get.ok) parsed = parseObservatory(await get.json());
      }
      if (!parsed) throw new Error("the scan didn't finish in time");
      setObservatoryNote(`Mozilla Observatory grades ${host}: ${parsed.grade}${parsed.score !== null ? ` (${parsed.score}/100)` : ""}. Grading by Mozilla Observatory (Mozilla) — their scanner, their criteria; we just fetch the verdict.`);
      setFinding("sitegrade", parsed.findings.length ? parsed.findings : [{ severity: "good", title: `Observatory grade: ${parsed.grade}`, detail: "No per-test detail came back with the grade — the full report lives on Observatory's site." }]);
    } catch {
      setObservatoryNote("Mozilla Observatory couldn't be reached from this browser just now (it happens — their API has moods). No matter: the same headers it grades can be checked right here. Open your site, copy its response headers from your browser's developer tools (Network tab → the page request → Response Headers), and paste them below — the analysis is local, like everything else in this suite.");
      setState("sitegrade", "idle");
    }
  };
  const runHeaderCheck = () => {
    const f = analyzeHeaders(headerPaste);
    setGrade(headerGrade(f));
    setFinding("sitegrade", f);
  };

  // Download inspector
  const [dlReport, setDlReport] = useState<DownloadReport | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);
  const inspectFile = async (file: File) => {
    setDlError(null);
    if (file.size > 100 * 1024 * 1024) {
      setDlError("That file is over this tool's honest 100 MB ceiling for in-browser inspection. Hash it with the reputation check above (that one streams any size), and inspect big files with desktop tools.");
      return;
    }
    setState("download", "running");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const report = inspectDownload(bytes, file.name);
    setDlReport(report);
    const f: LabFinding[] = [];
    if (report.mismatch) f.push({ severity: "bad", title: `The name lies: ".${report.extension}" is actually ${report.detectedType}`, detail: "Extension mismatch is the oldest disguise in the business. A file is what its bytes say it is — judge it by the type on the left, never the name on the right." });
    for (const flag of report.macroFlags) f.push({ severity: "bad", title: "Macro / auto-run evidence", detail: flag });
    if (report.urls.length > 0) f.push({ severity: "warn", title: `${report.urls.length} web address${report.urls.length === 1 ? "" : "es"} embedded in the file`, detail: "Listed below, defanged so nothing here is clickable by accident. A document that phones home deserves a question before it gets a double-click." });
    if (f.length === 0) f.push({ severity: "good", title: `${report.detectedType} — and the name agrees`, detail: report.description });
    setFinding("download", f);
  };

  const allFindings = useMemo(() => Object.values(findings).flat(), [findings]);
  const summary = useMemo(() => summarizeFindings(allFindings), [allFindings]);
  const ranCount = Object.values(states).filter((s) => s === "done").length;

  const runGuided = async () => {
    await runWebrtc();
    runFingerprint();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dlInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/5 p-4">
        <p className="text-sm text-zinc-300">
          A security physical, run by you, on you. Six checks, each examining your browser, your password, your files, or your own site —
          and <strong className="text-zinc-100">nothing and nobody else</strong>. Results live in this tab only: nothing is persisted, logged, or
          phoned home. Where a check talks to an outside service, it says so in plain English first (checks 3 and 5), and what leaves is
          the minimum the math allows.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <ActionButton primary onClick={runGuided}>Start with the automatic checks (1–2)</ActionButton>
          <span className="self-center text-xs text-zinc-500">Checks 3–6 need something from you — a password, a file, your domain. That&apos;s deliberate.</span>
        </div>
      </div>

      <CheckCard id="webrtc" state={states.webrtc}>
        <p className="mb-3 text-sm text-zinc-400">WebRTC lets browsers open peer connections — and to do it, your browser announces the addresses it can be reached at. This check starts one (using Google&apos;s and Cloudflare&apos;s public STUN servers, the same ones video calls use) and shows you exactly what came out.</p>
        <ActionButton onClick={runWebrtc}>Run the leak test</ActionButton>
        {iceAddresses.length > 0 && (
          <ul className="mt-3 space-y-1 font-mono text-xs text-zinc-200">
            {iceAddresses.map((a, i) => <li key={i}>{a.ip}:{a.port} — {a.kind === "srflx" ? "public (server-reflexive)" : a.kind === "host" ? "local network" : a.kind}{a.mdnsMasked ? " (mDNS name)" : ""} over {a.protocol}</li>)}
          </ul>
        )}
        <div className="mt-3"><FindingsList findings={findings.webrtc ?? []} /></div>
      </CheckCard>

      <CheckCard id="fingerprint" state={states.fingerprint}>
        <p className="mb-3 text-sm text-zinc-400">Before any cookie exists, a site can read this surface. Computed live, displayed here, and — structurally — never transmitted: this check contains no network call at all.</p>
        <ActionButton onClick={runFingerprint}>Show my fingerprint surface</ActionButton>
        {fp && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody>
                {fp.rows.map((r) => (
                  <tr key={r.label} className="border-t border-line/60 align-top">
                    <td className="py-1.5 pr-3 text-zinc-400">{r.label}</td>
                    <td className="py-1.5 font-mono text-xs text-zinc-200">{r.value}</td>
                  </tr>
                ))}
                <tr className="border-t border-line/60 align-top">
                  <td className="py-1.5 pr-3 text-zinc-400">Fonts found</td>
                  <td className="py-1.5 font-mono text-xs text-zinc-200">{fp.fontsFound.join(", ") || "—"}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3"><FindingsList findings={findings.fingerprint ?? []} /></div>
      </CheckCard>

      <CheckCard id="breach" state={states.breach}>
        <p className="mb-3 text-sm text-zinc-400">
          Checked against Have I Been Pwned&apos;s corpus of breached passwords using k-anonymity: your password is hashed here, only the
          first 5 of the 40 hash characters are sent, and the match completes locally against the hundreds of suffixes that come back.
          The password itself never leaves this tab. Email breach lookup needs a paid HIBP API key, so it isn&apos;t faked here — check an
          email at <span className="font-mono text-xs">haveibeenpwned.com</span> directly.
        </p>
        <div className="flex flex-wrap gap-2">
          <input type="password" className={inputClass + " max-w-sm flex-1 font-mono"} value={breachPw} onChange={(e) => setBreachPw(e.target.value)} placeholder="A password you use (checked locally-first)" autoComplete="off" spellCheck={false} />
          <ActionButton primary onClick={runBreach}>Check it</ActionButton>
        </div>
        <ErrorBox message={breachError} />
        <div className="mt-3"><FindingsList findings={findings.breach ?? []} /></div>
      </CheckCard>

      <CheckCard id="filehash" state={states.filehash}>
        <p className="mb-3 text-sm text-zinc-400">Drop a file and it is hashed here — streamed chunk by chunk, so size isn&apos;t a problem — and never uploaded anywhere. Reputation lives behind the links: they carry the hash, not the file, and open only if you click.</p>
        <input ref={fileInputRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void hashFile(f); e.target.value = ""; }} />
        <ActionButton onClick={() => fileInputRef.current?.click()}>Choose a file to hash</ActionButton>
        {hashProgress !== null && <p className="mt-2 text-sm text-zinc-400">Hashing… {hashProgress}%</p>}
        {fileHash && (
          <div className="mt-3 space-y-2">
            <p className="font-mono text-xs text-zinc-200 break-all">{fileHash.name} ({(fileHash.size / 1024).toFixed(1)} KB)<br />SHA-256: {fileHash.sha256}</p>
            <div className="flex flex-wrap gap-2">
              <a className="rounded-lg border border-line px-3 py-2 text-sm text-fuchsia-200 hover:bg-pane2" href={`https://www.virustotal.com/gui/search/${fileHash.sha256}`} target="_blank" rel="noreferrer">Look this hash up on VirusTotal ↗</a>
              <a className="rounded-lg border border-line px-3 py-2 text-sm text-fuchsia-200 hover:bg-pane2" href={`https://bazaar.abuse.ch/sample/${fileHash.sha256}/`} target="_blank" rel="noreferrer">Look it up on MalwareBazaar (abuse.ch) ↗</a>
            </div>
            <p className="text-xs text-zinc-500">Why links instead of a verdict? The real reputation databases need API keys or a human visit; a clean-looking verdict invented here would be worthless. The hash is the portable part — these services do the judging.</p>
          </div>
        )}
        <div className="mt-3"><FindingsList findings={findings.filehash ?? []} /></div>
      </CheckCard>

      <CheckCard id="sitegrade" state={states.sitegrade}>
        <p className="mb-3 text-sm text-zinc-400">Your own domain, graded on its security headers. First try: Mozilla Observatory — Mozilla&apos;s public grader — does the scanning and we fetch the verdict (your domain is, of course, sent to Mozilla when you run this; it&apos;s their service and their criteria). If their API can&apos;t be reached, the fallback grades the same headers from a paste, entirely locally.</p>
        <div className="flex flex-wrap gap-2">
          <input className={inputClass + " max-w-sm flex-1 font-mono"} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="your-domain.com" spellCheck={false} />
          <ActionButton primary onClick={runSiteGrade}>Grade my site</ActionButton>
        </div>
        {observatoryNote && <p className="mt-2 text-sm text-zinc-400">{observatoryNote}</p>}
        <div className="mt-4 space-y-2">
          <Field label="Fallback — paste your site's response headers">
            <textarea className={textareaClass + " font-mono"} rows={5} value={headerPaste} onChange={(e) => setHeaderPaste(e.target.value)} spellCheck={false} placeholder={"content-security-policy: default-src 'self'\nstrict-transport-security: max-age=31536000\n…"} />
          </Field>
          <ActionButton onClick={runHeaderCheck}>Grade these headers locally</ActionButton>
          {grade && <p className="text-sm text-zinc-300">Local header grade: <span className="font-display text-lg font-bold text-fuchsia-300">{grade.letter}</span> <span className="text-zinc-500">({grade.score}/100 — a rough grade from the headers alone, not a certification)</span></p>}
        </div>
        <div className="mt-3"><FindingsList findings={findings.sitegrade ?? []} /></div>
      </CheckCard>

      <CheckCard id="download" state={states.download}>
        <p className="mb-3 text-sm text-zinc-400">A file you downloaded, examined by its bytes: true type vs. the name it wears, macros and auto-run strings, the web addresses embedded inside, and — for Office/ZIP packages — the full contents listing. Up to 100 MB; the file is read in this tab only.</p>
        <input ref={dlInputRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void inspectFile(f); e.target.value = ""; }} />
        <ActionButton onClick={() => dlInputRef.current?.click()}>Choose a downloaded file</ActionButton>
        <ErrorBox message={dlError} />
        {dlReport && (
          <div className="mt-3 space-y-3">
            <StatGrid stats={[
              { label: "True type (by bytes)", value: dlReport.detectedType },
              { label: "Name claims", value: dlReport.extension ? `.${dlReport.extension}` : "(no extension)" },
              { label: "Name agrees with bytes", value: dlReport.mismatch ? "NO — mismatch" : "Yes" },
            ]} />
            <p className="text-sm text-zinc-400">{dlReport.description}</p>
            {dlReport.urls.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-zinc-400">Embedded web addresses (defanged)</p>
                <ul className="space-y-0.5 break-all font-mono text-xs text-zinc-300">
                  {dlReport.urls.map((u) => <li key={u}>{u.startsWith("http") ? defangUrl(u) : u.replace(/\./g, "[.]")}</li>)}
                </ul>
              </div>
            )}
            {dlReport.zipEntries && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-zinc-400">Package contents</p>
                <ul className="space-y-0.5 font-mono text-xs text-zinc-300">
                  {dlReport.zipEntries.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
        <div className="mt-3"><FindingsList findings={findings.download ?? []} /></div>
      </CheckCard>

      <section className="rounded-xl border border-line bg-void p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-zinc-100">Your report card</h3>
          <ActionButton onClick={() => window.print()}>Print / save the report</ActionButton>
        </div>
        <p className="mt-2 text-sm text-zinc-300">{summary.headline}</p>
        <div className="mt-3">
          <StatGrid stats={[
            { label: "Checks run", value: `${ranCount} of 6` },
            { label: "Looks good", value: String(summary.good) },
            { label: "Worth fixing", value: String(summary.warn) },
            { label: "Fix this", value: String(summary.bad) },
          ]} />
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          This report exists only in this tab. Closing it erases it — that&apos;s not a limitation, that&apos;s the design. Run the Checkup again
          any time; your future self, post-fix, will enjoy the comparison. · Made with lousuper.dev
        </p>
      </section>
    </div>
  );
}
