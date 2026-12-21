import { describe, it, expect } from "vitest";
import { searchTools } from "@/lib/registry";
import { STACKS } from "@/lib/stacks";
import { STACK_ALIASES, TOOL_ALIASES, aliasMatches } from "@/lib/aliases";

// Keyword intelligence: people type the words they know — generic terms
// and the names of the products they used before. Search must answer with
// OUR apps. Competitor names are match keywords only; they must never
// appear in any displayed name, codename, or description.

const slugsFor = (term: string) => searchTools(term).map((t) => t.slug);

describe("keyword-intelligent search", () => {
  it('"excel" and "spreadsheet" resolve to the spreadsheet apps', () => {
    expect(slugsFor("excel")).toContain("csv-explorer");
    expect(slugsFor("spreadsheet")).toContain("csv-explorer");
    expect(slugsFor("spreadsheet")).toContain("json-csv-converter");
  });

  it('"photoshop" resolves to our image editors', () => {
    const hits = slugsFor("photoshop");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits).toContain("image-format-converter");
  });

  it('"resume" resolves to the ATS resume checker', () => {
    expect(slugsFor("resume")).toContain("ats-resume-checker");
  });

  it('"invoice" resolves to the invoice tools', () => {
    expect(slugsFor("invoice")).toContain("invoice-generator");
  });

  it('"podcast" resolves to the audiogram maker', () => {
    expect(slugsFor("podcast")).toContain("audiogram-maker");
  });

  it('"zoom" resolves to the Party Line stack (via stack aliases)', () => {
    const partyLine = STACKS.find((s) => s.slug === "party-line");
    expect(partyLine).toBeDefined();
    expect(aliasMatches(STACK_ALIASES["party-line"], "zoom")).toBe(true);
    expect(aliasMatches(STACK_ALIASES["the-office"], "excel")).toBe(true);
  });

  it("every alias key names a real tool or stack", () => {
    const toolSlugs = new Set(searchTools("").map((t) => t.slug));
    for (const slug of Object.keys(TOOL_ALIASES)) expect(toolSlugs.has(slug), slug).toBe(true);
    const stackSlugs = new Set(STACKS.map((s) => s.slug));
    for (const slug of Object.keys(STACK_ALIASES)) expect(stackSlugs.has(slug), slug).toBe(true);
  });

  it("competitor names never appear as a product identity (name or codename)", () => {
    const banned = ["photoshop", "ilovepdf", "smallpdf", "chatgpt", "postman", "jwt.io", "crontab.guru", "monkeytype", "tinypng", "ezgif", "handbrake", "wetransfer", "linktree", "coinbase", "coingecko", "mxtoolbox", "downdetector", "grammarly", "lastpass", "spotify", "quickbooks"];
    for (const t of searchTools("")) {
      const identity = `${t.name} ${t.codename}`.toLowerCase();
      for (const b of banned) expect(identity.includes(b), `${t.slug} is named "${b}"`).toBe(false);
    }
  });
});
