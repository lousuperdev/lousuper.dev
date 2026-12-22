// Paste-Safe Secret Scrubber — pure logic. Finds likely secrets and PII in
// pasted text and swaps each for a stable placeholder, keeping a restore
// map that lives only in the visitor's tab. Detection is pattern-based and
// honest about it: it catches the common shapes, it is not a guarantee.

export interface Finding { kind: string; placeholder: string; original: string }
export interface ScrubResult { ok: true; text: string; findings: Finding[] } 
const MAX = 200_000;
function luhnOk(digits: string): boolean {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) { let d = digits.charCodeAt(i) - 48; if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; }
  return digits.length >= 13 && sum % 10 === 0;
}
interface Rule { kind: string; re: RegExp; validate?: (m: string) => boolean }
const RULES: Rule[] = [
  { kind: "PRIVATE_KEY", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { kind: "OPENAI_KEY", re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { kind: "ANTHROPIC_KEY", re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { kind: "GITHUB_TOKEN", re: /\b(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}\b/g },
  { kind: "AWS_KEY", re: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g },
  { kind: "SLACK_TOKEN", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { kind: "JWT", re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { kind: "BEARER", re: /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/g },
  { kind: "ASSIGNED_SECRET", re: /\b(?:api[_-]?key|apikey|secret|password|passwd|pwd|auth[_-]?token|access[_-]?token)\s*[:=]\s*["']?[^\s"']{8,}["']?/gi },
  { kind: "EMAIL", re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { kind: "CARD", re: /\b(?:\d[ -]?){13,19}\b/g, validate: (m) => luhnOk(m.replace(/[ -]/g, "")) },
  { kind: "SSN", re: /\b\d{3}-\d{2}-\d{4}\b/g },
  { kind: "PHONE", re: /(?:\+1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g },
  { kind: "IPV4", re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, validate: (m) => m.split(".").every(p => Number(p) <= 255) },
];
export function scrubText(input: string): ScrubResult | { ok: false; error: string } {
  if (input.length > MAX) return { ok: false, error: `That paste is over ${MAX.toLocaleString()} characters. Scrub it in smaller pieces so nothing gets silently dropped.` };
  if (!input.trim()) return { ok: false, error: "Paste something first — an empty box has no secrets to scrub." };
  let text = input; const findings: Finding[] = []; const seen = new Map<string, string>(); const counters = new Map<string, number>();
  for (const rule of RULES) {
    text = text.replace(rule.re, (m) => {
      if (rule.validate && !rule.validate(m)) return m;
      if (seen.has(m)) return seen.get(m)!;
      const n = (counters.get(rule.kind) ?? 0) + 1; counters.set(rule.kind, n);
      const placeholder = `[${rule.kind}_${n}]`;
      // For assigned secrets keep the key name visible: password=[ASSIGNED_SECRET_1]
      let replacement = placeholder;
      if (rule.kind === "ASSIGNED_SECRET") { const eq = m.match(/^[^:=]+[:=]\s*["']?/); if (eq) replacement = eq[0].replace(/["']$/, "") + placeholder; }
      if (rule.kind === "BEARER") replacement = "Bearer " + placeholder;
      seen.set(m, replacement); findings.push({ kind: rule.kind, placeholder, original: m }); return replacement;
    });
  }
  return { ok: true, text, findings };
}
export function restoreText(scrubbed: string, findings: Finding[]): string {
  let out = scrubbed;
  // Restore longest placeholders / assigned forms first
  for (const f of [...findings].reverse()) {
    // Assigned secrets and bearer tokens stored the full match; their visible form differs, handle by placeholder token
    out = out.split(f.placeholder).join(f.kind === "ASSIGNED_SECRET" ? f.original.replace(/^[^:=]+[:=]\s*["']?/, "") : f.kind === "BEARER" ? f.original.replace(/^Bearer\s+/, "") : f.original);
  }
  return out;
}
