// File-tools pure logic: streaming (incremental) MD5 / SHA-1 / SHA-256
// implemented from their public specifications (RFC 1321, FIPS 180-4) —
// WebCrypto has no MD5 and no incremental API, and huge files must be
// hashed a slice at a time instead of loaded whole. Plus a magic-byte
// file-type detector, a batch-rename planner, and a file split/join
// manifest. Everything here is pure and unit-tested.

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function u32le(n: number): Uint8Array {
  return new Uint8Array([n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]);
}
function u32be(n: number): Uint8Array {
  return new Uint8Array([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
}

// ---------------------------------------------------------------- MD5
const MD5_S: number[] = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const MD5_K: number[] = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));

export class Md5 {
  private state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  private buffer = new Uint8Array(0);
  private length = 0;

  update(data: Uint8Array): void {
    this.length += data.length;
    const joined = new Uint8Array(this.buffer.length + data.length);
    joined.set(this.buffer); joined.set(data, this.buffer.length);
    let offset = 0;
    while (joined.length - offset >= 64) { this.block(joined.subarray(offset, offset + 64)); offset += 64; }
    this.buffer = joined.slice(offset);
  }

  private block(chunk: Uint8Array): void {
    const m: number[] = [];
    for (let i = 0; i < 16; i++) m.push((chunk[i * 4] | (chunk[i * 4 + 1] << 8) | (chunk[i * 4 + 2] << 16) | (chunk[i * 4 + 3] << 24)) | 0);
    let [a, b, c, d] = this.state;
    for (let i = 0; i < 64; i++) {
      let f: number, g: number;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const sum = (a + f + MD5_K[i] + m[g]) | 0;
      const rotated = ((sum << MD5_S[i]) | (sum >>> (32 - MD5_S[i]))) | 0;
      a = d; d = c; c = b; b = (b + rotated) | 0;
    }
    this.state = [(this.state[0] + a) | 0, (this.state[1] + b) | 0, (this.state[2] + c) | 0, (this.state[3] + d) | 0];
  }

  digestHex(): string {
    const bitLen = this.length * 8;
    const padLen = this.length % 64 < 56 ? 56 - (this.length % 64) : 120 - (this.length % 64);
    const tail = new Uint8Array(padLen + 8);
    tail[0] = 0x80;
    const lo = bitLen >>> 0, hi = Math.floor(bitLen / 4294967296) >>> 0;
    tail.set(u32le(lo), padLen); tail.set(u32le(hi), padLen + 4);
    const clone = new Md5();
    clone.state = [...this.state]; clone.buffer = this.buffer; clone.length = this.length;
    clone.update(tail);
    return hex(new Uint8Array([...u32le(clone.state[0]), ...u32le(clone.state[1]), ...u32le(clone.state[2]), ...u32le(clone.state[3])]));
  }
}

// ---------------------------------------------------------------- SHA-1
export class Sha1 {
  private state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  private buffer = new Uint8Array(0);
  private length = 0;

  update(data: Uint8Array): void {
    this.length += data.length;
    const joined = new Uint8Array(this.buffer.length + data.length);
    joined.set(this.buffer); joined.set(data, this.buffer.length);
    let offset = 0;
    while (joined.length - offset >= 64) { this.block(joined.subarray(offset, offset + 64)); offset += 64; }
    this.buffer = joined.slice(offset);
  }

  private block(chunk: Uint8Array): void {
    const w = new Int32Array(80);
    for (let i = 0; i < 16; i++) w[i] = (chunk[i * 4] << 24) | (chunk[i * 4 + 1] << 16) | (chunk[i * 4 + 2] << 8) | chunk[i * 4 + 3];
    for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let [a, b, c, d, e] = this.state;
    for (let i = 0; i < 80; i++) {
      let f: number, k: number;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) | 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = temp;
    }
    this.state = [(this.state[0] + a) | 0, (this.state[1] + b) | 0, (this.state[2] + c) | 0, (this.state[3] + d) | 0, (this.state[4] + e) | 0];
  }

  digestHex(): string {
    const bitLen = this.length * 8;
    const padLen = this.length % 64 < 56 ? 56 - (this.length % 64) : 120 - (this.length % 64);
    const tail = new Uint8Array(padLen + 8);
    tail[0] = 0x80;
    tail.set(u32be(Math.floor(bitLen / 4294967296) >>> 0), padLen);
    tail.set(u32be(bitLen >>> 0), padLen + 4);
    const clone = new Sha1();
    clone.state = [...this.state]; clone.buffer = this.buffer; clone.length = this.length;
    clone.update(tail);
    return hex(new Uint8Array(clone.state.flatMap((s) => [...u32be(s >>> 0)])));
  }
}

// ---------------------------------------------------------------- SHA-256
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

export class Sha256 {
  private state = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  private buffer = new Uint8Array(0);
  private length = 0;

  update(data: Uint8Array): void {
    this.length += data.length;
    const joined = new Uint8Array(this.buffer.length + data.length);
    joined.set(this.buffer); joined.set(data, this.buffer.length);
    let offset = 0;
    while (joined.length - offset >= 64) { this.block(joined.subarray(offset, offset + 64)); offset += 64; }
    this.buffer = joined.slice(offset);
  }

  private block(chunk: Uint8Array): void {
    const w = new Int32Array(64);
    for (let i = 0; i < 16; i++) w[i] = (chunk[i * 4] << 24) | (chunk[i * 4 + 1] << 16) | (chunk[i * 4 + 2] << 8) | chunk[i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = this.state;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    this.state = [(this.state[0] + a) | 0, (this.state[1] + b) | 0, (this.state[2] + c) | 0, (this.state[3] + d) | 0, (this.state[4] + e) | 0, (this.state[5] + f) | 0, (this.state[6] + g) | 0, (this.state[7] + h) | 0];
  }

  digestHex(): string {
    const bitLen = this.length * 8;
    const padLen = this.length % 64 < 56 ? 56 - (this.length % 64) : 120 - (this.length % 64);
    const tail = new Uint8Array(padLen + 8);
    tail[0] = 0x80;
    tail.set(u32be(Math.floor(bitLen / 4294967296) >>> 0), padLen);
    tail.set(u32be(bitLen >>> 0), padLen + 4);
    const clone = new Sha256();
    clone.state = [...this.state]; clone.buffer = this.buffer; clone.length = this.length;
    clone.update(tail);
    return hex(new Uint8Array(clone.state.flatMap((s) => [...u32be(s >>> 0)])));
  }
}

/** Normalize a pasted checksum for comparison: lowercase, hex chars only. */
export function normalizeChecksum(raw: string): string {
  const runs = raw.toLowerCase().match(/[0-9a-f]+/g);
  if (!runs) return "";
  return runs.reduce((a, b) => (b.length > a.length ? b : a), "");
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "unknown size";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

// ------------------------------------------------------- magic-byte ID
export interface DetectedType {
  type: string;
  mime: string;
  extensions: string[];
  note?: string;
}

function startsWith(head: Uint8Array, bytes: number[], offset = 0): boolean {
  return bytes.every((b, i) => head[offset + i] === b);
}
function ascii(head: Uint8Array, from: number, to: number): string {
  return Array.from(head.subarray(from, to), (b) => String.fromCharCode(b)).join("");
}

export function detectFileType(head: Uint8Array, size: number): DetectedType | null {
  if (size === 0) return { type: "Empty file", mime: "inode/x-empty", extensions: [], note: "Zero bytes — there is nothing inside to identify." };
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { type: "PNG image", mime: "image/png", extensions: ["png"] };
  if (startsWith(head, [0xff, 0xd8, 0xff])) return { type: "JPEG image", mime: "image/jpeg", extensions: ["jpg", "jpeg"] };
  if (ascii(head, 0, 6) === "GIF87a" || ascii(head, 0, 6) === "GIF89a") return { type: "GIF image", mime: "image/gif", extensions: ["gif"] };
  if (ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WEBP") return { type: "WebP image", mime: "image/webp", extensions: ["webp"] };
  if (ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WAVE") return { type: "WAV audio", mime: "audio/wav", extensions: ["wav"] };
  if (ascii(head, 0, 5) === "%PDF-") return { type: "PDF document", mime: "application/pdf", extensions: ["pdf"], note: `PDF version ${ascii(head, 5, 8)}` };
  if (startsWith(head, [0x50, 0x4b, 0x03, 0x04]) || startsWith(head, [0x50, 0x4b, 0x05, 0x06]) || startsWith(head, [0x50, 0x4b, 0x07, 0x08]))
    return { type: "ZIP archive", mime: "application/zip", extensions: ["zip", "docx", "xlsx", "pptx", "jar", "apk", "epub", "odt"], note: "Office documents (docx/xlsx/pptx), EPUBs, and Android APKs are all ZIP archives underneath — the extension tells you which." };
  if (startsWith(head, [0x1f, 0x8b])) return { type: "gzip archive", mime: "application/gzip", extensions: ["gz", "tgz"] };
  if (startsWith(head, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return { type: "7-Zip archive", mime: "application/x-7z-compressed", extensions: ["7z"] };
  if (ascii(head, 0, 7) === "Rar!\x1a\x07\x00" || ascii(head, 0, 8) === "Rar!\x1a\x07\x01\x00") return { type: "RAR archive", mime: "application/vnd.rar", extensions: ["rar"] };
  if (ascii(head, 0, 3) === "ID3" || startsWith(head, [0xff, 0xfb]) || startsWith(head, [0xff, 0xf3]) || startsWith(head, [0xff, 0xf2])) return { type: "MP3 audio", mime: "audio/mpeg", extensions: ["mp3"] };
  if (ascii(head, 0, 4) === "fLaC") return { type: "FLAC audio", mime: "audio/flac", extensions: ["flac"] };
  if (ascii(head, 0, 4) === "OggS") return { type: "Ogg container", mime: "application/ogg", extensions: ["ogg", "ogv", "opus"], note: "Ogg can hold Vorbis/Opus audio or Theora video." };
  if (startsWith(head, [0x1a, 0x45, 0xdf, 0xa3])) return { type: "Matroska / WebM container", mime: "video/x-matroska", extensions: ["mkv", "webm", "mka"] };
  if (ascii(head, 4, 8) === "ftyp") {
    const brand = ascii(head, 8, 12).trim();
    if (brand.startsWith("avif") || brand.startsWith("avis")) return { type: "AVIF image", mime: "image/avif", extensions: ["avif"] };
    if (brand.startsWith("heic") || brand.startsWith("heix") || brand.startsWith("mif1")) return { type: "HEIC/HEIF image", mime: "image/heic", extensions: ["heic", "heif"] };
    if (brand === "qt") return { type: "QuickTime movie", mime: "video/quicktime", extensions: ["mov"] };
    return { type: "MP4 / M4A media", mime: "video/mp4", extensions: ["mp4", "m4a", "m4v"], note: `Brand: ${brand || "unknown"}` };
  }
  if (ascii(head, 0, 16) === "SQLite format 3\x00") return { type: "SQLite database", mime: "application/vnd.sqlite3", extensions: ["sqlite", "db", "sqlite3"] };
  if (startsWith(head, [0x00, 0x61, 0x73, 0x6d])) return { type: "WebAssembly module", mime: "application/wasm", extensions: ["wasm"] };
  if (startsWith(head, [0x7f, 0x45, 0x4c, 0x46])) return { type: "ELF executable", mime: "application/x-elf", extensions: ["", "so", "bin"], note: "A Linux/Unix program or library — no matter what the file is named." };
  if (startsWith(head, [0x4d, 0x5a])) return { type: "Windows executable (PE)", mime: "application/vnd.microsoft.portable-executable", extensions: ["exe", "dll", "sys"], note: "A Windows program — no matter what the file is named. If someone sent this as a 'document', do not open it." };
  if (startsWith(head, [0xfe, 0xed, 0xfa, 0xce]) || startsWith(head, [0xfe, 0xed, 0xfa, 0xcf]) || startsWith(head, [0xca, 0xfe, 0xba, 0xbe]) || startsWith(head, [0xce, 0xfa, 0xed, 0xfe]) || startsWith(head, [0xcf, 0xfa, 0xed, 0xfe]))
    return { type: "Mach-O executable", mime: "application/x-mach-binary", extensions: ["", "dylib"], note: "A macOS program or library." };
  if (startsWith(head, [0xd0, 0xcf, 0x11, 0xe0])) return { type: "Legacy Office document (OLE)", mime: "application/x-ole-storage", extensions: ["doc", "xls", "ppt", "msi"], note: "The pre-2007 Office container format." };
  if (head.length >= 265 && ascii(head, 257, 262) === "ustar") return { type: "TAR archive", mime: "application/x-tar", extensions: ["tar"] };
  if (ascii(head, 0, 5) === "{\\rtf") return { type: "Rich Text Format", mime: "application/rtf", extensions: ["rtf"] };
  if (startsWith(head, [0x42, 0x4d])) return { type: "BMP image", mime: "image/bmp", extensions: ["bmp"] };
  if (startsWith(head, [0x49, 0x49, 0x2a, 0x00]) || startsWith(head, [0x4d, 0x4d, 0x00, 0x2a])) return { type: "TIFF image", mime: "image/tiff", extensions: ["tif", "tiff"] };
  if (startsWith(head, [0x00, 0x00, 0x01, 0x00])) return { type: "Windows icon", mime: "image/x-icon", extensions: ["ico"] };
  // Text heuristics
  const sample = head.subarray(0, Math.min(head.length, 4096));
  let printable = 0;
  for (const b of sample) if (b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127) || b >= 128) printable++;
  if (sample.length > 0 && printable / sample.length > 0.95 && !sample.includes(0)) {
    const text = ascii(head, 0, Math.min(head.length, 512)).trimStart();
    if (text.startsWith("{") || text.startsWith("[")) return { type: "Text — looks like JSON", mime: "application/json", extensions: ["json", "txt"], note: "Starts with a JSON bracket; a full parse is the only proof." };
    if (text.startsWith("<svg")) return { type: "SVG image (text XML)", mime: "image/svg+xml", extensions: ["svg"] };
    if (text.startsWith("<?xml")) return { type: "XML document (text)", mime: "application/xml", extensions: ["xml", "svg"] };
    if (text.startsWith("<!DOCTYPE") || text.startsWith("<html")) return { type: "HTML document (text)", mime: "text/html", extensions: ["html", "htm"] };
    return { type: "Plain text", mime: "text/plain", extensions: ["txt", "md", "csv", "log"], note: "No signature — the bytes are readable text." };
  }
  return null;
}

/** Pixel dimensions for the formats whose headers carry them up front. */
export function imageDimensions(head: Uint8Array, mime: string): { width: number; height: number } | null {
  try {
    if (mime === "image/png" && head.length >= 24) {
      const w = (head[16] << 24) | (head[17] << 16) | (head[18] << 8) | head[19];
      const h = (head[20] << 24) | (head[21] << 16) | (head[22] << 8) | head[23];
      return w > 0 && h > 0 ? { width: w >>> 0, height: h >>> 0 } : null;
    }
    if (mime === "image/gif" && head.length >= 10) {
      return { width: head[6] | (head[7] << 8), height: head[8] | (head[9] << 8) };
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < head.length) {
        if (head[i] !== 0xff) return null;
        const marker = head[i + 1];
        if (marker >= 0xc0 && marker <= 0xc3) {
          const h = (head[i + 5] << 8) | head[i + 6];
          const w = (head[i + 7] << 8) | head[i + 8];
          return { width: w, height: h };
        }
        const len = (head[i + 2] << 8) | head[i + 3];
        if (len < 2) return null;
        i += 2 + len;
      }
      return null;
    }
    if (mime === "image/webp" && ascii(head, 12, 16) === "VP8X" && head.length >= 30) {
      const w = (head[24] | (head[25] << 8) | (head[26] << 16)) + 1;
      const h = (head[27] | (head[28] << 8) | (head[29] << 16)) + 1;
      return { width: w, height: h };
    }
  } catch { return null; }
  return null;
}

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

// ------------------------------------------------------- rename planner
export interface RenameOptions {
  find: string;
  replace: string;
  matchCase: boolean;
  caseMode: "keep" | "lower" | "upper" | "title";
  prefix: string;
  suffix: string;
  numbering: "none" | "prefix" | "suffix";
  numberStart: number;
  numberPadding: number;
  newExtension: string; // "" = keep, "-" = remove, else bare extension
}

export interface RenamePlanRow {
  oldName: string;
  newName: string;
  problem: string | null;
}

export function sanitizeStem(stem: string): string {
  // eslint-disable-next-line no-control-regex
  return stem.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/[. ]+$/g, "").trim();
}

export function planRenames(names: string[], opts: RenameOptions): RenamePlanRow[] {
  const rows: RenamePlanRow[] = [];
  names.forEach((oldName, idx) => {
    const dot = oldName.lastIndexOf(".");
    let stem = dot > 0 ? oldName.slice(0, dot) : oldName;
    const oldExt = dot > 0 ? oldName.slice(dot + 1) : "";
    if (opts.find) {
      stem = opts.matchCase ? stem.split(opts.find).join(opts.replace) : stem.replace(new RegExp(opts.find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), opts.replace);
    }
    if (opts.caseMode === "lower") stem = stem.toLowerCase();
    else if (opts.caseMode === "upper") stem = stem.toUpperCase();
    else if (opts.caseMode === "title") stem = stem.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    stem = opts.prefix + stem + opts.suffix;
    if (opts.numbering !== "none") {
      const num = String(opts.numberStart + idx).padStart(Math.max(1, Math.min(8, opts.numberPadding)), "0");
      stem = opts.numbering === "prefix" ? `${num}_${stem}` : `${stem}_${num}`;
    }
    stem = sanitizeStem(stem);
    let ext = oldExt;
    if (opts.newExtension === "-") ext = "";
    else if (opts.newExtension) ext = opts.newExtension.replace(/^\./, "").toLowerCase();
    const newName = ext ? `${stem}.${ext}` : stem;
    let problem: string | null = null;
    if (!stem) problem = "The new name would be empty — loosen the rules.";
    else if (newName.length > 255) problem = "The new name is over 255 characters — too long for most filesystems.";
    rows.push({ oldName, newName, problem });
  });
  const seen = new Map<string, number>();
  for (const row of rows) {
    const key = row.newName.toLowerCase();
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const row of rows) {
    if (!row.problem && (seen.get(row.newName.toLowerCase()) ?? 0) > 1) {
      row.problem = "Two files would end up with this name — add numbering or adjust the rules.";
    }
  }
  return rows;
}

// ------------------------------------------------------- split & join
export interface SplitPart { index: number; start: number; end: number; name: string }
export interface SplitManifest {
  tool: "lousuper.dev/split-decision";
  version: 1;
  name: string;
  size: number;
  partSize: number;
  sha256: string;
  parts: { name: string; size: number; sha256: string }[];
}

export function partFileName(base: string, index: number): string {
  return `${base}.part${String(index + 1).padStart(3, "0")}`;
}

export function planParts(size: number, partSize: number, base: string): SplitPart[] {
  if (!Number.isFinite(size) || size <= 0) throw new Error("That file is empty — there is nothing to split.");
  if (!Number.isFinite(partSize) || partSize <= 0) throw new Error("Part size must be at least 1 byte.");
  const count = Math.ceil(size / partSize);
  if (count > 999) throw new Error(`That would make ${count} parts — the limit is 999. Pick a bigger part size.`);
  return Array.from({ length: count }, (_, i) => ({
    index: i,
    start: i * partSize,
    end: Math.min(size, (i + 1) * partSize),
    name: partFileName(base, i),
  }));
}

export function validateManifest(raw: unknown): SplitManifest {
  const m = raw as Partial<SplitManifest>;
  if (!m || typeof m !== "object") throw new Error("That manifest isn't readable JSON.");
  if (m.tool !== "lousuper.dev/split-decision" || m.version !== 1) throw new Error("That manifest wasn't made by SPLIT DECISION (or is from a newer version).");
  if (typeof m.name !== "string" || !m.name || typeof m.size !== "number" || !Array.isArray(m.parts) || m.parts.length === 0)
    throw new Error("The manifest is missing the file name, size, or part list.");
  if (typeof m.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(m.sha256)) throw new Error("The manifest's whole-file SHA-256 is missing or malformed.");
  for (const p of m.parts) {
    if (!p || typeof p.name !== "string" || typeof p.size !== "number" || typeof p.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(p.sha256))
      throw new Error("One of the manifest's part entries is malformed.");
  }
  return m as SplitManifest;
}
