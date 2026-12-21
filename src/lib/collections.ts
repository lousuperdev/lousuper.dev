// COLLECTIONS (THE SHELF) — pure encode/decode logic.
//
// A collection is a named list of tool slugs packed as JSON { n, t },
// compressed with zlib (fflate, level 9), and encoded as base64url so it
// can ride in a URL fragment: /collections#c=<encoded>. Same approach as
// the Snippet Sharer (src/lib/tools/codelab3.ts): fragments are never
// sent to a server, so a shelf lives entirely inside its link. Whether
// the slugs still exist in the catalog is the caller's job — components
// sanitize against the live registry with getTool().

import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";

export interface DecodedCollection {
  name: string;
  slugs: string[];
}

interface CollectionPayload {
  n: string;
  t: string[];
}

function isCollectionPayload(value: unknown): value is CollectionPayload {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.n === "string" &&
    Array.isArray(v.t) &&
    v.t.every((s) => typeof s === "string")
  );
}

/** Uint8Array → base64url (no padding), chunked so large shelves don't blow the call stack. */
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
    throw new Error("That collection code contains characters that don't belong in a shelf link.");
  }
  const base64 = cleaned.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error("That collection code isn't valid base64 — the link may have been truncated.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Encode a collection into a URL-fragment-safe string.
 * Format: base64url( zlib( JSON { n: name, t: [slugs] } ) ).
 * Duplicate slugs are dropped, order is preserved, and the name is
 * trimmed (falling back to "Untitled shelf").
 */
export function encodeCollection(name: string, slugs: string[]): string {
  const payload: CollectionPayload = {
    n: name.trim().slice(0, 80) || "Untitled shelf",
    t: [...new Set(slugs)],
  };
  const compressed = zlibSync(strToU8(JSON.stringify(payload)), { level: 9 });
  return bytesToBase64Url(compressed);
}

/**
 * Decode a fragment produced by encodeCollection.
 * Returns null on any malformed input — a bad link should read as
 * "no shelf here", never as a crash.
 */
export function decodeCollection(fragment: string): DecodedCollection | null {
  if (!fragment || !fragment.trim()) return null;
  try {
    const bytes = base64UrlToBytes(fragment);
    const parsed: unknown = JSON.parse(strFromU8(unzlibSync(bytes)));
    if (!isCollectionPayload(parsed)) return null;
    return { name: parsed.n, slugs: [...new Set(parsed.t)] };
  } catch {
    return null;
  }
}

/** Pull the encoded collection out of a location.hash string ("#c=…"), or null if absent. */
export function collectionFromHash(hash: string): string | null {
  if (!hash) return null;
  const match = /(?:^#|[&#])c=([^&]*)/.exec(hash);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
