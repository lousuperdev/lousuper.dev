import { describe, it, expect } from "vitest";
import { formatJson, minifyJson, validateJson, jsonToCsv, csvToJson, parseCsv, jsonToTypeScript } from "@/lib/tools/json";
import { base64Encode, base64Decode, base64UrlEncode, base64UrlDecode, countText, generateLorem, diffLines } from "@/lib/tools/text";
import { generateUuids, generatePassword, hashText, identifyHash, analyzePassword } from "@/lib/tools/generators";
import { decodeJwt, explainCron, buildCron, parseSemver, compareSemver, bumpSemver, explainRange, hexToRgb, rgbToHex, rgbToHsl, hslToRgb, parseColorInput } from "@/lib/tools/web";
import { calculateSubnet, parseCidrNotation, cidrToMask, maskToCidr, ipToInt, intToIp } from "@/lib/tools/network";
import { formatSql } from "@/lib/tools/sql";
import { buildGitignore } from "@/lib/tools/gitignore";
import { analyzeEmailHeaders, extractIocs, iocCount, buildCsp, cspWarnings } from "@/lib/tools/security";
import { TOOLS, CATEGORIES } from "@/lib/registry";
import { TOOL_COMPONENTS } from "@/components/tools";

describe("json", () => {
  it("formats and minifies", () => {
    expect(formatJson('{"a":1}').output).toBe('{\n  "a": 1\n}');
    expect(minifyJson('{ "a" : 1 }').output).toBe('{"a":1}');
  });
  it("reports invalid JSON", () => {
    const r = formatJson("{oops");
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy();
    expect(validateJson("[]").valid).toBe(true);
    expect(validateJson("nope").valid).toBe(false);
  });
  it("converts JSON to CSV with union of keys", () => {
    const r = jsonToCsv('[{"a":1},{"a":2,"b":"x,y"}]');
    expect(r.ok).toBe(true);
    expect(r.output).toBe('a,b\n1,\n2,"x,y"');
  });
  it("parses CSV with quotes and converts back", () => {
    const rows = parseCsv('name,note\nAda,"said ""hi"", twice"');
    expect(rows).toEqual([["name", "note"], ["Ada", 'said "hi", twice']]);
    const j = csvToJson("a,b\n1,2");
    expect(JSON.parse(j.output)).toEqual([{ a: "1", b: "2" }]);
  });
  it("generates TypeScript interfaces", () => {
    const r = jsonToTypeScript('{"id":1,"name":"Ada","address":{"city":"GB"}}');
    expect(r.ok).toBe(true);
    expect(r.output).toContain("export interface Root");
    expect(r.output).toContain("id: number;");
    expect(r.output).toContain("address: RootAddress;");
    expect(r.output).toContain("export interface RootAddress");
  });
});

describe("text", () => {
  it("base64 round-trips Unicode", () => {
    const s = "héllo ✓ lousuper.dev";
    expect(base64Decode(base64Encode(s))).toBe(s);
    expect(base64UrlDecode(base64UrlEncode(s))).toBe(s);
    expect(base64UrlEncode("???")).not.toMatch(/[+/=]/);
  });
  it("counts text", () => {
    const stats = countText("One two three. Four five!\n\nNew paragraph here.");
    expect(stats.words).toBe(8);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
  });
  it("generates deterministic lorem", () => {
    const a = generateLorem(2, "paragraphs", 7);
    const b = generateLorem(2, "paragraphs", 7);
    expect(a).toBe(b);
    expect(a.startsWith("Lorem ipsum")).toBe(true);
    expect(generateLorem(5, "words", 1).split(" ")).toHaveLength(5);
  });
  it("diffs lines", () => {
    const d = diffLines("a\nb\nc", "a\nx\nc\nd");
    expect(d.filter((l) => l.type === "added").map((l) => l.text)).toEqual(["x", "d"]);
    expect(d.filter((l) => l.type === "removed").map((l) => l.text)).toEqual(["b"]);
  });
});

describe("generators", () => {
  it("generates valid UUID v4s", () => {
    const ids = generateUuids(20);
    const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    ids.forEach((id) => expect(id).toMatch(re));
    expect(new Set(ids).size).toBe(20);
  });
  it("generates passwords honoring options", () => {
    const pw = generatePassword({ length: 24, lowercase: true, uppercase: false, digits: true, symbols: false, excludeAmbiguous: false });
    expect(pw).toHaveLength(24);
    expect(pw).toMatch(/^[a-z0-9]+$/);
    expect(pw).toMatch(/[0-9]/);
    const noAmb = generatePassword({ length: 40, lowercase: true, uppercase: true, digits: true, symbols: false, excludeAmbiguous: true });
    expect(noAmb).not.toMatch(/[Il1O0]/);
  });
  it("hashes with SHA-256 (known vector)", async () => {
    expect(await hashText("abc", "SHA-256")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    expect(await hashText("", "SHA-512")).toHaveLength(128);
  });
  it("identifies hashes", () => {
    expect(identifyHash("5d41402abc4b2a76b9719d911017c592")[0].name).toContain("MD5");
    expect(identifyHash("$2b$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ0")[0].name).toBe("bcrypt");
    expect(identifyHash("$argon2id$v=19$m=65536$t=3$p=4$abc$def")[0].name).toBe("Argon2");
    expect(identifyHash("b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9")[0].name).toContain("SHA-256");
  });
  it("analyzes password strength", () => {
    expect(analyzePassword("password").score).toBeLessThanOrEqual(1);
    const strong = analyzePassword("correct-Horse-Battery-99!");
    expect(strong.score).toBeGreaterThanOrEqual(3);
    expect(strong.checks.find((c) => c.label.includes("16"))?.passed).toBe(true);
  });
});

describe("web tools", () => {
  it("decodes a JWT", () => {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ sub: "123", exp: 9999999999 })).toString("base64url");
    const d = decodeJwt(`${header}.${payload}.sig`);
    expect(d.payload.sub).toBe("123");
    expect(d.expired).toBe(false);
    expect(() => decodeJwt("not-a-jwt")).toThrow();
  });
  it("explains cron", () => {
    expect(buildCron({ minute: "0", hour: "9", dayOfMonth: "*", month: "*", dayOfWeek: "1-5" })).toBe("0 9 * * 1-5");
    const r = explainCron("0 9 * * 1-5");
    expect(r.ok).toBe(true);
    expect(r.description).toContain("09:00");
    expect(explainCron("99 * * * *").ok).toBe(false);
    expect(explainCron("* * *").ok).toBe(false);
  });
  it("handles semver", () => {
    expect(parseSemver("1.2.3-beta.1+build")?.prerelease).toEqual(["beta", "1"]);
    expect(parseSemver("1.2")).toBeNull();
    expect(compareSemver("1.2.3", "1.2.4")).toBe(-1);
    expect(compareSemver("1.2.3-alpha", "1.2.3")).toBe(-1);
    expect(compareSemver("2.0.0", "2.0.0")).toBe(0);
    expect(bumpSemver("1.2.3", "minor")).toBe("1.3.0");
    expect(explainRange("^1.2.3")).toContain("<2.0.0");
    expect(explainRange("~1.2.3")).toContain("<1.3.0");
  });
  it("converts colors", () => {
    expect(hexToRgb("#22d3ee")).toEqual({ r: 34, g: 211, b: 238 });
    expect(hexToRgb("#abc")).toEqual({ r: 170, g: 187, b: 204 });
    expect(rgbToHex({ r: 255, g: 0, b: 0 })).toBe("#ff0000");
    const hsl = rgbToHsl({ r: 255, g: 0, b: 0 });
    expect(hsl).toEqual({ h: 0, s: 100, l: 50 });
    expect(hslToRgb(0, 100, 50)).toEqual({ r: 255, g: 0, b: 0 });
    expect(parseColorInput("rgb(1, 2, 3)")).toEqual({ r: 1, g: 2, b: 3 });
    expect(parseColorInput("hsl(0, 100%, 50%)")).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb("nope")).toBeNull();
  });
});

describe("network", () => {
  it("converts ip and masks", () => {
    expect(intToIp(ipToInt("192.168.1.1")!)).toBe("192.168.1.1");
    expect(ipToInt("999.1.1.1")).toBeNull();
    expect(cidrToMask(24)).toBe("255.255.255.0");
    expect(maskToCidr("255.255.255.0")).toBe(24);
    expect(maskToCidr("255.0.255.0")).toBeNull();
  });
  it("calculates subnets", () => {
    const info = calculateSubnet("192.168.1.10", 24)!;
    expect(info.networkAddress).toBe("192.168.1.0");
    expect(info.broadcastAddress).toBe("192.168.1.255");
    expect(info.firstHost).toBe("192.168.1.1");
    expect(info.lastHost).toBe("192.168.1.254");
    expect(info.usableHosts).toBe(254);
    expect(info.isPrivate).toBe(true);
    const p2p = calculateSubnet("10.0.0.0", 31)!;
    expect(p2p.usableHosts).toBe(2);
    expect(parseCidrNotation("10.0.0.5/8")).toEqual({ ip: "10.0.0.5", cidr: 8 });
    expect(parseCidrNotation("10.0.0.5/33")).toBeNull();
  });
});

describe("sql + gitignore", () => {
  it("formats SQL with clause breaks and uppercase keywords", () => {
    const out = formatSql("select id from users where id = 1");
    expect(out).toContain("SELECT");
    expect(out).toContain("\nFROM");
    expect(out).toContain("\nWHERE");
  });
  it("builds gitignore from templates", () => {
    const out = buildGitignore(["node"]);
    expect(out).toContain("### Node.js ###");
    expect(out).toContain("node_modules/");
  });
});

describe("security lab", () => {
  it("parses email headers, hops, and auth results", () => {
    const raw = [
      "Return-Path: <bounces@sender.example>",
      "Received: from mail.sender.example (203.0.113.5) by mx.example.com with ESMTPS; Tue, 10 Dec 2026 09:14:00 -0600",
      "Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=sender.example; dkim=fail header.d=sender.example; dmarc=pass header.from=example.com",
      "From: Team <hello@example.com>",
      "Subject: Hi",
      "Message-ID: <1@sender.example>",
    ].join("\n");
    const a = analyzeEmailHeaders(raw);
    expect(a.hops).toHaveLength(1);
    expect(a.hops[0].by).toBe("mx.example.com");
    expect(a.authResults.map((r) => r.mechanism)).toEqual(["SPF", "DKIM", "DMARC"]);
    expect(a.warnings.some((w) => w.includes("DKIM"))).toBe(true);
    expect(a.warnings.some((w) => w.includes("Return-Path"))).toBe(true);
  });
  it("extracts and refangs IOCs", () => {
    const text = "Hit hxxps://bad[.]example/payload from 203.0.113.55, md5 44d88612fea8a8f36de82e1278abb02f, see CVE-2024-12345, mail admin@example.org";
    const r = extractIocs(text);
    expect(r.ipv4).toContain("203.0.113.55");
    expect(r.urls[0]).toContain("https://bad.example/payload");
    expect(r.md5).toContain("44d88612fea8a8f36de82e1278abb02f");
    expect(r.cves).toContain("CVE-2024-12345");
    expect(r.emails).toContain("admin@example.org");
    expect(iocCount(r)).toBeGreaterThanOrEqual(5);
  });
  it("builds CSP and warns on weak settings", () => {
    const policy = buildCsp({
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: [], imgSrc: [], connectSrc: [],
      fontSrc: [], frameAncestors: ["'none'"], baseUri: [], formAction: [], objectSrc: ["'none'"],
      upgradeInsecureRequests: true, blockAllMixedContent: false,
    });
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("upgrade-insecure-requests");
    const warnings = cspWarnings({
      defaultSrc: ["*"], scriptSrc: ["'unsafe-inline'"], styleSrc: [], imgSrc: [], connectSrc: [],
      fontSrc: [], frameAncestors: [], baseUri: [], formAction: [], objectSrc: [],
      upgradeInsecureRequests: false, blockAllMixedContent: false,
    });
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });
});

describe("catalog integrity", () => {
  it("every registry tool has a component", () => {
    for (const t of TOOLS) {
      expect(TOOL_COMPONENTS[t.slug], `missing component for ${t.slug}`).toBeDefined();
    }
    expect(Object.keys(TOOL_COMPONENTS).length).toBe(TOOLS.length);
  });
  it("slugs are unique", () => {
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
  });
  it("every tool has a unique, non-empty codename", () => {
    for (const t of TOOLS) {
      expect(t.codename, `missing codename for ${t.slug}`).toBeTruthy();
      expect(t.codename).toBe(t.codename.toUpperCase());
    }
    expect(new Set(TOOLS.map((t) => t.codename)).size).toBe(TOOLS.length);
  });
  it("every category has a Neon Arcade color", () => {
    for (const c of CATEGORIES) {
      expect(c.color, `missing color for ${c.id}`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
