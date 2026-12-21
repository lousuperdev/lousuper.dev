import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import {
  Sha256,
  sha256Hex,
  parseIceCandidate,
  webrtcFindings,
  hibpRange,
  hibpFinding,
  analyzeHeaders,
  headerGrade,
  parseObservatory,
  inspectDownload,
  summarizeFindings,
} from "@/lib/tools/checkup";

// ------------------------------------------------------------- SHA-256 -----
describe("incremental SHA-256 (FIPS 180-4 vectors)", () => {
  it("hashes the empty string", () => {
    expect(sha256Hex(new Uint8Array(0))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
  it("hashes 'abc'", () => {
    expect(sha256Hex(new TextEncoder().encode("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("hashes the 56-byte FIPS message across the padding boundary", () => {
    const msg = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    expect(sha256Hex(new TextEncoder().encode(msg))).toBe("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  });
  it("agrees with itself across arbitrary chunk splits", () => {
    const data = new TextEncoder().encode("streamed in pieces, hashed as it flows — ".repeat(40));
    const whole = sha256Hex(data);
    const s = new Sha256();
    let i = 0;
    for (const size of [1, 63, 64, 65, 7, 128, 1000]) {
      s.update(data.subarray(i, i + size));
      i += size;
    }
    s.update(data.subarray(i));
    expect(s.digestHex()).toBe(whole);
  });
  it("agrees with WebCrypto on a longer input", async () => {
    const data = new TextEncoder().encode("lousuper.dev — the checkup ".repeat(300));
    const ref = await crypto.subtle.digest("SHA-256", data as BufferSource);
    const refHex = [...new Uint8Array(ref)].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(sha256Hex(data)).toBe(refHex);
  });
});

// -------------------------------------------------------------- WebRTC -----
describe("ICE candidate parsing", () => {
  it("reads a host candidate", () => {
    const a = parseIceCandidate("candidate:842163049 1 udp 1677729535 192.168.1.20 53134 typ host generation 0");
    expect(a).toMatchObject({ ip: "192.168.1.20", port: 53134, kind: "host", mdnsMasked: false });
  });
  it("reads an srflx candidate and an mDNS-masked one", () => {
    const s = parseIceCandidate("candidate:1 1 udp 1686052607 203.0.113.9 62041 typ srflx raddr 192.168.1.20 rport 53134");
    expect(s?.kind).toBe("srflx");
    const m = parseIceCandidate("candidate:2 1 udp 2122260223 a1b2c3d4-1234-4abc-9def-0123456789ab.local 54321 typ host");
    expect(m?.mdnsMasked).toBe(true);
    expect(parseIceCandidate("not a candidate")).toBeNull();
  });
  it("turns addresses into findings", () => {
    const findings = webrtcFindings([
      { ip: "203.0.113.9", port: 1, kind: "srflx", protocol: "udp", mdnsMasked: false },
      { ip: "x.local", port: 2, kind: "host", protocol: "udp", mdnsMasked: true },
    ]);
    expect(findings.some((f) => f.title.includes("203.0.113.9"))).toBe(true);
    expect(findings.some((f) => f.severity === "good")).toBe(true);
  });
});

// ----------------------------------------------------------------- HIBP ----
describe("HIBP k-anonymity range parsing", () => {
  const body = ["0018A45C4D1DEF81644B54AB7F969B88D65:1", "00C9ED1111AAAA2222BBBB3333CCCC4444DDDD:42", "01330C689E5D64F660D6947A9AD634EF8F:3730471"].join("\r\n");
  it("finds the suffix count and misses cleanly", () => {
    expect(hibpRange(body, "01330C689E5D64F660D6947A9AD634EF8F")).toBe(3730471);
    expect(hibpRange(body, "FFFF0000FFFF0000FFFF0000FFFF0000FFFF")).toBe(0);
    expect(hibpFinding(5).severity).toBe("bad");
    expect(hibpFinding(0).severity).toBe("good");
  });
});

// --------------------------------------------------------- Header check ----
const STRONG_HEADERS = [
  "HTTP/2 200",
  "content-security-policy: default-src 'self'; script-src 'self'",
  "strict-transport-security: max-age=31536000; includeSubDomains",
  "x-content-type-options: nosniff",
  "x-frame-options: DENY",
  "referrer-policy: strict-origin-when-cross-origin",
  "permissions-policy: camera=(), microphone=()",
  "set-cookie: session=abc; Secure; HttpOnly; SameSite=Lax",
].join("\n");

describe("own-site header self-check", () => {
  it("grades a strong header set clean", () => {
    const findings = analyzeHeaders(STRONG_HEADERS);
    expect(findings.filter((f) => f.severity === "bad")).toHaveLength(0);
    expect(headerGrade(findings).letter).toMatch(/^A/);
  });
  it("calls out a bare header set", () => {
    const findings = analyzeHeaders("server: Apache/2.4.49 (Unix)\ncontent-type: text/html");
    expect(findings.some((f) => f.severity === "bad" && f.title.includes("Content-Security-Policy"))).toBe(true);
    expect(findings.some((f) => f.title.includes("advertises its version"))).toBe(true);
    expect(headerGrade(findings).score).toBeLessThan(60);
  });
  it("rejects pasted prose", () => {
    const findings = analyzeHeaders("the quick brown fox, no headers here");
    expect(findings[0].severity).toBe("bad");
  });
});

// ----------------------------------------------------------- Observatory ---
describe("Observatory result parsing", () => {
  it("reads a v2-shaped result", () => {
    const r = parseObservatory({
      grade: "A+",
      score: 110,
      tests: {
        "content-security-policy": { pass: true },
        "x-frame-options": { pass: false },
      },
    });
    expect(r?.grade).toBe("A+");
    expect(r?.findings).toHaveLength(2);
    expect(r?.findings[1].severity).toBe("bad");
  });
  it("returns null for shapes it doesn't recognize", () => {
    expect(parseObservatory({ hello: "world" })).toBeNull();
    expect(parseObservatory("nope")).toBeNull();
  });
});

// ------------------------------------------------------ Download inspector -
describe("download inspector", () => {
  it("catches a PDF wearing an .exe name", () => {
    const bytes = new TextEncoder().encode("%PDF-1.7\nsome pdf body with a link https://example.org/spec inside");
    const r = inspectDownload(bytes, "invoice.exe");
    expect(r.detectedType).toBe("PDF document");
    expect(r.mismatch).toBe(true);
    expect(r.urls).toContain("https://example.org/spec");
  });
  it("sees inside a macro-carrying Word package", () => {
    const zip = zipSync({
      "[Content_Types].xml": strToU8("<Types/>"),
      "word/document.xml": strToU8("<w:document/>"),
      "word/vbaProject.bin": new Uint8Array([1, 2, 3]),
    });
    const r = inspectDownload(zip, "report.docm");
    expect(r.detectedType).toContain("macro-enabled");
    expect(r.macroFlags.some((f) => f.includes("vbaProject.bin"))).toBe(true);
    expect(r.zipEntries).toContain("word/vbaProject.bin");
  });
  it("flags legacy OLE honestly, including the extension lie", () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
    const r = inspectDownload(ole, "modern.docx");
    expect(r.detectedType).toContain("Legacy Office");
    expect(r.mismatch).toBe(true);
    expect(r.macroFlags.length).toBeGreaterThan(0);
  });
  it("spots auto-run strings in a script", () => {
    const bytes = new TextEncoder().encode("#!/bin/sh\n# helper\npowershell -enc AAAA\n");
    const r = inspectDownload(bytes, "helper.sh");
    expect(r.detectedType).toContain("Script");
    expect(r.macroFlags.some((f) => f.includes("powershell"))).toBe(true);
  });
});

// ------------------------------------------------------------ Report card --
describe("report card summary", () => {
  it("headlines honestly", () => {
    expect(summarizeFindings([{ severity: "bad", title: "x", detail: "y" }]).headline).toContain("fixing today");
    expect(summarizeFindings([{ severity: "good", title: "x", detail: "y" }]).headline).toContain("clean bill");
    expect(summarizeFindings([]).headline).toContain("No checks");
  });
});
