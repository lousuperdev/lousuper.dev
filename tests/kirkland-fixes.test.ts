import { describe, it, expect } from "vitest";
import { urlEncode, urlEncodeComponent } from "@/lib/tools/text";
import { formatSql } from "@/lib/tools/sql";
import { jsonToTypeScript } from "@/lib/tools/json";
import { mortgagePayment, formatMoney } from "@/lib/tools/everyday";
import { generatePassword } from "@/lib/tools/generators";
import { nextCronRuns, decodeJwt } from "@/lib/tools/web";
import { normalizeStatus } from "@/lib/tools/weather";
import { parseTradeCsv } from "@/lib/tools/crypto";

describe("Kirkland/robustness fixes", () => {
  it("URL encoder: full-URL mode keeps URL structure intact", () => {
    expect(urlEncode("https://example.com/search?q=hello world&lang=en")).toBe(
      "https://example.com/search?q=hello%20world&lang=en"
    );
    // The strict component mode still encodes everything structural.
    expect(urlEncodeComponent("a/b?c=d")).toBe("a%2Fb%3Fc%3Dd");
  });

  it("SQL formatter never rewrites string literals or comments", () => {
    const out = formatSql("select * from t where note='select from where' and x=1");
    expect(out).toContain("'select from where'");
    expect(out).not.toContain("'SELECT");
    const out2 = formatSql("select a from t -- remove from here\nwhere b=2");
    expect(out2).toContain("-- remove from here");
  });

  it("JSON→TS merges array items: unions, optionals, no dropped types", () => {
    const mixed = jsonToTypeScript('[1,"a",null,true]');
    expect(mixed.ok).toBe(true);
    expect(mixed.output).toContain("(number | string | null | boolean)[]");
    const empty = jsonToTypeScript("[]");
    expect(empty.output).toContain("unknown[]");
    expect(empty.output).not.toContain("interface");
    const objs = jsonToTypeScript('[{"a":1},{"a":"x","b":2}]');
    expect(objs.output).toContain("a: number | string;");
    expect(objs.output).toContain("b?: number;");
    const nested = jsonToTypeScript('{"a":null,"b":[null,1]}');
    expect(nested.output).toContain("b: (null | number)[];");
  });

  it("calculators never print infinity or NaN for degenerate terms", () => {
    const zero = mortgagePayment(100000, 5, 0);
    expect(Number.isFinite(zero.monthlyPayment)).toBe(true);
    expect(zero.monthlyPayment).toBe(0);
    const neg = mortgagePayment(-100000, 5, 30);
    expect(neg.monthlyPayment).toBe(0);
    expect(formatMoney(Infinity)).toBe("—");
    expect(formatMoney(NaN)).toBe("—");
    // The honest path still works.
    expect(mortgagePayment(350000, 0, 30).monthlyPayment).toBeCloseTo(972.22, 2);
  });

  it("password generator: guaranteed characters are not parked in fixed positions", () => {
    const firstChars = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const pw = generatePassword({ length: 16, lowercase: true, uppercase: true, digits: true, symbols: true, excludeAmbiguous: false });
      expect(pw.length).toBe(16);
      firstChars.add(pw.charAt(0));
      // Every selected set still appears at least once.
      expect(/[a-z]/.test(pw)).toBe(true);
      expect(/[A-Z]/.test(pw)).toBe(true);
      expect(/[0-9]/.test(pw)).toBe(true);
    }
    // With the old fixed-position guarantee, position 1 was ALWAYS a
    // lowercase letter. Sixty samples must show variety in character class.
    const classes = new Set([...firstChars].map((c) => (/[a-z]/.test(c) ? "l" : /[A-Z]/.test(c) ? "u" : /[0-9]/.test(c) ? "d" : "s")));
    expect(classes.size).toBeGreaterThan(1);
  });

  it("cron builder computes real next-run dates", () => {
    const from = new Date("2026-12-21T10:00:00"); // a Monday
    const weekdays = nextCronRuns("30 8 * * 1-5", from);
    expect(weekdays.length).toBe(5);
    expect(weekdays[0].getDay()).toBe(2); // Tue Dec 22 (Mon 08:30 already passed)
    expect(weekdays[0].getHours()).toBe(8);
    expect(weekdays[0].getMinutes()).toBe(30);
    const hourly = nextCronRuns("0 * * * *", from);
    expect(hourly[0].getHours()).toBe(11);
    expect(nextCronRuns("not a cron", from)).toEqual([]);
  });

  it("JWT decoder never leaks a raw browser exception", () => {
    expect(() => decodeJwt("a.b.c")).toThrow(/doesn't decode as a JWT/);
  });

  it("internet weather surfaces incident titles and affected components from the feed", () => {
    const s = normalizeStatus({
      status: { indicator: "minor", description: "Partially degraded" },
      incidents: [{ name: "API latency", status: "investigating" }, { name: "Old", status: "resolved" }],
      components: [{ name: "API", status: "degraded_performance" }, { name: "Web", status: "operational" }],
    });
    expect(s.activeIncidents).toBe(1);
    expect(s.incidentTitles).toEqual(["API latency"]);
    expect(s.affectedComponents).toEqual(["API"]);
  });

  it("tax-lot helper refuses silent inventions: unknown sides and negative buys", () => {
    const unknown = parseTradeCsv("date,asset,side,amount,price\n2024-01-01,BTC,hold,1,100");
    expect(unknown.trades.length).toBe(0);
    expect(unknown.errors.join(" ")).toMatch(/unrecognized side/);
    const negBuy = parseTradeCsv("date,asset,side,amount,price\n2024-01-01,BTC,buy,-1,100");
    expect(negBuy.trades.length).toBe(0);
    expect(negBuy.errors.join(" ")).toMatch(/negative amount on a buy/);
    const good = parseTradeCsv("date,asset,side,amount,price\n2024-01-01,BTC,buy,1,100\n2024-02-01,BTC,sell,1,150");
    expect(good.trades.length).toBe(2);
  });
});
