// Text generation shelf — original implementations for the generators and
// transformers the catalog was missing: mock data, name generation, Unicode
// fancy text, and the everyday text operations (repeat / reverse / dedupe /
// sort / word frequency). Everything is deterministic where a seed is
// offered, capped where output could explode, and honest about failure:
// invalid input returns a plain-English error, never a silent wrong answer.

export type Ok<T> = { ok: true } & T;
export type Fail = { ok: false; error: string };

/* --------------------------------- RNG ---------------------------------- */

/** mulberry32 — small deterministic PRNG so a seed reproduces a dataset. */
export function seededRng(seed: number): () => number {
  let a = (Math.floor(Math.abs(seed)) || 1) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function intIn(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/* ------------------------------ Mock data ------------------------------- */

export type MockFieldId =
  | "id"
  | "firstName"
  | "lastName"
  | "fullName"
  | "username"
  | "email"
  | "company"
  | "jobTitle"
  | "streetAddress"
  | "city"
  | "state"
  | "zipCode"
  | "phone"
  | "loremSentence"
  | "integer"
  | "decimal"
  | "boolean"
  | "signupDate";

export const MOCK_FIELDS: { id: MockFieldId; label: string }[] = [
  { id: "id", label: "Row ID" },
  { id: "firstName", label: "First name" },
  { id: "lastName", label: "Last name" },
  { id: "fullName", label: "Full name" },
  { id: "username", label: "Username" },
  { id: "email", label: "Email (example.com)" },
  { id: "company", label: "Company" },
  { id: "jobTitle", label: "Job title" },
  { id: "streetAddress", label: "Street address" },
  { id: "city", label: "City" },
  { id: "state", label: "State" },
  { id: "zipCode", label: "ZIP code" },
  { id: "phone", label: "Phone (555 fictional range)" },
  { id: "loremSentence", label: "Lorem sentence" },
  { id: "integer", label: "Integer in range" },
  { id: "decimal", label: "Decimal in range" },
  { id: "boolean", label: "Boolean" },
  { id: "signupDate", label: "Signup date" },
];

export const MAX_MOCK_ROWS = 5000;

const FIRST_NAMES = [
  "Ada", "Marcus", "Priya", "Tomás", "Ingrid", "Deshawn", "Mei", "Omar",
  "Sofia", "Liam", "Nadia", "Felix", "Ruth", "Kenji", "Alba", "Victor",
  "June", "Ellis", "Farah", "Hugo", "Maren", "Silas", "Tova", "Rene",
] as const;

const LAST_NAMES = [
  "Calloway", "Nguyen", "Okafor", "Lindqvist", "Marsh", "Delgado", "Kim",
  "Haddad", "Novak", "Ferro", "Ashby", "Kowalski", "Reyes", "Iversen",
  "Boateng", "Moreau", "Singh", "Almeida", "Frost", "Kaminski", "Osei",
  "Larsen", "Vidal", "Holloway",
] as const;

const CITY_STATE_ZIP: [string, string, string][] = [
  ["Austin", "TX", "78701"], ["Denver", "CO", "80202"], ["Chicago", "IL", "60601"],
  ["Seattle", "WA", "98101"], ["Portland", "OR", "97201"], ["Miami", "FL", "33101"],
  ["Nashville", "TN", "37201"], ["Phoenix", "AZ", "85001"], ["Boston", "MA", "02108"],
  ["Madison", "WI", "53703"], ["Boise", "ID", "83702"], ["Reno", "NV", "89501"],
];

const STREET_NAMES = [
  "Maple", "Cedar", "Willow", "Juniper", "Alder", "Birch", "Magnolia",
  "Hawthorne", "Larkspur", "Summit", "Riverbend", "Cobalt",
] as const;
const STREET_SUFFIXES = ["Street", "Avenue", "Lane", "Drive", "Court", "Boulevard"] as const;

const COMPANY_ROOTS = [
  "North", "Blue", "Bright", "Swift", "Cedar", "Pixel", "Harbor", "Summit",
  "Loop", "Fern", "Quartz", "Meadow", "Copper", "Willow", "Ember", "Drift",
] as const;
const COMPANY_KINDS = [
  "Labs", "Works", "Studio", "Systems", "Collective", "Partners", "Supply", "Digital",
] as const;

const JOB_TITLES = [
  "Operations Manager", "Support Specialist", "Product Designer", "Data Analyst",
  "Field Technician", "Account Lead", "QA Engineer", "Office Coordinator",
  "Logistics Planner", "Content Strategist", "Systems Administrator", "Bookkeeper",
] as const;

const SENTENCE_WORDS =
  "the team shipped a small update and measured the result before planning the next release with notes from support and a short checklist for the morning review".split(" ");

export interface MockDataOptions {
  rows: number;
  seed: number;
  fields: MockFieldId[];
  intMin: number;
  intMax: number;
  decMin: number;
  decMax: number;
}

export type MockValue = string | number | boolean;
export type MockRow = Record<string, MockValue>;

export function generateMockData(opts: MockDataOptions): Ok<{ rows: MockRow[] }> | Fail {
  if (!Number.isFinite(opts.rows) || !Number.isInteger(opts.rows) || opts.rows < 1) {
    return { ok: false, error: "Row count needs to be a whole number of 1 or more — check the Rows box." };
  }
  if (opts.rows > MAX_MOCK_ROWS) {
    return { ok: false, error: `That's over the ${MAX_MOCK_ROWS.toLocaleString()}-row cap. Bigger sets are better made in batches — each batch here stays fast and the file stays manageable.` };
  }
  if (!opts.fields.length) {
    return { ok: false, error: "No fields are ticked. Tick at least one field so there's something to generate." };
  }
  if (!Number.isInteger(opts.intMin) || !Number.isInteger(opts.intMax)) {
    return { ok: false, error: "The integer range needs whole numbers at both ends." };
  }
  if (opts.intMin > opts.intMax) {
    return { ok: false, error: `The integer range is backwards: the low end (${opts.intMin}) is bigger than the high end (${opts.intMax}). Swap them and generate again.` };
  }
  if (!Number.isFinite(opts.decMin) || !Number.isFinite(opts.decMax) || opts.decMin > opts.decMax) {
    return { ok: false, error: "The decimal range doesn't parse as low-to-high numbers. Check both boxes and generate again." };
  }

  const rng = seededRng(opts.seed);
  const rows: MockRow[] = [];
  for (let i = 0; i < opts.rows; i++) {
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const [city, state, zip] = pick(rng, CITY_STATE_ZIP);
    const full: Record<MockFieldId, MockValue> = {
      id: i + 1,
      firstName: first,
      lastName: last,
      fullName: `${first} ${last}`,
      username: `${first[0].toLowerCase()}${last.toLowerCase()}${i + 1}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i + 1}@example.com`,
      company: `${pick(rng, COMPANY_ROOTS)} ${pick(rng, COMPANY_KINDS)}`,
      jobTitle: pick(rng, JOB_TITLES),
      streetAddress: `${intIn(rng, 100, 9899)} ${pick(rng, STREET_NAMES)} ${pick(rng, STREET_SUFFIXES)}`,
      city,
      state,
      zipCode: zip,
      phone: `555-01${String(intIn(rng, 0, 99)).padStart(2, "0")}`,
      loremSentence: makeSentence(rng),
      integer: intIn(rng, opts.intMin, opts.intMax),
      decimal: Math.round((opts.decMin + rng() * (opts.decMax - opts.decMin)) * 100) / 100,
      boolean: rng() < 0.5,
      signupDate: randomDate(rng),
    };
    const row: MockRow = {};
    for (const f of opts.fields) row[f] = full[f];
    rows.push(row);
  }
  return { ok: true, rows };
}

function makeSentence(rng: () => number): string {
  const n = intIn(rng, 8, 14);
  const words: string[] = [];
  for (let i = 0; i < n; i++) words.push(pick(rng, SENTENCE_WORDS));
  const s = words.join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}

function randomDate(rng: () => number): string {
  const start = Date.UTC(2023, 0, 1);
  const span = Date.UTC(2025, 11, 31) - start;
  const d = new Date(start + Math.floor(rng() * span));
  return d.toISOString().slice(0, 10);
}

function csvEscape(v: MockValue): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function mockRowsToCsv(rows: MockRow[], fields: MockFieldId[]): string {
  const head = fields.join(",");
  const body = rows.map((r) => fields.map((f) => csvEscape(r[f])).join(","));
  return [head, ...body].join("\n");
}

export function mockRowsToJson(rows: MockRow[]): string {
  return JSON.stringify(rows, null, 2);
}

const SQL_IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function mockRowsToSql(
  rows: MockRow[],
  fields: MockFieldId[],
  table: string
): Ok<{ output: string }> | Fail {
  const name = table.trim();
  if (!SQL_IDENT.test(name)) {
    return {
      ok: false,
      error: "The table name can only be letters, numbers, and underscores, and can't start with a number — something like mock_people. Fix it and export again.",
    };
  }
  const literal = (v: MockValue): string =>
    typeof v === "number" ? String(v) : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : `'${String(v).replace(/'/g, "''")}'`;
  const cols = fields.join(", ");
  const statements: string[] = [];
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const values = chunk.map((r) => `(${fields.map((f) => literal(r[f])).join(", ")})`).join(",\n");
    statements.push(`INSERT INTO ${name} (${cols}) VALUES\n${values};`);
  }
  return { ok: true, output: statements.join("\n\n") };
}

/* ----------------------------- Name generator ---------------------------- */

export type NameMode = "gamertag" | "username" | "business" | "project";

export const NAME_MODES: { id: NameMode; label: string }[] = [
  { id: "gamertag", label: "Gamertag" },
  { id: "username", label: "Username / handle" },
  { id: "business", label: "Business / brand name" },
  { id: "project", label: "Project codename" },
];

const HANDLE_ADJECTIVES = [
  "swift", "quiet", "bold", "lucky", "cosmic", "velvet", "rapid", "mellow",
  "solar", "lunar", "amber", "clever", "brave", "golden", "silent", "turbo",
] as const;
const HANDLE_NOUNS = [
  "falcon", "otter", "comet", "willow", "badger", "pixel", "harbor", "ember",
  "cinder", "maple", "raven", "orbit", "summit", "meadow", "cobalt", "juniper",
] as const;
const PROJECT_WORDS = [
  "Halcyon", "Meridian", "Obsidian", "Tempest", "Juniper", "Cobalt", "Zephyr",
  "Lantern", "Monsoon", "Quartz", "Sable", "Tundra", "Vesper", "Willow",
  "Anchor", "Beacon", "Cinder", "Dagger", "Ember", "Falcon",
] as const;

/** Strip a keyword down to safe name material: letters/numbers, max 20. */
export function sanitizeKeyword(keyword: string): string {
  return keyword.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
}

export function generateNames(opts: {
  mode: NameMode;
  keyword: string;
  count: number;
  seed: number;
}): string[] {
  const count = Math.min(50, Math.max(1, Math.floor(Math.abs(opts.count)) || 1));
  const rng = seededRng(opts.seed);
  const kw = sanitizeKeyword(opts.keyword);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const out = new Set<string>();

  const make = (): string => {
    const adj = pick(rng, HANDLE_ADJECTIVES);
    const noun = pick(rng, HANDLE_NOUNS);
    switch (opts.mode) {
      case "gamertag": {
        const base = kw ? `${cap(kw)}${cap(noun)}` : `${cap(adj)}${cap(noun)}`;
        return rng() < 0.45 ? `${base}${intIn(rng, 7, 99)}` : base;
      }
      case "username": {
        const base = kw || noun;
        const patterns = [
          `${adj}${base}`,
          `${base}${noun}`,
          `${adj}_${base}`,
          `${base}.${noun}`,
          `${base}${intIn(rng, 10, 99)}`,
          `${adj}${base}${intIn(rng, 2, 99)}`,
        ];
        return pick(rng, patterns).slice(0, 30);
      }
      case "business": {
        const root = kw ? cap(kw) : cap(pick(rng, COMPANY_ROOTS));
        const patterns = [
          `${root} ${pick(rng, COMPANY_KINDS)}`,
          `${cap(adj)}${noun === "pixel" ? "pixel" : cap(noun)} ${pick(rng, COMPANY_KINDS)}`,
          `${root} & ${cap(noun)}`,
          `${cap(noun)}${root.toLowerCase()}`,
          `${root}${pick(rng, COMPANY_KINDS).toLowerCase()}`,
        ];
        return pick(rng, patterns);
      }
      case "project": {
        const word = pick(rng, PROJECT_WORDS);
        const patterns = [
          `Project ${word}`,
          `Operation ${word}`,
          word.toUpperCase(),
          `${word} Protocol`,
          `${word} ${intIn(rng, 2, 9)}`,
        ];
        return pick(rng, patterns);
      }
    }
  };

  let attempts = 0;
  while (out.size < count && attempts < count * 30) {
    attempts++;
    out.add(make());
  }
  return [...out];
}

/* ------------------------------ Fancy text ------------------------------- */

interface MathMap {
  upper: number;
  lower: number;
  digit: number | null;
  exceptions?: Record<string, string>;
}

function mathConvert(text: string, map: MathMap): string {
  return Array.from(text, (ch) => {
    if (map.exceptions && ch in map.exceptions) return map.exceptions[ch];
    const code = ch.codePointAt(0)!;
    if (code >= 65 && code <= 90) return String.fromCodePoint(map.upper + (code - 65));
    if (code >= 97 && code <= 122) return String.fromCodePoint(map.lower + (code - 97));
    if (map.digit !== null && code >= 48 && code <= 57) return String.fromCodePoint(map.digit + (code - 48));
    return ch;
  }).join("");
}

function fixedMapConvert(text: string, table: Record<string, string>): string {
  return Array.from(text, (ch) => table[ch] ?? ch).join("");
}

const SMALL_CAPS: Record<string, string> = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ",
  j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ꞯ", r: "ʀ",
  s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
};

const SUPERSCRIPT: Record<string, string> = {
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ",
  j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ", n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ",
  t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};

export interface FancyStyle {
  id: string;
  label: string;
  /** Honest caveat rendered under the style when it can't carry everything. */
  note?: string;
  convert: (text: string) => string;
}

const DOUBLE_STRUCK_EXCEPTIONS: Record<string, string> = {
  C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ",
};
const SCRIPT_EXCEPTIONS: Record<string, string> = {
  B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ", e: "ℯ", g: "ℊ", o: "ℴ",
};
const FRAKTUR_EXCEPTIONS: Record<string, string> = {
  C: "ℭ", H: "ℌ", I: "ℑ", R: "ℜ", Z: "ℨ",
};

export const FANCY_STYLES: FancyStyle[] = [
  { id: "bold", label: "Bold", convert: (t) => mathConvert(t, { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce }) },
  { id: "italic", label: "Italic", note: "Digits have no italic math form, so numbers stay plain.", convert: (t) => mathConvert(t, { upper: 0x1d434, lower: 0x1d44e, digit: null }) },
  { id: "bold-italic", label: "Bold italic", note: "Digits stay plain in this style.", convert: (t) => mathConvert(t, { upper: 0x1d468, lower: 0x1d482, digit: null }) },
  { id: "sans", label: "Sans-serif", convert: (t) => mathConvert(t, { upper: 0x1d5a0, lower: 0x1d5ba, digit: 0x1d7e2 }) },
  { id: "sans-bold", label: "Sans bold", convert: (t) => mathConvert(t, { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec }) },
  { id: "sans-italic", label: "Sans italic", note: "Digits stay plain in this style.", convert: (t) => mathConvert(t, { upper: 0x1d608, lower: 0x1d622, digit: null }) },
  { id: "monospace", label: "Monospace", convert: (t) => mathConvert(t, { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 }) },
  { id: "script", label: "Script (cursive)", note: "Digits stay plain in this style.", convert: (t) => mathConvert(t, { upper: 0x1d49c, lower: 0x1d4b6, digit: null, exceptions: SCRIPT_EXCEPTIONS }) },
  { id: "bold-script", label: "Bold script", note: "Digits stay plain in this style.", convert: (t) => mathConvert(t, { upper: 0x1d4d0, lower: 0x1d4ea, digit: null }) },
  { id: "fraktur", label: "Fraktur (gothic)", note: "Digits stay plain in this style.", convert: (t) => mathConvert(t, { upper: 0x1d504, lower: 0x1d51e, digit: null, exceptions: FRAKTUR_EXCEPTIONS }) },
  { id: "double-struck", label: "Double-struck (outline)", convert: (t) => mathConvert(t, { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8, exceptions: DOUBLE_STRUCK_EXCEPTIONS }) },
  {
    id: "circled",
    label: "Circled (bubble)",
    convert: (t) =>
      Array.from(t, (ch) => {
        const code = ch.codePointAt(0)!;
        if (code >= 65 && code <= 90) return String.fromCodePoint(0x24b6 + (code - 65));
        if (code >= 97 && code <= 122) return String.fromCodePoint(0x24d0 + (code - 97));
        if (ch === "0") return "⓪";
        if (code >= 49 && code <= 57) return String.fromCodePoint(0x2460 + (code - 49));
        return ch;
      }).join(""),
  },
  {
    id: "squared",
    label: "Squared",
    note: "Squared letters exist only as capitals, so lowercase is promoted to capitals; digits stay plain.",
    convert: (t) =>
      Array.from(t, (ch) => {
        const up = ch.toUpperCase();
        const code = up.codePointAt(0)!;
        if (up.length === 1 && code >= 65 && code <= 90) return String.fromCodePoint(0x1f130 + (code - 65));
        return ch;
      }).join(""),
  },
  { id: "small-caps", label: "Small caps", note: "Small caps are lookalike letters, not capitals — and there is no small-cap X, so x stays plain.", convert: (t) => fixedMapConvert(t.toLowerCase(), SMALL_CAPS) },
  {
    id: "fullwidth",
    label: "Fullwidth (wide)",
    convert: (t) =>
      Array.from(t, (ch) => {
        const code = ch.codePointAt(0)!;
        if (code >= 33 && code <= 126) return String.fromCodePoint(0xff01 + (code - 33));
        if (ch === " ") return "　";
        return ch;
      }).join(""),
  },
  { id: "superscript", label: "Superscript (tiny)", note: "Only some letters have tiny forms (no q), so anything without one stays plain.", convert: (t) => fixedMapConvert(t, SUPERSCRIPT) },
];

export function convertFancyText(text: string, styleId: string): string {
  const style = FANCY_STYLES.find((s) => s.id === styleId);
  return style ? style.convert(text) : text;
}

/* ---------------------------- Text transformer --------------------------- */

export const MAX_TRANSFORM_INPUT = 100_000;
export const MAX_TRANSFORM_OUTPUT = 200_000;

export type TransformOp =
  | "repeat"
  | "reverse-chars"
  | "reverse-words"
  | "reverse-lines"
  | "dedupe-lines"
  | "sort-az"
  | "sort-za"
  | "sort-length"
  | "sort-numeric";

export const TRANSFORM_OPS: { id: TransformOp; label: string }[] = [
  { id: "repeat", label: "Repeat text" },
  { id: "reverse-chars", label: "Reverse characters" },
  { id: "reverse-words", label: "Reverse word order" },
  { id: "reverse-lines", label: "Reverse line order" },
  { id: "dedupe-lines", label: "Remove duplicate lines" },
  { id: "sort-az", label: "Sort lines A → Z" },
  { id: "sort-za", label: "Sort lines Z → A" },
  { id: "sort-length", label: "Sort lines by length" },
  { id: "sort-numeric", label: "Sort lines by number" },
];

export interface TransformOptions {
  repeatCount: number;
  separator: string;
  caseInsensitive: boolean;
  trimLines: boolean;
}

export function transformText(
  input: string,
  op: TransformOp,
  opts: TransformOptions
): Ok<{ output: string }> | Fail {
  if (input.length > MAX_TRANSFORM_INPUT) {
    return { ok: false, error: `That paste is ${input.length.toLocaleString()} characters — over the ${MAX_TRANSFORM_INPUT.toLocaleString()} limit. Split it into chunks and transform each one.` };
  }
  if (input === "") {
    return { ok: false, error: "The input box is empty — paste or type some text first." };
  }

  if (op === "repeat") {
    if (!Number.isInteger(opts.repeatCount) || opts.repeatCount < 1) {
      return { ok: false, error: "Copies needs to be a whole number of 1 or more." };
    }
    const total = input.length * opts.repeatCount + opts.separator.length * (opts.repeatCount - 1);
    if (total > MAX_TRANSFORM_OUTPUT) {
      const maxCopies = Math.max(1, Math.floor(MAX_TRANSFORM_OUTPUT / Math.max(1, input.length + opts.separator.length)));
      return { ok: false, error: `${opts.repeatCount} copies would make ${total.toLocaleString()} characters — over the ${MAX_TRANSFORM_OUTPUT.toLocaleString()} safety cap. The most copies that fit is about ${maxCopies}.` };
    }
    return { ok: true, output: Array.from({ length: opts.repeatCount }, () => input).join(opts.separator) };
  }

  if (op === "reverse-chars") {
    return { ok: true, output: segmentGraphemes(input).reverse().join("") };
  }
  if (op === "reverse-words") {
    const words = input.trim().split(/\s+/).filter(Boolean);
    return { ok: true, output: words.reverse().join(" ") };
  }

  const lines = input.split("\n");
  if (op === "reverse-lines") {
    return { ok: true, output: [...lines].reverse().join("\n") };
  }
  if (op === "dedupe-lines") {
    const seen = new Set<string>();
    const kept: string[] = [];
    for (const line of lines) {
      const keySource = opts.trimLines ? line.trim() : line;
      const key = opts.caseInsensitive ? keySource.toLowerCase() : keySource;
      if (!seen.has(key)) {
        seen.add(key);
        kept.push(line);
      }
    }
    return { ok: true, output: kept.join("\n") };
  }
  const sorted = [...lines];
  if (op === "sort-az") sorted.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
  if (op === "sort-za") sorted.sort((a, b) => b.localeCompare(a, undefined, { sensitivity: "base", numeric: true }));
  if (op === "sort-length") sorted.sort((a, b) => a.length - b.length || a.localeCompare(b));
  if (op === "sort-numeric") {
    const num = (s: string) => {
      const m = s.trim().match(/^-?\d+(?:\.\d+)?/);
      return m ? Number(m[0]) : Number.POSITIVE_INFINITY;
    };
    sorted.sort((a, b) => num(a) - num(b) || a.localeCompare(b));
  }
  return { ok: true, output: sorted.join("\n") };
}

/** Split into user-perceived characters where the platform supports it, so
 *  reversing doesn't tear emoji or accented letters in half. */
export function segmentGraphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (typeof Seg === "function") {
    const segmenter = new Seg(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export interface WordFrequency {
  word: string;
  count: number;
  share: number;
}

export function wordFrequencies(
  input: string,
  limit = 25
): Ok<{ rows: WordFrequency[]; total: number; unique: number }> | Fail {
  if (input.length > MAX_TRANSFORM_INPUT) {
    return { ok: false, error: `That paste is over the ${MAX_TRANSFORM_INPUT.toLocaleString()}-character limit. Split it into chunks and count each one.` };
  }
  const tokens = input.toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];
  if (!tokens.length) {
    return { ok: false, error: "No words found — the text needs at least one letter or number to count." };
  }
  const counts = new Map<string, number>();
  for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
  const rows = [...counts.entries()]
    .map(([word, count]) => ({ word, count, share: count / tokens.length }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, Math.max(1, limit));
  return { ok: true, rows, total: tokens.length, unique: counts.size };
}
