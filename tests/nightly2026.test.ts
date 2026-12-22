import { describe, it, expect } from "vitest";
import { buildRobotsTxt, PRESETS } from "@/lib/tools/crawler-control";
import { scrubText, restoreText } from "@/lib/tools/secret-scrubber";
import { parseCurl, toFetch, toPython, toGo, tokenize } from "@/lib/tools/curl-converter";

describe("crawler control", () => {
  it("block-training preset blocks GPTBot but allows OAI-SearchBot and Googlebot", () => {
    const r = buildRobotsTxt(PRESETS["block-training"].apply(), "/", "");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const gpt = r.text.split("User-agent: GPTBot")[1].split("User-agent:")[0];
    expect(gpt).toContain("Disallow: /");
    const search = r.text.split("User-agent: OAI-SearchBot")[1].split("User-agent:")[0];
    expect(search).toContain("Allow: /");
    expect(r.text).toContain("User-agent: Googlebot");
  });
  it("rejects paths without a leading slash", () => {
    expect(buildRobotsTxt(PRESETS["allow-all"].apply(), "admin", "").ok).toBe(false);
  });
  it("rejects a non-https sitemap", () => {
    expect(buildRobotsTxt(PRESETS["allow-all"].apply(), "/", "http://x.test/s.xml").ok).toBe(false);
  });
});

describe("secret scrubber", () => {
  it("scrubs keys, emails and assigned passwords, and restores them", () => {
    const input = "key sk-proj-abcdefghijklmnopqrstuvwxyz123456 mail me@example.com password=hunter2hunter2";
    const r = scrubText(input);
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.text).not.toContain("sk-proj-");
    expect(r.text).not.toContain("me@example.com");
    expect(r.text).not.toContain("hunter2hunter2");
    expect(r.text).toContain("password=");
    expect(restoreText(r.text, r.findings)).toBe(input);
  });
  it("only treats Luhn-valid digit strings as cards", () => {
    const good = scrubText("card 4242424242424242 end");
    expect(good.ok && good.findings.some(f => f.kind === "CARD")).toBe(true);
    const bad = scrubText("order 1234567812345678 end");
    expect(bad.ok && bad.findings.some(f => f.kind === "CARD")).toBe(false);
  });
  it("reuses one placeholder for a repeated secret and refuses empty input", () => {
    const r = scrubText("a@example.com and a@example.com");
    expect(r.ok && r.findings.length).toBe(1);
    expect(scrubText("   ").ok).toBe(false);
  });
});

describe("curl converter", () => {
  it("tokenizes quoted strings and parses method, headers and body", () => {
    expect(tokenize(`curl 'a b' "c"`)).toEqual(["curl", "a b", "c"]);
    expect(tokenize("curl 'oops")).toBeNull();
    const r = parseCurl(`curl https://api.example.com/x -X PUT -H "Content-Type: application/json" -d '{"a":1}'`);
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.req.method).toBe("PUT");
    expect(r.req.body).toBe('{"a":1}');
  });
  it("implies POST from -d and hoists Authorization in every generator", () => {
    const r = parseCurl(`curl https://api.example.com/x -H "Authorization: Bearer abcdefghijklmnop" -d "hi"`);
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.req.method).toBe("POST");
    for (const code of [toFetch(r.req), toPython(r.req), toGo(r.req)]) {
      expect(code).not.toContain("abcdefghijklmnop");
      expect(code).toContain("AUTHORIZATION_VALUE");
    }
  });
  it("rejects non-curl input and missing URLs in plain English", () => {
    expect(parseCurl("wget https://x.test").ok).toBe(false);
    expect(parseCurl("curl -H 'A: b'").ok).toBe(false);
  });
  it("warns instead of copying --insecure", () => {
    const r = parseCurl("curl -k https://api.example.com/x");
    expect(r.ok && r.warnings.join(" ")).toMatch(/insecure/);
  });
});
