// Defensive security-lab helpers: email header analysis, IOC extraction, CSP building.
// Analysis only — nothing here contacts a network or attacks a target.

export interface ReceivedHop {
  from?: string;
  by?: string;
  with?: string;
  date?: string;
  raw: string;
}

export interface AuthResult {
  mechanism: "SPF" | "DKIM" | "DMARC";
  result: string;
  detail: string;
}

export interface EmailHeaderAnalysis {
  headers: { name: string; value: string }[];
  subject?: string;
  from?: string;
  to?: string;
  date?: string;
  messageId?: string;
  hops: ReceivedHop[];
  authResults: AuthResult[];
  returnPath?: string;
  replyTo?: string;
  warnings: string[];
}

function unfold(raw: string): { name: string; value: string }[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const headers: { name: string; value: string }[] = [];
  for (const line of lines) {
    if (/^[ \t]/.test(line) && headers.length) {
      headers[headers.length - 1].value += " " + line.trim();
    } else {
      const idx = line.indexOf(":");
      if (idx > 0) headers.push({ name: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() });
    }
  }
  return headers;
}

export function analyzeEmailHeaders(raw: string): EmailHeaderAnalysis {
  const headers = unfold(raw);
  const get = (name: string) => headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;
  const getAll = (name: string) => headers.filter((h) => h.name.toLowerCase() === name.toLowerCase());

  const hops: ReceivedHop[] = getAll("received").map((h) => {
    const v = h.value;
    const grab = (re: RegExp) => v.match(re)?.[1]?.trim();
    return {
      from: grab(/from\s+(\S+(?:\s+\([^)]*\))?)/i),
      by: grab(/by\s+(\S+)/i),
      with: grab(/with\s+(\S+)/i),
      date: v.includes(";") ? v.split(";").pop()?.trim() : undefined,
      raw: v,
    };
  });

  const authResults: AuthResult[] = [];
  for (const h of getAll("authentication-results")) {
    const v = h.value;
    const spf = v.match(/spf=(\w+)(?:\s+(\([^)]*\)|[^\s;]+))?/i);
    if (spf) authResults.push({ mechanism: "SPF", result: spf[1].toLowerCase(), detail: spf[2] ?? "" });
    const dkim = v.match(/dkim=(\w+)(?:\s+(\([^)]*\)|[^\s;]+))?/i);
    if (dkim) authResults.push({ mechanism: "DKIM", result: dkim[1].toLowerCase(), detail: dkim[2] ?? "" });
    const dmarc = v.match(/dmarc=(\w+)(?:\s+(\([^)]*\)|[^\s;]+))?/i);
    if (dmarc) authResults.push({ mechanism: "DMARC", result: dmarc[1].toLowerCase(), detail: dmarc[2] ?? "" });
  }

  const warnings: string[] = [];
  const from = get("from");
  const returnPath = get("return-path");
  const replyTo = get("reply-to");
  const domainOf = (addr?: string) => addr?.match(/@([A-Za-z0-9.-]+)/)?.[1]?.toLowerCase();
  if (from && returnPath && domainOf(from) && domainOf(returnPath) && domainOf(from) !== domainOf(returnPath))
    warnings.push(`Return-Path domain (${domainOf(returnPath)}) differs from From domain (${domainOf(from)}) — common in legitimate bulk mail, but a classic phishing signal when unexpected.`);
  if (from && replyTo && domainOf(replyTo) !== domainOf(from))
    warnings.push(`Reply-To domain (${domainOf(replyTo)}) differs from From domain (${domainOf(from)}) — replies would go somewhere other than the sender.`);
  for (const a of authResults) {
    if (a.result === "fail" || a.result === "softfail")
      warnings.push(`${a.mechanism} result is "${a.result}" — the message failed an authentication check.`);
    if (a.result === "none") warnings.push(`${a.mechanism} result is "none" — no authentication information was published or found.`);
  }
  if (authResults.length === 0)
    warnings.push("No Authentication-Results header found — authentication could not be verified from these headers.");
  if (hops.length === 0) warnings.push("No Received headers found — the delivery path cannot be traced.");

  return {
    headers,
    subject: get("subject"),
    from,
    to: get("to"),
    date: get("date"),
    messageId: get("message-id"),
    hops,
    authResults,
    returnPath,
    replyTo,
    warnings,
  };
}

// ---------- IOC extraction ----------

export interface IocResults {
  ipv4: string[];
  ipv6: string[];
  domains: string[];
  urls: string[];
  emails: string[];
  md5: string[];
  sha1: string[];
  sha256: string[];
  sha512: string[];
  cves: string[];
}

/** Defang indicators (hxxp / [.]) so pasted logs can be handled safely. */
export function refang(text: string): string {
  return text
    .replace(/hxxps/gi, "https")
    .replace(/hxxp/gi, "http")
    .replace(/\[\.\]/g, ".")
    .replace(/\(\.\)/g, ".")
    .replace(/\s\[at\]\s/gi, "@")
    .replace(/\s\(at\)\s/gi, "@");
}

export function defangUrl(url: string): string {
  return url.replace(/^https/i, "hxxp").replace(/\./g, "[.]");
}

const uniq = (arr: string[]) => [...new Set(arr)];

export function extractIocs(text: string): IocResults {
  const src = refang(text);
  const ipv4 = uniq(src.match(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g) ?? []);
  const ipv6 = uniq(
    src.match(/\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b|\b(?:[0-9a-fA-F]{1,4}:){1,7}:\b/g) ?? []
  );
  const urls = uniq(src.match(/https?:\/\/[^\s"'<>)\]]+/gi) ?? []);
  const emails = uniq(src.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g) ?? []);
  const domains = uniq(
    (src.match(/\b(?:[A-Za-z0-9-]+\.)+(?:com|net|org|io|co|dev|info|biz|xyz|top|club|online|site|gov|edu|mil|int|us|uk|de|ru|cn|su|pw|cc|me|tv|app|cloud|security|live|pro|tech)\b/gi) ?? [])
      .map((d) => d.toLowerCase())
      .filter((d) => !emails.some((e) => e.toLowerCase().endsWith(d)) && !urls.some((u) => u.toLowerCase().includes(d)))
  );
  const hashes = (t: RegExp) => uniq(src.match(t) ?? []).map((h) => h.toLowerCase());
  return {
    ipv4,
    ipv6,
    domains,
    urls,
    emails,
    md5: hashes(/\b[0-9a-fA-F]{32}\b/g),
    sha1: hashes(/\b[0-9a-fA-F]{40}\b/g),
    sha256: hashes(/\b[0-9a-fA-F]{64}\b/g),
    sha512: hashes(/\b[0-9a-fA-F]{128}\b/g),
    cves: uniq((src.match(/CVE-\d{4}-\d{4,7}/gi) ?? []).map((c) => c.toUpperCase())),
  };
}

export function iocCount(r: IocResults): number {
  return Object.values(r).reduce((sum, arr) => sum + arr.length, 0);
}

// ---------- CSP builder ----------

export interface CspOptions {
  defaultSrc: string[];
  scriptSrc: string[];
  styleSrc: string[];
  imgSrc: string[];
  connectSrc: string[];
  fontSrc: string[];
  frameAncestors: string[];
  baseUri: string[];
  formAction: string[];
  objectSrc: string[];
  upgradeInsecureRequests: boolean;
  blockAllMixedContent: boolean;
}

export const CSP_SOURCES = ["'self'", "'none'", "'unsafe-inline'", "'unsafe-eval'", "data:", "blob:", "https:", "http:", "*"] as const;

export function buildCsp(opts: CspOptions): string {
  const parts: string[] = [];
  const dir = (name: string, values: string[]) => {
    if (values.length) parts.push(`${name} ${values.join(" ")}`);
  };
  dir("default-src", opts.defaultSrc);
  dir("script-src", opts.scriptSrc);
  dir("style-src", opts.styleSrc);
  dir("img-src", opts.imgSrc);
  dir("connect-src", opts.connectSrc);
  dir("font-src", opts.fontSrc);
  dir("frame-ancestors", opts.frameAncestors);
  dir("base-uri", opts.baseUri);
  dir("form-action", opts.formAction);
  dir("object-src", opts.objectSrc);
  if (opts.upgradeInsecureRequests) parts.push("upgrade-insecure-requests");
  if (opts.blockAllMixedContent) parts.push("block-all-mixed-content");
  return parts.join("; ");
}

export function cspWarnings(opts: CspOptions): string[] {
  const w: string[] = [];
  const check = (name: string, values: string[]) => {
    if (values.includes("'unsafe-inline'")) w.push(`${name} allows 'unsafe-inline' — this weakens XSS protection. Prefer nonces or hashes.`);
    if (values.includes("'unsafe-eval'")) w.push(`${name} allows 'unsafe-eval' — avoid unless a library strictly requires it.`);
    if (values.includes("*")) w.push(`${name} uses a wildcard (*) — this allows loading from anywhere and largely defeats the policy.`);
    if (values.includes("data:") && name === "script-src") w.push("script-src allows data: URLs, which can be abused for XSS.");
  };
  check("script-src", opts.scriptSrc);
  check("style-src", opts.styleSrc);
  check("default-src", opts.defaultSrc);
  if (opts.defaultSrc.length === 0) w.push("No default-src set — unspecified resource types will be unrestricted.");
  if (opts.objectSrc.length === 0) w.push("object-src is not set — consider 'none' to block plugins/embeds.");
  if (opts.frameAncestors.length === 0) w.push("frame-ancestors is not set — consider 'none' or 'self' to prevent clickjacking.");
  return w;
}
