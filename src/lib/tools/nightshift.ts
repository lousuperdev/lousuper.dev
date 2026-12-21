// Night-shift additions (2026-12-20): pure logic for the percentage
// calculator, unit converter, case converter, YAML <-> JSON converter,
// DNS lookup shaping, and the expense splitter. Every function takes
// untrusted input and answers with a result object — a plain-English
// error instead of a throw — because robust beats clever at 2 a.m.

import { load as yamlLoad, dump as yamlDump, YAMLException } from "js-yaml";

export type Fail = { ok: false; error: string };
export type Ok<T> = { ok: true } & T;

/* ---------------------------------- shared --------------------------------- */

/** Inputs are capped so a pasted monster can't lock a visitor's tab. */
export const MAX_TEXT_CHARS = 100_000;
export const MAX_CONVERT_CHARS = 1_000_000;

/** Sensible display for calculator results: no float noise, no 40-digit strings. */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-7) return n.toExponential(6).replace(/\.?0+e/, "e");
  const rounded = Math.round(n * 1e10) / 1e10;
  return String(rounded);
}

function parseFinite(raw: string): number | null {
  const t = raw.trim().replace(/[$,\s]/g, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/* ------------------------------- percentages ------------------------------- */

export function percentOf(pctRaw: string, baseRaw: string): Ok<{ value: number }> | Fail {
  const pct = parseFinite(pctRaw);
  const base = parseFinite(baseRaw);
  if (pct === null || base === null)
    return { ok: false, error: "Enter numbers in both boxes — letters and blanks can't be percentages." };
  return { ok: true, value: (pct / 100) * base };
}

export function whatPercent(partRaw: string, wholeRaw: string): Ok<{ value: number }> | Fail {
  const part = parseFinite(partRaw);
  const whole = parseFinite(wholeRaw);
  if (part === null || whole === null)
    return { ok: false, error: "Enter numbers in both boxes — letters and blanks can't be percentages." };
  if (whole === 0)
    return { ok: false, error: "The whole can't be zero — anything divided by nothing has no percentage. Check the second number." };
  return { ok: true, value: (part / whole) * 100 };
}

export function percentChange(fromRaw: string, toRaw: string): Ok<{ value: number; direction: "increase" | "decrease" | "no change" }> | Fail {
  const from = parseFinite(fromRaw);
  const to = parseFinite(toRaw);
  if (from === null || to === null)
    return { ok: false, error: "Enter numbers in both boxes — letters and blanks can't be percentages." };
  if (from === 0)
    return { ok: false, error: "The starting value can't be zero — percent change from nothing is undefined. Check the first number." };
  const value = ((to - from) / Math.abs(from)) * 100;
  return { ok: true, value, direction: value > 0 ? "increase" : value < 0 ? "decrease" : "no change" };
}

export function discountPrice(priceRaw: string, pctOffRaw: string): Ok<{ finalPrice: number; saved: number }> | Fail {
  const price = parseFinite(priceRaw);
  const pctOff = parseFinite(pctOffRaw);
  if (price === null || pctOff === null)
    return { ok: false, error: "Enter the price and the percent off as numbers." };
  if (price < 0) return { ok: false, error: "A price can't be negative — check the first number." };
  if (pctOff < 0 || pctOff > 100)
    return { ok: false, error: "Percent off has to be between 0 and 100 — a discount bigger than the whole price isn't a discount." };
  const saved = (pctOff / 100) * price;
  return { ok: true, finalPrice: price - saved, saved };
}

/* ---------------------------------- units ---------------------------------- */

export interface UnitDef {
  id: string;
  label: string;
  symbol: string;
  /** Multiply a value in this unit by factor to get the category's base unit. */
  factor: number;
}

export interface UnitCategory {
  id: string;
  label: string;
  units: UnitDef[];
}

const u = (id: string, label: string, symbol: string, factor: number): UnitDef => ({ id, label, symbol, factor });

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: "length",
    label: "Length",
    units: [
      u("mm", "Millimeters", "mm", 0.001),
      u("cm", "Centimeters", "cm", 0.01),
      u("m", "Meters", "m", 1),
      u("km", "Kilometers", "km", 1000),
      u("in", "Inches", "in", 0.0254),
      u("ft", "Feet", "ft", 0.3048),
      u("yd", "Yards", "yd", 0.9144),
      u("mi", "Miles", "mi", 1609.344),
      u("nmi", "Nautical miles", "nmi", 1852),
    ],
  },
  {
    id: "mass",
    label: "Weight & mass",
    units: [
      u("mg", "Milligrams", "mg", 0.001),
      u("g", "Grams", "g", 1),
      u("kg", "Kilograms", "kg", 1000),
      u("t", "Metric tonnes", "t", 1_000_000),
      u("oz", "Ounces", "oz", 28.349523125),
      u("lb", "Pounds", "lb", 453.59237),
      u("st", "Stone", "st", 6350.29318),
    ],
  },
  {
    id: "volume",
    label: "Volume",
    units: [
      u("ml", "Milliliters", "mL", 1),
      u("l", "Liters", "L", 1000),
      u("tsp", "Teaspoons (US)", "tsp", 4.92892159375),
      u("tbsp", "Tablespoons (US)", "tbsp", 14.78676478125),
      u("floz", "Fluid ounces (US)", "fl oz", 29.5735295625),
      u("cup", "Cups (US)", "cup", 236.5882365),
      u("pt", "Pints (US)", "pt", 473.176473),
      u("qt", "Quarts (US)", "qt", 946.352946),
      u("gal", "Gallons (US)", "gal", 3785.411784),
    ],
  },
  {
    id: "area",
    label: "Area",
    units: [
      u("cm2", "Square centimeters", "cm²", 0.0001),
      u("m2", "Square meters", "m²", 1),
      u("ha", "Hectares", "ha", 10_000),
      u("km2", "Square kilometers", "km²", 1_000_000),
      u("in2", "Square inches", "in²", 0.00064516),
      u("ft2", "Square feet", "ft²", 0.09290304),
      u("yd2", "Square yards", "yd²", 0.83612736),
      u("acre", "Acres", "acre", 4046.8564224),
      u("mi2", "Square miles", "mi²", 2_589_988.110336),
    ],
  },
  {
    id: "speed",
    label: "Speed",
    units: [
      u("ms", "Meters per second", "m/s", 1),
      u("kmh", "Kilometers per hour", "km/h", 1 / 3.6),
      u("mph", "Miles per hour", "mph", 0.44704),
      u("fts", "Feet per second", "ft/s", 0.3048),
      u("kn", "Knots", "kn", 0.514444),
    ],
  },
  {
    id: "time",
    label: "Time",
    units: [
      u("ms", "Milliseconds", "ms", 0.001),
      u("s", "Seconds", "s", 1),
      u("min", "Minutes", "min", 60),
      u("h", "Hours", "h", 3600),
      u("day", "Days", "day", 86_400),
      u("week", "Weeks", "week", 604_800),
      u("year", "Years (365.25 days)", "yr", 31_557_600),
    ],
  },
  {
    id: "data",
    label: "Data storage",
    units: [
      u("b", "Bytes", "B", 1),
      u("kb", "Kilobytes (KB)", "KB", 1000),
      u("mb", "Megabytes (MB)", "MB", 1e6),
      u("gb", "Gigabytes (GB)", "GB", 1e9),
      u("tb", "Terabytes (TB)", "TB", 1e12),
      u("kib", "Kibibytes (KiB)", "KiB", 1024),
      u("mib", "Mebibytes (MiB)", "MiB", 1024 ** 2),
      u("gib", "Gibibytes (GiB)", "GiB", 1024 ** 3),
      u("tib", "Tebibytes (TiB)", "TiB", 1024 ** 4),
    ],
  },
  {
    id: "temperature",
    label: "Temperature",
    units: [u("c", "Celsius", "°C", 1), u("f", "Fahrenheit", "°F", 1), u("k", "Kelvin", "K", 1)],
  },
];

function toCelsius(value: number, from: string): number {
  if (from === "f") return ((value - 32) * 5) / 9;
  if (from === "k") return value - 273.15;
  return value;
}

function fromCelsius(celsius: number, to: string): number {
  if (to === "f") return (celsius * 9) / 5 + 32;
  if (to === "k") return celsius + 273.15;
  return celsius;
}

export function convertUnits(
  categoryId: string,
  valueRaw: string,
  fromId: string,
  toId: string,
): Ok<{ value: number }> | Fail {
  const category = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) return { ok: false, error: "Pick a category first." };
  const from = category.units.find((x) => x.id === fromId);
  const to = category.units.find((x) => x.id === toId);
  if (!from || !to) return { ok: false, error: "Pick a unit on both sides." };
  const value = parseFinite(valueRaw);
  if (value === null) return { ok: false, error: "Enter a number to convert — the box is empty or has letters in it." };
  if (category.id === "temperature") {
    const celsius = toCelsius(value, from.id);
    if (celsius < -273.15 - 1e-9)
      return {
        ok: false,
        error: "That's colder than absolute zero (−273.15 °C), the coldest temperature that exists. Check the number.",
      };
    return { ok: true, value: fromCelsius(celsius, to.id) };
  }
  return { ok: true, value: (value * from.factor) / to.factor };
}

/* ---------------------------------- cases ---------------------------------- */

export interface CaseResult {
  id: string;
  label: string;
  value: string;
}

/** Split any text into words: spaces, underscores, hyphens, camelCase humps,
    and acronym boundaries (XMLHttp -> XML, Http) all count as breaks. */
export function splitWords(text: string): string[] {
  const spaced = text
    .replace(/([\p{Ll}\p{N}])([\p{Lu}])/gu, "$1 $2")
    .replace(/([\p{Lu}]+)([\p{Lu}][\p{Ll}])/gu, "$1 $2")
    .replace(/[^\p{L}\p{N}]+/gu, " ");
  return spaced.trim().split(/\s+/).filter(Boolean);
}

const lower = (s: string) => s.toLowerCase();
const upper = (s: string) => s.toUpperCase();
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s);

export function slugify(text: string): string {
  return splitWords(text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
    .map(lower)
    .join("-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

export function convertCases(text: string): CaseResult[] {
  const words = splitWords(text);
  const flat = text.trim().replace(/\s+/g, " ");
  const slug = slugify(text);
  const rows: CaseResult[] = [
    { id: "upper", label: "UPPERCASE", value: upper(flat) },
    { id: "lower", label: "lowercase", value: lower(flat) },
    { id: "title", label: "Title Case", value: words.map(cap).join(" ") },
    {
      id: "sentence",
      label: "Sentence case",
      value: flat ? lower(flat).charAt(0).toUpperCase() + lower(flat).slice(1) : "",
    },
    { id: "camel", label: "camelCase", value: words.map((w, i) => (i === 0 ? lower(w) : cap(w))).join("") },
    { id: "pascal", label: "PascalCase", value: words.map(cap).join("") },
    { id: "snake", label: "snake_case", value: words.map(lower).join("_") },
    { id: "kebab", label: "kebab-case", value: words.map(lower).join("-") },
    { id: "constant", label: "CONSTANT_CASE", value: words.map(upper).join("_") },
    {
      id: "alternating",
      label: "aLtErNaTiNg",
      value: flat
        .split("")
        .map((ch, i) => (i % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase()))
        .join(""),
    },
    { id: "slug", label: "URL slug", value: slug },
  ];
  return rows;
}

/* ------------------------------- YAML <-> JSON ------------------------------ */

export function yamlToJson(text: string, indent: number): Ok<{ output: string }> | Fail {
  if (text.length > MAX_CONVERT_CHARS)
    return { ok: false, error: "That input is over 1 MB — too big for a browser tab to convert reliably. Split it into smaller pieces." };
  if (text.trim() === "") return { ok: false, error: "The input box is empty — paste some YAML first." };
  const meaningful = text.split("\n").some((l) => {
    const t = l.trim();
    return t !== "" && !t.startsWith("#");
  });
  if (!meaningful)
    return { ok: false, error: "That YAML has no data in it — it is only comments or blank lines." };
  let data: unknown;
  try {
    data = yamlLoad(text);
  } catch (e) {
    if (e instanceof YAMLException) {
      const line = e.mark ? e.mark.line + 1 : null;
      const where = line ? `Line ${line}: ` : "";
      return { ok: false, error: `${where}${e.reason}. Check the indentation and colons around there — YAML is strict about both.` };
    }
    return { ok: false, error: "That YAML couldn't be read. Check the indentation — YAML is strict about spaces." };
  }
  if (data === undefined)
    return { ok: false, error: "That YAML has no data in it — check for a document that is only directives or markers." };
  try {
    return { ok: true, output: JSON.stringify(data, null, indent) };
  } catch {
    return { ok: false, error: "That YAML links back to itself (a circular anchor), and JSON has no way to say that. Break the loop and try again." };
  }
}

export function jsonToYaml(text: string): Ok<{ output: string }> | Fail {
  if (text.length > MAX_CONVERT_CHARS)
    return { ok: false, error: "That input is over 1 MB — too big for a browser tab to convert reliably. Split it into smaller pieces." };
  if (text.trim() === "") return { ok: false, error: "The input box is empty — paste some JSON first." };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That isn't valid JSON — check for missing commas, unquoted keys, or a trailing comma." };
  }
  try {
    return { ok: true, output: yamlDump(data, { indent: 2, lineWidth: 120, noRefs: true }) };
  } catch {
    return { ok: false, error: "That JSON couldn't be written as YAML. Very deep or unusual structures sometimes refuse — try a smaller piece." };
  }
}

/* -------------------------------- DNS lookup ------------------------------- */

export const DNS_TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV"] as const;
export type DnsType = (typeof DNS_TYPES)[number];

const TYPE_NAMES: Record<number, string> = {
  1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 12: "PTR", 15: "MX", 16: "TXT", 28: "AAAA",
  33: "SRV", 65: "HTTPS", 257: "CAA",
};

export function cleanDomain(raw: string): Ok<{ domain: string }> | Fail {
  let d = raw.trim().toLowerCase();
  d = d.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
  if (d === "") return { ok: false, error: "Enter a domain name first, like example.com." };
  if (d.includes(" ") || d.includes("@"))
    return { ok: false, error: "That doesn't look like a domain — enter just the name, like example.com (no email addresses, no spaces)." };
  const labels = d.split(".");
  if (labels.length < 2 || labels.some((l) => !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(l)) || labels[labels.length - 1].length < 2)
    return { ok: false, error: "That doesn't look like a domain — enter a name like example.com, with letters, numbers, and hyphens only." };
  return { ok: true, domain: d };
}

export interface DnsRow {
  name: string;
  type: string;
  ttl: number;
  data: string;
}

export interface DohAnswer {
  kind: "records" | "nxdomain" | "none" | "error";
  rows: DnsRow[];
  message: string;
}

/** Shape a Google DNS-over-HTTPS JSON response into rows + a plain verdict. */
export function parseDohResponse(json: unknown, queriedType: string): DohAnswer {
  const root = (json ?? {}) as { Status?: number; Answer?: { name: string; type: number; TTL: number; data: string }[] };
  if (typeof root.Status !== "number")
    return { kind: "error", rows: [], message: "The DNS service answered in a shape we don't recognize. Try again in a moment." };
  if (root.Status === 3)
    return { kind: "nxdomain", rows: [], message: "That domain doesn't exist — DNS has never heard of it (NXDOMAIN). Check the spelling." };
  if (root.Status !== 0)
    return { kind: "error", rows: [], message: `The DNS service reported a problem (status ${root.Status}). That usually means the domain's own nameservers are misconfigured or unreachable.` };
  const answers = Array.isArray(root.Answer) ? root.Answer : [];
  if (answers.length === 0)
    return { kind: "none", rows: [], message: `The domain exists, but it has no ${queriedType} records. That's a real answer, not an error — the owner simply never published any.` };
  const rows = answers.map((a) => ({
    name: String(a.name ?? "").replace(/\.$/, ""),
    type: TYPE_NAMES[a.type] ?? `TYPE${a.type}`,
    ttl: typeof a.TTL === "number" ? a.TTL : 0,
    data: String(a.data ?? ""),
  }));
  return { kind: "records", rows, message: "" };
}

/* ------------------------------ expense splitter ---------------------------- */

export interface SplitExpense {
  id: string;
  label: string;
  amountCents: number;
  paidBy: string;
  splitAmong: string[];
}

/** Parse a typed money amount into exact integer cents — string math, never
    float multiplication, so $0.10 + $0.20 is always $0.30 here. */
export function parseMoney(raw: string): Ok<{ cents: number }> | Fail {
  const t = raw.trim().replace(/^\$/, "").replace(/,/g, "");
  if (t === "") return { ok: false, error: "Enter an amount first." };
  if (!/^\d+(\.\d{1,2})?$/.test(t))
    return { ok: false, error: "Enter an amount like 42 or 42.50 — digits with at most two decimal places, no letters." };
  const [dollars, frac = ""] = t.split(".");
  const cents = Number(dollars) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return { ok: false, error: "That amount is too large to split safely. Check for a typo." };
  if (cents <= 0) return { ok: false, error: "The amount has to be more than zero — a $0 expense splits into nothing." };
  if (cents > 100_000_000) return { ok: false, error: "That's over $1,000,000 for one expense — possible, but check for a typo first." };
  return { ok: true, cents };
}

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString()}.${String(abs % 100).padStart(2, "0")}`;
}

/** Split cents among people as evenly as integers allow; the leftover cents go
    one each to the first names in the list, so shares always sum exactly. */
export function splitShares(amountCents: number, among: string[]): Map<string, number> {
  const shares = new Map<string, number>();
  if (among.length === 0) return shares;
  const base = Math.floor(amountCents / among.length);
  let remainder = amountCents - base * among.length;
  for (const name of among) {
    const extra = remainder > 0 ? 1 : 0;
    shares.set(name, (shares.get(name) ?? 0) + base + extra);
    remainder -= extra;
  }
  return shares;
}

export interface PersonBalance {
  name: string;
  paidCents: number;
  shareCents: number;
  /** Positive: the group owes them. Negative: they owe the group. */
  balanceCents: number;
}

export function computeBalances(people: string[], expenses: SplitExpense[]): PersonBalance[] {
  const paid = new Map(people.map((p) => [p, 0]));
  const share = new Map(people.map((p) => [p, 0]));
  for (const e of expenses) {
    if (paid.has(e.paidBy)) paid.set(e.paidBy, (paid.get(e.paidBy) ?? 0) + e.amountCents);
    for (const [name, cents] of splitShares(e.amountCents, e.splitAmong)) {
      if (share.has(name)) share.set(name, (share.get(name) ?? 0) + cents);
    }
  }
  return people.map((name) => {
    const paidCents = paid.get(name) ?? 0;
    const shareCents = share.get(name) ?? 0;
    return { name, paidCents, shareCents, balanceCents: paidCents - shareCents };
  });
}

export interface Transfer {
  from: string;
  to: string;
  cents: number;
}

/** Greedy settlement: biggest debtor pays biggest creditor first. Produces at
    most (people − 1) transfers and always zeroes every balance exactly. */
export function settleUp(balances: PersonBalance[]): Transfer[] {
  const debtors = balances
    .filter((b) => b.balanceCents < 0)
    .map((b) => ({ name: b.name, cents: -b.balanceCents }))
    .sort((a, b) => b.cents - a.cents);
  const creditors = balances
    .filter((b) => b.balanceCents > 0)
    .map((b) => ({ name: b.name, cents: b.balanceCents }))
    .sort((a, b) => b.cents - a.cents);
  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const cents = Math.min(debtors[i].cents, creditors[j].cents);
    if (cents > 0) transfers.push({ from: debtors[i].name, to: creditors[j].name, cents });
    debtors[i].cents -= cents;
    creditors[j].cents -= cents;
    if (debtors[i].cents === 0) i++;
    if (creditors[j].cents === 0) j++;
  }
  return transfers;
}

/** Dedupe a people list: trims, drops blanks, keeps the first spelling of a
    name typed twice with different capitalization. */
export function cleanPeople(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  }
  return out;
}
