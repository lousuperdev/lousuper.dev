// Zero-knowledge vault: PBKDF2-SHA256 → AES-GCM-256 via WebCrypto.
// Isomorphic: uses globalThis.crypto.subtle, available in browsers and Node 20+.
// Envelope encoding: standard base64 fields inside a JSON document (documented choice).

export interface VaultEnvelope {
  v: 1;
  kdf: "PBKDF2-SHA256";
  iter: number;
  salt: string;
  iv: string;
  data: string;
}

export const VAULT_ITERATIONS = 210_000;

function bytesToB64(bytes: Uint8Array): string {
  const g = globalThis as unknown as { Buffer?: typeof Buffer; btoa?: (s: string) => string };
  if (typeof g.Buffer !== "undefined") return g.Buffer.from(bytes).toString("base64");
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return g.btoa!(bin);
}
function b64ToBytes(b64: string): Uint8Array {
  const g = globalThis as unknown as { Buffer?: typeof Buffer; atob?: (s: string) => string };
  if (typeof g.Buffer !== "undefined") return new Uint8Array(g.Buffer.from(b64, "base64"));
  const bin = g.atob!(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function deriveKey(passphrase: string, salt: Uint8Array, iterations = VAULT_ITERATIONS): Promise<CryptoKey> {
  const subtle = globalThis.crypto.subtle;
  const base = await subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptVault(plaintext: string, passphrase: string): Promise<string> {
  if (!passphrase) throw new Error("A passphrase is required.");
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ct = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, new TextEncoder().encode(plaintext));
  const env: VaultEnvelope = { v: 1, kdf: "PBKDF2-SHA256", iter: VAULT_ITERATIONS, salt: bytesToB64(salt), iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(ct)) };
  return JSON.stringify(env, null, 2);
}

export async function decryptVault(envelope: string, passphrase: string): Promise<string> {
  let env: VaultEnvelope;
  try { env = JSON.parse(envelope.trim()) as VaultEnvelope; } catch { throw new Error("Wrong passphrase or corrupted vault file"); }
  if (!isVaultEnvelope(JSON.stringify(env))) throw new Error("Wrong passphrase or corrupted vault file");
  try {
    const key = await deriveKey(passphrase, b64ToBytes(env.salt), env.iter || VAULT_ITERATIONS);
    const pt = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(env.iv) as BufferSource }, key, b64ToBytes(env.data) as BufferSource);
    return new TextDecoder().decode(pt);
  } catch { throw new Error("Wrong passphrase or corrupted vault file"); }
}

export function isVaultEnvelope(text: string): boolean {
  try {
    const o = JSON.parse(text.trim()) as Record<string, unknown>;
    return o.v === 1 && o.kdf === "PBKDF2-SHA256" && typeof o.iter === "number" && typeof o.salt === "string" && typeof o.iv === "string" && typeof o.data === "string" && o.salt.length > 0 && o.iv.length > 0 && o.data.length > 0;
  } catch { return false; }
}
