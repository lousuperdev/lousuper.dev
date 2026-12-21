import { describe, expect, it } from "vitest";
import {
  translateFormula, convertSeparators, formatForChat,
  NOTION_PATTERNS, parseDateFlexible, cleanAmount, shapeBankRows, shapedToCsv,
  buildIcs, parseIcs, mergeIcs, icsToAgenda, foldIcsLine,
  buildVCard, parseVCards, mergeVCards,
} from "@/lib/tools/companions";

describe("formula translator", () => {
  it("converts separators both ways, ignoring commas inside strings", () => {
    expect(convertSeparators('=SUM(A1, B1)', ",", ";")).toBe("=SUM(A1; B1)");
    expect(convertSeparators('=TEXTJOIN("; ", TRUE, A1:A3)', ";", ",")).toBe('=TEXTJOIN("; ", TRUE, A1:A3)'.replace('"; "', '"; "')); // string content untouched: separator inside quotes stays
    expect(convertSeparators('=CONCAT("a,b", C1)', ",", ";")).toBe('=CONCAT("a,b"; C1)');
  });
  it("flags Sheets-only functions as blockers for Excel, with the reason", () => {
    const r = translateFormula("=GOOGLEFINANCE(\"AAPL\")", "sheets", "excel");
    expect(r.blockers.join(" ")).toContain("GOOGLEFINANCE does not exist in Excel");
    const ok = translateFormula("=SUM(A1:A10)", "excel", "sheets");
    expect(ok.blockers).toEqual([]);
    expect(ok.formula).toBe("=SUM(A1:A10)");
  });
  it("strips ARRAYFORMULA leaving Sheets and converts separators for LibreOffice", () => {
    const r = translateFormula("=ARRAYFORMULA(SUM(A1:A10, B1:B10))", "sheets", "libre");
    expect(r.formula).toBe("=SUM(A1:A10; B1:B10)");
    expect(r.warnings.join(" ")).toContain("ARRAYFORMULA");
    const back = translateFormula("=SUM(A1; B1)", "libre", "excel");
    expect(back.formula).toBe("=SUM(A1, B1)");
  });
  it("warns on array constants instead of mangling them", () => {
    const r = translateFormula("=SUM({1,2;3,4})", "excel", "libre");
    expect(r.warnings.join(" ")).toContain("array constant");
  });
});

describe("chat formatters", () => {
  const input = "# Standup\n**Done:** shipped the thing\n*Next:* review\nSee [the doc](https://example.com/doc) and `code`\n- item one\n- item two\n~~old plan~~";
  it("produces Slack mrkdwn", () => {
    const { slack } = formatForChat(input);
    expect(slack).toContain("*Done:* shipped the thing");
    expect(slack).toContain("_Next:_ review");
    expect(slack).toContain("<https://example.com/doc|the doc>");
    expect(slack).toContain("• item one");
    expect(slack).toContain("~old plan~");
    expect(slack).toContain("`code`");
  });
  it("produces Discord and Teams markdown", () => {
    const { discord, teams } = formatForChat(input);
    expect(discord).toContain("**Done:** shipped the thing");
    expect(discord).toContain("[the doc](https://example.com/doc)");
    expect(discord).toContain("~~old plan~~");
    expect(teams).toContain("**Done:**");
    expect(teams).toContain("[the doc](https://example.com/doc)");
  });
  it("never reformats inside code blocks", () => {
    const { slack } = formatForChat("```\n**not bold** [x](https://e.com)\n```");
    expect(slack).toContain("**not bold** [x](https://e.com)");
  });
});

describe("notion builder", () => {
  it("builds each pattern with the given property names", () => {
    const days = NOTION_PATTERNS.find((p) => p.id === "days-between")!;
    expect(days.build({ start: "Start", end: "Due" }).formula).toBe('dateBetween(prop("Due"), prop("Start"), "days")');
    const overdue = NOTION_PATTERNS.find((p) => p.id === "overdue-flag")!;
    expect(overdue.build({ date: "Due", done: "Done" }).formula).toContain('if(not prop("Done")');
    const progress = NOTION_PATTERNS.find((p) => p.id === "progress-percent")!;
    expect(progress.build({ done: "Done", total: "Total" }).explanation.join(" ")).toContain("divide-by-zero");
  });
  it("refuses blank property names", () => {
    const days = NOTION_PATTERNS.find((p) => p.id === "days-between")!;
    expect(() => days.build({ start: "", end: "Due" })).toThrow(/exact names/);
  });
});

describe("bank CSV shaper", () => {
  it("parses dates and amounts including bank quirks", () => {
    expect(parseDateFlexible("12/05/2026")).toBe("2026-12-05");
    expect(parseDateFlexible("2026-1-5")).toBe("2026-01-05");
    expect(parseDateFlexible("not a date")).toBeNull();
    expect(cleanAmount("(1,234.56)")).toBe(-1234.56);
    expect(cleanAmount("$42.00")).toBe(42);
    expect(cleanAmount("")).toBeNull();
  });
  it("shapes rows and emits QuickBooks and Xero layouts", () => {
    const headers = ["Date", "Memo", "Amount"];
    const rows = [["12/01/2026", "COFFEE  SHOP #12", "-4.50"], ["12/02/2026", "PAYROLL", "2000"]];
    const shaped = shapeBankRows(headers, rows, { dateColumn: "Date", descriptionColumn: "Memo", amountColumn: "Amount", debitColumn: "", creditColumn: "", target: "quickbooks", flipSigns: false });
    expect(shaped[0]).toEqual({ date: "2026-12-01", description: "COFFEE SHOP #12", amount: -4.5 });
    expect(shapedToCsv(shaped, "quickbooks")).toContain("12/01/2026,COFFEE SHOP #12,-4.50");
    expect(shapedToCsv(shaped, "xero")).toContain("2026-12-01,-4.50,,COFFEE SHOP #12");
  });
  it("handles debit/credit column pairs and sign flips, and names bad rows", () => {
    const headers = ["Date", "Desc", "Debit", "Credit"];
    const rows = [["2026-12-01", "RENT", "1500.00", ""], ["2026-12-03", "REFUND", "", "25.00"]];
    const shaped = shapeBankRows(headers, rows, { dateColumn: "Date", descriptionColumn: "Desc", amountColumn: "", debitColumn: "Debit", creditColumn: "Credit", target: "xero", flipSigns: false });
    expect(shaped.map((r) => r.amount)).toEqual([-1500, 25]);
    expect(() => shapeBankRows(headers, [["bogus", "X", "1", ""]], { dateColumn: "Date", descriptionColumn: "Desc", amountColumn: "", debitColumn: "Debit", creditColumn: "Credit", target: "xero", flipSigns: false })).toThrow(/Row 2/);
  });
});

describe("calendar studio", () => {
  it("builds, folds, parses, and merges ICS", () => {
    const ics = buildIcs([{ summary: "Dentist, check-up; bring card", start: "2026-12-22T09:00", end: "2026-12-22T10:00", location: "Clinic", description: "", allDay: false }]);
    expect(ics).toContain("SUMMARY:Dentist\\, check-up\\; bring card");
    expect(ics).toContain("DTSTART:20261222T090000");
    const parsed = parseIcs(ics);
    expect(parsed[0].summary).toBe("Dentist, check-up; bring card");
    const merged = mergeIcs([ics, ics]);
    expect(merged.eventCount).toBe(1);
    expect(merged.duplicatesRemoved).toBe(1);
    expect(foldIcsLine("X".repeat(80))).toContain("\r\n ");
  });
  it("renders an agenda and refuses empty merges and bad events", () => {
    const ics = buildIcs([{ summary: "Holiday", start: "2026-12-25", end: "2026-12-26", location: "", description: "", allDay: true }]);
    expect(icsToAgenda(ics)).toContain("2026-12-25 (all day) → 2026-12-26 (all day) — Holiday");
    expect(() => mergeIcs(["not a calendar"])).toThrow(/No events/);
    expect(() => buildIcs([{ summary: "Backwards", start: "2026-12-22T10:00", end: "2026-12-22T09:00", location: "", description: "", allDay: false }])).toThrow(/end isn't after/);
  });
});

describe("vCard studio", () => {
  it("builds, parses, and dedupes contacts", () => {
    const card = buildVCard({ name: "Sam Rivera", org: "Acme", title: "Manager", email: "sam@example.com", phone: "555-0100", mobile: "", address: "1 Main St", note: "" });
    expect(card).toContain("FN:Sam Rivera");
    const parsed = parseVCards(card);
    expect(parsed[0].email).toBe("sam@example.com");
    const merged = mergeVCards([card, card]);
    expect(merged.count).toBe(1);
    expect(merged.duplicatesRemoved).toBe(1);
    expect(() => buildVCard({ name: " ", org: "", title: "", email: "", phone: "", mobile: "", address: "", note: "" })).toThrow(/at least a name/);
  });
});
