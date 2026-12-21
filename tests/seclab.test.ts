import { describe, expect, it } from "vitest";
import {
  md5Hex,
  candidateAlgorithmsFor,
  checkCandidates,
  parseAccessLogLine,
  analyzeAccessLog,
  analyzeAuthLog,
} from "@/lib/tools/seclab";
import { parseXml, parseNmapXml } from "@/lib/tools/seclab-xml";
import { parseCertificate, certFindings } from "@/lib/tools/seclab-cert";
import {
  DEFAULT_POLICY,
  buildPolicyStatement,
  checkAgainstPolicy,
  auditJwt,
} from "@/lib/tools/seclab-policy";
// ------------------------------------------------------------- MD5 ---------
describe("md5Hex (RFC 1321 test suite)", () => {
  const vectors: [string, string][] = [
    ["", "d41d8cd98f00b204e9800998ecf8427e"],
    ["a", "0cc175b9c0f1b6a831c399e269772661"],
    ["abc", "900150983cd24fb0d6963f7d28e17f72"],
    ["message digest", "f96b697d7cb7938d525a2f31aaf161d0"],
    ["abcdefghijklmnopqrstuvwxyz", "c3fcd3d76192e4007dfb496cca67e13b"],
    ["ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", "d174ab98d277d9f5a5611c2c9f419d9f"],
    ["12345678901234567890123456789012345678901234567890123456789012345678901234567890", "57edf4a22be3c955ac49da2e2107b67a"],
  ];
  for (const [input, expected] of vectors) {
    it(`md5(${JSON.stringify(input.slice(0, 20))}…)`, () => {
      expect(md5Hex(input)).toBe(expected);
    });
  }
});

describe("hash candidate check", () => {
  it("maps lengths to algorithms", () => {
    expect(candidateAlgorithmsFor("5d41402abc4b2a76b9719d911017c592")).toEqual(["MD5"]);
    expect(candidateAlgorithmsFor("b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9")).toEqual(["SHA-256"]);
    expect(candidateAlgorithmsFor("$2b$12$whatever")).toEqual([]);
    expect(candidateAlgorithmsFor("abcd")).toEqual([]);
  });
  it("finds an MD5 match in the visitor's own list", async () => {
    const r = await checkCandidates("5d41402abc4b2a76b9719d911017c592", ["nope", "hello", "other"]);
    expect(r.match).toEqual({ candidate: "hello", algorithm: "MD5" });
    expect(r.checked).toBe(3);
  });
  it("finds a SHA-256 match", async () => {
    const r = await checkCandidates("b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9", ["hello world"]);
    expect(r.match?.algorithm).toBe("SHA-256");
  });
  it("reports no match honestly", async () => {
    const r = await checkCandidates("5d41402abc4b2a76b9719d911017c592", ["alpha", "beta"]);
    expect(r.match).toBeNull();
    expect(r.checked).toBe(2);
  });
});

// ---------------------------------------------------------- Log analysis ---
const probingLines = Array.from({ length: 12 }, (_, i) =>
  `203.0.113.66 - - [21/Dec/2026:11:0${i % 10}:0${i % 6} +0000] "GET /probe-${i} HTTP/1.1" 404 128 "-" "curl/8.0"`,
);
const ACCESS_FIXTURE = [
  `192.0.2.10 - - [21/Dec/2026:10:00:01 +0000] "GET /index.html HTTP/1.1" 200 1024 "-" "Mozilla/5.0"`,
  `192.0.2.10 - - [21/Dec/2026:10:01:01 +0000] "GET /about HTTP/1.1" 200 2048 "-" "Mozilla/5.0"`,
  `198.51.100.3 - - [21/Dec/2026:10:02:01 +0000] "POST /login HTTP/1.1" 500 64 "-" "Mozilla/5.0"`,
  ...probingLines,
  `this is not a log line at all`,
].join("\n");

describe("access log analysis", () => {
  it("parses a combined-format line", () => {
    const e = parseAccessLogLine(`192.0.2.10 - frank [21/Dec/2026:10:00:01 +0000] "GET /a?b=c HTTP/1.1" 200 55 "https://ref.example/" "UA/1.0"`);
    expect(e?.ip).toBe("192.0.2.10");
    expect(e?.path).toBe("/a?b=c");
    expect(e?.status).toBe(200);
    expect(parseAccessLogLine("garbage")).toBeNull();
  });
  it("flags the probing address and counts honestly", () => {
    const r = analyzeAccessLog(ACCESS_FIXTURE);
    expect(r.parsed).toBe(15);
    expect(r.unparsed).toBe(1);
    expect(r.topIps[0]).toMatchObject({ ip: "203.0.113.66", count: 12, notFound: 12 });
    expect(r.findings.some((f) => f.severity === "bad" && f.title.includes("probing"))).toBe(true);
    expect(r.statusCounts["4xx"]).toBe(12);
    expect(r.statusCounts["5xx"]).toBe(1);
  });
});

describe("auth log analysis", () => {
  const fails = Array.from({ length: 25 }, (_, i) =>
    `Dec 21 10:0${i % 10}:11 myhost sshd[${1000 + i}]: Failed password for root from 203.0.113.99 port ${50000 + i} ssh2`,
  );
  const aliceFails = Array.from({ length: 4 }, (_, i) =>
    `Dec 21 11:00:0${i} myhost sshd[200${i}]: Failed password for alice from 198.51.100.7 port ${40000 + i} ssh2`,
  );
  const fixture = [...fails, ...aliceFails,
    `Dec 21 11:00:30 myhost sshd[2010]: Accepted password for alice from 198.51.100.7 port 40010 ssh2`,
  ].join("\n");
  it("catches success-after-failures and the brute-force pile", () => {
    const r = analyzeAuthLog(fixture);
    expect(r.totalFailures).toBe(29);
    expect(r.totalSuccesses).toBe(1);
    expect(r.successAfterFailures).toEqual([{ ip: "198.51.100.7", user: "alice", priorFailures: 4 }]);
    expect(r.findings.some((f) => f.severity === "bad" && f.title.includes("alice"))).toBe(true);
    expect(r.failuresByIp[0]).toMatchObject({ ip: "203.0.113.99", count: 25 });
  });
});

// --------------------------------------------------------- Nmap reader -----
const NMAP_FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE nmaprun>
<nmaprun scanner="nmap" version="7.94" start="1766000000">
  <host starttime="1766000001" endtime="1766000010">
    <status state="up" reason="echo-reply" reason_ttl="64"/>
    <address addr="192.0.2.20" addrtype="ipv4"/>
    <hostnames><hostname name="server.example.org" type="user"/></hostnames>
    <ports>
      <port protocol="tcp" portid="22"><state state="open" reason="syn-ack"/><service name="ssh" product="OpenSSH" version="9.3"/></port>
      <port protocol="tcp" portid="23"><state state="open" reason="syn-ack"/><service name="telnet"/></port>
      <port protocol="tcp" portid="80"><state state="closed" reason="reset"/><service name="http"/></port>
    </ports>
    <os><osmatch name="Linux 6.1" accuracy="95"/></os>
  </host>
  <host>
    <status state="down" reason="no-response"/>
    <address addr="192.0.2.21" addrtype="ipv4"/>
  </host>
  <runstats><hosts up="1" down="1" total="2"/></runstats>
</nmaprun>`;

describe("nmap XML reader", () => {
  it("lays out hosts, ports, and services", () => {
    const r = parseNmapXml(NMAP_FIXTURE);
    expect(r.hostsUp).toBe(1);
    expect(r.hostsDown).toBe(1);
    expect(r.openPortCount).toBe(2);
    expect(r.hosts[0].hostname).toBe("server.example.org");
    expect(r.hosts[0].osGuess).toBe("Linux 6.1");
    const ssh = r.hosts[0].ports.find((p) => p.port === 22);
    expect(ssh?.product).toBe("OpenSSH");
    expect(ssh?.note).toContain("Remote shell");
  });
  it("flags telnet as a finding", () => {
    const r = parseNmapXml(NMAP_FIXTURE);
    expect(r.findings.some((f) => f.severity === "bad" && f.title.includes("Telnet"))).toBe(true);
  });
  it("rejects non-nmap XML in plain English", () => {
    expect(() => parseNmapXml("<html><body/></html>")).toThrow(/not an Nmap result file/);
    expect(() => parseXml("<a><b></a>")).toThrow(/doesn't parse as XML/);
  });
});

// ------------------------------------------------------------ Certificates -
const RSA_PEM = `-----BEGIN CERTIFICATE-----
MIID1jCCAr6gAwIBAgIUIdziXjd2jmypTA0M5tdvytz9/iowDQYJKoZIhvcNAQEL
BQAwYjELMAkGA1UEBhMCVVMxEjAQBgNVBAgMCVdpc2NvbnNpbjESMBAGA1UEBwwJ
R3JlZW4gQmF5MRUwEwYDVQQKDAxGaXh0dXJlIFRlc3QxFDASBgNVBAMMC2V4YW1w
bGUuY29tMB4XDTI2MTIyMTA1MjczN1oXDTI4MTIyMDA1MjczN1owYjELMAkGA1UE
BhMCVVMxEjAQBgNVBAgMCVdpc2NvbnNpbjESMBAGA1UEBwwJR3JlZW4gQmF5MRUw
EwYDVQQKDAxGaXh0dXJlIFRlc3QxFDASBgNVBAMMC2V4YW1wbGUuY29tMIIBIjAN
BgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAr+UGBiHYPfBN7W1MkySz63Hf43q7
kVYZ6BD/e437vyAQU+JFqOR2NM0F8YcKA5EwFX2nD9yyIFCCzEsAxaYGdClzu8lI
UyL7sylGanLsa2A2xLbsGciEMwBRVvGTREesVuOyqJxNTpFPhb0QYweKU42yFrpV
+7r8Gcnh4HBBts9TSmRfCrro0EntXdquP/JFaHUtnfqmxA798iypc7K8FDuF46Ib
8WN7dbLYwrT9/UEHdb04yZl8otQXnqPVXo8jKV1diqVQRNlUJjhANQvsWXxP/cWk
fA3XUyz5avGyHGLq8CSABiw8/QYjVfuXe/vdX/keMnsHVbJx9rQmQa7MMwIDAQAB
o4GDMIGAMB0GA1UdDgQWBBSJyYg0IFe0Jt26Bvh8+vV+AGqh+zAfBgNVHSMEGDAW
gBSJyYg0IFe0Jt26Bvh8+vV+AGqh+zAPBgNVHRMBAf8EBTADAQH/MC0GA1UdEQQm
MCSCC2V4YW1wbGUuY29tgg93d3cuZXhhbXBsZS5jb22HBMAAAgowDQYJKoZIhvcN
AQELBQADggEBAAiunzMLsnA7nwHgC1k9Dqz8F+2fcI1EWCRnHELELl2YGVi6gwz6
BNwtc6CyILLHUxtjd4J5dRMbZhH6ld/XakamQkfO/wxU0D6P0cz4O/1cQh6gX1y9
5nEjmZfpWrpL1KUFv4sa332poFuHtXMhhx0K8X3QQKeGocwO4uzmEYNxvlwkHLOO
Y1EznuDomjMFGjC/8wcwCTXyBF/rHHBU4lc+5WlQ68UlzpDJcDHU297lheEbtE0F
3gGlwBN7OmmWYx/XadQYkPhDCiq9Kg56tmpapeTdg1XjlFtPaF7oYuWPW8pWIPeq
EidMY11WB2btu9wHKFhruAbcRTH/abnXG1w=
-----END CERTIFICATE-----`;

const EC_PEM = `-----BEGIN CERTIFICATE-----
MIIBojCCAUigAwIBAgIUAQX5b8ELaKiqgob4YH66ZcGqwhEwCgYIKoZIzj0EAwIw
GTEXMBUGA1UEAwwOZWMuZXhhbXBsZS5vcmcwHhcNMjYxMjIxMDUyNzM3WhcNMjcx
MjIxMDUyNzM3WjAZMRcwFQYDVQQDDA5lYy5leGFtcGxlLm9yZzBZMBMGByqGSM49
AgEGCCqGSM49AwEHA0IABJVB10p92EMwurwXD3c+R5oxGg2LPeOmeTME8vav3hlN
kLmyZ+IAASq0r/dLxx4bR83QMSnhpeE2j9VZqxewnDSjbjBsMB0GA1UdDgQWBBS4
3yrT/KWvwlwtoCxNYdeTlYo8NTAfBgNVHSMEGDAWgBS43yrT/KWvwlwtoCxNYdeT
lYo8NTAPBgNVHRMBAf8EBTADAQH/MBkGA1UdEQQSMBCCDmVjLmV4YW1wbGUub3Jn
MAoGCCqGSM49BAMCA0gAMEUCIFTryL5c6Hx0+YHt77l6hZ6WHYL6jjVuE5uu4ac7
EzWTAiEAsXTfkMo09C6qHcGtKvKLbTOZ8wI8Y+obeI3eAJ1PL/w=
-----END CERTIFICATE-----`;

describe("certificate inspector", () => {
  it("reads an RSA self-signed fixture end to end", () => {
    const cert = parseCertificate(RSA_PEM, new Date("2027-01-01T00:00:00Z"));
    expect(cert.subjectString).toContain("CN=example.com");
    expect(cert.subjectString).toContain("O=Fixture Test");
    expect(cert.selfSigned).toBe(true);
    expect(cert.signatureAlgorithm).toBe("SHA-256 with RSA");
    expect(cert.keyAlgorithm).toBe("RSA");
    expect(cert.keyDetail).toBe("2048-bit modulus");
    expect(cert.sans).toEqual(expect.arrayContaining(["example.com", "www.example.com", "192.0.2.10"]));
    expect(cert.isCA).toBe(true); // openssl's self-signed default issues a CA cert — the parser is right to say so
    expect(cert.daysRemaining).toBeGreaterThan(300);
    expect(cert.serialHex.length).toBeGreaterThan(8);
  });
  it("reads an EC P-256 fixture", () => {
    const cert = parseCertificate(EC_PEM, new Date("2027-01-01T00:00:00Z"));
    expect(cert.keyAlgorithm).toContain("EC");
    expect(cert.keyDetail).toBe("P-256");
    expect(cert.signatureAlgorithm).toBe("ECDSA with SHA-256");
    expect(cert.sans).toEqual(["ec.example.org"]);
  });
  it("flags expiry and self-signing", () => {
    const cert = parseCertificate(RSA_PEM, new Date("2029-06-01T00:00:00Z"));
    const findings = certFindings(cert);
    expect(findings.some((f) => f.severity === "bad" && f.title === "Expired")).toBe(true);
    expect(findings.some((f) => f.title.includes("Self-signed"))).toBe(true);
  });
  it("rejects non-certificates in plain English", () => {
    expect(() => parseCertificate("hello world")).toThrow(/No certificate was found/);
  });
});

// ------------------------------------------------------- Policy + JWT ------
describe("password policy builder", () => {
  it("writes the policy the settings describe", () => {
    const s = buildPolicyStatement(DEFAULT_POLICY);
    expect(s).toContain("at least 14 characters");
    expect(s).toContain("NIST SP 800-63B");
    expect(s).toContain("second factor");
    const rotating = buildPolicyStatement({ ...DEFAULT_POLICY, maxAgeDays: 90 });
    expect(rotating).toContain("every 90 days");
  });
  it("checks a password against the policy rule by rule", () => {
    const good = checkAgainstPolicy("correct horse battery", DEFAULT_POLICY);
    expect(good.find((c) => c.rule.includes("14"))?.ok).toBe(true);
    expect(good.find((c) => c.rule.includes("digit"))?.ok).toBe(false);
    const weak = checkAgainstPolicy("short", DEFAULT_POLICY);
    expect(weak.every((c) => !c.ok || c.rule.includes("lowercase"))).toBe(true);
  });
});

function makeJwt(header: unknown, payload: unknown, sig = "c2ln"): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64(header)}.${b64(payload)}.${sig}`;
}

describe("JWT audit", () => {
  it("condemns alg=none", () => {
    const f = auditJwt(makeJwt({ alg: "none", typ: "JWT" }, { sub: "1" }, ""));
    expect(f.some((x) => x.severity === "bad" && x.title.includes("alg=none"))).toBe(true);
  });
  it("flags missing expiry and sensitive claims", () => {
    const f = auditJwt(makeJwt({ alg: "RS256" }, { sub: "1", password: "hunter2" }));
    expect(f.some((x) => x.title.includes("No expiry"))).toBe(true);
    expect(f.some((x) => x.severity === "bad" && x.title.includes("Sensitive data"))).toBe(true);
  });
  it("flags long-lived HS tokens twice, cleanly", () => {
    const f = auditJwt(makeJwt({ alg: "HS256" }, { sub: "1", iat: 1700000000, exp: 1700000000 + 72 * 3600 }), 1700000000000);
    expect(f.some((x) => x.title.includes("Long-lived"))).toBe(true);
    expect(f.some((x) => x.title.includes("symmetric"))).toBe(true);
  });
  it("passes a tidy token", () => {
    const now = 1700000000000;
    const f = auditJwt(makeJwt({ alg: "RS256", typ: "JWT" }, { sub: "1", iat: 1700000000, exp: 1700000000 + 3600 }), now);
    expect(f).toHaveLength(1);
    expect(f[0].severity).toBe("good");
  });
});
