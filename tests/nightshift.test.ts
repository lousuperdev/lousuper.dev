import { describe, it, expect } from "vitest";
import {
  formatNumber,
  percentOf,
  whatPercent,
  percentChange,
  discountPrice,
  convertUnits,
  UNIT_CATEGORIES,
  splitWords,
  convertCases,
  slugify,
  yamlToJson,
  jsonToYaml,
  cleanDomain,
  parseDohResponse,
  parseMoney,
  formatMoney,
  splitShares,
  computeBalances,
  settleUp,
  cleanPeople,
  type SplitExpense,
} from "@/lib/tools/nightshift";

describe("nightshift: percentages", () => {
  it("computes the three core questions", () => {
    expect(percentOf("20", "150")).toEqual({ ok: true, value: 30 });
    expect(whatPercent("30", "150")).toEqual({ ok: true, value: 20 });
    const change = percentChange("80", "100");
    expect(change.ok && change.value).toBe(25);
    expect(change.ok && change.direction).toBe("increase");
    const down = percentChange("100", "80");
    expect(down.ok && down.value).toBe(-20);
    expect(down.ok && down.direction).toBe("decrease");
  });
  it("discounts a price", () => {
    const d = discountPrice("200", "25");
    expect(d.ok && d.finalPrice).toBe(150);
    expect(d.ok && d.saved).toBe(50);
  });
  it("refuses division by zero with a plain-English error, never Infinity", () => {
    const r = whatPercent("5", "0");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/zero/);
    const c = percentChange("0", "5");
    expect(c.ok).toBe(false);
  });
  it("refuses blanks, letters, and impossible discounts", () => {
    expect(percentOf("", "10").ok).toBe(false);
    expect(percentOf("abc", "10").ok).toBe(false);
    expect(discountPrice("50", "150").ok).toBe(false);
    expect(discountPrice("-5", "10").ok).toBe(false);
  });
});

describe("nightshift: units", () => {
  it("converts with exact factors", () => {
    const mi = convertUnits("length", "1", "mi", "km");
    expect(mi.ok && mi.value).toBeCloseTo(1.609344, 9);
    const lb = convertUnits("mass", "1", "lb", "g");
    expect(lb.ok && lb.value).toBeCloseTo(453.59237, 6);
    const gib = convertUnits("data", "1", "gib", "mib");
    expect(gib.ok && gib.value).toBe(1024);
  });
  it("handles temperature as an affine scale, both directions", () => {
    expect(convertUnits("temperature", "32", "f", "c")).toEqual({ ok: true, value: 0 });
    expect(convertUnits("temperature", "100", "c", "f")).toEqual({ ok: true, value: 212 });
    expect(convertUnits("temperature", "0", "c", "k")).toEqual({ ok: true, value: 273.15 });
  });
  it("rejects temperatures below absolute zero instead of converting them", () => {
    const r = convertUnits("temperature", "-500", "c", "f");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/absolute zero/);
    expect(convertUnits("temperature", "-1", "k", "c").ok).toBe(false);
  });
  it("rejects non-numbers and unknown units", () => {
    expect(convertUnits("length", "soon", "m", "km").ok).toBe(false);
    expect(convertUnits("length", "", "m", "km").ok).toBe(false);
    expect(convertUnits("length", "5", "m", "parsecs").ok).toBe(false);
    expect(UNIT_CATEGORIES.length).toBeGreaterThanOrEqual(8);
  });
  it("formats numbers without float noise", () => {
    expect(formatNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatNumber(1 / 3)).toBe("0.3333333333");
    expect(formatNumber(Infinity)).toBe("—");
  });
});

describe("nightshift: cases", () => {
  it("splits words on spaces, underscores, hyphens, and camel humps", () => {
    expect(splitWords("helloWorld again_now-then")).toEqual(["hello", "World", "again", "now", "then"]);
    expect(splitWords("XMLHttpRequest")).toEqual(["XML", "Http", "Request"]);
    expect(splitWords("   ")).toEqual([]);
  });
  it("produces every case from one input", () => {
    const rows = Object.fromEntries(convertCases("hello brave new world").map((r) => [r.id, r.value]));
    expect(rows.upper).toBe("HELLO BRAVE NEW WORLD");
    expect(rows.lower).toBe("hello brave new world");
    expect(rows.title).toBe("Hello Brave New World");
    expect(rows.sentence).toBe("Hello brave new world");
    expect(rows.camel).toBe("helloBraveNewWorld");
    expect(rows.pascal).toBe("HelloBraveNewWorld");
    expect(rows.snake).toBe("hello_brave_new_world");
    expect(rows.kebab).toBe("hello-brave-new-world");
    expect(rows.constant).toBe("HELLO_BRAVE_NEW_WORLD");
    expect(rows.slug).toBe("hello-brave-new-world");
  });
  it("slugifies accents and punctuation away", () => {
    expect(slugify("Crème brûlée, à la carte!")).toBe("creme-brulee-a-la-carte");
    expect(slugify("---")).toBe("");
  });
  it("survives empty input without inventing output", () => {
    for (const row of convertCases("")) expect(row.value).toBe("");
  });
});

describe("nightshift: yaml <-> json", () => {
  it("round-trips a document both ways", () => {
    const json = yamlToJson("name: lou\ntools:\n  - hammer\n  - saw\n", 2);
    expect(json.ok).toBe(true);
    expect(json.ok && JSON.parse(json.output)).toEqual({ name: "lou", tools: ["hammer", "saw"] });
    const yaml = jsonToYaml('{"name":"lou","count":3}');
    expect(yaml.ok).toBe(true);
    expect(yaml.ok && yaml.output).toContain("name: lou");
    expect(yaml.ok && yaml.output).toContain("count: 3");
  });
  it("reports malformed YAML with a line number, not a stack trace", () => {
    const r = yamlToJson("a: [1, 2\nb: }broken", 2);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/Line \d+/);
  });
  it("reports invalid JSON in plain English", () => {
    const r = jsonToYaml("{not json]");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/isn't valid JSON/);
  });
  it("handles empty and comment-only input honestly", () => {
    expect(yamlToJson("   ", 2).ok).toBe(false);
    expect(yamlToJson("# just a comment\n", 2).ok).toBe(false);
    expect(jsonToYaml("").ok).toBe(false);
  });
  it("caps oversized input", () => {
    expect(yamlToJson("a: ".padEnd(1_000_001, "x"), 2).ok).toBe(false);
    expect(jsonToYaml(" ".padEnd(1_000_001, " ")).ok).toBe(false);
  });
});

describe("nightshift: dns", () => {
  it("cleans pasted URLs down to a domain and rejects non-domains", () => {
    expect(cleanDomain("https://Example.COM/path")).toEqual({ ok: true, domain: "example.com" });
    expect(cleanDomain("example.com.")).toEqual({ ok: true, domain: "example.com" });
    expect(cleanDomain("not a domain").ok).toBe(false);
    expect(cleanDomain("me@example.com").ok).toBe(false);
    expect(cleanDomain("localhost").ok).toBe(false);
    expect(cleanDomain("").ok).toBe(false);
  });
  it("shapes a records answer into rows", () => {
    const r = parseDohResponse(
      { Status: 0, Answer: [{ name: "example.com.", type: 1, TTL: 300, data: "93.184.216.34" }] },
      "A",
    );
    expect(r.kind).toBe("records");
    expect(r.rows).toEqual([{ name: "example.com", type: "A", ttl: 300, data: "93.184.216.34" }]);
  });
  it("distinguishes NXDOMAIN, no-records, and service errors", () => {
    expect(parseDohResponse({ Status: 3 }, "A").kind).toBe("nxdomain");
    const none = parseDohResponse({ Status: 0 }, "MX");
    expect(none.kind).toBe("none");
    expect(none.message).toMatch(/no MX records/);
    expect(parseDohResponse({ Status: 2 }, "A").kind).toBe("error");
    expect(parseDohResponse(null, "A").kind).toBe("error");
    expect(parseDohResponse({ garbage: true }, "A").kind).toBe("error");
  });
});

describe("nightshift: expense splitter", () => {
  it("parses money exactly, in cents, from strings", () => {
    expect(parseMoney("0.10")).toEqual({ ok: true, cents: 10 });
    expect(parseMoney("$1,234.56")).toEqual({ ok: true, cents: 123456 });
    expect(parseMoney("42")).toEqual({ ok: true, cents: 4200 });
    expect(parseMoney("42.5")).toEqual({ ok: true, cents: 4250 });
  });
  it("refuses bad money with reasons", () => {
    expect(parseMoney("").ok).toBe(false);
    expect(parseMoney("0").ok).toBe(false);
    expect(parseMoney("-5").ok).toBe(false);
    expect(parseMoney("1.005").ok).toBe(false);
    expect(parseMoney("abc").ok).toBe(false);
    expect(formatMoney(123456)).toBe("$1,234.56");
    expect(formatMoney(-250)).toBe("-$2.50");
  });
  it("splits cents exactly — shares always sum to the bill", () => {
    const shares = splitShares(1000, ["Ana", "Bo", "Cy"]);
    expect([...shares.values()].reduce((a, b) => a + b, 0)).toBe(1000);
    expect(shares.get("Ana")).toBe(334);
    expect(shares.get("Bo")).toBe(333);
    expect(splitShares(999, []).size).toBe(0);
  });
  it("settles a group to zero with at most n-1 transfers", () => {
    const people = ["Ana", "Bo", "Cy"];
    const expenses: SplitExpense[] = [
      { id: "1", label: "Dinner", amountCents: 9000, paidBy: "Ana", splitAmong: people },
      { id: "2", label: "Taxi", amountCents: 1001, paidBy: "Bo", splitAmong: ["Ana", "Bo"] },
    ];
    const balances = computeBalances(people, expenses);
    expect(balances.reduce((a, b) => a + b.balanceCents, 0)).toBe(0);
    const transfers = settleUp(balances);
    expect(transfers.length).toBeLessThanOrEqual(people.length - 1);
    // Apply the transfers: every balance must land on exactly zero.
    const net = new Map(balances.map((b) => [b.name, b.balanceCents]));
    for (const t of transfers) {
      net.set(t.from, (net.get(t.from) ?? 0) + t.cents);
      net.set(t.to, (net.get(t.to) ?? 0) - t.cents);
    }
    for (const v of net.values()) expect(v).toBe(0);
  });
  it("handles a subset split and an even group", () => {
    const people = ["Ana", "Bo"];
    const expenses: SplitExpense[] = [
      { id: "1", label: "Gift for Cy", amountCents: 5000, paidBy: "Ana", splitAmong: ["Ana", "Bo"] },
    ];
    const balances = computeBalances(people, expenses);
    expect(balances.find((b) => b.name === "Bo")?.balanceCents).toBe(-2500);
    expect(settleUp(balances)).toEqual([{ from: "Bo", to: "Ana", cents: 2500 }]);
    expect(settleUp(computeBalances(people, []))).toEqual([]);
  });
  it("dedupes people by case-insensitive name", () => {
    expect(cleanPeople([" Ana ", "ana", "", "Bo", "BO "])).toEqual(["Ana", "Bo"]);
  });
});
