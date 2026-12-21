// THE CHECKUP — the Security Lab's guided self-examination. Every check
// here looks at the visitor or at artifacts the visitor hands over: their
// browser's own exposure, their own password (via k-anonymity), their own
// files (hashed locally, never uploaded), their own site's published
// headers. Nothing scans, probes, or authenticates against anyone else.

import { unzipSync } from "fflate";
import type { LabFinding } from "./seclab";

export type { LabFinding };

// ------------------------------------------------- Incremental SHA-256 -----
// FIPS 180-4 SHA-256 written from the spec, incremental so a dropped file
// can be hashed as a stream of chunks without ever holding it whole in
// memory (WebCrypto's digest is one-shot). Verified against the FIPS test
// vectors in the test suite.

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) | 0;
}

export class Sha256 {
  private h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  private buf = new Uint8Array(64);
  private bufLen = 0;
  private totalLen = 0;
  private w = new Uint32Array(64);

  update(chunk: Uint8Array): void {
    this.totalLen += chunk.length;
    let off = 0;
    if (this.bufLen > 0) {
      const take = Math.min(64 - this.bufLen, chunk.length);
      this.buf.set(chunk.subarray(0, take), this.bufLen);
      this.bufLen += take;
      off += take;
      if (this.bufLen === 64) { this.compress(this.buf, 0); this.bufLen = 0; }
    }
    while (off + 64 <= chunk.length) {
      this.compress(chunk, off);
      off += 64;
    }
    if (off < chunk.length) {
      this.buf.set(chunk.subarray(off), 0);
      this.bufLen = chunk.length - off;
    }
  }

  private compress(block: Uint8Array, off: number): void {
    const w = this.w;
    for (let i = 0; i < 16; i++) {
      w[i] = ((block[off + i * 4] << 24) | (block[off + i * 4 + 1] << 16) | (block[off + i * 4 + 2] << 8) | block[off + i * 4 + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) | 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) | 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = this.h;
    for (let i = 0; i < 64; i++) {
      const s1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) | 0;
      const ch = ((e & f) ^ (~e & g)) | 0;
      const t1 = (hh + s1 + ch + SHA256_K[i] + w[i]) | 0;
      const s0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) | 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) | 0;
      const t2 = (s0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    const add = [a, b, c, d, e, f, g, hh];
    for (let i = 0; i < 8; i++) this.h[i] = (this.h[i] + add[i]) | 0;
  }

  digestHex(): string {
    // Work on a copy of the state so digest is idempotent-safe for tests.
    const clone = new Sha256();
    clone.h.set(this.h);
    clone.buf.set(this.buf);
    clone.bufLen = this.bufLen;
    clone.totalLen = this.totalLen;
    const bitLenHi = Math.floor((this.totalLen * 8) / 4294967296);
    const bitLenLo = (this.totalLen * 8) >>> 0;
    const padLen = clone.bufLen < 56 ? 56 - clone.bufLen : 120 - clone.bufLen;
    const pad = new Uint8Array(padLen + 8);
    pad[0] = 0x80;
    const dv = new DataView(pad.buffer);
    dv.setUint32(padLen, bitLenHi);
    dv.setUint32(padLen + 4, bitLenLo);
    clone.update(pad);
    let out = "";
    for (const word of clone.h) out += (word >>> 0).toString(16).padStart(8, "0");
    return out;
  }
}

export function sha256Hex(data: Uint8Array): string {
  const s = new Sha256();
  s.update(data);
  return s.digestHex();
}

// ------------------------------------------------------------ WebRTC -------
export interface IceAddress {
  ip: string;
  port: number;
  kind: "host" | "srflx" | "relay" | "prflx" | "unknown";
  protocol: string;
  /** True when the browser masked the local address behind an mDNS name. */
  mdnsMasked: boolean;
}

export function parseIceCandidate(candidate: string): IceAddress | null {
  const m = /candidate:\S+\s+\d+\s+(\w+)\s+\d+\s+(\S+)\s+(\d+)\s+typ\s+(\w+)/.exec(candidate);
  if (!m) return null;
  const ip = m[2];
  return {
    protocol: m[1].toLowerCase(),
    ip,
    port: Number(m[3]),
    kind: (["host", "srflx", "relay", "prflx"].includes(m[4]) ? m[4] : "unknown") as IceAddress["kind"],
    mdnsMasked: ip.endsWith(".local"),
  };
}

export function webrtcFindings(addresses: IceAddress[]): LabFinding[] {
  const findings: LabFinding[] = [];
  const srflx = addresses.filter((a) => a.kind === "srflx");
  const host = addresses.filter((a) => a.kind === "host" && !a.mdnsMasked);
  if (srflx.length > 0) {
    findings.push({
      severity: "warn",
      title: `Your public address is visible: ${[...new Set(srflx.map((a) => a.ip))].join(", ")}`,
      detail: "Any website can learn this the moment your browser sets up a peer connection — no permission prompt, VPN or not. If you run a VPN, this is the address your VPN presents (that's the VPN working); if the address matches your real connection while a VPN claims to hide it, the VPN is leaking.",
    });
  }
  if (host.length > 0) {
    findings.push({
      severity: "warn",
      title: `Local network addresses exposed: ${[...new Set(host.map((a) => a.ip))].join(", ")}`,
      detail: "Websites can see your in-home/in-office addresses too, which fingerprints your network and can reveal the shape of a corporate LAN. Some browsers mask these behind random .local names — yours did not.",
    });
  }
  if (addresses.some((a) => a.mdnsMasked)) {
    findings.push({
      severity: "good",
      title: "Local addresses are mDNS-masked",
      detail: "Your browser hands out random .local names instead of your real local IPs — the modern, privacy-respecting behavior.",
    });
  }
  if (addresses.length === 0) {
    findings.push({
      severity: "good",
      title: "No addresses surfaced",
      detail: "The browser exposed nothing through ICE in this run — either WebRTC is restricted (some privacy browsers and VPN kill-switches do this) or the STUN round-trip didn't complete.",
    });
  }
  return findings;
}

// ------------------------------------------------- Breach check (HIBP) -----
// k-anonymity: only the first 5 hex characters of the password's SHA-1 ever
// leave the browser. The API returns every suffix sharing that prefix; the
// match happens here, locally. The password itself is never transmitted.

export function hibpRange(responseText: string, suffix: string): number {
  const target = suffix.toUpperCase();
  for (const line of responseText.split(/\r?\n/)) {
    const [suf, count] = line.split(":");
    if (suf && suf.trim().toUpperCase() === target) return Number(count) || 0;
  }
  return 0;
}

export function hibpFinding(count: number): LabFinding {
  if (count > 0) {
    return {
      severity: "bad",
      title: `This password has appeared in ${count.toLocaleString()} known breaches`,
      detail: "It doesn't matter how strong it looks — if it's in the breach corpora, it's in every attacker's dictionary, tried early and often. Anywhere you still use it, change it now, and don't reuse it anywhere else.",
    };
  }
  return {
    severity: "good",
    title: "Not found in the breach corpora Have I Been Pwned tracks",
    detail: "No known breach contains this password. That is not the same as strong — length and uniqueness still decide that (the Password Strength Analyzer grades the math) — but it is not a known-burned credential.",
  };
}

// -------------------------------------------- Own-site header self-check ---
export function analyzeHeaders(raw: string): LabFinding[] {
  const headers = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    const m = /^([A-Za-z0-9-]+):\s*(.*)$/.exec(line.trim());
    if (m) {
      const key = m[1].toLowerCase();
      headers.set(key, headers.has(key) ? `${headers.get(key)}; ${m[2]}` : m[2]);
    }
  }
  if (headers.size === 0) {
    return [{ severity: "bad", title: "No headers were recognized", detail: "Paste the response headers exactly as your browser's developer tools show them (Network tab → the document request → Headers → Response Headers), one 'Name: value' per line." }];
  }
  const findings: LabFinding[] = [];
  const csp = headers.get("content-security-policy");
  if (!csp) {
    findings.push({ severity: "bad", title: "No Content-Security-Policy", detail: "CSP is the seatbelt against cross-site scripting: it tells the browser which sources may load scripts, styles, and frames. Without it, one injected string can become a full script. This site's own CSP Generator (GATEKEEPER) builds one." });
  } else if (csp.includes("'unsafe-inline'") && !csp.includes("'nonce-") && !csp.includes("'sha256-") && !csp.includes("'sha384-") && !csp.includes("'sha512-")) {
    findings.push({ severity: "warn", title: "CSP present, but 'unsafe-inline' weakens it", detail: "An 'unsafe-inline' in the script policy lets injected inline scripts run — much of what CSP exists to stop. Nonces or hashes are the modern fix." });
  } else {
    findings.push({ severity: "good", title: "Content-Security-Policy is set", detail: "The browser is being told what may load and from where — the single most valuable header on this list." });
  }
  const hsts = headers.get("strict-transport-security");
  if (!hsts) {
    findings.push({ severity: "warn", title: "No Strict-Transport-Security", detail: "HSTS tells browsers 'never talk to me over plain HTTP again.' Without it, a first visit (or a stripped connection) can be downgraded to unencrypted HTTP." });
  } else {
    const maxAge = /max-age=(\d+)/.exec(hsts);
    if (maxAge && Number(maxAge[1]) < 15552000) {
      findings.push({ severity: "warn", title: "HSTS max-age is short", detail: `At ${Number(maxAge[1]).toLocaleString()} seconds the protection lapses quickly. Six months (15552000) or a year (31536000) is the professional setting once you're confident HTTPS is permanent.` });
    } else {
      findings.push({ severity: "good", title: "Strict-Transport-Security is set with a serious max-age", detail: "Browsers will refuse plain-HTTP visits to this site for the duration." });
    }
  }
  const xcto = headers.get("x-content-type-options");
  if (!xcto || !/nosniff/i.test(xcto)) {
    findings.push({ severity: "warn", title: "X-Content-Type-Options: nosniff is missing", detail: "Without nosniff, browsers may 'sniff' a file into a different type than the server declared — an old but real way to turn an upload into a script." });
  } else {
    findings.push({ severity: "good", title: "nosniff is set", detail: "Browsers must honor declared content types. One line, real protection." });
  }
  const xfo = headers.get("x-frame-options");
  const frameAncestors = csp ? /frame-ancestors[^;]*/.exec(csp)?.[0] : undefined;
  if (!xfo && !frameAncestors) {
    findings.push({ severity: "warn", title: "No clickjacking protection (X-Frame-Options / frame-ancestors)", detail: "Nothing stops another site from framing yours inside a page designed to trick your visitors' clicks. DENY or SAMEORIGIN — or a frame-ancestors rule in the CSP — closes it." });
  } else {
    findings.push({ severity: "good", title: "Framing is restricted", detail: "Other sites can't freely embed yours in a frame — clickjacking's main door is shut." });
  }
  if (!headers.get("referrer-policy")) {
    findings.push({ severity: "warn", title: "No Referrer-Policy", detail: "Without it, browsers may send your full URLs (paths, query strings and all) to every site your visitors click through to. 'strict-origin-when-cross-origin' is the sane default." });
  }
  if (!headers.get("permissions-policy")) {
    findings.push({ severity: "warn", title: "No Permissions-Policy", detail: "This header is how a site declines browser powers it doesn't use — camera, microphone, geolocation — so a compromised script can't borrow them. Worth setting even if the answer is 'none of them'." });
  }
  const server = headers.get("server") ?? headers.get("x-powered-by");
  if (server && /\d+\.\d+/.test(server)) {
    findings.push({ severity: "warn", title: `The server advertises its version (${server})`, detail: "A version banner is a free lookup key for 'known vulnerabilities in exactly this build.' Suppress the version; the header itself can stay vague." });
  }
  const cookies = headers.get("set-cookie");
  if (cookies) {
    if (!/secure/i.test(cookies)) findings.push({ severity: "warn", title: "A cookie is missing the Secure flag", detail: "Without Secure, the browser may send the cookie over plain HTTP, where anyone on the path can read it." });
    if (!/httponly/i.test(cookies)) findings.push({ severity: "warn", title: "A cookie is missing HttpOnly", detail: "Without HttpOnly, any script on the page — including an injected one — can read the cookie. Session cookies should always carry it." });
    if (!/samesite/i.test(cookies)) findings.push({ severity: "warn", title: "A cookie has no SameSite attribute", detail: "SameSite is the browser-level CSRF seatbelt for cookies. Lax is a good default; Strict for the sensitive ones." });
  }
  return findings;
}

export function headerGrade(findings: LabFinding[]): { letter: string; score: number } {
  let score = 100;
  for (const f of findings) {
    if (f.severity === "bad") score -= 25;
    else if (f.severity === "warn") score -= 8;
  }
  score = Math.max(0, score);
  const letter = score >= 97 ? "A+" : score >= 90 ? "A" : score >= 80 ? "B" : score >= 65 ? "C" : score >= 50 ? "D" : "F";
  return { letter, score };
}

// ---------------------------------------------------- Observatory parse ----
export interface ObservatoryResult {
  grade: string;
  score: number | null;
  findings: LabFinding[];
}

export function parseObservatory(json: unknown): ObservatoryResult | null {
  if (typeof json !== "object" || json === null) return null;
  const obj = json as Record<string, unknown>;
  const grade = typeof obj.grade === "string" ? obj.grade : null;
  if (!grade) return null;
  const score = typeof obj.score === "number" ? obj.score : null;
  const findings: LabFinding[] = [];
  const tests = obj.tests as Record<string, { pass?: boolean; result?: string }> | undefined;
  if (tests && typeof tests === "object") {
    for (const [name, t] of Object.entries(tests)) {
      const label = name.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
      if (t && t.pass === true) findings.push({ severity: "good", title: `${label}: pass`, detail: "Mozilla Observatory counts this check as satisfied." });
      else if (t && t.pass === false) findings.push({ severity: "bad", title: `${label}: needs work`, detail: "Mozilla Observatory counts this check as failed. Its report names the exact header or setting to change." });
    }
  }
  return { grade, score, findings };
}

// ------------------------------------------------- Download inspection -----
export interface DownloadReport {
  detectedType: string;
  description: string;
  extension: string;
  mismatch: boolean;
  urls: string[];
  macroFlags: string[];
  zipEntries: string[] | null;
}

const MAGIC: { bytes: number[]; type: string; description: string; extensions: string[] }[] = [
  { bytes: [0x25, 0x50, 0x44, 0x46], type: "PDF document", description: "A PDF. PDFs can carry embedded JavaScript and launch actions — the format deserves respect even from friends.", extensions: ["pdf"] },
  { bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], type: "Legacy Office (OLE) document", description: "The pre-2007 Office container (.doc/.xls/.ppt). This format can carry VBA macros — the classic malware delivery vehicle.", extensions: ["doc", "xls", "ppt", "msg", "msi"] },
  { bytes: [0x4d, 0x5a], type: "Windows executable (PE)", description: "A Windows program (.exe/.dll family). Running a program is total trust — only run what you can verify.", extensions: ["exe", "dll", "scr", "com", "sys"] },
  { bytes: [0x7f, 0x45, 0x4c, 0x46], type: "Linux executable (ELF)", description: "A Linux/Unix program binary.", extensions: ["", "so", "bin", "elf"] },
  { bytes: [0x89, 0x50, 0x4e, 0x47], type: "PNG image", description: "A PNG image.", extensions: ["png"] },
  { bytes: [0xff, 0xd8, 0xff], type: "JPEG image", description: "A JPEG image.", extensions: ["jpg", "jpeg", "jfif"] },
  { bytes: [0x47, 0x49, 0x46, 0x38], type: "GIF image", description: "A GIF image.", extensions: ["gif"] },
  { bytes: [0x1f, 0x8b], type: "gzip archive", description: "A gzip-compressed file.", extensions: ["gz", "tgz"] },
  { bytes: [0x52, 0x61, 0x72, 0x21], type: "RAR archive", description: "A RAR archive.", extensions: ["rar"] },
  { bytes: [0x37, 0x7a, 0xbc, 0xaf], type: "7-Zip archive", description: "A 7-Zip archive.", extensions: ["7z"] },
  { bytes: [0x50, 0x4b, 0x03, 0x04], type: "ZIP-based container", description: "A ZIP archive — which includes modern Office documents, ebooks, and app packages. The inspector opens the listing below.", extensions: ["zip", "docx", "xlsx", "pptx", "epub", "jar", "apk", "odt", "ods"] },
];

const MACRO_STRINGS = ["AutoOpen", "Auto_Open", "AutoExec", "Document_Open", "Workbook_Open", "AutoClose", "Shell(", "CreateObject", "WScript.Shell", "powershell", "cmd.exe", "Environ("];

export function inspectDownload(bytes: Uint8Array, filename: string): DownloadReport {
  const extension = (filename.split(".").pop() ?? "").toLowerCase() === filename.toLowerCase() ? "" : (filename.split(".").pop() ?? "").toLowerCase();
  let detectedType = "Unknown / data";
  let description = "No known file signature matched. Treat unknown files as guilty until a tool you trust says otherwise.";
  let extensions: string[] = [];
  for (const sig of MAGIC) {
    if (sig.bytes.every((b, i) => bytes[i] === b)) {
      detectedType = sig.type;
      description = sig.description;
      extensions = sig.extensions;
      break;
    }
  }
  const isTexty = bytes.length > 0 && bytes.slice(0, 512).every((b) => b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127));
  if (detectedType === "Unknown / data" && isTexty) {
    const head = new TextDecoder().decode(bytes.slice(0, 64)).trimStart();
    if (head.startsWith("#!")) { detectedType = "Script (shebang)"; description = "A script that names its interpreter on the first line. Scripts are programs — read before running."; extensions = ["sh", "py", "pl", "rb", ""]; }
    else if (head.startsWith("<")) { detectedType = "HTML / markup text"; description = "A text file that opens as markup — HTML files are web pages and can run script when opened in a browser."; extensions = ["html", "htm", "xml", "svg"]; }
    else { detectedType = "Plain text"; description = "Readable text with no executable signature."; extensions = ["txt", "md", "csv", "json", "log", ""]; }
  }

  // URL extraction over a latin-1 view of the bytes (URLs are ASCII).
  let latin = "";
  const CHUNK = 32768;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    latin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  const urlSet = new Set<string>();
  for (const m of latin.matchAll(/https?:\/\/[^\s"'<>\\)\]}|]+/g)) {
    const cleaned = m[0].replace(/[.,;:]+$/, "");
    if (cleaned.length > 10) urlSet.add(cleaned);
    if (urlSet.size >= 25) break;
  }

  const macroFlags: string[] = [];
  for (const s of MACRO_STRINGS) {
    if (latin.includes(s)) macroFlags.push(`Contains the string "${s}" — a classic auto-run macro / script-launch marker.`);
    if (macroFlags.length >= 6) break;
  }

  let zipEntries: string[] | null = null;
  if (detectedType === "ZIP-based container") {
    try {
      const files = unzipSync(bytes);
      zipEntries = Object.keys(files).slice(0, 60);
      const names = Object.keys(files);
      if (names.some((n) => /vbaProject\.bin$/i.test(n))) {
        macroFlags.unshift("This Office document CONTAINS a VBA macro project (vbaProject.bin). Macros are code — a document that 'needs macros enabled' to be read is the oldest trick in the book.");
        if (names.some((n) => n.startsWith("word/"))) detectedType = "Word document (OOXML, macro-enabled package)";
        else if (names.some((n) => n.startsWith("xl/"))) detectedType = "Excel workbook (OOXML, macro-enabled package)";
        else if (names.some((n) => n.startsWith("ppt/"))) detectedType = "PowerPoint deck (OOXML, macro-enabled package)";
      } else if (names.some((n) => n === "[Content_Types].xml")) {
        if (names.some((n) => n.startsWith("word/"))) detectedType = "Word document (OOXML)";
        else if (names.some((n) => n.startsWith("xl/"))) detectedType = "Excel workbook (OOXML)";
        else if (names.some((n) => n.startsWith("ppt/"))) detectedType = "PowerPoint deck (OOXML)";
        else if (names.some((n) => n.endsWith(".apk") || n === "AndroidManifest.xml")) detectedType = "Android app package (APK)";
      }
    } catch {
      zipEntries = null;
    }
  }
  if (detectedType === "Legacy Office (OLE) document") {
    macroFlags.unshift("This legacy Office format can embed VBA macros, and this inspector cannot see inside the OLE streams to prove whether it does. Treat macro prompts from it as a hard no unless the sender is verified out-of-band.");
  }

  const mismatch = extensions.length > 0 && extension !== "" && !extensions.includes(extension);
  return {
    detectedType,
    description,
    extension,
    mismatch,
    urls: [...urlSet],
    macroFlags,
    zipEntries,
  };
}

// --------------------------------------------------------- Report card -----
export function summarizeFindings(findings: LabFinding[]): { good: number; warn: number; bad: number; headline: string } {
  const good = findings.filter((f) => f.severity === "good").length;
  const warn = findings.filter((f) => f.severity === "warn").length;
  const bad = findings.filter((f) => f.severity === "bad").length;
  const headline =
    bad > 0 ? "There are things here worth fixing today — they're listed in plain English below, worst first."
    : warn > 0 ? "Nothing alarming, but a few things are worth tightening when you have a quiet ten minutes."
    : findings.length > 0 ? "A clean bill on everything that ran. Keep doing what you're doing."
    : "No checks have run yet.";
  return { good, warn, bad, headline };
}
