// Companion tools for the apps people already live in: spreadsheet formula
// translation, chat-platform message formatting, Notion formula building,
// bank-CSV reshaping for accounting imports, .ics calendar files, and
// vCard contacts. Pure logic, original implementations, fixture-tested.
// Where behavior depends on a vendor's current spec, the tool pages carry
// the spec source and the date it was verified (December 2026).

// ------------------------------------------------------- formula translator
export type SheetApp = "excel" | "sheets" | "libre";

interface FunctionFact {
  name: string; // canonical (Excel-style) name
  excel: boolean; sheets: boolean; libre: boolean;
  sheetsName?: string; libreName?: string;
  note?: string;
}

// Function availability/naming across the three apps, checked against the
// vendors' function references, December 2026. Only functions whose story
// DIFFERS (or that people commonly trip on) need rows; everything else with
// the same name in all three passes through untouched.
export const FUNCTION_FACTS: FunctionFact[] = [
  { name: "ARRAYFORMULA", excel: false, sheets: true, libre: false, note: "Google Sheets only. In Excel, modern functions spill on their own; in LibreOffice you confirm the formula with Ctrl+Shift+Enter instead." },
  { name: "GOOGLEFINANCE", excel: false, sheets: true, libre: false, note: "Google Sheets only — it pulls live Google Finance data. There is no Excel or LibreOffice equivalent; Excel's Stocks data type is the nearest relative." },
  { name: "GOOGLETRANSLATE", excel: false, sheets: true, libre: false, note: "Google Sheets only." },
  { name: "QUERY", excel: false, sheets: true, libre: false, note: "Google Sheets only — a SQL-like query over a range. Excel's nearest path is a PivotTable or Power Query; neither is a formula." },
  { name: "SPLIT", excel: false, sheets: true, libre: true, libreName: "SPLIT", note: "Google Sheets and LibreOffice have SPLIT; Excel's equivalent is TEXTSPLIT (Microsoft 365). The argument order differs — check the result." },
  { name: "TEXTSPLIT", excel: true, sheets: false, libre: false, note: "Excel (Microsoft 365) only. Google Sheets' equivalent is SPLIT; LibreOffice has SPLIT too — argument order differs." },
  { name: "TEXTBEFORE", excel: true, sheets: false, libre: true, note: "Excel (365) and newer LibreOffice. Google Sheets has no direct twin — LEFT/FIND combinations do the job." },
  { name: "TEXTAFTER", excel: true, sheets: false, libre: true, note: "Excel (365) and newer LibreOffice. Google Sheets has no direct twin — MID/FIND combinations do the job." },
  { name: "XLOOKUP", excel: true, sheets: true, libre: true, note: "All three have XLOOKUP in current versions; older LibreOffice (pre-7.2) and older Excel (pre-2021) do not — VLOOKUP is the fallback there." },
  { name: "IFS", excel: true, sheets: true, libre: true, note: "All three in current versions; very old versions lack it — nested IF is the fallback." },
  { name: "LET", excel: true, sheets: true, libre: false, note: "Excel and Google Sheets have LET; LibreOffice does not — inline the values or use helper cells." },
  { name: "LAMBDA", excel: true, sheets: true, libre: false, note: "Excel and Google Sheets have LAMBDA; LibreOffice does not." },
  { name: "UNIQUE", excel: true, sheets: true, libre: true, note: "All three in current versions." },
  { name: "FILTER", excel: true, sheets: true, libre: true, note: "All three in current versions; behavior around empty results differs slightly — test the translated formula." },
  { name: "CONCAT", excel: true, sheets: true, libre: true, note: "All three. (CONCATENATE is the older name and still works everywhere.)" },
  { name: "TEXTJOIN", excel: true, sheets: true, libre: true, note: "All three in current versions." },
  { name: "IMAGE", excel: true, sheets: true, libre: false, note: "Excel and Google Sheets embed images with IMAGE (different syntax details); LibreOffice has no formula equivalent." },
  { name: "SPARKLINE", excel: false, sheets: true, libre: false, note: "A Google Sheets formula; Excel's sparklines are an Insert-menu feature, not a formula, and LibreOffice has none." },
  { name: "DETECTLANGUAGE", excel: false, sheets: true, libre: false, note: "Google Sheets only." },
  { name: "REGEXEXTRACT", excel: true, sheets: true, libre: true, note: "All three in current versions (Excel added the REGEX family in 2024/365)." },
];

const FACTS_BY_NAME = new Map(FUNCTION_FACTS.map((f) => [f.name, f]));

export interface TranslationResult {
  formula: string;
  warnings: string[];
  blockers: string[];
}

function tokenizeFunctions(formula: string): string[] {
  const names: string[] = [];
  const re = /([A-Za-z][A-Za-z0-9_.]*)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(formula)) !== null) names.push(m[1].toUpperCase());
  return names;
}

/** Convert argument separators outside of string literals. */
export function convertSeparators(formula: string, from: "," | ";", to: "," | ";"): string {
  if (from === to) return formula;
  let out = "", inString = false;
  for (let i = 0; i < formula.length; i++) {
    const ch = formula[i];
    if (ch === '"') {
      if (inString && formula[i + 1] === '"') { out += '""'; i++; continue; }
      inString = !inString; out += ch; continue;
    }
    out += !inString && ch === from ? to : ch;
  }
  return out;
}

export function translateFormula(input: string, from: SheetApp, to: SheetApp): TranslationResult {
  const warnings: string[] = [];
  const blockers: string[] = [];
  let formula = input.trim();
  if (!formula) throw new Error("Paste a formula first — it should start with = (the tool adds one if you forgot).");
  if (!formula.startsWith("=")) formula = `=${formula}`;
  const used = [...new Set(tokenizeFunctions(formula))];
  for (const name of used) {
    const fact = FACTS_BY_NAME.get(name);
    if (!fact) continue;
    const availableInTarget = to === "excel" ? fact.excel : to === "sheets" ? fact.sheets : fact.libre;
    const availableInSource = from === "excel" ? fact.excel : from === "sheets" ? fact.sheets : fact.libre;
    if (!availableInTarget) {
      blockers.push(`${name} does not exist in ${appLabel(to)}.${fact.note ? ` ${fact.note}` : ""}`);
    } else if (!availableInSource) {
      warnings.push(`${name} isn't a ${appLabel(from)} function — it was left as-is. Check the source formula.`);
    } else if (fact.note && (name === "SPLIT" || name === "TEXTSPLIT")) {
      warnings.push(fact.note);
    }
  }
  // ARRAYFORMULA wrapper: strip when leaving Sheets (targets spill or use CSE)
  if (from === "sheets" && to !== "sheets" && /^=\s*ARRAYFORMULA\s*\(/i.test(formula) && formula.endsWith(")")) {
    formula = `=${formula.slice(formula.indexOf("(") + 1, -1)}`;
    warnings.push(`Removed the ARRAYFORMULA wrapper: ${appLabel(to)} doesn't use it. ${to === "excel" ? "Modern Excel spills array results automatically." : "In LibreOffice, confirm the formula with Ctrl+Shift+Enter to make it an array formula."}`);
  }
  // Separator conventions: LibreOffice in most locales uses ';' as the
  // argument separator; Excel/Sheets (English) use ','. We convert when the
  // target is LibreOffice, and back when leaving it.
  const fromSep: "," | ";" = from === "libre" ? ";" : ",";
  const toSep: "," | ";" = to === "libre" ? ";" : ",";
  if (fromSep !== toSep) {
    formula = convertSeparators(formula, fromSep, toSep);
    warnings.push(`Argument separators converted ${fromSep} → ${toSep}. If your ${appLabel(to)} is set to a different separator (it follows your locale), convert back with the same tool in reverse.`);
  }
  if (/\{[^}]*[;,][^}]*\}/.test(formula)) {
    warnings.push("This formula contains an array constant like {1,2;3,4}. Array-constant syntax differs between the apps (LibreOffice separates rows with | and columns with ; in many locales) — it was left untouched rather than mangled. Check that part by hand.");
  }
  return { formula, warnings, blockers };
}

export function appLabel(app: SheetApp): string {
  return app === "excel" ? "Excel" : app === "sheets" ? "Google Sheets" : "LibreOffice Calc";
}

// --------------------------------------------------------- chat formatters
// Input: a light, familiar markdown (the way people draft in a plain
// editor). Output: each platform's real syntax.
export interface ChatOutputs { slack: string; teams: string; discord: string }

function convertInline(text: string, platform: "slack" | "teams" | "discord"): string {
  // Every finished conversion is stashed behind a placeholder so later
  // passes can't re-interpret it (Slack's *bold* would otherwise be
  // re-read as italic by the italic pass — that bug shipped once in tests).
  const stash: string[] = [];
  const keep = (s: string) => { stash.push(s); return `\u0001${stash.length - 1}\u0002`; };
  let t = text.replace(/`[^`\n]+`/g, (m) => keep(m));
  // Links [text](url)
  t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, label: string, url: string) =>
    keep(platform === "slack" ? `<${url}|${label}>` : `[${label}](${url})`));
  // Bold **x**
  t = t.replace(/\*\*([^*]+)\*\*/g, (_, inner: string) => keep(platform === "slack" ? `*${inner}*` : `**${inner}**`));
  // Italic *x* (remaining single asterisks)
  t = t.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, (_, inner: string) => keep(platform === "discord" ? `*${inner}*` : `_${inner}_`));
  // Strikethrough ~~x~~
  t = t.replace(/~~([^~]+)~~/g, (_, inner: string) => keep(platform === "slack" ? `~${inner}~` : `~~${inner}~~`));
  return t.replace(/\u0001(\d+)\u0002/g, (_, i: string) => stash[Number(i)]);
}

export function formatForChat(input: string): ChatOutputs {
  const convert = (platform: "slack" | "teams" | "discord") => {
    // Fenced code blocks are lifted out whole before line-by-line work —
    // their contents must survive byte-identical, newlines and all.
    const blocks: string[] = [];
    const lifted = input.replace(/```[\s\S]*?```/g, (m) => { blocks.push(m); return `\u0003${blocks.length - 1}\u0004`; });
    const converted = lifted.split("\n").map((line) => {
      const heading = line.match(/^#{1,6}\s+(.*)$/);
      if (heading) {
        const text = convertInline(heading[1], platform);
        return platform === "slack" ? `*${text.replace(/^\*|\*$/g, "")}*` : platform === "discord" ? `**${text.replace(/^\*+|\*+$/g, "")}**` : `**${text.replace(/^\*+|\*+$/g, "")}**`;
      }
      const bullet = line.match(/^(\s*)[-*]\s+(.*)$/);
      if (bullet) {
        const converted = convertInline(bullet[2], platform);
        return platform === "slack" ? `${bullet[1]}• ${converted}` : `${bullet[1]}- ${converted}`;
      }
      const quote = line.match(/^>\s?(.*)$/);
      if (quote) return platform === "slack" ? `> ${convertInline(quote[1], platform)}` : `> ${convertInline(quote[1], platform)}`;
      return convertInline(line, platform);
    }).join("\n");
    return converted.replace(/\u0003(\d+)\u0004/g, (_, i: string) => blocks[Number(i)]);
  };
  return { slack: convert("slack"), teams: convert("teams"), discord: convert("discord") };
}

// ------------------------------------------------------------ Notion builder
export interface NotionPattern {
  id: string;
  name: string;
  fields: { key: string; label: string; placeholder: string }[];
  build: (values: Record<string, string>) => { formula: string; explanation: string[] };
}

function prop(name: string): string {
  const n = name.trim();
  if (!n) throw new Error("Fill in every property name — Notion formulas refer to properties by their exact names.");
  return `prop("${n.replace(/"/g, '\\"')}")`;
}

export const NOTION_PATTERNS: NotionPattern[] = [
  {
    id: "days-between",
    name: "Days between two dates",
    fields: [
      { key: "start", label: "Start date property", placeholder: "Start" },
      { key: "end", label: "End date property", placeholder: "Due" },
    ],
    build: (v) => ({
      formula: `dateBetween(${prop(v.end)}, ${prop(v.start)}, "days")`,
      explanation: [`Counts whole days from ${v.start} to ${v.end}.`, "Negative when the end is before the start — wrap in abs() if you only want the distance."],
    }),
  },
  {
    id: "days-until",
    name: "Days until a date (from today)",
    fields: [{ key: "date", label: "Date property", placeholder: "Due" }],
    build: (v) => ({
      formula: `dateBetween(${prop(v.date)}, now(), "days")`,
      explanation: [`Counts down to ${v.date}: positive before the day, 0 on the day, negative once it has passed.`, "now() re-evaluates whenever the page is opened, so the count stays live."],
    }),
  },
  {
    id: "overdue-flag",
    name: "Overdue flag (date passed + not done)",
    fields: [
      { key: "date", label: "Due date property", placeholder: "Due" },
      { key: "done", label: "Done checkbox property", placeholder: "Done" },
    ],
    build: (v) => ({
      formula: `if(not ${prop(v.done)} and ${prop(v.date)} < now(), "⚠ Overdue", "")`,
      explanation: [`Shows "⚠ Overdue" only when the due date has passed AND the Done box is unticked.`, "Both halves matter: without the checkbox half, finished work would still shout at you."],
    }),
  },
  {
    id: "conditional-label",
    name: "Label based on a status",
    fields: [
      { key: "status", label: "Status / select property", placeholder: "Status" },
      { key: "match", label: "When it equals…", placeholder: "In progress" },
      { key: "then", label: "Show this", placeholder: "On it" },
      { key: "otherwise", label: "Otherwise show", placeholder: "—" },
    ],
    build: (v) => ({
      formula: `if(${prop(v.status)} == "${v.match.replace(/"/g, '\\"')}", "${v.then.replace(/"/g, '\\"')}", "${v.otherwise.replace(/"/g, '\\"')}")`,
      explanation: [`Reads the ${v.status} property and shows "${v.then}" when it equals "${v.match}", and "${v.otherwise}" for everything else.`, "The comparison is exact, including capitals — the value must match the select option's name letter for letter."],
    }),
  },
  {
    id: "progress-percent",
    name: "Progress % from two numbers",
    fields: [
      { key: "done", label: "Completed count property", placeholder: "Done tasks" },
      { key: "total", label: "Total count property", placeholder: "Total tasks" },
    ],
    build: (v) => ({
      formula: `if(${prop(v.total)} == 0, 0, round(${prop(v.done)} / ${prop(v.total)} * 100) / 100)`,
      explanation: [`Divides ${v.done} by ${v.total} as a fraction (0.75 = 75%).`, "The if() guard means an empty project shows 0 instead of a divide-by-zero error.", "Set the property's display format to Percent in Notion to see 75% instead of 0.75."],
    }),
  },
  {
    id: "full-name",
    name: "Combine first + last name",
    fields: [
      { key: "first", label: "First name property", placeholder: "First name" },
      { key: "last", label: "Last name property", placeholder: "Last name" },
    ],
    build: (v) => ({
      formula: `trim(${prop(v.first)} + " " + ${prop(v.last)})`,
      explanation: [`Joins ${v.first} and ${v.last} with a space between.`, "trim() removes the stray space when one of the two is empty, so a missing last name doesn't leave a trailing gap."],
    }),
  },
  {
    id: "email-domain",
    name: "Domain from an email address",
    fields: [{ key: "email", label: "Email property", placeholder: "Email" }],
    build: (v) => ({
      formula: `if(contains(${prop(v.email)}, "@"), replaceAll(${prop(v.email)}, "^.*@", ""), "")`,
      explanation: [`If ${v.email} contains an @, everything up to and including the last @ is stripped, leaving the domain.`, "Rows without an @ give an empty result instead of an error."],
    }),
  },
  {
    id: "format-date",
    name: "Date written out (e.g. Mon, Jan 5)",
    fields: [{ key: "date", label: "Date property", placeholder: "Date" }],
    build: (v) => ({
      formula: `formatDate(${prop(v.date)}, "ddd, MMM D, YYYY")`,
      explanation: [`Writes ${v.date} as text like "Mon, Jan 5, 2026".`, "The pattern letters: ddd = short weekday, MMM = short month, D = day of month, YYYY = four-digit year. Swap in 'dddd' and 'MMMM' for the long forms."],
    }),
  },
];

// ------------------------------------------------------------ bank CSV shaper
export interface BankShapeOptions {
  dateColumn: string;
  descriptionColumn: string;
  amountColumn: string;      // "" when using debit/credit pair
  debitColumn: string;
  creditColumn: string;
  target: "quickbooks" | "xero";
  flipSigns: boolean;         // banks that export expenses as positive, etc.
}

export function parseDateFlexible(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/](\d{1,2})[/](\d{4})/); // MM/DD/YYYY (US bank standard)
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-](\d{1,2})[-](\d{4})/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return null;
}

export function cleanAmount(raw: string): number | null {
  const s = raw.trim().replace(/[$,]/g, "");
  if (!s) return null;
  const paren = s.match(/^\(([\d.]+)\)$/); // (12.34) = -12.34 in bank exports
  if (paren) return -Number(paren[1]);
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function cleanMemo(raw: string): string {
  return raw.replace(/\s+/g, " ").replace(/\s{2,}/g, " ").trim();
}

export function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export interface ShapedRow { date: string; description: string; amount: number }

export function shapeBankRows(headers: string[], rows: string[][], opts: BankShapeOptions): ShapedRow[] {
  const idx = (name: string) => headers.indexOf(name);
  const dateI = idx(opts.dateColumn), descI = idx(opts.descriptionColumn);
  if (dateI < 0 || descI < 0) throw new Error("Pick the date and description columns — every accounting import needs both.");
  const out: ShapedRow[] = [];
  rows.forEach((row, i) => {
    const iso = parseDateFlexible(row[dateI] ?? "");
    if (!iso) throw new Error(`Row ${i + 2}: the date "${row[dateI] ?? ""}" isn't a date this tool can read (it understands YYYY-MM-DD and MM/DD/YYYY). Fix that row in the export and re-run.`);
    let amount: number | null;
    if (opts.amountColumn) {
      amount = cleanAmount(row[idx(opts.amountColumn)] ?? "");
    } else {
      const debit = cleanAmount(row[idx(opts.debitColumn)] ?? "");
      const credit = cleanAmount(row[idx(opts.creditColumn)] ?? "");
      amount = (credit ?? 0) - Math.abs(debit ?? 0);
      if (debit === null && credit === null) amount = null;
    }
    if (amount === null) throw new Error(`Row ${i + 2}: the amount "${opts.amountColumn ? row[idx(opts.amountColumn)] : ""}" isn't a number. Parentheses like (12.34) are understood as negatives; anything else needs fixing in the export.`);
    if (opts.flipSigns) amount = -amount;
    out.push({ date: iso, description: cleanMemo(row[descI] ?? ""), amount: Math.round(amount * 100) / 100 });
  });
  return out;
}

export function shapedToCsv(shaped: ShapedRow[], target: "quickbooks" | "xero"): string {
  if (target === "quickbooks") {
    // QuickBooks Online bank import: Date (MM/DD/YYYY), Description, Amount (signed)
    const lines = ["Date,Description,Amount"];
    for (const r of shaped) {
      const [y, m, d] = r.date.split("-");
      lines.push([`${m}/${d}/${y}`, csvEscape(r.description), r.amount.toFixed(2)].join(","));
    }
    return lines.join("\n");
  }
  // Xero bank statement import: Date (YYYY-MM-DD), Amount, Payee, Description
  const lines = ["Date,Amount,Payee,Description"];
  for (const r of shaped) lines.push([r.date, r.amount.toFixed(2), "", csvEscape(r.description)].join(","));
  return lines.join("\n");
}

// ------------------------------------------------------------ calendar (ICS)
export interface IcsEvent {
  uid: string;
  summary: string;
  start: string; // raw DTSTART value
  end: string;
  location: string;
  description: string;
  allDay: boolean;
}

export function icsEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
export function icsUnescape(text: string): string {
  return text.replace(/\\n/gi, "\n").replace(/\\;/g, ";").replace(/\\,/g, ",").replace(/\\\\/g, "\\");
}

export function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 75)); rest = rest.slice(75);
  while (rest.length > 74) { parts.push(` ${rest.slice(0, 74)}`); rest = rest.slice(74); }
  if (rest) parts.push(` ${rest}`);
  return parts.join("\r\n");
}

function icsDateTime(isoLocal: string, allDay: boolean): string {
  if (allDay) return isoLocal.replace(/-/g, "").slice(0, 8);
  return `${isoLocal.replace(/[-:]/g, "").replace("T", "T")}00`.slice(0, 15);
}

export function buildIcs(events: { summary: string; start: string; end: string; location: string; description: string; allDay: boolean }[]): string {
  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//lousuper.dev//Calendar File Studio//EN"];
  const stamp = "20261220T120000Z";
  events.forEach((e, i) => {
    if (!e.summary.trim()) throw new Error("Every event needs a title — an untitled event imports as a mystery block on the calendar.");
    if (!e.allDay && e.end <= e.start) throw new Error(`"${e.summary}": the end isn't after the start. Check the times (overnight events: set the end date to the next day).`);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:lousuper-${i}-${Math.abs([...e.summary].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7))}@lousuper.dev`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(e.allDay ? `DTSTART;VALUE=DATE:${icsDateTime(e.start, true)}` : `DTSTART:${icsDateTime(e.start, false)}`);
    lines.push(e.allDay ? `DTEND;VALUE=DATE:${icsDateTime(e.end, true)}` : `DTEND:${icsDateTime(e.end, false)}`);
    lines.push(`SUMMARY:${icsEscape(e.summary)}`);
    if (e.location.trim()) lines.push(`LOCATION:${icsEscape(e.location)}`);
    if (e.description.trim()) lines.push(`DESCRIPTION:${icsEscape(e.description)}`);
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

export function parseIcs(text: string): IcsEvent[] {
  const unfolded = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  const events: IcsEvent[] = [];
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  for (const block of blocks) {
    const get = (name: string): string => {
      const m = block.match(new RegExp(`^${name}(?:;[^:\\n]*)?:(.*)$`, "m"));
      return m ? m[1].trim() : "";
    };
    const startRaw = (block.match(/^DTSTART(?:;([^:\n]*))?:(.*)$/m)?.[2] ?? "").trim();
    const endRaw = (block.match(/^DTEND(?:;([^:\n]*))?:(.*)$/m)?.[2] ?? "").trim();
    const allDay = /^\d{8}$/.test(startRaw);
    events.push({
      uid: get("UID"),
      summary: icsUnescape(get("SUMMARY")),
      start: startRaw,
      end: endRaw,
      location: icsUnescape(get("LOCATION")),
      description: icsUnescape(get("DESCRIPTION")),
      allDay,
    });
  }
  return events;
}

export function mergeIcs(texts: string[]): { ics: string; eventCount: number; duplicatesRemoved: number } {
  const all: IcsEvent[] = [];
  for (const t of texts) all.push(...parseIcs(t));
  if (all.length === 0) throw new Error("No events were found in those files. They may not be .ics calendar files, or the events use a structure this tool can't read.");
  const seen = new Set<string>();
  const unique: IcsEvent[] = [];
  let duplicatesRemoved = 0;
  for (const e of all) {
    const key = e.uid || `${e.summary}|${e.start}`;
    if (seen.has(key)) { duplicatesRemoved++; continue; }
    seen.add(key); unique.push(e);
  }
  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//lousuper.dev//Calendar File Studio//EN"];
  for (const e of unique) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${e.uid || `merged-${unique.indexOf(e)}@lousuper.dev`}`);
    lines.push(`DTSTAMP:20261220T120000Z`);
    lines.push(e.allDay ? `DTSTART;VALUE=DATE:${e.start}` : `DTSTART:${e.start}`);
    if (e.end) lines.push(e.allDay ? `DTEND;VALUE=DATE:${e.end}` : `DTEND:${e.end}`);
    lines.push(`SUMMARY:${icsEscape(e.summary)}`);
    if (e.location) lines.push(`LOCATION:${icsEscape(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${icsEscape(e.description)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return { ics: lines.map(foldIcsLine).join("\r\n") + "\r\n", eventCount: unique.length, duplicatesRemoved };
}

export function icsToAgenda(text: string): string {
  const events = parseIcs(text);
  if (events.length === 0) throw new Error("No events were found in that file — it may not be an .ics calendar file.");
  const format = (raw: string, allDay: boolean): string => {
    if (allDay) return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)} (all day)`;
    const m = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}${raw.endsWith("Z") ? " UTC" : ""}` : raw;
  };
  return events
    .slice()
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((e) => `${format(e.start, e.allDay)}${e.end ? ` → ${format(e.end, e.allDay)}` : ""} — ${e.summary}${e.location ? ` @ ${e.location}` : ""}`)
    .join("\n");
}

// ------------------------------------------------------------------- vCard
export interface Contact {
  name: string; org: string; title: string; email: string; phone: string; mobile: string; address: string; note: string;
}

export function buildVCard(c: Contact): string {
  if (!c.name.trim()) throw new Error("A contact needs at least a name — a card with no name imports as a blank entry.");
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${icsEscape(c.name)}`, `N:${icsEscape(c.name)};;;;`];
  if (c.org.trim()) lines.push(`ORG:${icsEscape(c.org)}`);
  if (c.title.trim()) lines.push(`TITLE:${icsEscape(c.title)}`);
  if (c.email.trim()) lines.push(`EMAIL;TYPE=WORK:${c.email.trim()}`);
  if (c.phone.trim()) lines.push(`TEL;TYPE=WORK,VOICE:${c.phone.trim()}`);
  if (c.mobile.trim()) lines.push(`TEL;TYPE=CELL,VOICE:${c.mobile.trim()}`);
  if (c.address.trim()) lines.push(`ADR;TYPE=WORK:;;${icsEscape(c.address)};;;;`);
  if (c.note.trim()) lines.push(`NOTE:${icsEscape(c.note)}`);
  lines.push("END:VCARD");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

export function parseVCards(text: string): Contact[] {
  const unfolded = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VCARD").slice(1);
  const contacts: Contact[] = [];
  for (const block of blocks) {
    const get = (name: string): string => {
      const m = block.match(new RegExp(`^${name}(?:;[^:\\n]*)?:(.*)$`, "m"));
      return m ? icsUnescape(m[1].trim()) : "";
    };
    const tel = (type: string): string => {
      const m = block.match(new RegExp(`^TEL[^:\\n]*${type}[^:\\n]*:(.*)$`, "mi")) || block.match(/^TEL(?:;[^:\n]*)?:(.*)$/m);
      return m ? m[1].trim() : "";
    };
    contacts.push({
      name: get("FN"),
      org: get("ORG").split(";")[0],
      title: get("TITLE"),
      email: get("EMAIL"),
      phone: tel("WORK"),
      mobile: tel("CELL"),
      address: get("ADR").split(";").filter(Boolean).join(", "),
      note: get("NOTE"),
    });
  }
  return contacts.filter((c) => c.name);
}

export function mergeVCards(texts: string[]): { vcf: string; count: number; duplicatesRemoved: number } {
  const all: Contact[] = [];
  for (const t of texts) all.push(...parseVCards(t));
  if (all.length === 0) throw new Error("No contacts were found in those files. They may not be .vcf vCard files.");
  const seen = new Set<string>();
  const unique: Contact[] = [];
  let duplicatesRemoved = 0;
  for (const c of all) {
    const key = `${c.name.toLowerCase()}|${c.email.toLowerCase()}`;
    if (seen.has(key)) { duplicatesRemoved++; continue; }
    seen.add(key); unique.push(c);
  }
  return { vcf: unique.map(buildVCard).join(""), count: unique.length, duplicatesRemoved };
}
