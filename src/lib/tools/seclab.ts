// Security Lab — the analyst's bench. Pure, local analysis of artifacts the
// visitor already owns: their hashes, their logs, their scan results, their
// certificates, their tokens, their password policy. Nothing in this file
// touches a network, a target, or anyone else's system — it reads text the
// visitor pasted and hands back a readable verdict.

// ---------------------------------------------------------------- MD5 ------
// MD5 written from RFC 1321 (the algorithm is public spec; this is an
// original implementation). WebCrypto deliberately omits MD5, and the hash
// candidate check needs it — MD5 is what half the world's legacy digests are.
// The K table is computed from its definition (floor(2^32 * abs(sin(i))))
// rather than transcribed, so there is no constant table to mistype.

const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

function rotl(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) | 0;
}

export function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 4294967296), true);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Array<number>(16);
  for (let block = 0; block < paddedLen; block += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getUint32(block + i * 4, true);
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number, g: number;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const k = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
      const tmp = d;
      d = c;
      c = b;
      b = (b + rotl((a + f + k + M[g]) | 0, MD5_S[i])) | 0;
      a = tmp;
    }
    a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
  }
  let out = "";
  for (const w of [a0, b0, c0, d0]) {
    for (let i = 0; i < 4; i++) out += ((w >>> (i * 8)) & 0xff).toString(16).padStart(2, "0");
  }
  return out;
}

// ------------------------------------------------- Hash candidate check ----
// "Is this digest one of MY passwords/words?" — the visitor pastes their own
// candidate list; every digest is computed locally and compared. Nothing is
// cracked, guessed, or expanded: the list is checked exactly as written.

export type DigestAlgorithm = "MD5" | "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

export function candidateAlgorithmsFor(hash: string): DigestAlgorithm[] {
  const h = hash.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(h)) return [];
  switch (h.length) {
    case 32: return ["MD5"];
    case 40: return ["SHA-1"];
    case 64: return ["SHA-256"];
    case 96: return ["SHA-384"];
    case 128: return ["SHA-512"];
    default: return [];
  }
}

async function shaHex(algorithm: DigestAlgorithm, text: string): Promise<string> {
  if (algorithm === "MD5") return md5Hex(text);
  const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface CandidateMatch {
  candidate: string;
  algorithm: DigestAlgorithm;
}

export async function checkCandidates(
  hash: string,
  candidates: string[],
): Promise<{ match: CandidateMatch | null; checked: number; algorithms: DigestAlgorithm[] }> {
  const target = hash.trim().toLowerCase();
  const algorithms = candidateAlgorithmsFor(target);
  const list = candidates.map((c) => c.replace(/\r$/, "")).filter((c) => c.length > 0);
  if (algorithms.length === 0) return { match: null, checked: 0, algorithms };
  for (const candidate of list) {
    for (const algorithm of algorithms) {
      if ((await shaHex(algorithm, candidate)) === target) {
        return { match: { candidate, algorithm }, checked: list.length, algorithms };
      }
    }
  }
  return { match: null, checked: list.length, algorithms };
}

// ---------------------------------------------------------- Log analysis ---
// Apache/nginx combined log format + sshd auth.log. The report answers the
// questions an admin actually asks at 2 a.m.: who is talking, what is
// breaking, and does anything look like it is knocking on the door.

export interface AccessEntry {
  ip: string;
  method: string;
  path: string;
  status: number;
  size: number;
  userAgent: string;
  /** Hour bucket label, e.g. "10/Oct/2026:13" — kept as text, no Date math. */
  hour: string;
}

const ACCESS_RE =
  /^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) ([^"]*) HTTP\/[^"]*" (\d{3}) (\S+) "[^"]*" "([^"]*)"/;

export function parseAccessLogLine(line: string): AccessEntry | null {
  const m = ACCESS_RE.exec(line.trim());
  if (!m) return null;
  return {
    ip: m[1],
    hour: m[2].slice(0, 14), // dd/Mon/yyyy:hh
    method: m[3],
    path: m[4],
    status: Number(m[5]),
    size: m[6] === "-" ? 0 : Number(m[6]) || 0,
    userAgent: m[7],
  };
}

export interface LabFinding {
  severity: "good" | "warn" | "bad";
  title: string;
  detail: string;
}

export interface AccessReport {
  totalLines: number;
  parsed: number;
  unparsed: number;
  topIps: { ip: string; count: number; notFound: number }[];
  topPaths: { path: string; count: number }[];
  statusCounts: Record<string, number>;
  busiestErrorHour: { hour: string; errors: number } | null;
  findings: LabFinding[];
}

function topN(counts: Map<string, number>, n: number): { key: string; count: number }[] {
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

export function analyzeAccessLog(text: string): AccessReport {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const entries: AccessEntry[] = [];
  let unparsed = 0;
  for (const line of lines) {
    const e = parseAccessLogLine(line);
    if (e) entries.push(e); else unparsed++;
  }
  const ipCounts = new Map<string, number>();
  const ip404 = new Map<string, number>();
  const pathCounts = new Map<string, number>();
  const statusCounts: Record<string, number> = {};
  const hourErrors = new Map<string, number>();
  for (const e of entries) {
    ipCounts.set(e.ip, (ipCounts.get(e.ip) ?? 0) + 1);
    pathCounts.set(e.path, (pathCounts.get(e.path) ?? 0) + 1);
    const cls = `${Math.floor(e.status / 100)}xx`;
    statusCounts[cls] = (statusCounts[cls] ?? 0) + 1;
    if (e.status === 404) ip404.set(e.ip, (ip404.get(e.ip) ?? 0) + 1);
    if (e.status >= 400) hourErrors.set(e.hour, (hourErrors.get(e.hour) ?? 0) + 1);
  }
  const topIps = topN(ipCounts, 10).map(({ key, count }) => ({
    ip: key, count, notFound: ip404.get(key) ?? 0,
  }));
  const busiest = topN(hourErrors, 1)[0];
  const findings: LabFinding[] = [];
  for (const t of topIps) {
    if (t.notFound >= 10) {
      findings.push({
        severity: "bad",
        title: `${t.ip} is probing (${t.notFound} × 404)`,
        detail: "That many 'not found' answers from one address is the shape of a scanner walking your URL space looking for soft targets — admin panels, backup files, known-vulnerable paths. Worth a block and a look at what it asked for.",
      });
    }
  }
  if (entries.length > 0 && topIps.length > 0 && topIps[0].count / entries.length > 0.5) {
    findings.push({
      severity: "warn",
      title: `${topIps[0].ip} is over half your traffic`,
      detail: "One address generating most of your requests is either your busiest fan, your own monitoring, or something scraping you dry. You will know which.",
    });
  }
  const fivexx = statusCounts["5xx"] ?? 0;
  if (fivexx >= 20) {
    findings.push({
      severity: "bad",
      title: `${fivexx} server errors (5xx)`,
      detail: "5xx means YOUR side failed, not the visitor. That volume is an outage, a bad deploy, or an application falling over under load — check what changed.",
    });
  } else if (fivexx > 0) {
    findings.push({
      severity: "warn",
      title: `${fivexx} server errors (5xx)`,
      detail: "A handful of 5xx is normal background noise; a growing count is an application asking for help.",
    });
  }
  if (findings.length === 0 && entries.length > 0) {
    findings.push({
      severity: "good",
      title: "Nothing in this log is shouting",
      detail: "No probing-shaped 404 piles, no single runaway talker, no error storm. Logs this quiet are either healthy or too short to judge — the bigger the window, the truer the picture.",
    });
  }
  return {
    totalLines: lines.length,
    parsed: entries.length,
    unparsed,
    topIps,
    topPaths: topN(pathCounts, 10).map(({ key, count }) => ({ path: key, count })),
    statusCounts,
    busiestErrorHour: busiest ? { hour: busiest.key, errors: busiest.count } : null,
    findings,
  };
}

export interface AuthReport {
  totalFailures: number;
  totalSuccesses: number;
  failuresByIp: { ip: string; count: number; users: string[] }[];
  failuresByUser: { user: string; count: number }[];
  successAfterFailures: { ip: string; user: string; priorFailures: number }[];
  findings: LabFinding[];
}

const AUTH_FAIL_RE = /Failed (?:password|publickey) for (?:invalid user )?(\S+) from (\S+)/;
const AUTH_OK_RE = /Accepted (?:password|publickey) for (\S+) from (\S+)/;

export function analyzeAuthLog(text: string): AuthReport {
  let totalFailures = 0, totalSuccesses = 0;
  const byIp = new Map<string, { count: number; users: Set<string> }>();
  const byUser = new Map<string, number>();
  const failCountByIpUser = new Map<string, number>();
  const successAfterFailures: AuthReport["successAfterFailures"] = [];
  for (const line of text.split(/\r?\n/)) {
    const f = AUTH_FAIL_RE.exec(line);
    if (f) {
      totalFailures++;
      const [, user, ip] = f;
      const rec = byIp.get(ip) ?? { count: 0, users: new Set<string>() };
      rec.count++; rec.users.add(user); byIp.set(ip, rec);
      byUser.set(user, (byUser.get(user) ?? 0) + 1);
      const key = `${ip}|${user}`;
      failCountByIpUser.set(key, (failCountByIpUser.get(key) ?? 0) + 1);
      continue;
    }
    const ok = AUTH_OK_RE.exec(line);
    if (ok) {
      totalSuccesses++;
      const [, user, ip] = ok;
      const prior = failCountByIpUser.get(`${ip}|${user}`) ?? 0;
      if (prior >= 3) successAfterFailures.push({ ip, user, priorFailures: prior });
    }
  }
  const findings: LabFinding[] = [];
  for (const s of successAfterFailures) {
    findings.push({
      severity: "bad",
      title: `${s.user} got in from ${s.ip} after ${s.priorFailures} failures`,
      detail: "A success following a pile of failures from the same address is the one line in an auth log that always deserves a human. Either the owner finally typed it right, or someone guessed until the door opened. Verify with the account owner.",
    });
  }
  const worst = [...byIp.entries()].sort((a, b) => b[1].count - a[1].count)[0];
  if (worst && worst[1].count >= 20 && successAfterFailures.length === 0) {
    findings.push({
      severity: "warn",
      title: `${worst[0]} failed ${worst[1].count} logins and never got in`,
      detail: "Classic brute-force shape — and it failed, which is your controls working. If this address has no business knocking, block it and make sure fail2ban or an equivalent is watching this door.",
    });
  }
  if (totalFailures === 0 && totalSuccesses > 0) {
    findings.push({
      severity: "good",
      title: "No failed logins in this window",
      detail: "Every recorded login succeeded first try. Either your users are flawless typists or this window is short — a longer log tells the fuller story.",
    });
  }
  return {
    totalFailures,
    totalSuccesses,
    failuresByIp: [...byIp.entries()]
      .map(([ip, r]) => ({ ip, count: r.count, users: [...r.users].sort() }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    failuresByUser: [...byUser.entries()]
      .map(([user, count]) => ({ user, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    successAfterFailures,
    findings,
  };
}
