import { describe, expect, it } from "vitest";
import {
  escapeHtml, signatureHtml, signatureText, outOfOfficeMessage,
  parseCsv, mergeDocuments, usFederalHolidays, businessDaysBetween, addBusinessDays,
  dayMinutes, timesheetTotals, formatMinutes, buildAgenda, buildMinutes,
  LABEL_LAYOUTS, labelSheets,
} from "@/lib/tools/officetools";

describe("signature builder", () => {
  const fields = { name: "Sam <Boss>", title: "Manager", company: "Acme", phone: "(555) 010-2222", mobile: "", email: "sam@example.com", website: "example.com", address: "", accent: "#ff2d55" };
  it("escapes HTML and builds table markup with links", () => {
    const html = signatureHtml(fields);
    expect(html).toContain("Sam &lt;Boss&gt;");
    expect(html).toContain('href="mailto:sam@example.com"');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('href="tel:5550102222"');
    expect(html).toContain("#ff2d55");
    const text = signatureText(fields);
    expect(text).toContain("Sam <Boss>");
    expect(text).not.toContain("M:");
  });
  it("rejects a non-hex accent back to the default", () => {
    expect(signatureHtml({ ...fields, accent: "red; }" })).toContain("#2563eb");
  });
});

describe("out-of-office composer", () => {
  const f = { name: "Sam", startDate: "2026-12-24", endDate: "2026-12-26", returnDate: "2026-12-29", alternateName: "Jo", alternateEmail: "jo@example.com", limitedAccess: false, reason: "" };
  it("renders all three tones with dates and the alternate contact", () => {
    for (const tone of ["warm", "formal", "brief"] as const) {
      const msg = outOfOfficeMessage(tone, f);
      expect(msg.body).toContain("Jo (jo@example.com)");
      expect(msg.body).toContain("December");
      expect(msg.subject.length).toBeGreaterThan(0);
    }
  });
});

describe("mail merge", () => {
  it("parses quoted CSV and merges fields", () => {
    const csv = 'name,city\n"Doe, Jane",Springfield\nBob,Ogdenville';
    expect(parseCsv(csv)).toEqual([["name", "city"], ["Doe, Jane", "Springfield"], ["Bob", "Ogdenville"]]);
    const result = mergeDocuments("Dear {{name}} of {{city}}", csv);
    expect(result.documents).toEqual(["Dear Doe, Jane of Springfield", "Dear Bob of Ogdenville"]);
    expect(result.usedFields).toEqual(["name", "city"]);
  });
  it("fails in plain English on unknown fields, dupes, and ragged rows", () => {
    expect(() => mergeDocuments("Hi {{nope}}", "name\nSam")).toThrow(/no column with that name/);
    expect(() => mergeDocuments("Hi", "name,name\nSam,Sam")).toThrow(/repeats/);
    expect(() => mergeDocuments("Hi {{name}}", "name\nSam,extra")).toThrow(/stray comma/);
    expect(() => mergeDocuments("Hi", "")).toThrow(/empty/);
  });
});

describe("business days", () => {
  it("computes the 2026 federal holiday set correctly", () => {
    const h = usFederalHolidays(2026);
    expect(h.has("2026-01-01")).toBe(true);   // New Year (Thursday)
    expect(h.has("2026-01-19")).toBe(true);   // MLK: 3rd Monday of Jan 2026
    expect(h.has("2026-11-26")).toBe(true);   // Thanksgiving: 4th Thursday of Nov 2026
    expect(h.has("2026-12-25")).toBe(true);   // Christmas (Friday)
    expect(h.has("2026-07-03")).toBe(true);   // July 4 2026 is a Saturday -> observed Friday Jul 3
    expect(h.size).toBe(11);
  });
  it("counts a plain work week and skips the holiday inside a range", () => {
    const week = businessDaysBetween("2026-12-21", "2026-12-25", [], false); // Mon Dec 21 - Fri Dec 25 2026; Christmas is a holiday
    expect(week).toEqual({ businessDays: 4, totalDays: 5, weekendDays: 0, holidayDays: 1 });
    const withWeekend = businessDaysBetween("2026-12-19", "2026-12-21", [], false); // Sat-Mon
    expect(withWeekend.weekendDays).toBe(2);
    expect(withWeekend.businessDays).toBe(1);
  });
  it("adds business days across a weekend and a holiday", () => {
    // Wed Dec 23 2026 + 2 business days: Thu 24 counts, Fri 25 is Christmas, Mon 28 counts -> Dec 28
    expect(addBusinessDays("2026-12-23", 2, [], false)).toBe("2026-12-28");
    expect(addBusinessDays("2026-12-28", -1, [], false)).toBe("2026-12-24");
  });
  it("refuses reversed ranges", () => {
    expect(() => businessDaysBetween("2026-12-25", "2026-12-21", [], false)).toThrow(/before the start/);
  });
});

describe("timesheet", () => {
  it("computes day minutes with breaks and refuses bad times", () => {
    expect(dayMinutes({ day: "Mon", start: "09:00", end: "17:30", breakMinutes: 30 })).toBe(480);
    expect(() => dayMinutes({ day: "Tue", start: "17:00", end: "09:00", breakMinutes: 0 })).toThrow(/overnight/);
    expect(() => dayMinutes({ day: "Wed", start: "9am", end: "17:00", breakMinutes: 0 })).toThrow(/24-hour/);
  });
  it("splits regular and overtime at 40 hours with 1.5x pay", () => {
    const entries = ["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => ({ day, start: "08:00", end: "17:00", breakMinutes: 0 })); // 9h x 5 = 45h
    const totals = timesheetTotals(entries, 20);
    expect(totals.totalMinutes).toBe(45 * 60);
    expect(totals.regularMinutes).toBe(40 * 60);
    expect(totals.overtimeMinutes).toBe(5 * 60);
    expect(totals.grossPay).toBe(40 * 20 + 5 * 30);
    expect(formatMinutes(480)).toBe("8h");
    expect(formatMinutes(495)).toBe("8h 15m");
  });
});

describe("meeting kit and labels", () => {
  it("builds agenda and minutes documents", () => {
    const agenda = buildAgenda("Planning", "2026-12-21", "Sam, Jo", [{ topic: "Roadmap", owner: "Sam", minutes: 30 }]);
    expect(agenda).toContain("Total time: 30 minutes");
    expect(agenda).toContain("1. Roadmap — Sam (30 min)");
    const minutes = buildMinutes("Planning", "2026-12-21", "Sam, Jo", "Ship it", "", [{ task: "Write notes", owner: "Jo", due: "Friday" }]);
    expect(minutes).toContain("☐ Write notes — Jo — due Friday");
    expect(() => buildAgenda("X", "", "", [])).toThrow(/at least one agenda item/);
  });
  it("lays out label sheets and enforces the cap", () => {
    const addresses = Array.from({ length: 31 }, (_, i) => `Person ${i}\n1 Main St`);
    const sheets = labelSheets(addresses, LABEL_LAYOUTS[0]);
    expect(sheets.length).toBe(2);
    expect(sheets[0].length).toBe(30);
    expect(() => labelSheets([], LABEL_LAYOUTS[0])).toThrow(/at least one address/);
  });
  it("escapeHtml covers the dangerous characters", () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  });
});
