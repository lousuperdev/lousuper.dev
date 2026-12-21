import { describe, it, expect } from "vitest";
import { urlEncode, urlEncodeComponent } from "@/lib/tools/text";
import { formatSql } from "@/lib/tools/sql";
import { jsonToTypeScript } from "@/lib/tools/json";
import { mortgagePayment, formatMoney } from "@/lib/tools/everyday";
import { generatePassword } from "@/lib/tools/generators";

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
});
