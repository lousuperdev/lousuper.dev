import { describe, it, expect } from "vitest";
import {
  FANCY_STYLES,
  convertFancyText,
  generateMockData,
  generateNames,
  mockRowsToCsv,
  mockRowsToJson,
  mockRowsToSql,
  sanitizeKeyword,
  transformText,
  wordFrequencies,
} from "@/lib/tools/textgen";
import { generateLorem } from "@/lib/tools/text";

const mockOpts = {
  rows: 10,
  seed: 42,
  fields: ["id", "fullName", "email", "username", "integer"] as const,
  intMin: 5,
  intMax: 9,
  decMin: 0,
  decMax: 10,
};

describe("lorem starts-with toggle + clamping", () => {
  it("starts with the classic opening by default", () => {
    expect(generateLorem(2, "paragraphs", 7).startsWith("Lorem ipsum")).toBe(true);
    expect(generateLorem(5, "words", 1)).toBe("Lorem ipsum dolor sit amet");
  });
  it("omits the classic opening when the toggle is off", () => {
    const out = generateLorem(3, "paragraphs", 7, false);
    expect(out.startsWith("Lorem ipsum")).toBe(false);
    const words = generateLorem(5, "words", 12345, false).split(" ");
    expect(words).toHaveLength(5);
    expect(words[0]).not.toBe("Lorem");
  });
  it("clamps runaway and invalid amounts instead of returning nothing or everything", () => {
    expect(generateLorem(99999, "words", 1).split(" ")).toHaveLength(1000);
    expect(generateLorem(0, "sentences", 1).length).toBeGreaterThan(0);
    expect(generateLorem(Number.NaN, "paragraphs", 1).length).toBeGreaterThan(0);
  });
});

describe("mock data generator", () => {
  it("is deterministic per seed and varies by seed", () => {
    const a = generateMockData({ ...mockOpts, fields: [...mockOpts.fields] });
    const b = generateMockData({ ...mockOpts, fields: [...mockOpts.fields] });
    const c = generateMockData({ ...mockOpts, fields: [...mockOpts.fields], seed: 43 });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    if (a.ok) expect(a.rows).toHaveLength(10);
  });
  it("keeps every value visibly synthetic and coherent", () => {
    const r = generateMockData({
      rows: 50, seed: 3,
      fields: ["fullName", "email", "username", "phone", "city", "state", "zipCode"],
      intMin: 1, intMax: 2, decMin: 0, decMax: 1,
    });
    if (!r.ok) throw new Error(r.error);
    for (const row of r.rows) {
      expect(String(row.email)).toMatch(/@example\.com$/);
      expect(String(row.phone)).toMatch(/^555-01\d{2}$/);
      expect(String(row.zipCode)).toMatch(/^\d{5}$/);
    }
    // Emails and usernames are unique per dataset.
    expect(new Set(r.rows.map((x) => x.email)).size).toBe(50);
    expect(new Set(r.rows.map((x) => x.username)).size).toBe(50);
  });
  it("respects integer ranges", () => {
    const r = generateMockData({ ...mockOpts, fields: [...mockOpts.fields], rows: 200 });
    if (!r.ok) throw new Error(r.error);
    for (const row of r.rows) {
      expect(row.integer as number).toBeGreaterThanOrEqual(5);
      expect(row.integer as number).toBeLessThanOrEqual(9);
    }
  });
  it("refuses bad input in plain English instead of guessing", () => {
    const base = { ...mockOpts, fields: [...mockOpts.fields] };
    expect(generateMockData({ ...base, rows: 0 }).ok).toBe(false);
    expect(generateMockData({ ...base, rows: 5001 }).ok).toBe(false);
    expect(generateMockData({ ...base, fields: [] }).ok).toBe(false);
    const backwards = generateMockData({ ...base, intMin: 10, intMax: 1 });
    expect(backwards.ok).toBe(false);
    if (!backwards.ok) expect(backwards.error).toContain("backwards");
  });
  it("exports JSON, CSV with escaping, and SQL with escaped quotes", () => {
    const rows = [{ id: 1, fullName: "Ada O'Brien, Jr.", email: "ada@example.com" }];
    const fields = ["id", "fullName", "email"] as const;
    expect(JSON.parse(mockRowsToJson(rows))).toEqual(rows);
    expect(mockRowsToCsv(rows, [...fields])).toContain('"Ada O\'Brien, Jr."');
    const sql = mockRowsToSql(rows, [...fields], "mock_people");
    expect(sql.ok).toBe(true);
    if (sql.ok) {
      expect(sql.output).toContain("INSERT INTO mock_people (id, fullName, email) VALUES");
      expect(sql.output).toContain("'Ada O''Brien, Jr.'");
    }
    const bad = mockRowsToSql(rows, [...fields], "drop; table");
    expect(bad.ok).toBe(false);
  });
});

describe("name generator", () => {
  it("sanitizes keywords to name-safe material", () => {
    expect(sanitizeKeyword("Pixel Fox! 2026")).toBe("pixelfox2026");
    expect(sanitizeKeyword("")).toBe("");
    expect(sanitizeKeyword("a".repeat(40))).toHaveLength(20);
  });
  it("generates unique batches in every mode, honoring count clamps", () => {
    for (const mode of ["gamertag", "username", "business", "project"] as const) {
      const names = generateNames({ mode, keyword: "", count: 12, seed: 5 });
      expect(names).toHaveLength(12);
      expect(new Set(names).size).toBe(12);
      for (const n of names) expect(n.trim().length).toBeGreaterThan(1);
    }
    expect(generateNames({ mode: "username", keyword: "", count: 999, seed: 1 })).toHaveLength(50);
    expect(generateNames({ mode: "username", keyword: "", count: 0, seed: 1 }).length).toBeGreaterThanOrEqual(1);
  });
  it("builds around a keyword and is deterministic per seed", () => {
    const a = generateNames({ mode: "business", keyword: "pixel", count: 12, seed: 9 });
    const b = generateNames({ mode: "business", keyword: "pixel", count: 12, seed: 9 });
    expect(a).toEqual(b);
    expect(a.some((n) => n.toLowerCase().includes("pixel"))).toBe(true);
    const tags = generateNames({ mode: "username", keyword: "lunar", count: 12, seed: 9 });
    expect(tags.every((n) => n === n.toLowerCase())).toBe(true);
  });
});

describe("fancy text", () => {
  it("maps letters through real Unicode mathematical alphanumerics", () => {
    expect(convertFancyText("Abc", "bold")).toBe("𝐀𝐛𝐜");
    expect(convertFancyText("Hi5", "monospace")).toBe("𝙷𝚒𝟻");
    expect(convertFancyText("abc", "circled")).toBe("ⓐⓑⓒ");
    expect(convertFancyText("Rz", "double-struck")).toBe("ℝ𝕫");
  });
  it("uses the historic exception letters instead of the missing math slots", () => {
    expect(convertFancyText("CHNPQRZ", "double-struck")).toBe("ℂℍℕℙℚℝℤ");
    expect(convertFancyText("H", "script")).toBe("ℋ");
    expect(convertFancyText("C", "fraktur")).toBe("ℭ");
  });
  it("is honest about what a style cannot carry", () => {
    // Italic has no digit forms: numbers stay plain rather than pretending.
    expect(convertFancyText("a1", "italic")).toBe("𝑎1");
    // Squared has no lowercase forms: lowercase is promoted, digits plain.
    expect(convertFancyText("a1", "squared")).toBe("🄰1");
    // Small caps has no X: x stays plain.
    expect(convertFancyText("x", "small-caps")).toBe("x");
    // Unmapped characters pass through untouched.
    expect(convertFancyText("a b!", "bold")).toBe("𝐚 𝐛!");
    for (const s of FANCY_STYLES) expect(typeof s.convert).toBe("function");
    expect(FANCY_STYLES.length).toBeGreaterThanOrEqual(12);
  });
});

describe("text transformer", () => {
  const opts = { repeatCount: 3, separator: "\n", caseInsensitive: false, trimLines: false };
  it("repeats with a separator and refuses output over the cap", () => {
    const r = transformText("ha", "repeat", opts);
    expect(r.ok && r.output).toBe("ha\nha\nha");
    const big = transformText("x".repeat(50_000), "repeat", { ...opts, repeatCount: 10 });
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.error).toContain("copies");
    expect(transformText("ha", "repeat", { ...opts, repeatCount: 0 }).ok).toBe(false);
  });
  it("reverses characters without tearing emoji apart, plus words and lines", () => {
    const r = transformText("ab👍🏽c", "reverse-chars", opts);
    expect(r.ok && r.output).toBe("c👍🏽ba");
    const w = transformText("one two three", "reverse-words", opts);
    expect(w.ok && w.output).toBe("three two one");
    const l = transformText("a\nb\nc", "reverse-lines", opts);
    expect(l.ok && l.output).toBe("c\nb\na");
  });
  it("dedupes lines keeping the first copy verbatim, with match options", () => {
    const plain = transformText("Apple\napple\nBanana\nApple", "dedupe-lines", opts);
    expect(plain.ok && plain.output).toBe("Apple\napple\nBanana");
    const ci = transformText("Apple\napple\nBanana", "dedupe-lines", { ...opts, caseInsensitive: true });
    expect(ci.ok && ci.output).toBe("Apple\nBanana");
    const trim = transformText(" x \nx", "dedupe-lines", { ...opts, trimLines: true });
    expect(trim.ok && trim.output).toBe(" x ");
  });
  it("sorts lines four ways and keeps non-numeric lines in numeric sort", () => {
    const az = transformText("pear\napple\nfig", "sort-az", opts);
    expect(az.ok && az.output).toBe("apple\nfig\npear");
    const len = transformText("bbbb\ncc\na", "sort-length", opts);
    expect(len.ok && len.output).toBe("a\ncc\nbbbb");
    const num = transformText("10 cats\n2 dogs\nno number", "sort-numeric", opts);
    expect(num.ok && num.output).toBe("2 dogs\n10 cats\nno number");
  });
  it("rejects empty and oversized input with an explanation", () => {
    expect(transformText("", "sort-az", opts).ok).toBe(false);
    expect(transformText("x".repeat(100_001), "sort-az", opts).ok).toBe(false);
  });
  it("counts word frequencies case-insensitively with shares", () => {
    const r = wordFrequencies("The cat, the hat. THE cat!", 10);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.total).toBe(6);
      expect(r.unique).toBe(3);
      expect(r.rows[0]).toEqual({ word: "the", count: 3, share: 0.5 });
      expect(r.rows.find((x) => x.word === "cat")?.count).toBe(2);
    }
    expect(wordFrequencies("   ", 10).ok).toBe(false);
    expect(wordFrequencies("!!!", 10).ok).toBe(false);
  });
});
