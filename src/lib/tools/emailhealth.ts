// Domain Email Health Check — parsing and grading for DNS-over-HTTPS
// answers (Google DoH JSON shape). All grading logic is pure and works on
// fixture answers in tests; the component does the live fetching.
//
// Honesty rules baked into the grades:
// - SPF/DKIM/DMARC can only be graded on what DNS publishes.
// - DKIM cannot be fully verified from DNS alone: without the selector a
//   sender actually uses, we can only probe common selectors and say so.

export interface DohAnswer {
  name: string;
  type: number;
  TTL: number;
  data: string;
}

export interface DohResponse {
  Status: number;
  Answer?: DohAnswer[];
  Authority?: DohAnswer[];
}

export type GradeStatus = "pass" | "warn" | "fail" | "unknown";

export interface CheckGrade {
  id: "mx" | "spf" | "dmarc" | "dkim";
  label: string;
  status: GradeStatus;
  headline: string;
  detail: string;
  fix?: string;
  records: string[];
}

/** DNS type numbers we care about. */
export const DNS_TYPE = { A: 1, MX: 15, TXT: 16 } as const;

/** Unquote and join a DoH TXT payload: `"v=spf1 ..." "..."` -> one string. */
export function decodeTxtData(data: string): string {
  const parts = [...data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) =>
    m[1].replace(/\\"/g, '"')
  );
  if (parts.length) return parts.join("");
  return data.replace(/^"|"$/g, "");
}

/** All TXT strings published at a name, decoded. */
export function txtRecords(res: DohResponse | null): string[] {
  if (!res?.Answer) return [];
  return res.Answer.filter((a) => a.type === DNS_TYPE.TXT).map((a) => decodeTxtData(a.data));
}

/** True when the DoH response is NXDOMAIN (Status 3). */
export function isNxDomain(res: DohResponse | null): boolean {
  return res?.Status === 3;
}

// --------------------------------------------------------------------- MX

export function gradeMx(res: DohResponse | null): CheckGrade {
  const base = { id: "mx" as const, label: "MX — can the domain receive mail?" };
  if (!res) return { ...base, status: "unknown", headline: "Couldn't check", detail: "The DNS lookup didn't answer, so MX is unverified — try again.", records: [] };
  if (isNxDomain(res)) return { ...base, status: "fail", headline: "Domain doesn't exist in DNS", detail: "The lookup returned NXDOMAIN — check the spelling; nothing else can be graded until the domain resolves.", records: [] };
  const hosts = (res.Answer ?? [])
    .filter((a) => a.type === DNS_TYPE.MX)
    .map((a) => a.data.trim())
    .sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
  if (!hosts.length) {
    return {
      ...base, status: "fail", headline: "No MX records",
      detail: "Without MX records, other mail servers don't know where to deliver this domain's mail — sending to it bounces or falls back unpredictably.",
      fix: "Add MX records from your mail provider (for example Google Workspace, Microsoft 365, Fastmail, or your host) at your DNS provider, exactly as the provider lists them.",
      records: [],
    };
  }
  const nullMx = hosts.some((h) => /(^|\s)\.$/.test(h) || /(^|\s)0\s+\.$/.test(h));
  if (nullMx) {
    return {
      ...base, status: "warn", headline: "Null MX published",
      detail: "A '.' MX target is the RFC 7505 'null MX' — a deliberate statement that this domain accepts no mail. Correct if intentional; a delivery-killer if not.",
      fix: "If this domain should receive mail, replace the null MX with your mail provider's real MX records.",
      records: hosts,
    };
  }
  return {
    ...base, status: "pass",
    headline: `${hosts.length} MX record${hosts.length === 1 ? "" : "s"} published`,
    detail: "Mail servers can find where to deliver. (This checks that MX exists — whether the named hosts actually accept mail is a live SMTP test, which no DNS check can do.)",
    records: hosts,
  };
}

// -------------------------------------------------------------------- SPF

export function gradeSpf(res: DohResponse | null): CheckGrade {
  const base = { id: "spf" as const, label: "SPF — who may send as this domain?" };
  if (!res) return { ...base, status: "unknown", headline: "Couldn't check", detail: "The DNS lookup didn't answer, so SPF is unverified — try again.", records: [] };
  const all = txtRecords(res);
  const spfs = all.filter((t) => /^v=spf1(\s|$)/i.test(t.trim()));
  if (isNxDomain(res)) return { ...base, status: "fail", headline: "Domain doesn't exist in DNS", detail: "NXDOMAIN — check the spelling first.", records: [] };
  if (spfs.length > 1) {
    return {
      ...base, status: "fail", headline: "Multiple SPF records — SPF is void",
      detail: "Two or more v=spf1 records make SPF fail permanently (a 'permerror') at most receivers. All senders must live in ONE record.",
      fix: "Merge every sender into a single TXT record starting with v=spf1, then delete the extras.",
      records: spfs,
    };
  }
  if (!spfs.length) {
    return {
      ...base, status: "fail", headline: "No SPF record",
      detail: "Anyone can forge this domain in the From: line and nothing in DNS objects. Receivers increasingly treat no-SPF mail as suspicious.",
      fix: "Publish one TXT record at the domain root listing your senders, e.g. v=spf1 include:_spf.google.com -all — use the include your provider specifies.",
      records: all,
    };
  }
  const spf = spfs[0];
  const lookupCount = (spf.match(/\b(include:|a:|mx:|ptr:|exists:|redirect=)/gi) ?? []).length;
  if (/\s\+all\s*$|\s\+all\b/i.test(spf)) {
    return {
      ...base, status: "fail", headline: "SPF passes everyone (+all)",
      detail: "The record ends in +all, which authorizes the entire internet to send as this domain. SPF is present but protects nothing.",
      fix: "Change the ending to -all (hard fail) or ~all (soft fail) once every legitimate sender is included.",
      records: spfs,
    };
  }
  if (lookupCount > 10) {
    return {
      ...base, status: "fail", headline: `${lookupCount} DNS lookups — over the SPF limit`,
      detail: "SPF allows at most 10 DNS lookups while evaluating a record; this one needs more, so receivers return permerror and SPF fails.",
      fix: "Flatten the record (replace includes with the resolved ip4/ip6 ranges) or drop senders you no longer use.",
      records: spfs,
    };
  }
  if (/\s-all\s*$/.test(spf.trim())) {
    return {
      ...base, status: "pass", headline: "SPF present with a hard fail (-all)",
      detail: "Listed senders are authorized and everyone else is told to reject. This is the strict, correct ending — as long as every service that sends for you is included.",
      records: spfs,
    };
  }
  if (/\s~all\s*$/.test(spf.trim())) {
    return {
      ...base, status: "warn", headline: "SPF present, soft fail (~all)",
      detail: "Unauthorized senders are flagged, not rejected. Fine while you're still inventorying senders; weaker than -all as a final state.",
      fix: "Once every legitimate sender is in the record, tighten ~all to -all.",
      records: spfs,
    };
  }
  if (/\s\?all\b/.test(spf)) {
    return {
      ...base, status: "warn", headline: "SPF present, neutral (?all)",
      detail: "?all tells receivers 'no opinion' about other senders — SPF that shrugs. It authorizes your listed senders but deters no forger.",
      fix: "Move to ~all while auditing, then -all.",
      records: spfs,
    };
  }
  return { ...base, status: "warn", headline: "SPF record found", detail: "A v=spf1 record exists but has no recognizable 'all' ending, which leaves receiver behavior up to interpretation.", fix: "End the record with -all (or ~all while auditing senders).", records: spfs };
}

// ------------------------------------------------------------------ DMARC

export function gradeDmarc(res: DohResponse | null): CheckGrade {
  const base = { id: "dmarc" as const, label: "DMARC — what happens to forgeries?" };
  if (!res) return { ...base, status: "unknown", headline: "Couldn't check", detail: "The DNS lookup didn't answer, so DMARC is unverified — try again.", records: [] };
  const records = txtRecords(res).filter((t) => /^v=DMARC1/i.test(t.trim()));
  if (isNxDomain(res)) return { ...base, status: "fail", headline: "Domain doesn't exist in DNS", detail: "NXDOMAIN at _dmarc — check the spelling of the main domain first.", records: [] };
  if (!records.length) {
    return {
      ...base, status: "fail", headline: "No DMARC record",
      detail: "Without DMARC at _dmarc.<domain>, forged mail that fails SPF/DKIM has no published policy — receivers guess, and your domain gets no failure reports.",
      fix: "Add a TXT record at _dmarc with v=DMARC1; p=none; rua=mailto:you@example.com to start monitoring, then step p= up to quarantine and reject.",
      records: [],
    };
  }
  const rec = records[0];
  const policy = rec.match(/\bp=(none|quarantine|reject)\b/i)?.[1].toLowerCase();
  const pct = rec.match(/\bpct=(\d{1,3})/i)?.[1];
  const hasRua = /\brua=/i.test(rec);
  if (policy === "reject") {
    return { ...base, status: "pass", headline: "DMARC p=reject — forgeries are refused", detail: "The strongest policy: mail that fails alignment is rejected outright." + (hasRua ? " Aggregate reports are configured, so you can see who's sending as you." : " Consider adding rua= so you receive aggregate reports."), records };
  }
  if (policy === "quarantine") {
    return { ...base, status: "warn", headline: "DMARC p=quarantine — forgeries go to spam", detail: "A real policy, one step from the strongest." + (pct && pct !== "100" ? ` It only applies to ${pct}% of failing mail (pct=${pct}).` : ""), fix: "When your reports look clean, raise to p=reject (and pct=100 if set lower).", records };
  }
  if (policy === "none") {
    return { ...base, status: "warn", headline: "DMARC p=none — monitoring only", detail: "p=none collects reports but tells receivers to deliver forgeries anyway. It's the correct first step, not a destination." + (hasRua ? "" : " No rua= is set, so you're not even receiving the reports — add one."), fix: "After a few weeks of clean aggregate reports, step up: p=quarantine, then p=reject.", records };
  }
  return { ...base, status: "warn", headline: "DMARC record found, policy unclear", detail: "A v=DMARC1 record exists but no readable p= policy was found in it — receivers may treat it as invalid.", fix: "Make sure the record contains an explicit p=none, p=quarantine, or p=reject tag.", records };
}

// ------------------------------------------------------------------- DKIM

/** Selectors probed when the user doesn't supply one. */
export const COMMON_DKIM_SELECTORS = [
  "google", "default", "selector1", "selector2", "s1", "s2", "k1", "k2",
  "mail", "dkim", "smtpapi", "mandrill", "pm", "fm1", "sig1", "key1", "m1",
];

export interface DkimFinding {
  selector: string;
  record: string;
  hasKey: boolean;
}

export function dkimFindings(selectorResults: { selector: string; res: DohResponse | null }[]): DkimFinding[] {
  const findings: DkimFinding[] = [];
  for (const { selector, res } of selectorResults) {
    for (const txt of txtRecords(res)) {
      if (/v=DKIM1/i.test(txt) || /\bp=/.test(txt)) {
        findings.push({ selector, record: txt, hasKey: /\bp=[A-Za-z0-9+/=]{20,}/.test(txt.replace(/\s+/g, "")) });
      }
    }
  }
  return findings;
}

export function gradeDkim(findings: DkimFinding[], probedAll: boolean, customSelector: string | null): CheckGrade {
  const base = { id: "dkim" as const, label: "DKIM — is outgoing mail signed?" };
  const records = findings.map((f) => `${f.selector}._domainkey → ${f.record}`);
  if (findings.length) {
    const revoked = findings.filter((f) => !f.hasKey);
    if (revoked.length === findings.length) {
      return { ...base, status: "warn", headline: "DKIM record(s) found but key is empty/revoked", detail: "A DKIM record with an empty p= tag is a revoked key — mail signed with it will fail verification.", fix: "Republish the public key from your mail provider, or remove the dead selector record.", records };
    }
    return {
      ...base, status: "pass",
      headline: `DKIM key published (${findings.map((f) => f.selector).join(", ")})`,
      detail: "A public key is published, so receivers can verify signatures for that selector. Note: DNS proves the key exists — only the sender's server configuration proves mail is actually being signed with it.",
      records,
    };
  }
  return {
    ...base, status: "unknown",
    headline: customSelector ? `No DKIM record at selector "${customSelector}"` : "No DKIM key found at common selectors",
    detail: probedAll
      ? "DKIM selectors are arbitrary names chosen by each mail provider, so DNS alone can't prove a domain doesn't sign — only that none of the common selectors publish a key. If your provider gave you a selector (it looks like 'selector1' or 'google'), enter it above and check again."
      : "The probe didn't complete, so DKIM is unverified.",
    fix: "Find your selector in your mail provider's DKIM settings page and check it directly — that's the only complete verification short of inspecting a real message's headers.",
    records: [],
  };
}
