// After Dark workshop: pure logic for creator business & privacy tools.

export interface ExifReport {
  format: "jpeg" | "png" | "webp" | "unknown";
  hasExif: boolean;
  hasGps: boolean;
  hasPngText: boolean;
  details: string[];
}

export function detectExif(buffer: ArrayBuffer): ExifReport {
  const bytes = new Uint8Array(buffer);
  const details: string[] = [];
  let format: ExifReport["format"] = "unknown";
  let hasExif = false;
  let hasGps = false;
  let hasPngText = false;
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) format = "jpeg";
  else if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50) format = "png";
  else if (bytes.length >= 12 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) format = "webp";
  const text = new TextDecoder("latin1").decode(bytes.slice(0, Math.min(bytes.length, 262144)));
  if (format === "jpeg") {
    if (text.includes("Exif\x00\x00")) { hasExif = true; details.push("EXIF APP1 segment found"); }
    if (text.includes("GPS")) { hasGps = true; details.push("GPS-related tags present"); }
    if (text.includes("xmp") || text.includes("XMP")) details.push("XMP metadata present");
  }
  if (format === "png") {
    for (const chunk of ["tEXt", "iTXt", "zTXt", "eXIf", "tIME"]) {
      if (text.includes(chunk)) { hasPngText = true; details.push(`PNG ${chunk} chunk found`); if (chunk === "eXIf") hasExif = true; }
    }
  }
  if (format === "webp" && (text.includes("EXIF") || text.includes("XMP "))) { hasExif = true; details.push("WebP EXIF/XMP chunk found"); }
  if (!details.length) details.push("No obvious metadata markers in the first 256 KB");
  return { format, hasExif, hasGps, hasPngText, details };
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "file";
}

export function zipFileName(title: string): string {
  return `${sanitizeFileName(title.toLowerCase())}.zip`;
}

export interface PricingInput { subs: number; price: number; churnPct: number; platformCutPct: number; hoursPerWeek: number; newSubsPerMonth: number; }
export interface PricingResult { grossMonthly: number; netMonthly: number; platformFeeMonthly: number; netAnnual: number; effectiveHourly: number; subsAfter12Months: number; projectedAnnualGross: number; }

export function pricingProjection(input: PricingInput): PricingResult {
  const { subs, price, churnPct, platformCutPct, hoursPerWeek, newSubsPerMonth } = input;
  const keep = 1 - platformCutPct / 100;
  const grossMonthly = subs * price;
  const netMonthly = grossMonthly * keep;
  let s = subs;
  let projectedAnnualGross = 0;
  for (let m = 0; m < 12; m++) { projectedAnnualGross += s * price; s = s * (1 - churnPct / 100) + newSubsPerMonth; }
  const hoursMonthly = hoursPerWeek * 4.345;
  return {
    grossMonthly, netMonthly, platformFeeMonthly: grossMonthly - netMonthly,
    netAnnual: netMonthly * 12, effectiveHourly: hoursMonthly > 0 ? netMonthly / hoursMonthly : 0,
    subsAfter12Months: Math.round(s), projectedAnnualGross,
  };
}

export interface CalendarPost { id: string; title: string; platform: string; date: string; }
export function calendarToCsv(posts: CalendarPost[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return ["date,title,platform", ...posts.map((p) => [p.date, esc(p.title), esc(p.platform)].join(","))].join("\n");
}
export function calendarToIcs(posts: CalendarPost[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//lousuper.dev//DATE BOOK//EN"];
  for (const p of posts) {
    const d = p.date.replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:${p.id}@lousuper.dev`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${p.title.replace(/,/g, "\\,")} (${p.platform})`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export interface DmcaInput { name: string; contact: string; workDescription: string; originalUrl: string; infringingUrls: string[]; date: string; }
export function buildDmcaLetter(input: DmcaInput): string {
  const urls = input.infringingUrls.filter(Boolean).map((u, i) => `${i + 1}. ${u}`).join("\n");
  return `DMCA TAKEDOWN NOTICE\nDate: ${input.date}\n\nTo: Designated Copyright Agent / Hosting Provider\nFrom: ${input.name}\nContact: ${input.contact}\n\nI am the copyright owner (or authorized agent) of the following work:\n${input.workDescription}\n\nAuthorized location of the original work:\n${input.originalUrl || "(not publicly listed)"}\n\nThe following material infringes my copyright and should be removed or disabled:\n${urls}\n\nGood-faith statement: I have a good faith belief that use of the material in the manner complained of is not authorized by the copyright owner, its agent, or the law.\n\nAccuracy statement: The information in this notification is accurate, and under penalty of perjury, I am the copyright owner or am authorized to act on behalf of the owner of an exclusive right that is allegedly infringed.\n\nSignature: ${input.name}\nDate: ${input.date}`;
}

export interface BuyerLogEntry { buyer: string; timestamp: string; filename: string; }
export function logToCsv(entries: BuyerLogEntry[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return ["buyer,timestamp,filename", ...entries.map((e) => [esc(e.buyer), esc(e.timestamp), esc(e.filename)].join(","))].join("\n");
}
export function uniqueMarkText(buyer: string, index: number): string {
  return `${buyer} · #${String(index + 1).padStart(3, "0")}`;
}
