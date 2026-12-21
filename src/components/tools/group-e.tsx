"use client";

import { useEffect, useMemo, useState } from "react";
import { generatePassword, hashText, identifyHash, analyzePassword, type PasswordOptions } from "@/lib/tools/generators";
import { checkCandidates, type CandidateMatch } from "@/lib/tools/seclab";
import { analyzeEmailHeaders, extractIocs, iocCount, defangUrl, buildCsp, cspWarnings, CSP_SOURCES, type CspOptions } from "@/lib/tools/security";
import { ActionButton, CopyButton, Field, StatGrid, inputClass, textareaClass } from "@/components/ui";

export function PasswordGenerator() {
  const [opts, setOpts] = useState<PasswordOptions>({
    length: 20, lowercase: true, uppercase: true, digits: true, symbols: true, excludeAmbiguous: false,
  });
  const [pw, setPw] = useState(() => generatePassword(opts));
  const set = (patch: Partial<PasswordOptions>) => {
    const next = { ...opts, ...patch };
    setOpts(next);
    setPw(generatePassword(next));
  };
  const strength = useMemo(() => (pw ? analyzePassword(pw) : null), [pw]);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <code className="flex-1 break-all rounded-lg border border-line bg-void px-4 py-3 font-mono text-base text-cyan-200">{pw || "(select at least one character set)"}</code>
        <CopyButton text={pw} />
        <ActionButton primary onClick={() => setPw(generatePassword(opts))}>Regenerate</ActionButton>
      </div>
      {strength && <p className="text-sm text-zinc-400">Estimated entropy: <span className="text-zinc-200">{strength.entropyBits} bits</span> — {strength.label}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Length: ${opts.length}`}>
          <input type="range" min={8} max={64} value={opts.length} onChange={(e) => set({ length: +e.target.value })} className="w-full accent-cyan-500" />
        </Field>
        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-6">
          {(
            [
              ["lowercase", "a–z"],
              ["uppercase", "A–Z"],
              ["digits", "0–9"],
              ["symbols", "Symbols"],
              ["excludeAmbiguous", "Exclude ambiguous (Il1O0)"],
            ] as [keyof PasswordOptions, string][]
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" checked={Boolean(opts[key])} onChange={(e) => set({ [key]: e.target.checked })} className="accent-cyan-500" />
              {label}
            </label>
          ))}
        </div>
      </div>
      <p className="text-xs text-zinc-500">Generated locally with the Web Crypto API. Nothing leaves your browser.</p>
    </div>
  );
}

export function HashGenerator() {
  const [input, setInput] = useState("hello world");
  const [hashes, setHashes] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const out: Record<string, string> = {};
      for (const alg of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const) {
        out[alg] = await hashText(input, alg);
      }
      if (!cancelled) setHashes(out);
    })();
    return () => { cancelled = true; };
  }, [input]);
  return (
    <div className="space-y-4">
      <Field label="Input text">
        <textarea className={textareaClass} rows={4} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      </Field>
      <div className="space-y-2">
        {Object.entries(hashes).map(([alg, hex]) => (
          <div key={alg} className="flex items-start gap-3 rounded-lg border border-line bg-void px-3 py-2">
            <span className="w-20 shrink-0 pt-0.5 font-mono text-xs font-semibold text-zinc-400">{alg}</span>
            <code className="flex-1 break-all font-mono text-xs leading-relaxed text-zinc-100">{hex}</code>
            <CopyButton text={hex} />
          </div>
        ))}
      </div>
      <p className="text-xs text-zinc-500">Note: SHA-1 is shown for compatibility checks only — it is collision-broken and should not protect anything new.</p>
    </div>
  );
}

export function HashIdentifier() {
  const [hash, setHash] = useState("");
  const candidates = useMemo(() => (hash.trim() ? identifyHash(hash) : []), [hash]);
  const [ownList, setOwnList] = useState("");
  const [checkState, setCheckState] = useState<"idle" | "running" | "done">("idle");
  const [match, setMatch] = useState<CandidateMatch | null>(null);
  const [checkedCount, setCheckedCount] = useState(0);
  const runCheck = async () => {
    setCheckState("running");
    const r = await checkCandidates(hash, ownList.split(/\r?\n/));
    setMatch(r.match);
    setCheckedCount(r.checked);
    setCheckState("done");
  };
  return (
    <div className="space-y-4">
      <Field label="Hash to identify">
        <input className={inputClass + " font-mono"} value={hash} onChange={(e) => setHash(e.target.value)} placeholder="5d41402abc4b2a76b9719d911017c592" spellCheck={false} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {[
          ["MD5 sample", "5d41402abc4b2a76b9719d911017c592"],
          ["SHA-256 sample", "b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9"],
          ["bcrypt sample", "$2b$12$LJ3m4y9cLYpQapfLpJkbHreTQdPfRwKQ9ZQ9ZQ9ZQ9ZQ9ZQ9ZQ9ZQ9Z"],
        ].map(([label, sample]) => (
          <button key={label} type="button" onClick={() => setHash(sample)} className="rounded-full border border-line px-3 py-1 text-xs text-zinc-300 hover:bg-pane2">{label}</button>
        ))}
      </div>
      {candidates.length > 0 && (
        <div className="space-y-2">
          {candidates.map((c, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border border-line bg-void px-3 py-2">
              <div>
                <p className="text-sm font-medium text-zinc-100">{c.name}</p>
                <p className="text-xs text-zinc-500">{c.note}</p>
              </div>
              <span className={c.likelihood === "high" ? "rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-xs font-medium text-cyan-300" : "rounded-full bg-pane2 px-2.5 py-0.5 text-xs text-zinc-400"}>
                {c.likelihood}
              </span>
            </div>
          ))}
          <p className="text-xs text-zinc-500">Identification is by length and format only — many algorithms share output sizes, so treat results as candidates, not proof.</p>
        </div>
      )}
      <div className="border-t border-line pt-4">
        <Field label="Check your own candidates — paste words or passwords you suspect (one per line)">
          <textarea className={textareaClass} rows={4} value={ownList} onChange={(e) => setOwnList(e.target.value)} spellCheck={false} placeholder={"hello\nletmein\ncorrect horse battery staple"} />
        </Field>
        <div className="mt-2 flex items-center gap-3">
          <ActionButton primary onClick={runCheck}>Check my list against this hash</ActionButton>
          {checkState === "running" && <span className="text-sm text-zinc-400">Hashing locally…</span>}
        </div>
        {checkState === "done" && (
          match ? (
            <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
              Match found: <span className="font-mono">{match.candidate}</span> — hashed with {match.algorithm}, it produces exactly this digest. If this is a password from a system you run, it is now a known password: rotate it everywhere it was used.
            </p>
          ) : (
            <p className="mt-2 text-sm text-zinc-400">No match among the {checkedCount} candidate{checkedCount === 1 ? "" : "s"} you provided. This tool checks your list exactly as written — it does not guess, mutate, or expand it, and the list never leaves this tab.</p>
          )
        )}
        <p className="mt-2 text-xs text-zinc-500">For auditing your own artifacts: a digest you recovered from your own system, checked against candidates you supply. Works for unsalted MD5 and SHA-1/256/384/512 digests.</p>
      </div>
    </div>
  );
}

export function PasswordStrength() {
  const [pw, setPw] = useState("");
  const result = useMemo(() => (pw ? analyzePassword(pw) : null), [pw]);
  const barColors = ["bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-lime-500", "bg-emerald-500"];
  return (
    <div className="space-y-4">
      <Field label="Password to analyze (never sent anywhere — analysis runs in your browser)">
        <input type="text" autoComplete="off" className={inputClass + " font-mono"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Type or paste a password" />
      </Field>
      {result && (
        <div className="space-y-4">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium text-zinc-200">{result.label}</span>
              <span className="text-zinc-400">{result.entropyBits} bits of entropy</span>
            </div>
            <div className="flex gap-1" role="img" aria-label={`Strength: ${result.label}`}>
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className={`h-2 flex-1 rounded ${i <= result.score ? barColors[result.score] : "bg-pane2"}`} />
              ))}
            </div>
          </div>
          <StatGrid
            stats={[
              { label: "Estimated crack time (offline, fast hash)", value: result.crackTimeDisplay },
              { label: "Length", value: String(pw.length) },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-zinc-200">Policy checks</h3>
              <ul className="space-y-1.5">
                {result.checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-sm">
                    <span className={c.passed ? "text-emerald-400" : "text-red-400"} aria-hidden>{c.passed ? "✓" : "✗"}</span>
                    <span className="text-zinc-300">{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-zinc-200">Feedback</h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-300">
                {result.feedback.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function EmailHeaderAnalyzer() {
  const [raw, setRaw] = useState("");
  const [analysis, setAnalysis] = useState<ReturnType<typeof analyzeEmailHeaders> | null>(null);
  const sample = [
    "Return-Path: <bounce@bulk-sender.example>",
    "Received: from mail.bulk-sender.example (203.0.113.10) by mx.example.com with ESMTPS; Tue, 10 Dec 2026 09:14:00 -0600",
    "Received: from laptop.local (198.51.100.23) by mail.bulk-sender.example with SMTP; Tue, 10 Dec 2026 09:13:41 -0600",
    "Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=bulk-sender.example; dkim=pass header.d=bulk-sender.example; dmarc=pass header.from=example.com",
    "From: Example Team <hello@example.com>",
    "Reply-To: replies@other-domain.example",
    "To: you@example.org",
    "Subject: Your receipt",
    "Date: Tue, 10 Dec 2026 09:13:40 -0600",
    "Message-ID: <abc123@bulk-sender.example>",
  ].join("\n");
  return (
    <div className="space-y-4">
      <Field label="Raw headers (paste from “Show original” / “View source”)">
        <textarea className={textareaClass} rows={9} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} placeholder="Received: from …" />
      </Field>
      <div className="flex gap-2">
        <ActionButton primary onClick={() => setAnalysis(analyzeEmailHeaders(raw))}>Analyze</ActionButton>
        <ActionButton onClick={() => { setRaw(sample); setAnalysis(analyzeEmailHeaders(sample)); }}>Load sample</ActionButton>
      </div>
      {analysis && (
        <div className="space-y-5">
          <StatGrid
            stats={[
              { label: "From", value: analysis.from ?? "—" },
              { label: "To", value: analysis.to ?? "—" },
              { label: "Subject", value: analysis.subject ?? "—" },
              { label: "Date", value: analysis.date ?? "—" },
              { label: "Return-Path", value: analysis.returnPath ?? "—" },
              { label: "Reply-To", value: analysis.replyTo ?? "—" },
              { label: "Message-ID", value: analysis.messageId ?? "—" },
              { label: "Hops", value: String(analysis.hops.length) },
            ]}
          />
          {analysis.warnings.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2">
              <p className="text-sm font-semibold text-amber-300">Things worth a second look</p>
              {analysis.warnings.map((w, i) => <p key={i} className="text-sm text-amber-200/90">{w}</p>)}
            </div>
          )}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-zinc-200">Authentication results</h3>
            {analysis.authResults.length ? (
              <div className="flex flex-wrap gap-2">
                {analysis.authResults.map((a, i) => (
                  <span key={i} className={`rounded-full px-3 py-1 font-mono text-xs ${a.result === "pass" ? "bg-emerald-500/15 text-emerald-300" : a.result === "fail" ? "bg-red-500/15 text-red-300" : "bg-pane2 text-zinc-300"}`}>
                    {a.mechanism}: {a.result}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-400">None present.</p>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-zinc-200">Delivery path (most recent first)</h3>
            <ol className="space-y-2">
              {analysis.hops.map((h, i) => (
                <li key={i} className="rounded-lg border border-line bg-void px-3 py-2 text-sm">
                  <span className="font-mono text-cyan-300">#{i + 1}</span>{" "}
                  <span className="text-zinc-300">from <span className="font-mono">{h.from ?? "?"}</span> by <span className="font-mono">{h.by ?? "?"}</span>{h.with ? <> via {h.with}</> : null}</span>
                  {h.date && <span className="block text-xs text-zinc-500">{h.date}</span>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

export function IocExtractor() {
  const [input, setInput] = useState("");
  const [defang, setDefang] = useState(false);
  const results = useMemo(() => extractIocs(input), [input]);
  const total = iocCount(results);
  const sections: [string, string[]][] = [
    ["IPv4 addresses", results.ipv4],
    ["IPv6 addresses", results.ipv6],
    ["Domains", results.domains],
    ["URLs", results.urls],
    ["Email addresses", results.emails],
    ["MD5", results.md5],
    ["SHA-1", results.sha1],
    ["SHA-256", results.sha256],
    ["SHA-512", results.sha512],
    ["CVEs", results.cves],
  ];
  const allText = sections
    .filter(([, v]) => v.length)
    .map(([label, v]) => `# ${label}\n${(defang ? v.map((x) => (x.startsWith("http") ? defangUrl(x) : x.replace(/\./g, "[.]"))) : v).join("\n")}`)
    .join("\n\n");
  return (
    <div className="space-y-4">
      <Field label="Paste a log, report, or email body — defanged indicators (hxxp, [.]) are understood">
        <textarea className={textareaClass} rows={8} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} placeholder="Suspicious connection to hxxps://bad[.]example/x from 203.0.113.55, hash 44d88612fea8a8f36de82e1278abb02f…" />
      </Field>
      <div className="flex items-center gap-3">
        <p className="text-sm text-zinc-300">{total} indicator{total === 1 ? "" : "s"} found</p>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={defang} onChange={(e) => setDefang(e.target.checked)} className="accent-cyan-500" /> Defang output
        </label>
        <div className="ml-auto"><CopyButton text={allText} label="Copy all" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map(([label, values]) => (
          <div key={label} className="rounded-lg border border-line bg-void p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{label} ({values.length})</h3>
              {values.length > 0 && <CopyButton text={values.join("\n")} label="Copy" />}
            </div>
            {values.length ? (
              <ul className="space-y-1 break-all font-mono text-xs text-zinc-200">
                {values.map((v) => <li key={v}>{defang && (v.startsWith("http") || v.includes(".")) ? (v.startsWith("http") ? defangUrl(v) : v.replace(/\./g, "[.]")) : v}</li>)}
              </ul>
            ) : (
              <p className="text-xs text-zinc-600">None</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const EMPTY_CSP: CspOptions = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", "data:"],
  connectSrc: ["'self'"],
  fontSrc: ["'self'"],
  frameAncestors: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  objectSrc: ["'none'"],
  upgradeInsecureRequests: true,
  blockAllMixedContent: false,
};

export function CspGenerator() {
  const [opts, setOpts] = useState<CspOptions>(EMPTY_CSP);
  const policy = useMemo(() => buildCsp(opts), [opts]);
  const warnings = useMemo(() => cspWarnings(opts), [opts]);
  const toggle = (key: keyof CspOptions, value: string) => {
    setOpts((o) => {
      const arr = (o[key] as string[]).includes(value)
        ? (o[key] as string[]).filter((v) => v !== value)
        : [...(o[key] as string[]), value];
      return { ...o, [key]: arr };
    });
  };
  const directives: [keyof CspOptions, string][] = [
    ["defaultSrc", "default-src"],
    ["scriptSrc", "script-src"],
    ["styleSrc", "style-src"],
    ["imgSrc", "img-src"],
    ["connectSrc", "connect-src"],
    ["fontSrc", "font-src"],
    ["frameAncestors", "frame-ancestors"],
    ["baseUri", "base-uri"],
    ["formAction", "form-action"],
    ["objectSrc", "object-src"],
  ];
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        {directives.map(([key, name]) => (
          <div key={key} className="flex flex-wrap items-center gap-2">
            <span className="w-36 shrink-0 font-mono text-xs text-zinc-400">{name}</span>
            {CSP_SOURCES.map((src) => (
              <button
                key={src}
                type="button"
                aria-pressed={(opts[key] as string[]).includes(src)}
                onClick={() => toggle(key, src)}
                className={
                  (opts[key] as string[]).includes(src)
                    ? "rounded-full border border-cyan-500 bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] text-cyan-200"
                    : "rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-zinc-400 hover:bg-pane2"
                }
              >
                {src}
              </button>
            ))}
          </div>
        ))}
        <div className="flex gap-5 pt-1">
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={opts.upgradeInsecureRequests} onChange={(e) => setOpts((o) => ({ ...o, upgradeInsecureRequests: e.target.checked }))} className="accent-cyan-500" />
            upgrade-insecure-requests
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={opts.blockAllMixedContent} onChange={(e) => setOpts((o) => ({ ...o, blockAllMixedContent: e.target.checked }))} className="accent-cyan-500" />
            block-all-mixed-content
          </label>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-200">Your header</h3>
          <CopyButton text={`Content-Security-Policy: ${policy}`} />
        </div>
        <code className="block break-all rounded-lg border border-line bg-void px-3 py-2 font-mono text-xs leading-relaxed text-cyan-200">
          Content-Security-Policy: {policy}
        </code>
      </div>
      {warnings.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2">
          {warnings.map((w, i) => <p key={i} className="text-sm text-amber-200/90">{w}</p>)}
        </div>
      )}
    </div>
  );
}
