import { describe, it, expect } from "vitest";
import {
  US_STATES,
  buildCommentPeriodsUrl,
  daysBetween,
  daysLeftLabel,
  summarizeAbstract,
  toCommentPeriods,
  type FrApiResponse,
} from "@/lib/tools/redtape";
import { COTTAGE_FOOD } from "@/lib/tools/cottagefood";
import { LICENSE_TRADES } from "@/lib/tools/licensing";

// A fixture shaped exactly like the live federalregister.gov API response
// (field names and null habits verified against the API in Dec 2026).
const FR_FIXTURE: FrApiResponse = {
  count: 5,
  results: [
    {
      document_number: "2026-11111",
      title: "Later Closing Rule",
      type: "Proposed Rule",
      abstract: "This document proposes a change to the widget standards. It includes extensive background and several alternatives for commenters to consider.",
      agencies: [{ name: "Widget Administration", raw_name: "Widget Administration" }],
      comments_close_on: "2027-01-20",
      comment_url: "http://www.regulations.gov/commenton/ABC-2026-0001-0001",
      html_url: "https://www.federalregister.gov/documents/2026/12/01/2026-11111/later-closing-rule",
      publication_date: "2026-12-01",
    },
    {
      document_number: "2026-22222",
      title: "Closing Soon Notice",
      type: "Notice",
      abstract: null,
      agencies: [{ name: "Bureau of Examples" }],
      comments_close_on: "2026-12-25",
      comment_url: null,
      html_url: "https://www.federalregister.gov/documents/2026/11/20/2026-22222/closing-soon-notice",
      publication_date: "2026-11-20",
    },
    {
      document_number: "2026-33333",
      title: "Already Closed Rule",
      type: "Rule",
      abstract: "This period ended yesterday.",
      agencies: [{ name: "Widget Administration" }],
      comments_close_on: "2026-12-20",
      comment_url: null,
      html_url: "https://www.federalregister.gov/documents/2026/10/01/2026-33333/already-closed",
      publication_date: "2026-10-01",
    },
    {
      document_number: "2026-44444",
      title: "No Comment Period At All",
      type: "Notice",
      abstract: "A routine notice with no comment period.",
      agencies: [{ name: "Bureau of Examples" }],
      comments_close_on: null,
      comment_url: null,
      html_url: "https://www.federalregister.gov/documents/2026/12/15/2026-44444/no-comment",
      publication_date: "2026-12-15",
    },
    {
      document_number: "2026-55555",
      title: "Closes Today Rule",
      type: "Proposed Rule",
      abstract: "Comments close today on this proposal to revise the example standards for small manufacturers.",
      agencies: [{ raw_name: "Example Agency" }],
      comments_close_on: "2026-12-21",
      comment_url: "http://www.regulations.gov/commenton/XYZ-2026-0002-0001",
      html_url: "https://www.federalregister.gov/documents/2026/11/01/2026-55555/closes-today",
      publication_date: "2026-11-01",
    },
  ],
};

describe("have your say — federal register shaping", () => {
  it("builds an API URL with the document types and fields the API accepts", () => {
    const url = new URL(buildCommentPeriodsUrl(new Date("2026-12-21T12:00:00Z")));
    expect(url.origin + url.pathname).toBe("https://www.federalregister.gov/api/v1/documents.json");
    expect(url.searchParams.getAll("conditions[type][]")).toEqual(["PRORULE", "RULE", "NOTICE"]);
    expect(url.searchParams.getAll("fields[]")).toContain("comments_close_on");
    expect(url.searchParams.getAll("fields[]")).toContain("comment_url");
    expect(url.searchParams.get("conditions[publication_date][gte]")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("keeps only open periods, closing soonest first", () => {
    const periods = toCommentPeriods(FR_FIXTURE, "2026-12-21");
    expect(periods.map((p) => p.documentNumber)).toEqual(["2026-55555", "2026-22222", "2026-11111"]);
  });

  it("computes days left and labels them", () => {
    const periods = toCommentPeriods(FR_FIXTURE, "2026-12-21");
    expect(periods[0].daysLeft).toBe(0);
    expect(periods[1].daysLeft).toBe(4);
    expect(periods[2].daysLeft).toBe(30);
    expect(daysLeftLabel(0)).toBe("Closes today");
    expect(daysLeftLabel(1)).toBe("1 day left");
    expect(daysLeftLabel(9)).toBe("9 days left");
    expect(daysBetween("2026-12-21", "2027-01-20")).toBe(30);
  });

  it("carries the regulations.gov comment link when the API provides one, null otherwise", () => {
    const periods = toCommentPeriods(FR_FIXTURE, "2026-12-21");
    expect(periods[0].commentUrl).toContain("regulations.gov/commenton/");
    expect(periods[1].commentUrl).toBeNull();
    expect(periods[1].documentUrl).toContain("federalregister.gov/documents/");
  });

  it("summarizes an abstract to its first sentence and falls back honestly", () => {
    const periods = toCommentPeriods(FR_FIXTURE, "2026-12-21");
    expect(periods[2].summary).toBe("This document proposes a change to the widget standards.");
    expect(periods[1].summary).toContain("No summary was published");
    expect(summarizeAbstract("")).toContain("No summary was published");
    const long = summarizeAbstract(`${"word ".repeat(80)}. More follows.`);
    expect(long.length).toBeLessThanOrEqual(241);
  });

  it("handles empty and malformed responses without throwing", () => {
    expect(toCommentPeriods(null, "2026-12-21")).toEqual([]);
    expect(toCommentPeriods({}, "2026-12-21")).toEqual([]);
    expect(toCommentPeriods({ results: [] }, "2026-12-21")).toEqual([]);
  });
});

describe("red tape data integrity", () => {
  it("covers exactly the 50 states", () => {
    expect(US_STATES).toHaveLength(50);
    expect(new Set(US_STATES.map((s) => s.abbr)).size).toBe(50);
  });

  it("cottage food data covers every state with a source and a verified stamp", () => {
    expect(COTTAGE_FOOD).toHaveLength(50);
    const abbrs = new Set(COTTAGE_FOOD.map((s) => s.abbr));
    for (const s of US_STATES) expect(abbrs.has(s.abbr), `missing cottage food entry for ${s.name}`).toBe(true);
    for (const entry of COTTAGE_FOOD) {
      expect(entry.sourceUrl, `${entry.abbr} source`).toMatch(/^https?:\/\//);
      expect(entry.sourceLabel, `${entry.abbr} source label`).toBeTruthy();
      expect(entry.verified, `${entry.abbr} verified stamp`).toBeTruthy();
      // A permit verdict with no note, or a note with no verdict, is a bug.
      expect((entry.permit === null) === (entry.permitNote === null), `${entry.abbr} permit pair`).toBe(true);
    }
  });

  it("licensing data covers nine trades × fifty states", () => {
    expect(LICENSE_TRADES).toHaveLength(9);
    for (const trade of LICENSE_TRADES) {
      expect(Object.keys(trade.byState), `${trade.name} state coverage`).toHaveLength(50);
      for (const s of US_STATES) {
        const cell = trade.byState[s.abbr];
        expect(cell, `${trade.name} missing ${s.abbr}`).toBeDefined();
        expect(cell.verified, `${trade.name}/${s.abbr} verified stamp`).toBeTruthy();
        if (cell.status !== "unknown") {
          // Every answered cell must give the user something actionable:
          // the issuing body's name, an official link, or an explanation.
          expect(
            Boolean(cell.body) || Boolean(cell.url) || Boolean(cell.note),
            `${trade.name}/${s.abbr} is an empty answer`
          ).toBe(true);
        }
        if (cell.url) expect(cell.url, `${trade.name}/${s.abbr} url shape`).toMatch(/^https?:\/\//);
      }
    }
  });
});
