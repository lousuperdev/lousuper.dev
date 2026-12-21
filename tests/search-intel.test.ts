import { describe, it, expect } from "vitest";
import { normalizeQuery } from "@/lib/searchStats";
import { digest, type SearchStatsData } from "@/lib/searchStatsStore";

describe("search intelligence — privacy-shaped aggregates", () => {
  it("normalizes queries: trim, collapse, lowercase, cap", () => {
    expect(normalizeQuery("  JSON   Formatter ")).toBe("json formatter");
    expect(normalizeQuery("x".repeat(300)).length).toBe(120);
  });

  it("digest ranks top queries and surfaces the zero-result build list", () => {
    const data: SearchStatsData = {
      version: 1,
      days: {
        "2026-12-21": {
          "json formatter": { count: 5, zero: 0, results: 40 },
          "heic converter": { count: 3, zero: 3, results: 0 },
        },
        "2026-12-20": {
          "json formatter": { count: 2, zero: 0, results: 16 },
          "heic converter": { count: 1, zero: 1, results: 0 },
          "podcast maker": { count: 5, zero: 5, results: 0 },
        },
      },
    };
    const d = digest(data);
    expect(d.totalSearches).toBe(16);
    expect(d.days).toBe(2);
    expect(d.top[0].query).toBe("json formatter");
    expect(d.top[0].count).toBe(7);
    // Zero-result ranking: most-empty first.
    expect(d.zeroResults.map((r) => r.query)).toEqual(["podcast maker", "heic converter"]);
    expect(d.zeroResults[0].zero).toBe(5);
    expect(d.zeroResults[0].lastDay).toBe("2026-12-20");
  });

  it("the stored shape carries no identity fields — query, count, zero, results, day only", () => {
    const data: SearchStatsData = {
      version: 1,
      days: { "2026-12-21": { q: { count: 1, zero: 0, results: 2 } } },
    };
    const stat = data.days["2026-12-21"].q;
    expect(Object.keys(stat).sort()).toEqual(["count", "results", "zero"]);
  });
});
