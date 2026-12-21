// Office-workers' chest: pure logic for the signature builder, the
// out-of-office composer, mail-merge lite, the business-days calculator
// (US federal holidays computed, never hard-coded per year), timesheet
// math, the meeting kit, and label-sheet geometry. All original, all
// unit-tested.

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ------------------------------------------------------------- signature
export interface SignatureFields {
  name: string; title: string; company: string; phone: string; mobile: string;
  email: string; website: string; address: string; accent: string;
}

export function signatureHtml(f: SignatureFields): string {
  const accent = /^#[0-9a-f]{6}$/i.test(f.accent) ? f.accent : "#2563eb";
  const line = (label: string, value: string, href?: string) => {
    if (!value.trim()) return "";
    const inner = href ? `<a href="${escapeHtml(href)}" style="color:${accent};text-decoration:none;">${escapeHtml(value)}</a>` : escapeHtml(value);
    return `<tr><td style="padding:1px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#444;">${label ? `<span style="color:#888;">${label}&nbsp;</span>` : ""}${inner}</td></tr>`;
  };
  const site = f.website.trim() ? (f.website.startsWith("http") ? f.website : `https://${f.website}`) : "";
  return [
    `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">`,
    `<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#111;padding-bottom:2px;">${escapeHtml(f.name)}</td></tr>`,
    f.title || f.company ? `<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#555;padding-bottom:6px;">${escapeHtml([f.title, f.company].filter((x) => x.trim()).join(" · "))}</td></tr>` : "",
    `<tr><td style="border-top:3px solid ${accent};font-size:0;line-height:0;padding-bottom:6px;">&nbsp;</td></tr>`,
    line("P:", f.phone, f.phone ? `tel:${f.phone.replace(/[^+\d]/g, "")}` : undefined),
    line("M:", f.mobile, f.mobile ? `tel:${f.mobile.replace(/[^+\d]/g, "")}` : undefined),
    line("E:", f.email, f.email ? `mailto:${f.email}` : undefined),
    line("W:", f.website, site || undefined),
    line("", f.address),
    `</table>`,
  ].filter(Boolean).join("\n");
}

export function signatureText(f: SignatureFields): string {
  const rows = [
    f.name,
    [f.title, f.company].filter((x) => x.trim()).join(" · "),
    f.phone && `P: ${f.phone}`,
    f.mobile && `M: ${f.mobile}`,
    f.email && `E: ${f.email}`,
    f.website && `W: ${f.website}`,
    f.address,
  ].filter(Boolean);
  return rows.join("\n");
}

// ------------------------------------------------------------ OOO composer
export type OooTone = "warm" | "formal" | "brief";
export interface OooFields { name: string; startDate: string; endDate: string; returnDate: string; alternateName: string; alternateEmail: string; limitedAccess: boolean; reason: string }

function prettyDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function outOfOfficeMessage(tone: OooTone, f: OooFields): { subject: string; body: string } {
  const range = `${prettyDate(f.startDate)} through ${prettyDate(f.endDate)}`;
  const back = f.returnDate ? prettyDate(f.returnDate) : prettyDate(f.endDate);
  const alt = f.alternateName
    ? `For anything urgent, please contact ${f.alternateName}${f.alternateEmail ? ` (${f.alternateEmail})` : ""}, who is covering for me.`
    : "For anything urgent, please note it in the subject line and I will prioritize it on my return.";
  const access = f.limitedAccess
    ? "I will have limited access to email and will reply only to true emergencies."
    : "I will not be checking email while I am away.";
  const reason = f.reason.trim() ? ` (${f.reason.trim()})` : "";
  if (tone === "brief") {
    return {
      subject: `Out of office: back ${back}`,
      body: `Hello,\n\nI am out of the office ${range}${reason} and will return on ${back}. ${access}\n\n${alt}\n\n— ${f.name}`,
    };
  }
  if (tone === "formal") {
    return {
      subject: `Automatic reply: out of office until ${back}`,
      body: `Thank you for your message.\n\nI am out of the office from ${prettyDate(f.startDate)} through ${prettyDate(f.endDate)}${reason}, returning on ${back}. ${access} Messages will be answered in the order received after my return.\n\n${alt}\n\nThank you for your understanding.\n\n${f.name}`,
    };
  }
  return {
    subject: `Out of office — back ${back} 🌴`,
    body: `Hi there,\n\nThanks for writing! I'm out of the office ${range}${reason} — recharging, not ignoring you. I'll be back on ${back} and will work through my inbox in order.\n\n${access}\n\n${alt}\n\nAppreciate your patience,\n${f.name}`,
  };
}

// ------------------------------------------------------------- mail merge
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", inQuotes = false;
  const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); field = ""; rows.push(row); row = []; }
    else field += ch;
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export interface MergeResult { documents: string[]; usedFields: string[] }

export function mergeDocuments(template: string, csvText: string): MergeResult {
  const rows = parseCsv(csvText);
  if (rows.length === 0) throw new Error("That data is empty — paste a header row plus at least one data row.");
  const headers = rows[0].map((h) => h.trim());
  if (headers.some((h) => h === "")) throw new Error("One of the header cells is blank. Every column needs a name — that's what {{name}} refers to.");
  const dupes = headers.filter((h, i) => headers.indexOf(h) !== i);
  if (dupes.length > 0) throw new Error(`The header row repeats ${[...new Set(dupes)].map((d) => `"${d}"`).join(", ")} — each column name can appear once.`);
  const dataRows = rows.slice(1);
  if (dataRows.length === 0) throw new Error("There's a header row but no data rows under it — add at least one person to merge for.");
  if (dataRows.length > 500) throw new Error(`That's ${dataRows.length} rows — the limit here is 500, so a mistake stays cheap to notice. Split the list and merge in batches.`);
  const fields = [...template.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((m) => m[1]);
  const unknown = [...new Set(fields.filter((f) => !headers.includes(f)))];
  if (unknown.length > 0) throw new Error(`The template asks for ${unknown.map((u) => `{{${u}}}`).join(", ")}, but the data has no column with that name. Columns available: ${headers.join(", ")}.`);
  const documents = dataRows.map((r, rowIdx) => {
    if (r.length > headers.length) throw new Error(`Row ${rowIdx + 2} has ${r.length} values but there are only ${headers.length} columns — a stray comma (or an unquoted comma inside a value) is the usual cause. Quote values that contain commas.`);
    const record: Record<string, string> = {};
    headers.forEach((h, i) => { record[h] = (r[i] ?? "").trim(); });
    return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, name: string) => record[name] ?? "");
  });
  return { documents, usedFields: [...new Set(fields)] };
}

// ---------------------------------------------------------- business days
/** US federal holidays for a year, as YYYY-MM-DD strings (observed dates). */
export function usFederalHolidays(year: number): Set<string> {
  const out = new Set<string>();
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const observed = (month: number, day: number) => {
    const d = new Date(year, month, day);
    if (d.getDay() === 6) d.setDate(d.getDate() - 1); // Saturday -> Friday
    else if (d.getDay() === 0) d.setDate(d.getDate() + 1); // Sunday -> Monday
    out.add(fmt(d));
  };
  const nthWeekday = (month: number, weekday: number, n: number) => {
    const d = new Date(year, month, 1);
    let seen = 0;
    while (d.getMonth() === month) { if (d.getDay() === weekday && ++seen === n) { out.add(fmt(d)); return; } d.setDate(d.getDate() + 1); }
  };
  const lastWeekday = (month: number, weekday: number) => {
    const d = new Date(year, month + 1, 0);
    while (d.getDay() !== weekday) d.setDate(d.getDate() - 1);
    out.add(fmt(d));
  };
  observed(0, 1);            // New Year's Day
  nthWeekday(0, 1, 3);       // MLK Day: 3rd Monday of January
  nthWeekday(1, 1, 3);       // Washington's Birthday: 3rd Monday of February
  lastWeekday(4, 1);         // Memorial Day: last Monday of May
  observed(5, 19);           // Juneteenth
  observed(6, 4);            // Independence Day
  nthWeekday(8, 1, 1);       // Labor Day: 1st Monday of September
  nthWeekday(9, 1, 2);       // Columbus Day: 2nd Monday of October
  observed(10, 11);          // Veterans Day
  nthWeekday(10, 4, 4);      // Thanksgiving: 4th Thursday of November
  observed(11, 25);          // Christmas Day
  return out;
}

function parseDay(iso: string): Date {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) throw new Error(`"${iso}" isn't a date this tool can read — use the date pickers.`);
  return d;
}
function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function businessDaysBetween(startIso: string, endIso: string, extraHolidays: string[], excludeFederal: boolean): { businessDays: number; totalDays: number; weekendDays: number; holidayDays: number } {
  const start = parseDay(startIso), end = parseDay(endIso);
  if (end < start) throw new Error("The end date is before the start date — swap them and try again.");
  const holidays = new Set<string>(extraHolidays.map((h) => h.trim()).filter(Boolean));
  if (!excludeFederal) {
    for (let y = start.getFullYear(); y <= end.getFullYear(); y++) usFederalHolidays(y).forEach((h) => holidays.add(h));
  }
  let businessDays = 0, weekendDays = 0, holidayDays = 0, totalDays = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    totalDays++;
    const dow = cursor.getDay();
    if (dow === 0 || dow === 6) weekendDays++;
    else if (holidays.has(dayKey(cursor))) holidayDays++;
    else businessDays++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return { businessDays, totalDays, weekendDays, holidayDays };
}

export function addBusinessDays(startIso: string, count: number, extraHolidays: string[], excludeFederal: boolean): string {
  if (!Number.isInteger(count) || count === 0) throw new Error("Enter a whole number of business days (it can be negative to go backwards).");
  const holidays = new Set<string>(extraHolidays.map((h) => h.trim()).filter(Boolean));
  const start = parseDay(startIso);
  if (!excludeFederal) {
    for (let y = start.getFullYear() - 1; y <= start.getFullYear() + 3; y++) usFederalHolidays(y).forEach((h) => holidays.add(h));
  }
  const step = count > 0 ? 1 : -1;
  let remaining = Math.abs(count);
  const cursor = new Date(start);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + step);
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6 && !holidays.has(dayKey(cursor))) remaining--;
  }
  return dayKey(cursor);
}

// -------------------------------------------------------------- timesheet
export interface DayEntry { day: string; start: string; end: string; breakMinutes: number }

export function parseTimeToMinutes(t: string): number | null {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function dayMinutes(entry: DayEntry): number {
  const start = parseTimeToMinutes(entry.start), end = parseTimeToMinutes(entry.end);
  if (start === null || end === null) throw new Error(`${entry.day}: use 24-hour times like 09:00 and 17:30.`);
  let span = end - start;
  if (span <= 0) throw new Error(`${entry.day}: the end time isn't after the start time. For overnight shifts, split the entry at midnight — this sheet keeps office hours.`);
  span -= Math.max(0, entry.breakMinutes || 0);
  if (span < 0) throw new Error(`${entry.day}: the break is longer than the shift itself.`);
  return span;
}

export function timesheetTotals(entries: DayEntry[], hourlyRate: number): { perDay: number[]; totalMinutes: number; regularMinutes: number; overtimeMinutes: number; grossPay: number | null } {
  const perDay = entries.map(dayMinutes);
  const totalMinutes = perDay.reduce((s, m) => s + m, 0);
  const regularMinutes = Math.min(totalMinutes, 40 * 60);
  const overtimeMinutes = Math.max(0, totalMinutes - 40 * 60);
  const grossPay = hourlyRate > 0 ? (regularMinutes / 60) * hourlyRate + (overtimeMinutes / 60) * hourlyRate * 1.5 : null;
  return { perDay, totalMinutes, regularMinutes, overtimeMinutes, grossPay };
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}

// -------------------------------------------------------------- meeting kit
export interface AgendaItem { topic: string; owner: string; minutes: number }
export interface ActionItem { task: string; owner: string; due: string }

export function buildAgenda(title: string, dateIso: string, attendees: string, items: AgendaItem[]): string {
  if (items.length === 0) throw new Error("Add at least one agenda item — an agenda with nothing on it is just a calendar invite.");
  const total = items.reduce((s, i) => s + (i.minutes || 0), 0);
  const lines = [
    `AGENDA — ${title || "Meeting"}`,
    `Date: ${dateIso ? prettyDate(dateIso) : "TBD"}`,
    attendees.trim() ? `Attendees: ${attendees.trim()}` : "",
    `Total time: ${total} minutes`,
    "",
    ...items.map((item, i) => `${i + 1}. ${item.topic}${item.owner ? ` — ${item.owner}` : ""} (${item.minutes || 0} min)`),
  ].filter((l) => l !== "");
  return lines.join("\n");
}

export function buildMinutes(title: string, dateIso: string, attendees: string, decisions: string, notes: string, actions: ActionItem[]): string {
  const lines = [
    `MINUTES — ${title || "Meeting"}`,
    `Date: ${dateIso ? prettyDate(dateIso) : "TBD"}`,
    attendees.trim() ? `Present: ${attendees.trim()}` : "",
    "",
    "DECISIONS",
    decisions.trim() || "(none recorded)",
    "",
    "NOTES",
    notes.trim() || "(none recorded)",
    "",
    "ACTION ITEMS",
    ...(actions.length > 0
      ? actions.map((a) => `☐ ${a.task}${a.owner ? ` — ${a.owner}` : ""}${a.due ? ` — due ${a.due}` : ""}`)
      : ["(none recorded)"]),
  ].filter((l) => l !== "");
  return lines.join("\n");
}

// ----------------------------------------------------------------- labels
export interface LabelLayout { id: string; name: string; cols: number; rows: number; labelWidthIn: number; labelHeightIn: number; note: string }

export const LABEL_LAYOUTS: LabelLayout[] = [
  { id: "avery-5160", name: "Avery 5160 / 8160 — address labels", cols: 3, rows: 10, labelWidthIn: 2.625, labelHeightIn: 1, note: '30 per Letter sheet, 2⅝" × 1" each' },
  { id: "avery-5163", name: "Avery 5163 / 8163 — shipping labels", cols: 2, rows: 5, labelWidthIn: 4, labelHeightIn: 2, note: '10 per Letter sheet, 4" × 2" each' },
  { id: "avery-5164", name: "Avery 5164 / 8164 — large shipping labels", cols: 2, rows: 3, labelWidthIn: 4, labelHeightIn: 3.333, note: '6 per Letter sheet, 4" × 3⅓" each' },
];

export function labelSheets(addresses: string[], layout: LabelLayout): string[][] {
  const clean = addresses.map((a) => a.trim()).filter(Boolean);
  if (clean.length === 0) throw new Error("Add at least one address — one per block, separated by a blank line.");
  if (clean.length > 300) throw new Error(`That's ${clean.length} addresses — the limit is 300 (ten full sheets of the smallest labels). Split the run if you need more.`);
  const perSheet = layout.cols * layout.rows;
  const sheets: string[][] = [];
  for (let i = 0; i < clean.length; i += perSheet) sheets.push(clean.slice(i, i + perSheet));
  return sheets;
}
