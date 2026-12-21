import { describe, expect, it } from "vitest";
import {
  cleanDataset,
  histogramBins,
  normalCdf,
  normalQuantile,
  olsRegression,
  profileDataset,
  sampleSizeMeans,
  sampleSizeProportions,
  theilSen,
  twoProportionTest,
} from "@/lib/tools/datascience";

describe("normalCdf / normalQuantile", () => {
  it("matches known CDF values", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975002, 5);
    expect(normalCdf(-1)).toBeCloseTo(0.158655, 5);
  });
  it("matches known quantiles and round-trips", () => {
    expect(normalQuantile(0.975)).toBeCloseTo(1.959964, 4);
    expect(normalQuantile(0.8)).toBeCloseTo(0.841621, 4);
    expect(normalCdf(normalQuantile(0.9))).toBeCloseTo(0.9, 4);
  });
  it("rejects out-of-range probabilities", () => {
    expect(() => normalQuantile(0)).toThrow();
    expect(() => normalQuantile(1)).toThrow();
  });
});

describe("twoProportionTest", () => {
  it("matches the worked example (120/1000 vs 150/1000)", () => {
    const r = twoProportionTest(120, 1000, 150, 1000);
    expect(r.rateA).toBeCloseTo(0.12, 9);
    expect(r.rateB).toBeCloseTo(0.15, 9);
    expect(r.diff).toBeCloseTo(0.03, 9);
    expect(r.relativeLift).toBeCloseTo(0.25, 9);
    expect(r.z).toBeCloseTo(1.9631, 3);
    expect(r.pValue).toBeCloseTo(0.0496, 3);
    expect(r.chiSquare).toBeCloseTo(r.z * r.z, 9);
    expect(r.chiSquare).toBeCloseTo(3.8538, 3);
    expect(r.significant).toBe(true);
    // 95% CI for the diff (unpooled) should just clear zero here.
    expect(r.ciLow).toBeGreaterThan(-0.001);
    expect(r.ciHigh).toBeCloseTo(0.06, 2);
  });
  it("signals invalid input", () => {
    expect(() => twoProportionTest(0, 0, 5, 100)).toThrow();
    expect(() => twoProportionTest(5, 100, 0, 0)).toThrow();
    expect(() => twoProportionTest(150, 100, 5, 100)).toThrow();
    expect(() => twoProportionTest(5, 100, 150, 100)).toThrow();
  });
});

describe("sample size", () => {
  it("proportions: 10% -> 12% needs ~3838 per group", () => {
    const r = sampleSizeProportions(0.1, 0.12);
    expect(Math.abs(r.perGroup - 3838)).toBeLessThanOrEqual(3);
    expect(r.total).toBe(r.perGroup * 2);
  });
  it("means: d = 0.5 needs exactly 63 per group", () => {
    expect(sampleSizeMeans(0.5).perGroup).toBe(63);
    expect(sampleSizeMeans(0.5).total).toBe(126);
  });
  it("rejects a zero detectable difference / zero effect", () => {
    expect(() => sampleSizeProportions(0.1, 0.1)).toThrow();
    expect(() => sampleSizeMeans(0)).toThrow();
  });
});

const CLASSIC = [1, 2, 3, 4, 5].map((x, i) => ({ x, y: [2, 4, 5, 4, 5][i] }));

describe("regression", () => {
  it("OLS matches the classic textbook example exactly", () => {
    const r = olsRegression(CLASSIC);
    expect(r.slope).toBeCloseTo(0.6, 9);
    expect(r.intercept).toBeCloseTo(2.2, 9);
    expect(r.rSquared).toBeCloseTo(0.6, 9);
    expect(r.n).toBe(5);
    expect(r.predict(6)).toBeCloseTo(5.8, 9);
    expect(r.residuals).toHaveLength(5);
    expect(r.residuals.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 9);
  });
  it("Theil–Sen matches the hand-computed robust fit", () => {
    const r = theilSen(CLASSIC);
    expect(r.slope).toBeCloseTo(0.70833, 3);
    expect(r.intercept).toBeCloseTo(1.45833, 3);
  });
  it("rejects degenerate input", () => {
    expect(() => olsRegression([{ x: 1, y: 2 }])).toThrow();
    expect(() => olsRegression([{ x: 2, y: 1 }, { x: 2, y: 3 }])).toThrow();
    expect(() => theilSen([{ x: 2, y: 1 }, { x: 2, y: 3 }])).toThrow();
  });
});

describe("profileDataset", () => {
  const headers = ["name", "age", "city"];
  const rows = [
    ["Ada", "10", "London"],
    ["Grace", "20", "Paris"],
    ["Ada", "10", "London"], // exact duplicate of row 1
    ["Alan", "", "London"], // null age
    ["Edsger", "40", ""], // null city
  ];
  it("profiles a hand-computable dataset exactly", () => {
    const p = profileDataset(headers, rows);
    expect(p.rowCount).toBe(5);
    expect(p.columnCount).toBe(3);
    expect(p.duplicateRowCount).toBe(1);

    const age = p.columns[1];
    expect(age.kind).toBe("number");
    expect(age.count).toBe(5);
    expect(age.nullCount).toBe(1);
    expect(age.nullPct).toBeCloseTo(20, 9);
    expect(age.uniqueCount).toBe(3); // 10, 20, 40
    // numeric values: 10, 20, 10, 40 -> sorted 10,10,20,40
    expect(age.min).toBe(10);
    expect(age.max).toBe(40);
    expect(age.mean).toBeCloseTo(20, 9);
    expect(age.median).toBeCloseTo(15, 9);
    expect(age.q1).toBeCloseTo(10, 9);
    expect(age.q3).toBeCloseTo(30, 9);
    expect(age.stdDev).toBeCloseTo(Math.sqrt(200), 9); // sample sd

    const name = p.columns[0];
    expect(name.kind).toBe("text");
    expect(name.nullCount).toBe(0);
    expect(name.uniqueCount).toBe(4);
    expect(name.topValues?.[0]).toEqual({ value: "Ada", count: 2 });

    const city = p.columns[2];
    expect(city.kind).toBe("text");
    expect(city.nullCount).toBe(1);
    expect(city.topValues?.[0]).toEqual({ value: "London", count: 3 });

    expect(p.issues.some((i) => i.includes("duplicate"))).toBe(true);
    expect(p.issues.some((i) => i.includes("'age' is 20% empty"))).toBe(true);
  });
  it("treats null tokens as nulls and handles empty input", () => {
    const p = profileDataset(["a"], [["null"], ["NA"], ["n/a"], ["5"]]);
    expect(p.columns[0].nullCount).toBe(3);
    expect(p.columns[0].kind).toBe("number");
    const empty = profileDataset(["a", "b"], []);
    expect(empty.rowCount).toBe(0);
    expect(empty.columns[0].kind).toBe("empty");
    expect(empty.duplicateRowCount).toBe(0);
  });
  it("builds histogram bins that sum to the value count", () => {
    const bins = histogramBins([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    expect(bins).toHaveLength(5);
    expect(bins.reduce((a, b) => a + b.count, 0)).toBe(10);
    expect(histogramBins([], 5)).toEqual([]);
  });
});

describe("cleanDataset", () => {
  it("dedupes, trims and fills with an exact report", () => {
    const headers = ["name", "age", "city"];
    const rows = [
      ["  Ada  ", "10", "London"],
      ["Grace", "", "Paris"],
      ["Ada", "10", "London"], // duplicate after trimming
      ["Alan", "30", ""],
    ];
    const out = cleanDataset(headers, rows, {
      trimWhitespace: true,
      dedupeRows: true,
      fillNulls: { strategy: "value", value: "Unknown" },
    });
    expect(out.rows).toEqual([
      ["Ada", "10", "London"],
      ["Grace", "Unknown", "Paris"],
      ["Alan", "30", "Unknown"],
    ]);
    expect(out.report.some((r) => r.includes("Trimmed whitespace in 1 cell"))).toBe(true);
    expect(out.report.some((r) => r.includes("Filled 2 empty cells"))).toBe(true);
    expect(out.report.some((r) => r.includes("Removed 1 exact duplicate row"))).toBe(true);
  });
  it("fills numeric nulls with the column median and transforms case", () => {
    const out = cleanDataset(
      ["name", "score"],
      [["ada", "10"], ["grace", ""], ["alan", "30"]],
      { fillNulls: { strategy: "median" }, caseTransform: { column: "name", mode: "title" } },
    );
    expect(out.rows).toEqual([
      ["Ada", "10"],
      ["Grace", "20"],
      ["Alan", "30"],
    ]);
  });
  it("drops empty rows and columns and replaces text", () => {
    const out = cleanDataset(
      ["a", "blank", "b"],
      [["x", "", "cat"], ["", "", ""], ["y", "", "cat"]],
      { dropEmptyRows: true, dropEmptyColumns: true, replace: [{ find: "cat", replace: "dog" }] },
    );
    expect(out.headers).toEqual(["a", "b"]);
    expect(out.rows).toEqual([
      ["x", "dog"],
      ["y", "dog"],
    ]);
  });
});
