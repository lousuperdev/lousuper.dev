import { describe, it, expect } from "vitest";
import {
  CHEAT_SHEETS,
  formatVerified,
  getCheatSheet,
  searchShortcuts,
  sheetShortcutCount,
} from "@/lib/cheatsheets";

// The living-document contract: a cheat sheet is only trustworthy if it says
// which version it covers, when it was last verified, and where the facts
// came from. These tests make that contract structural — a sheet missing its
// stamps, or padded with unverifiable rows, fails the build.

const EXPECTED_SLUGS = [
  "excel",
  "google-sheets",
  "microsoft-word",
  "vs-code",
  "windows-11",
  "macos",
  "google-chrome",
  "gmail",
  "slack",
  "photoshop",
];

const OFFICIAL_HOSTS = [
  "support.microsoft.com",
  "support.google.com",
  "support.apple.com",
  "code.visualstudio.com",
  "slack.com",
  "helpx.adobe.com",
];

describe("cheat sheets — the shelf", () => {
  it("ships exactly the ten launch sheets", () => {
    expect(CHEAT_SHEETS.map((s) => s.slug).sort()).toEqual([...EXPECTED_SLUGS].sort());
  });

  it("sheet slugs are unique and lookup works", () => {
    expect(new Set(CHEAT_SHEETS.map((s) => s.slug)).size).toBe(CHEAT_SHEETS.length);
    for (const slug of EXPECTED_SLUGS) expect(getCheatSheet(slug)?.slug).toBe(slug);
    expect(getCheatSheet("not-a-sheet")).toBeUndefined();
  });
});

describe("cheat sheets — every sheet carries its stamps", () => {
  for (const sheet of CHEAT_SHEETS) {
    describe(sheet.slug, () => {
      it("names the software, the vendor, and the version covered", () => {
        expect(sheet.name.length).toBeGreaterThan(1);
        expect(sheet.vendor.length).toBeGreaterThan(1);
        expect(sheet.version.length).toBeGreaterThan(3);
        expect(sheet.blurb.length).toBeGreaterThan(20);
      });

      it("has a real, not-in-the-future verified date", () => {
        expect(sheet.verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        const parsed = new Date(`${sheet.verified}T12:00:00Z`);
        expect(Number.isNaN(parsed.getTime())).toBe(false);
        const today = new Date().toISOString().slice(0, 10);
        expect(sheet.verified <= today).toBe(true);
        expect(sheet.verified >= "2026-01-01").toBe(true);
      });

      it("cites the vendor's official documentation as its source", () => {
        const url = new URL(sheet.source);
        expect(url.protocol).toBe("https:");
        expect(OFFICIAL_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))).toBe(true);
      });

      it("carries at least 15 verified shortcuts in named categories", () => {
        expect(sheetShortcutCount(sheet)).toBeGreaterThanOrEqual(15);
        const ids = sheet.categories.map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const category of sheet.categories) {
          expect(category.label.length).toBeGreaterThan(1);
          expect(category.shortcuts.length).toBeGreaterThanOrEqual(2);
        }
      });

      it("every shortcut does something and works somewhere", () => {
        for (const category of sheet.categories) {
          for (const sc of category.shortcuts) {
            expect(sc.do.trim().length).toBeGreaterThan(8);
            expect(sc.win !== null || sc.mac !== null).toBe(true);
            // Keys are stored as plain-text names — never glyph symbols,
            // so they print, search, and screen-read identically.
            for (const combo of [sc.win, sc.mac]) {
              if (combo === null) continue;
              expect(combo).not.toMatch(/[⌘⌥⇧⌃⏎]/);
              expect(combo.trim()).toBe(combo);
              expect(combo.length).toBeGreaterThan(0);
            }
          }
        }
      });
    });
  }
});

describe("shortcut finder", () => {
  it("finds a screenshot shortcut by the job's name", () => {
    const hits = searchShortcuts("screenshot");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => h.sheetSlug === "macos" || h.sheetSlug === "windows-11")).toBe(true);
  });

  it("finds Gmail's archive key by the action", () => {
    const hits = searchShortcuts("archive");
    expect(hits.some((h) => h.sheetSlug === "gmail")).toBe(true);
  });

  it("matches on key names too", () => {
    const hits = searchShortcuts("ctrl shift");
    expect(hits.length).toBeGreaterThan(0);
  });

  it("returns nothing for empty or one-letter queries", () => {
    expect(searchShortcuts("")).toEqual([]);
    expect(searchShortcuts("a")).toEqual([]);
  });
});

describe("formatVerified", () => {
  it("renders an ISO stamp as a human date", () => {
    expect(formatVerified("2026-12-20")).toBe("December 20, 2026");
    expect(formatVerified("2027-01-05")).toBe("January 5, 2027");
  });
});
