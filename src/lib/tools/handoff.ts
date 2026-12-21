// THE HANDOFF — pure protocol machinery for browser-to-browser file
// transfer over a WebRTC data channel.
//
// The invariant this file serves: file bytes travel ONLY between the two
// browsers, encrypted by WebRTC's mandatory DTLS. No server ever receives,
// relays, or stores a single byte of a file — the only thing that ever
// touches a server is signaling (the small text "offers" two browsers
// exchange to find each other), and even that has a zero-server manual
// mode below. Everything in this module is transport-independent pure
// logic — framing, chunk planning, hashing, room codes, and the
// copy-paste signal packing — so it can be unit-tested without a browser.

import { unzlibSync, zlibSync, strToU8, strFromU8 } from "fflate";

/** Payload bytes carried by one data-channel frame. 64 KiB is the
    conservative cross-browser sweet spot for RTCDataChannel messages. */
export const CHUNK_PAYLOAD_BYTES = 64 * 1024;

/** Frame header size: version(1) kind(1) fileId(4) chunkIndex(4)
    payloadLength(4) reserved(2), big-endian. */
export const FRAME_HEADER_BYTES = 16;

const FRAME_VERSION = 1;
const FRAME_KIND_CHUNK = 1;

/** Build one binary chunk frame: a fixed header + the payload bytes.
    Returned as an ArrayBuffer, ready to hand to the data channel. */
export function encodeChunkFrame(
  fileId: number,
  chunkIndex: number,
  payload: Uint8Array
): ArrayBuffer {
  const frame = new Uint8Array(FRAME_HEADER_BYTES + payload.length);
  const view = new DataView(frame.buffer);
  view.setUint8(0, FRAME_VERSION);
  view.setUint8(1, FRAME_KIND_CHUNK);
  view.setUint32(2, fileId >>> 0);
  view.setUint32(6, chunkIndex >>> 0);
  view.setUint32(10, payload.length);
  frame.set(payload, FRAME_HEADER_BYTES);
  return frame.buffer;
}

export interface DecodedChunk {
  fileId: number;
  chunkIndex: number;
  payload: Uint8Array;
}

/** Parse a chunk frame. Returns null for anything that is not a
    well-formed frame — the peer is another browser, but frames are
    validated anyway so a corrupt stream fails loudly, not weirdly. */
export function decodeChunkFrame(data: Uint8Array): DecodedChunk | null {
  if (data.length < FRAME_HEADER_BYTES) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint8(0) !== FRAME_VERSION) return null;
  if (view.getUint8(1) !== FRAME_KIND_CHUNK) return null;
  const payloadLength = view.getUint32(10);
  if (data.length !== FRAME_HEADER_BYTES + payloadLength) return null;
  return {
    fileId: view.getUint32(2),
    chunkIndex: view.getUint32(6),
    payload: data.subarray(FRAME_HEADER_BYTES),
  };
}

/** How many chunks a file of `size` bytes splits into. A zero-byte file
    has zero chunks (its digest is the hash of nothing — still checked). */
export function chunkCountFor(size: number): number {
  if (!Number.isFinite(size) || size <= 0) return 0;
  return Math.ceil(size / CHUNK_PAYLOAD_BYTES);
}

/** The [start, end) byte range of chunk `index` within a file of `size`. */
export function chunkRange(
  size: number,
  index: number
): { start: number; end: number } {
  const start = index * CHUNK_PAYLOAD_BYTES;
  return { start, end: Math.min(size, start + CHUNK_PAYLOAD_BYTES) };
}

// ---------------------------------------------------------------------------
// Integrity: a two-level SHA-256 digest. Every chunk is hashed as it moves;
// the file digest is SHA-256 over the concatenation of the chunk digests.
// Both ends compute the identical value, so a single flipped byte anywhere
// changes the root — and hashing chunk-by-chunk means a 4 GB file never has
// to sit in memory to be verified.
// ---------------------------------------------------------------------------

export type HashFn = (data: Uint8Array) => Promise<Uint8Array>;

/** Default hash: the browser's (and Node's) built-in WebCrypto SHA-256.
    Digests a fresh copy so the input's buffer backing never matters. */
export const sha256: HashFn = async (data) => {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(data));
  return new Uint8Array(digest);
};

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class ChunkDigestTracker {
  private digests: Uint8Array[] = [];

  constructor(private readonly hash: HashFn = sha256) {}

  /** Feed one chunk, in transfer order. */
  async add(chunk: Uint8Array): Promise<void> {
    this.digests.push(await this.hash(chunk));
  }

  get chunkCount(): number {
    return this.digests.length;
  }

  /** The file's root digest bytes: SHA-256 of the concatenated chunk
      digests (of the empty string when the file had no chunks). */
  async root(): Promise<Uint8Array> {
    const total = this.digests.reduce((n, d) => n + d.length, 0);
    const joined = new Uint8Array(total);
    let offset = 0;
    for (const d of this.digests) {
      joined.set(d, offset);
      offset += d.length;
    }
    return this.hash(joined);
  }

  async rootHex(): Promise<string> {
    return bytesToHex(await this.root());
  }
}

// ---------------------------------------------------------------------------
// Control messages — small JSON strings on the same data channel. File
// names, sizes, and digests travel ONLY here, peer to peer; the signaling
// server never sees them.
// ---------------------------------------------------------------------------

export interface HandoffFileMeta {
  id: number;
  name: string;
  size: number;
  type: string;
}

export type ControlMessage =
  | { t: "meta"; files: HandoffFileMeta[] }
  | { t: "file-done"; id: number; digest: string }
  | { t: "all-done" }
  | { t: "bye" };

const MAX_FILES_PER_HANDOFF = 64;
const MAX_FILE_NAME_CHARS = 512;
const HEX_64 = /^[0-9a-f]{64}$/;

/** Validate an untrusted control message from the peer. */
export function parseControlMessage(raw: unknown): ControlMessage | null {
  if (typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const msg = parsed as Record<string, unknown>;

  if (msg.t === "all-done" || msg.t === "bye") return { t: msg.t };

  if (msg.t === "file-done") {
    if (typeof msg.id !== "number" || !Number.isInteger(msg.id) || msg.id < 0) return null;
    if (typeof msg.digest !== "string" || !HEX_64.test(msg.digest)) return null;
    return { t: "file-done", id: msg.id, digest: msg.digest };
  }

  if (msg.t === "meta") {
    if (!Array.isArray(msg.files) || msg.files.length > MAX_FILES_PER_HANDOFF) return null;
    const files: HandoffFileMeta[] = [];
    for (const entry of msg.files) {
      if (typeof entry !== "object" || entry === null) return null;
      const f = entry as Record<string, unknown>;
      if (typeof f.id !== "number" || !Number.isInteger(f.id) || f.id < 0) return null;
      if (typeof f.name !== "string" || f.name.length === 0 || f.name.length > MAX_FILE_NAME_CHARS) return null;
      if (typeof f.size !== "number" || !Number.isFinite(f.size) || f.size < 0) return null;
      files.push({
        id: f.id,
        name: f.name,
        size: f.size,
        type: typeof f.type === "string" ? f.type.slice(0, 128) : "",
      });
    }
    return { t: "meta", files };
  }

  return null;
}

// ---------------------------------------------------------------------------
// Room codes — six characters from an alphabet with the look-alikes
// removed (no I, L, O, 0, 1), so a code survives being read aloud.
// ---------------------------------------------------------------------------

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

export function generateRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.min(
      ROOM_CODE_ALPHABET.length - 1,
      Math.floor(random() * ROOM_CODE_ALPHABET.length)
    );
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

/** Normalize something a human typed or pasted into a room code, or null
    if it cannot be one. Spaces and hyphens are forgiven; case is not
    significant. */
export function normalizeRoomCode(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[\s-]+/g, "");
  if (cleaned.length !== ROOM_CODE_LENGTH) return null;
  for (const ch of cleaned) {
    if (!ROOM_CODE_ALPHABET.includes(ch)) return null;
  }
  return cleaned;
}

// ---------------------------------------------------------------------------
// Manual signaling — the zero-server mode. An SDP offer or answer is
// JSON-wrapped, zlib-compressed, and base64url-encoded into one long code
// the two people exchange over any channel they already trust (a text, a
// call, a note passed across the desk). Nothing about the handoff — not
// even the meeting — touches lousuper.dev in this mode.
// ---------------------------------------------------------------------------

export interface SignalBlob {
  kind: "offer" | "answer";
  sdp: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function packSignal(blob: SignalBlob): string {
  const json = JSON.stringify({ v: 1, kind: blob.kind, sdp: blob.sdp });
  return bytesToBase64Url(zlibSync(strToU8(json)));
}

/** Reverse packSignal. Returns null for anything that is not one of our
    codes — including a code of the wrong kind pasted in the wrong box is
    the caller's problem to report; shape errors land here. */
export function unpackSignal(text: string): SignalBlob | null {
  const bytes = base64UrlToBytes(text.trim());
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(strFromU8(unzlibSync(bytes)));
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.v !== 1) return null;
    if (obj.kind !== "offer" && obj.kind !== "answer") return null;
    if (typeof obj.sdp !== "string" || !obj.sdp.startsWith("v=0")) return null;
    return { kind: obj.kind, sdp: obj.sdp };
  } catch {
    return null;
  }
}
