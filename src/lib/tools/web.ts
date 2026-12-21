// JWT decoding, cron expressions, semver, color conversion.

import { base64UrlDecode } from "./text";

export interface JwtDecoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  expiresAt?: Date;
  issuedAt?: Date;
  expired?: boolean;
}

export function decodeJwt(token: string): JwtDecoded {
  const parts = token.trim().split(".");
  if (parts.length !== 3) throw new Error("A JWT must have three dot-separated parts.");
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecode(parts[0])) as Record<string, unknown>;
    payload = JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
  } catch {
    throw new Error("That doesn't decode as a JWT — the header and payload must be base64url-encoded JSON. Check for missing or extra characters.");
  }
  const result: JwtDecoded = { header, payload, signature: parts[2] };
  if (typeof payload.exp === "number") {
    result.expiresAt = new Date(payload.exp * 1000);
    result.expired = result.expiresAt.getTime() < Date.now();
  }
  if (typeof payload.iat === "number") result.issuedAt = new Date(payload.iat * 1000);
  return result;
}

// ---------- Cron ----------

const FIELD_NAMES = ["minute", "hour", "day of month", "month", "day of week"] as const;
const RANGES: [number, number][] = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 7],
];
const MONTH_NAMES = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export interface CronParts {
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
}

export function buildCron(p: CronParts): string {
  return `${p.minute} ${p.hour} ${p.dayOfMonth} ${p.month} ${p.dayOfWeek}`;
}

function describeField(field: string, idx: number): string {
  const name = FIELD_NAMES[idx];
  const [min, max] = RANGES[idx];
  const nameOf = (v: number) => (idx === 3 ? MONTH_NAMES[v] : idx === 4 ? DOW_NAMES[v] : String(v));
  if (field === "*") return `every ${name}`;
  const step = field.match(/^\*\/(\d+)$/);
  if (step) return `every ${step[1]} ${name}s`;
  if (/^\d+$/.test(field)) return `${name} = ${nameOf(parseInt(field, 10))}`;
  const range = field.match(/^(\d+)-(\d+)(?:\/(\d+))?$/);
  if (range)
    return `${name} from ${nameOf(+range[1])} to ${nameOf(+range[2])}${range[3] ? `, every ${range[3]}` : ""}`;
  if (field.includes(","))
    return `${name} in [${field.split(",").map((v) => (isNaN(+v) ? v : nameOf(+v))).join(", ")}]`;
  if (min === max) return `${name} = ${field}`;
  return `${name} = ${field}`;
}

export function explainCron(expr: string): { ok: boolean; description: string; fields?: string[] } {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5)
    return { ok: false, description: "A standard cron expression has exactly 5 fields: minute hour day-of-month month day-of-week." };
  for (let i = 0; i < 5; i++) {
    const [min, max] = RANGES[i];
    const nums = fields[i].match(/\d+/g)?.map(Number) ?? [];
    if (nums.some((n) => n < min || n > max))
      return { ok: false, description: `${FIELD_NAMES[i]} value out of range (${min}–${max}).`, fields };
  }
  const parts = fields.map((f, i) => describeField(f, i));
  const when =
    fields[0] !== "*" && fields[1] !== "*" && /^\d+$/.test(fields[0]) && /^\d+$/.test(fields[1])
      ? `At ${fields[1].padStart(2, "0")}:${fields[0].padStart(2, "0")}`
      : "Runs";
  const summary = `${when} — ${parts.join("; ")}.`;
  return { ok: true, description: summary, fields };
}

export const CRON_PRESETS: { label: string; expr: string }[] = [
  { label: "Every minute", expr: "* * * * *" },
  { label: "Every 15 minutes", expr: "*/15 * * * *" },
  { label: "Every hour", expr: "0 * * * *" },
  { label: "Daily at midnight", expr: "0 0 * * *" },
  { label: "Daily at 9:00 AM", expr: "0 9 * * *" },
  { label: "Weekdays at 8:30 AM", expr: "30 8 * * 1-5" },
  { label: "Weekly on Sunday", expr: "0 0 * * 0" },
  { label: "Monthly on the 1st", expr: "0 0 1 * *" },
  { label: "Quarterly", expr: "0 0 1 1,4,7,10 *" },
  { label: "Yearly on Jan 1", expr: "0 0 1 1 *" },
];

/** Expand one cron field into the set of values it matches. Supports
 *  wildcards, steps (every-15 style, and ranged steps), ranges, lists,
 *  and month/day names. Returns null for anything it can't understand. */
function cronFieldValues(field: string, idx: number): Set<number> | null {
  const [min, max] = RANGES[idx];
  const named = (tok: string): number | null => {
    if (/^\d+$/.test(tok)) return parseInt(tok, 10);
    const lower = tok.toLowerCase();
    if (idx === 3) {
      const m = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(lower.slice(0, 3));
      return m >= 0 ? m + 1 : null;
    }
    if (idx === 4) {
      const d = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(lower.slice(0, 3));
      return d >= 0 ? d : null;
    }
    return null;
  };
  const out = new Set<number>();
  for (const part of field.split(",")) {
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart ? parseInt(stepPart, 10) : 1;
    if (!Number.isFinite(step) || step < 1) return null;
    let lo: number | null;
    let hi: number | null;
    if (rangePart === "*") { lo = min; hi = max; }
    else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-");
      lo = named(a); hi = named(b);
    } else { lo = hi = named(rangePart); }
    if (lo === null || hi === null) return null;
    for (let v = lo; v <= hi; v += step) {
      if (v < min || v > max) return null;
      out.add(idx === 4 && v === 7 ? 0 : v); // cron allows 0 and 7 for Sunday
    }
  }
  return out;
}

/** The next `count` times a standard 5-field expression fires, strictly
 *  after `from`. Returns [] for an expression it can't evaluate. Standard
 *  cron semantics: when BOTH day-of-month and day-of-week are restricted,
 *  a day matches if EITHER does. */
export function nextCronRuns(expr: string, from: Date, count = 5): Date[] {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) return [];
  const sets = fields.map((f, i) => cronFieldValues(f, i));
  if (sets.some((s) => s === null)) return [];
  const [minutes, hours, doms, months, dows] = sets as Set<number>[];
  const domRestricted = fields[2] !== "*";
  const dowRestricted = fields[4] !== "*";
  const out: Date[] = [];
  const cursor = new Date(from);
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  const limit = 366 * 24 * 60 * 2; // scan at most ~2 years of minutes
  for (let scanned = 0; scanned < limit && out.length < count; scanned++) {
    const dayOk = domRestricted && dowRestricted
      ? doms.has(cursor.getDate()) || dows.has(cursor.getDay())
      : doms.has(cursor.getDate()) && dows.has(cursor.getDay());
    if (minutes.has(cursor.getMinutes()) && hours.has(cursor.getHours()) && months.has(cursor.getMonth() + 1) && dayOk) {
      out.push(new Date(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return out;
}

// ---------- Semver ----------

export interface SemverParsed {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  build: string[];
}

const SEMVER_RE =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parseSemver(v: string): SemverParsed | null {
  const m = v.trim().replace(/^v/, "").match(SEMVER_RE);
  if (!m) return null;
  return {
    major: +m[1],
    minor: +m[2],
    patch: +m[3],
    prerelease: m[4] ? m[4].split(".") : [],
    build: m[5] ? m[5].split(".") : [],
  };
}

export function isValidSemver(v: string): boolean {
  return parseSemver(v) !== null;
}

/** Returns -1 if a < b, 0 if equal precedence, 1 if a > b. Throws on invalid input. */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) throw new Error("Invalid semver input");
  for (const k of ["major", "minor", "patch"] as const) {
    if (pa[k] !== pb[k]) return pa[k] < pb[k] ? -1 : 1;
  }
  // A version with a prerelease has lower precedence than the release itself.
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i++) {
    const x = pa.prerelease[i];
    const y = pb.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) return +x < +y ? -1 : 1;
    if (nx) return -1;
    if (ny) return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

export function bumpSemver(v: string, kind: "major" | "minor" | "patch"): string {
  const p = parseSemver(v);
  if (!p) throw new Error("Invalid semver input");
  if (kind === "major") return `${p.major + 1}.0.0`;
  if (kind === "minor") return `${p.major}.${p.minor + 1}.0`;
  return `${p.major}.${p.minor}.${p.patch + 1}`;
}

/** Explain what a caret/tilde/exact range allows. */
export function explainRange(range: string): string {
  const r = range.trim();
  if (r.startsWith("^")) {
    const p = parseSemver(r.slice(1));
    if (!p) return "Invalid version after ^.";
    if (p.major > 0) return `Allows changes that do not modify the left-most non-zero component: >=${p.major}.${p.minor}.${p.patch} <${p.major + 1}.0.0`;
    if (p.minor > 0) return `Allows patch-level changes only: >=0.${p.minor}.${p.patch} <0.${p.minor + 1}.0`;
    return `Allows only exactly 0.0.${p.patch}`;
  }
  if (r.startsWith("~")) {
    const p = parseSemver(r.slice(1));
    if (!p) return "Invalid version after ~.";
    return `Allows patch-level changes: >=${p.major}.${p.minor}.${p.patch} <${p.major}.${p.minor + 1}.0`;
  }
  if (parseSemver(r)) return "Exact version only.";
  return "Unrecognized range format. Supported: exact (1.2.3), caret (^1.2.3), tilde (~1.2.3).";
}

// ---------- Color ----------

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb | null {
  const h = hex.trim().replace(/^#/, "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let rp = 0, gp = 0, bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function parseColorInput(input: string): Rgb | null {
  const s = input.trim();
  if (s.startsWith("#") || /^[0-9a-fA-F]{3,6}$/.test(s)) return hexToRgb(s);
  const rgb = s.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  if (rgb) return { r: +rgb[1], g: +rgb[2], b: +rgb[3] };
  const hsl = s.match(/^hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)$/i);
  if (hsl) return hslToRgb(+hsl[1], +hsl[2], +hsl[3]);
  return null;
}
