// SNIPPET SHARER (PAPER PLANE) — pure encode/decode logic.
//
// A snippet is packed as JSON { l: language, c: code }, compressed with
// zlib (fflate, level 9), and encoded as base64url so it can ride in a URL
// fragment: /tools/snippet-sharer#s=<encoded>. Fragments are never sent to
// a server by the browser, so the snippet stays between the people sharing
// the link. No I/O, no globals — this module is safe to import anywhere.

import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";

export interface DecodedSnippet {
  code: string;
  language: string;
}

interface SnippetPayload {
  l: string;
  c: string;
}

/** Languages the sharer offers. Plain strings so unknown values round-trip. */
export const SNIPPET_LANGUAGES = [
  "javascript",
  "typescript",
  "python",
  "html",
  "css",
  "json",
  "sql",
  "plaintext",
] as const;

export type SnippetLanguage = (typeof SNIPPET_LANGUAGES)[number];

const DEFAULT_LANGUAGE = "javascript";

function isSnippetPayload(value: unknown): value is SnippetPayload {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.l === "string" && typeof v.c === "string";
}

/** Uint8Array → base64url (no padding), chunked so large snippets don't blow the call stack. */
function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** base64url → Uint8Array. Throws on characters outside the base64url alphabet. */
function base64UrlToBytes(encoded: string): Uint8Array {
  const cleaned = encoded.trim();
  if (!/^[A-Za-z0-9_-]*$/.test(cleaned)) {
    throw new Error("That share code contains characters that don't belong in a snippet link.");
  }
  const base64 = cleaned.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error("That share code isn't valid base64 — the link may have been truncated.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Encode a snippet into a URL-fragment-safe string.
 * Format: base64url( zlib( JSON { l: language, c: code } ) ).
 */
export function encodeSnippet(code: string, language: string): string {
  const payload: SnippetPayload = { l: language || DEFAULT_LANGUAGE, c: code };
  const json = JSON.stringify(payload);
  const compressed = zlibSync(strToU8(json), { level: 9 });
  return bytesToBase64Url(compressed);
}

/**
 * Decode a string produced by encodeSnippet back into { code, language }.
 * Throws an Error with a human-readable message on any malformed input —
 * callers should catch and show the message.
 */
export function decodeSnippet(encoded: string): DecodedSnippet {
  if (!encoded || !encoded.trim()) {
    throw new Error("There's no snippet in that link — the #s= part is empty.");
  }
  const bytes = base64UrlToBytes(encoded);
  let json: string;
  try {
    json = strFromU8(unzlibSync(bytes));
  } catch {
    throw new Error("That share code doesn't decompress — the link may be corrupted or incomplete.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("That share code decompressed but isn't a snippet payload.");
  }
  if (!isSnippetPayload(parsed)) {
    throw new Error("That share code decoded to something that isn't a snippet.");
  }
  return { code: parsed.c, language: parsed.l || DEFAULT_LANGUAGE };
}

/** Non-throwing decode for places (like first render) that just want to know if a link is usable. */
export function tryDecodeSnippet(encoded: string): DecodedSnippet | null {
  try {
    return decodeSnippet(encoded);
  } catch {
    return null;
  }
}

/** Pull the encoded snippet out of a location.hash string ("#s=…"), or null if absent. */
export function snippetFromHash(hash: string): DecodedSnippet | null {
  if (!hash) return null;
  const match = /(?:^#|[&#])s=([^&]*)/.exec(hash);
  if (!match) return null;
  return tryDecodeSnippet(decodeURIComponent(match[1]));
}
