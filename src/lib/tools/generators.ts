// Generators: UUIDs, passwords, hashes, hash identification, password strength.

function randomBytes(n: number): Uint8Array {
  const arr = new Uint8Array(n);
  crypto.getRandomValues(arr);
  return arr;
}

export function generateUuidV4(): string {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUuids(count: number): string[] {
  return Array.from({ length: Math.max(1, Math.min(count, 100)) }, () => generateUuidV4());
}

export interface PasswordOptions {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

const SETS = {
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()_+-=[]{};:,.<>?",
};
const AMBIGUOUS = /[Il1O0]/g;

export function generatePassword(opts: PasswordOptions): string {
  let pool = "";
  const requiredSets: string[] = [];
  (Object.keys(SETS) as (keyof typeof SETS)[]).forEach((k) => {
    if (opts[k]) {
      let set = SETS[k];
      if (opts.excludeAmbiguous) set = set.replace(AMBIGUOUS, "");
      pool += set;
      requiredSets.push(set);
    }
  });
  if (!pool) return "";
  const len = Math.max(4, Math.min(opts.length, 128));
  const chars: string[] = [];
  const bytes = randomBytes(len * 2);
  let bi = 0;
  const nextIdx = (max: number) => {
    // Rejection sampling to avoid modulo bias.
    const limit = 256 - (256 % max);
    let v = bytes[bi++ % bytes.length];
    while (v >= limit) v = randomBytes(1)[0];
    return v % max;
  };
  for (let i = 0; i < len; i++) chars.push(pool[nextIdx(pool.length)]);
  // Guarantee at least one char from each selected set — picked with the
  // crypto RNG (never Math.random), placed at DISTINCT random positions
  // (so guarantees can't clobber each other), then the whole password is
  // shuffled so no position leaks which set a character came from.
  const positions = chars.map((_, i) => i);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = nextIdx(i + 1);
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  requiredSets.forEach((set, k) => {
    chars[positions[k]] = set[nextIdx(set.length)];
  });
  for (let i = chars.length - 1; i > 0; i--) {
    const j = nextIdx(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export async function hashText(
  input: string,
  algorithm: "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512"
): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest(algorithm, data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface HashCandidate {
  name: string;
  likelihood: "high" | "possible";
  note: string;
}

/** Identify likely hash algorithms from a hash string's length and character set. */
export function identifyHash(hash: string): HashCandidate[] {
  const h = hash.trim();
  const out: HashCandidate[] = [];
  const isHex = /^[0-9a-fA-F]+$/.test(h);
  const len = h.length;
  if (isHex) {
    const byLen: Record<number, [string, string[]]> = {
      32: ["MD5 / MD4 / NTLM", ["MD5", "MD4", "NTLM", "MD2"]],
      40: ["SHA-1 / RIPEMD-160", ["SHA-1", "RIPEMD-160"]],
      56: ["SHA-224 / SHA3-224", ["SHA-224", "SHA3-224"]],
      64: ["SHA-256 / SHA3-256 / BLAKE2s", ["SHA-256", "SHA3-256", "BLAKE2s-256"]],
      96: ["SHA-384 / SHA3-384", ["SHA-384", "SHA3-384"]],
      128: ["SHA-512 / SHA3-512 / BLAKE2b", ["SHA-512", "SHA3-512", "BLAKE2b-512"]],
      16: ["CRC / Adler (short hex)", ["CRC-64 partial", "half MD5"]],
      8: ["CRC-32 / Adler-32", ["CRC-32", "Adler-32"]],
    };
    const hit = byLen[len];
    if (hit) {
      out.push({ name: hit[0], likelihood: "high", note: `${len} hex chars (${(len * 4).toString()} bits)` });
      hit[1].forEach((n) => out.push({ name: n, likelihood: "possible", note: "Same output length" }));
    } else {
      out.push({ name: "Unknown hex digest", likelihood: "possible", note: `${len} hex chars does not match a common digest length` });
    }
  }
  if (/^\$2[aby]\$\d{2}\$/.test(h)) out.push({ name: "bcrypt", likelihood: "high", note: "Modular crypt format $2a$/$2b$/$2y$" });
  if (/^\$argon2(id|i|d)\$/.test(h)) out.push({ name: "Argon2", likelihood: "high", note: "PHC string format $argon2*" });
  if (/^\$6\$/.test(h)) out.push({ name: "SHA-512 crypt", likelihood: "high", note: "Unix crypt $6$" });
  if (/^\$5\$/.test(h)) out.push({ name: "SHA-256 crypt", likelihood: "high", note: "Unix crypt $5$" });
  if (/^\$1\$/.test(h)) out.push({ name: "MD5 crypt", likelihood: "high", note: "Unix crypt $1$" });
  if (/^[0-9a-fA-F]{32}:[0-9a-fA-F]{32,}$/.test(h)) out.push({ name: "Salted hash (hash:salt)", likelihood: "possible", note: "Colon-separated hex pair" });
  if (/^[A-Za-z0-9+/]{27}=$/.test(h) || /^[A-Za-z0-9+/]{43}=$/.test(h))
    out.push({ name: "Base64-encoded digest", likelihood: "possible", note: "Base64 with padding; decode to check byte length (MD5/SHA-256 sizes)" });
  if (out.length === 0)
    out.push({ name: "Unrecognized format", likelihood: "possible", note: "Not a common digest encoding" });
  return out;
}

export interface PasswordStrength {
  entropyBits: number;
  score: number; // 0..4
  label: string;
  crackTimeDisplay: string;
  feedback: string[];
  checks: { label: string; passed: boolean }[];
}

function poolSize(pw: string): number {
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9\s]/.test(pw)) pool += 33;
  if (/\s/.test(pw)) pool += 1;
  // Non-ASCII characters widen the effective pool.
  if (/[^\x00-\x7F]/.test(pw)) pool += 100;
  return pool;
}

const COMMON = new Set([
  "password", "password1", "123456", "12345678", "qwerty", "letmein", "admin",
  "welcome", "monkey", "dragon", "football", "iloveyou", "sunshine", "master",
  "shadow", "superman", "trustno1", "123456789", "12345", "123123", "abc123",
]);

export function analyzePassword(pw: string): PasswordStrength {
  const pool = poolSize(pw);
  let entropy = pool > 0 ? pw.length * Math.log2(pool) : 0;
  const lower = pw.toLowerCase();
  const feedback: string[] = [];
  if (COMMON.has(lower)) {
    entropy = Math.min(entropy, 8);
    feedback.push("This is a commonly used password — attackers try it immediately.");
  }
  if (/(.)\1{2,}/.test(pw)) {
    entropy *= 0.85;
    feedback.push("Repeated characters reduce real-world strength.");
  }
  if (/0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf/.test(lower)) {
    entropy *= 0.85;
    feedback.push("Keyboard sequences and runs are easy to guess.");
  }
  if (pw.length < 12) feedback.push("Use at least 12 characters; length matters most.");
  if (!/[A-Z]/.test(pw)) feedback.push("Add uppercase letters.");
  if (!/[0-9]/.test(pw)) feedback.push("Add digits.");
  if (!/[^A-Za-z0-9]/.test(pw)) feedback.push("Add symbols.");
  if (feedback.length === 0) feedback.push("No obvious weaknesses found.");

  const guessesPerSecond = 1e10; // offline attack against a fast hash, order of magnitude
  const seconds = Math.pow(2, Math.max(entropy - 1, 0)) / guessesPerSecond;
  const crackTimeDisplay = humanizeSeconds(seconds);

  const score = entropy < 28 ? 0 : entropy < 40 ? 1 : entropy < 60 ? 2 : entropy < 90 ? 3 : 4;
  const labels = ["Very weak", "Weak", "Fair", "Strong", "Excellent"];
  const checks = [
    { label: "At least 12 characters", passed: pw.length >= 12 },
    { label: "At least 16 characters", passed: pw.length >= 16 },
    { label: "Uppercase and lowercase", passed: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
    { label: "Contains a digit", passed: /[0-9]/.test(pw) },
    { label: "Contains a symbol", passed: /[^A-Za-z0-9]/.test(pw) },
    { label: "Not a common password", passed: !COMMON.has(lower) },
    { label: "No repeated runs (aaa)", passed: !/(.)\1{2,}/.test(pw) },
  ];
  return {
    entropyBits: Math.round(entropy * 10) / 10,
    score,
    label: labels[score],
    crackTimeDisplay,
    feedback,
    checks,
  };
}

export function humanizeSeconds(seconds: number): string {
  if (!isFinite(seconds)) return "effectively forever";
  if (seconds < 1) return "instant";
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 86400 * 365) return `${Math.round(seconds / 86400)} days`;
  const years = seconds / (86400 * 365);
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1e6) return `${(years / 1000).toFixed(1)} thousand years`;
  if (years < 1e9) return `${(years / 1e6).toFixed(1)} million years`;
  return "billions of years";
}
