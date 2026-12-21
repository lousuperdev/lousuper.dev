// Password policy builder + JWT audit — the governance half of the Lab.
// The builder turns settings into a written policy an organization can
// actually adopt (and a checker that enforces exactly those settings on a
// password typed locally). The JWT audit reads a token the visitor already
// holds and flags the weaknesses auditors look for. Neither generates,
// verifies, or attacks anything.

import { decodeJwt } from "./web";
import type { LabFinding } from "./seclab";

// -------------------------------------------------------- Policy builder ---

export interface PolicyOptions {
  minLength: number;
  requireLower: boolean;
  requireUpper: boolean;
  requireDigit: boolean;
  requireSymbol: boolean;
  /** 0 = passwords never expire on a schedule. */
  maxAgeDays: number;
  /** How many previous passwords are remembered and refused. */
  historyCount: number;
  /** Refuse passwords known to appear in public breach corpora. */
  blockBreached: boolean;
  /** Require a second factor for sign-in. */
  requireMfa: boolean;
}

export const DEFAULT_POLICY: PolicyOptions = {
  minLength: 14,
  requireLower: true,
  requireUpper: true,
  requireDigit: true,
  requireSymbol: false,
  maxAgeDays: 0,
  historyCount: 5,
  blockBreached: true,
  requireMfa: true,
};

export function buildPolicyStatement(o: PolicyOptions): string {
  const classes: string[] = [];
  if (o.requireLower) classes.push("lowercase letters");
  if (o.requireUpper) classes.push("uppercase letters");
  if (o.requireDigit) classes.push("digits");
  if (o.requireSymbol) classes.push("symbols");
  const lines: string[] = [];
  lines.push("PASSWORD POLICY");
  lines.push("");
  lines.push(`1. Length & composition. Every password must be at least ${o.minLength} characters long.` +
    (classes.length
      ? ` It must contain characters from each of these classes: ${classes.join(", ")}. Length matters more than complexity theater — passphrases are explicitly welcome.`
      : " No character-class composition rules apply; length is the control."));
  lines.push(o.maxAgeDays > 0
    ? `2. Rotation. Passwords must be changed at least every ${o.maxAgeDays} days, and immediately upon any suspicion of compromise.`
    : "2. Rotation. Passwords do NOT expire on a schedule. They must be changed immediately upon any suspicion of compromise. (Scheduled expiry pushes people toward predictable patterns — current NIST SP 800-63B guidance is to rotate on evidence, not on the calendar.)");
  lines.push(o.historyCount > 0
    ? `3. History. The system remembers the last ${o.historyCount} passwords per account; none of them may be reused.`
    : "3. History. No password-history restriction applies.");
  lines.push(o.blockBreached
    ? "4. Breach screening. New passwords are screened against corpora of passwords known from public data breaches (using a k-anonymity lookup that never reveals the password). A password that has appeared in a breach is refused, however complex it looks."
    : "4. Breach screening. Not applied. (Consider enabling it: a password in a breach corpus is a password attackers try first, however complex it looks.)");
  lines.push(o.requireMfa
    ? "5. Second factor. Passwords are never the only factor. Every account must also require a second factor (authenticator app or hardware key preferred; SMS only where nothing stronger is possible)."
    : "5. Second factor. Not required by this policy. (A password alone is a single point of failure — requiring a second factor is the highest-value line in any policy.)");
  lines.push("6. Handling. Passwords are stored only as salted, slow-hash digests (Argon2id or bcrypt). They are never written down in shared places, never sent by email or chat, and never shared between people — every person has their own account.");
  return lines.join("\n");
}

export interface PolicyCheck {
  rule: string;
  ok: boolean;
  detail: string;
}

export function checkAgainstPolicy(password: string, o: PolicyOptions): PolicyCheck[] {
  const checks: PolicyCheck[] = [];
  checks.push({
    rule: `At least ${o.minLength} characters`,
    ok: password.length >= o.minLength,
    detail: `${password.length} character${password.length === 1 ? "" : "s"}`,
  });
  const classChecks: [boolean, string, RegExp][] = [
    [o.requireLower, "Contains a lowercase letter", /[a-z]/],
    [o.requireUpper, "Contains an uppercase letter", /[A-Z]/],
    [o.requireDigit, "Contains a digit", /[0-9]/],
    [o.requireSymbol, "Contains a symbol", /[^A-Za-z0-9]/],
  ];
  for (const [required, rule, re] of classChecks) {
    if (required) checks.push({ rule, ok: re.test(password), detail: re.test(password) ? "Present" : "Missing" });
  }
  return checks;
}

// -------------------------------------------------------------- JWT audit ----

export function auditJwt(token: string, nowMs: number = Date.now()): LabFinding[] {
  let decoded;
  try {
    decoded = decodeJwt(token);
  } catch (e) {
    return [{ severity: "bad", title: "Not a readable JWT", detail: e instanceof Error ? e.message : "Decoding failed." }];
  }
  const { header, payload } = decoded;
  const findings: LabFinding[] = [];
  const alg = typeof header.alg === "string" ? header.alg : null;
  if (!alg) {
    findings.push({ severity: "bad", title: "No alg in the header", detail: "A token that doesn't declare its algorithm invites confusion attacks. Verifiers should pin the expected algorithm, never take it from the token." });
  } else if (alg.toLowerCase() === "none") {
    findings.push({ severity: "bad", title: "alg=none — the token is unsigned by design", detail: "The 'none' algorithm means anyone can mint this token with any claims they like. Any service accepting it has no authentication at all." });
  }
  if (decoded.signature === "" && alg && alg.toLowerCase() !== "none") {
    findings.push({ severity: "bad", title: "Empty signature on a signed-algorithm token", detail: "The header claims a signature algorithm but the signature segment is empty — this token proves nothing." });
  }
  if (typeof payload.exp !== "number") {
    findings.push({ severity: "warn", title: "No expiry (exp) claim", detail: "A token without an expiry never dies. If it leaks, it works forever. Short-lived tokens with refresh are the professional shape." });
  } else {
    if (payload.exp * 1000 < nowMs) {
      findings.push({ severity: "warn", title: "Expired", detail: "This token's lifetime has ended — a correct verifier rejects it. (For an audit sample that's fine; for a live session it means re-authenticate.)" });
    }
    if (typeof payload.iat === "number") {
      const lifetimeH = (payload.exp - payload.iat) / 3600;
      if (lifetimeH > 24) {
        findings.push({ severity: "warn", title: `Long-lived: ${Math.round(lifetimeH)} hours between issue and expiry`, detail: "Access tokens are usually minutes-to-hours. A multi-day token is a standing credential — if it leaks, the window to abuse it is the whole lifetime." });
      }
      if (payload.iat * 1000 > nowMs + 60000) {
        findings.push({ severity: "warn", title: "Issued-at is in the future", detail: "Either the issuer's clock is wrong or the token was pre-minted. Clock skew breaks validation in ways that produce very confusing outages." });
      }
    }
  }
  if (alg && /^HS(256|384|512)$/.test(alg)) {
    findings.push({ severity: "warn", title: `${alg} — a symmetric (shared-secret) algorithm`, detail: "Anyone who can verify these tokens holds the secret that can also MINT them. Fine inside one service that both issues and verifies; a footgun when verifiers are distributed. Asymmetric algorithms (RS256/ES256) separate minting from verifying." });
  }
  const SENSITIVE = /pass(word)?|secret|ssn|social|credit|card|cvv|private_?key/i;
  const sensitiveKeys = Object.keys(payload).filter((k) => SENSITIVE.test(k));
  if (sensitiveKeys.length > 0) {
    findings.push({ severity: "bad", title: `Sensitive data in the payload: ${sensitiveKeys.join(", ")}`, detail: "A JWT payload is base64, not encryption — anyone holding the token can read every claim. Secrets and personal data never belong in one." });
  }
  if (findings.length === 0) {
    findings.push({ severity: "good", title: "Nothing to flag", detail: "Declared algorithm, signature present, expiry set with a sane lifetime, no sensitive claims riding along. Remember what this audit cannot do: it cannot verify the signature — that takes the issuer's key, on the server, every time." });
  }
  return findings;
}
