"use client";

import { useMemo, useState } from "react";
import {
  analyzeAccessLog,
  analyzeAuthLog,
  type LabFinding,
} from "@/lib/tools/seclab";
import { parseNmapXml, type NmapReport } from "@/lib/tools/seclab-xml";
import { parseCertificate, certFindings, type CertInfo } from "@/lib/tools/seclab-cert";
import {
  DEFAULT_POLICY,
  buildPolicyStatement,
  checkAgainstPolicy,
  type PolicyOptions,
} from "@/lib/tools/seclab-policy";
import { ActionButton, CopyButton, ErrorBox, Field, OutputBox, StatGrid, inputClass, textareaClass } from "@/components/ui";

// Shared severity rendering for the whole Lab: words, not just colors.
export const SEVERITY_WORD: Record<LabFinding["severity"], string> = {
  good: "Looks good",
  warn: "Worth fixing",
  bad: "Fix this",
};

export function FindingsList({ findings }: { findings: LabFinding[] }) {
  if (findings.length === 0) return null;
  const order = { bad: 0, warn: 1, good: 2 } as const;
  const sorted = [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
  return (
    <div className="space-y-2">
      {sorted.map((f, i) => (
        <div key={i} className="rounded-lg border border-line bg-void px-3 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-zinc-100">{f.title}</p>
            <span
              className={
                f.severity === "bad"
                  ? "shrink-0 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300"
                  : f.severity === "warn"
                    ? "shrink-0 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300"
                    : "shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300"
              }
            >
              {SEVERITY_WORD[f.severity]}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">{f.detail}</p>
        </div>
      ))}
    </div>
  );
}

function FilePicker({ onText, label }: { onText: (text: string, name: string) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-zinc-300 hover:bg-pane2">
      <input
        type="file"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onText(await f.text(), f.name);
          e.target.value = "";
        }}
      />
      {label}
    </label>
  );
}

// ------------------------------------------------------------- Log analyzer -
const ACCESS_SAMPLE = [
  '192.0.2.10 - - [21/Dec/2026:10:00:01 +0000] "GET / HTTP/1.1" 200 1024 "-" "Mozilla/5.0"',
  '192.0.2.10 - - [21/Dec/2026:10:01:01 +0000] "GET /pricing HTTP/1.1" 200 2048 "-" "Mozilla/5.0"',
  '198.51.100.3 - - [21/Dec/2026:10:02:01 +0000] "POST /checkout HTTP/1.1" 500 64 "-" "Mozilla/5.0"',
  ...Array.from({ length: 12 }, (_, i) => `203.0.113.66 - - [21/Dec/2026:11:0${i % 10}:0${i % 6} +0000] "GET /probe-${i} HTTP/1.1" 404 128 "-" "curl/8.0"`),
].join("\n");

const AUTH_SAMPLE = [
  ...Array.from({ length: 22 }, (_, i) => `Dec 21 10:0${i % 10}:11 myhost sshd[${1000 + i}]: Failed password for root from 203.0.113.99 port ${50000 + i} ssh2`),
  `Dec 21 11:00:01 myhost sshd[2001]: Failed password for alice from 198.51.100.7 port 40001 ssh2`,
  `Dec 21 11:00:09 myhost sshd[2002]: Failed password for alice from 198.51.100.7 port 40002 ssh2`,
  `Dec 21 11:00:15 myhost sshd[2003]: Failed password for alice from 198.51.100.7 port 40003 ssh2`,
  `Dec 21 11:00:21 myhost sshd[2004]: Failed password for alice from 198.51.100.7 port 40004 ssh2`,
  `Dec 21 11:00:30 myhost sshd[2010]: Accepted password for alice from 198.51.100.7 port 40010 ssh2`,
].join("\n");

export function LogAnalyzer() {
  const [mode, setMode] = useState<"access" | "auth">("access");
  const [input, setInput] = useState("");
  const access = useMemo(() => (mode === "access" && input.trim() ? analyzeAccessLog(input) : null), [mode, input]);
  const auth = useMemo(() => (mode === "auth" && input.trim() ? analyzeAuthLog(input) : null), [mode, input]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["access", "auth"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={mode === m ? "rounded-full bg-fuchsia-500/20 px-3.5 py-1.5 text-sm font-medium text-fuchsia-200" : "rounded-full border border-line px-3.5 py-1.5 text-sm text-zinc-300 hover:bg-pane2"}
          >
            {m === "access" ? "Web access log (Apache / nginx)" : "SSH auth log (auth.log)"}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <ActionButton onClick={() => setInput(mode === "access" ? ACCESS_SAMPLE : AUTH_SAMPLE)}>Load sample</ActionButton>
          <FilePicker label="Open a log file" onText={(t) => setInput(t)} />
        </div>
      </div>
      <Field label={mode === "access" ? "Paste your access log (combined format)" : "Paste your auth.log"}>
        <textarea className={textareaClass} rows={8} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} placeholder={mode === "access" ? '203.0.113.10 - - [21/Dec/2026:10:00:01 +0000] "GET / HTTP/1.1" 200 1024 "-" "Mozilla/5.0"' : "Dec 21 10:00:11 myhost sshd[1001]: Failed password for root from 203.0.113.99 port 50000 ssh2"} />
      </Field>
      <p className="text-xs text-zinc-500">Your log is parsed in this tab and nowhere else — it is not uploaded, stored, or logged by us. Logs are sensitive: they name your users and your addresses, which is exactly why this tool works the way it does.</p>
      {access && (
        <div className="space-y-4">
          <StatGrid stats={[
            { label: "Lines", value: String(access.totalLines) },
            { label: "Parsed", value: String(access.parsed) },
            { label: "Unrecognized", value: String(access.unparsed) },
            { label: "Top talker", value: access.topIps[0] ? `${access.topIps[0].ip} (${access.topIps[0].count})` : "—" },
            { label: "4xx / 5xx", value: `${access.statusCounts["4xx"] ?? 0} / ${access.statusCounts["5xx"] ?? 0}` },
            { label: "Busiest error hour", value: access.busiestErrorHour ? `${access.busiestErrorHour.hour}:00 (${access.busiestErrorHour.errors})` : "—" },
          ]} />
          <FindingsList findings={access.findings} />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-line bg-void p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Top addresses (404s shown — probing leaves fingerprints)</h3>
              <ul className="space-y-1 font-mono text-xs text-zinc-200">
                {access.topIps.map((t) => <li key={t.ip} className="flex justify-between"><span>{t.ip}</span><span>{t.count} req · {t.notFound} × 404</span></li>)}
              </ul>
            </div>
            <div className="rounded-lg border border-line bg-void p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Top paths</h3>
              <ul className="space-y-1 font-mono text-xs text-zinc-200">
                {access.topPaths.map((t) => <li key={t.path} className="flex justify-between gap-3"><span className="truncate">{t.path}</span><span>{t.count}</span></li>)}
              </ul>
            </div>
          </div>
        </div>
      )}
      {auth && (
        <div className="space-y-4">
          <StatGrid stats={[
            { label: "Failed logins", value: String(auth.totalFailures) },
            { label: "Successful logins", value: String(auth.totalSuccesses) },
            { label: "Worst address", value: auth.failuresByIp[0] ? `${auth.failuresByIp[0].ip} (${auth.failuresByIp[0].count})` : "—" },
            { label: "Success after failures", value: String(auth.successAfterFailures.length) },
          ]} />
          <FindingsList findings={auth.findings} />
          {auth.failuresByIp.length > 0 && (
            <div className="rounded-lg border border-line bg-void p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">Failures by address</h3>
              <ul className="space-y-1 font-mono text-xs text-zinc-200">
                {auth.failuresByIp.map((t) => <li key={t.ip} className="flex justify-between gap-3"><span>{t.ip}</span><span>{t.count} · tried: {t.users.join(", ")}</span></li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------- Scan report reader -
export function ScanReportReader() {
  const [input, setInput] = useState("");
  const [report, setReport] = useState<NmapReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = (text: string) => {
    try {
      setReport(parseNmapXml(text));
      setError(null);
    } catch (e) {
      setReport(null);
      setError(e instanceof Error ? e.message : "That file could not be read.");
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <FilePicker label="Open an Nmap XML file (-oX)" onText={(t) => { setInput(t); run(t); }} />
        <ActionButton primary onClick={() => run(input)}>Read the report</ActionButton>
      </div>
      <Field label="…or paste the XML">
        <textarea className={textareaClass} rows={6} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} placeholder={'<?xml version="1.0"?>\n<nmaprun …>'} />
      </Field>
      <ErrorBox message={error} />
      <p className="text-xs text-zinc-500">This reader has never sent a packet. It reads the results of scans YOU ran against systems you own or are authorized to test — run nmap with -oX on your own rig and bring the file here.</p>
      {report && (
        <div className="space-y-4">
          <StatGrid stats={[
            { label: "Hosts up", value: String(report.hostsUp) },
            { label: "Hosts down", value: String(report.hostsDown) },
            { label: "Open ports", value: String(report.openPortCount) },
          ]} />
          <FindingsList findings={report.findings} />
          {report.hosts.map((h) => (
            <div key={h.address} className="rounded-lg border border-line bg-void p-3">
              <p className="font-mono text-sm text-zinc-100">{h.address}{h.hostname ? ` — ${h.hostname}` : ""}</p>
              {h.osGuess && <p className="text-xs text-zinc-500">OS guess: {h.osGuess}</p>}
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="text-xs uppercase tracking-wide text-zinc-500"><th className="py-1 pr-3">Port</th><th className="py-1 pr-3">State</th><th className="py-1 pr-3">Service</th><th className="py-1">What it means</th></tr></thead>
                  <tbody>
                    {h.ports.map((p) => (
                      <tr key={`${p.protocol}-${p.port}`} className="border-t border-line/60 align-top">
                        <td className="py-1.5 pr-3 font-mono text-zinc-200">{p.port}/{p.protocol}</td>
                        <td className="py-1.5 pr-3 text-zinc-300">{p.state}</td>
                        <td className="py-1.5 pr-3 text-zinc-300">{p.service}{p.product ? ` — ${p.product} ${p.version}` : ""}</td>
                        <td className="py-1.5 text-zinc-400">{p.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------------- Cert inspector ---
const SAMPLE_CERT = `-----BEGIN CERTIFICATE-----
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

export function CertInspector() {
  const [input, setInput] = useState("");
  const [cert, setCert] = useState<CertInfo | null>(null);
  const [fingerprint, setFingerprint] = useState("");
  const [error, setError] = useState<string | null>(null);
  const run = async (pem: string) => {
    try {
      const parsed = parseCertificate(pem);
      setCert(parsed);
      setError(null);
      const digest = await crypto.subtle.digest("SHA-256", parsed.der as BufferSource);
      setFingerprint([...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(":"));
    } catch (e) {
      setCert(null);
      setFingerprint("");
      setError(e instanceof Error ? e.message : "That certificate could not be read.");
    }
  };
  return (
    <div className="space-y-4">
      <Field label="Paste a PEM certificate">
        <textarea className={textareaClass + " font-mono"} rows={7} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} placeholder="-----BEGIN CERTIFICATE-----" />
      </Field>
      <div className="flex gap-2">
        <ActionButton primary onClick={() => run(input)}>Inspect</ActionButton>
        <ActionButton onClick={() => { setInput(SAMPLE_CERT); run(SAMPLE_CERT); }}>Load a sample (self-signed)</ActionButton>
      </div>
      <ErrorBox message={error} />
      {cert && (
        <div className="space-y-4">
          <FindingsList findings={certFindings(cert)} />
          <StatGrid stats={[
            { label: "Subject", value: cert.subjectString || "—" },
            { label: "Issuer", value: cert.issuerString || "—" },
            { label: "Serial", value: cert.serialHex },
            { label: "Valid from", value: cert.notBefore.toISOString().slice(0, 10) },
            { label: "Valid until", value: cert.notAfter.toISOString().slice(0, 10) },
            { label: "Days remaining", value: String(cert.daysRemaining) },
            { label: "Signature", value: cert.signatureAlgorithm },
            { label: "Key", value: `${cert.keyAlgorithm}${cert.keyDetail ? ` — ${cert.keyDetail}` : ""}` },
            { label: "CA certificate", value: cert.isCA === null ? "Not stated" : cert.isCA ? "Yes" : "No" },
          ]} />
          {cert.sans.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-zinc-400">Names it covers (SANs)</p>
              <div className="flex flex-wrap gap-1.5">
                {cert.sans.map((s) => <span key={s} className="rounded-full border border-line bg-void px-2.5 py-0.5 font-mono text-xs text-zinc-200">{s}</span>)}
              </div>
            </div>
          )}
          {cert.keyUsage.length > 0 && <p className="text-sm text-zinc-400">Key usage: {cert.keyUsage.join(", ")}</p>}
          {fingerprint && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-zinc-400">SHA-256 fingerprint</p>
              <div className="flex items-start gap-2">
                <code className="flex-1 break-all rounded-lg border border-line bg-void px-3 py-2 font-mono text-xs text-zinc-200">{fingerprint}</code>
                <CopyButton text={fingerprint} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------- Password policy builder -
export function PasswordPolicyBuilder() {
  const [opts, setOpts] = useState<PolicyOptions>(DEFAULT_POLICY);
  const [testPw, setTestPw] = useState("");
  const statement = useMemo(() => buildPolicyStatement(opts), [opts]);
  const checks = useMemo(() => (testPw ? checkAgainstPolicy(testPw, opts) : []), [testPw, opts]);
  const set = (patch: Partial<PolicyOptions>) => setOpts((o) => ({ ...o, ...patch }));
  const toggle = (key: keyof PolicyOptions, label: string) => (
    <label key={key} className="flex items-center gap-2 text-sm text-zinc-300">
      <input type="checkbox" checked={Boolean(opts[key])} onChange={(e) => set({ [key]: e.target.checked })} className="accent-fuchsia-500" />
      {label}
    </label>
  );
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Minimum length: ${opts.minLength} characters`}>
          <input type="range" min={8} max={32} value={opts.minLength} onChange={(e) => set({ minLength: +e.target.value })} className="w-full accent-fuchsia-500" />
        </Field>
        <Field label="Scheduled rotation">
          <select className={inputClass} value={opts.maxAgeDays} onChange={(e) => set({ maxAgeDays: +e.target.value })}>
            <option value={0}>Never on a schedule (NIST-style: rotate on suspicion)</option>
            <option value={90}>Every 90 days</option>
            <option value={180}>Every 180 days</option>
            <option value={365}>Every year</option>
          </select>
        </Field>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {toggle("requireLower", "Require lowercase")}
          {toggle("requireUpper", "Require uppercase")}
          {toggle("requireDigit", "Require a digit")}
          {toggle("requireSymbol", "Require a symbol")}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {toggle("blockBreached", "Screen against breach corpora")}
          {toggle("requireMfa", "Require a second factor")}
        </div>
        <Field label={`Remembered passwords (history): ${opts.historyCount}`}>
          <input type="range" min={0} max={24} value={opts.historyCount} onChange={(e) => set({ historyCount: +e.target.value })} className="w-full accent-fuchsia-500" />
        </Field>
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">Your policy, written out</p>
          <CopyButton text={statement} label="Copy the policy" />
        </div>
        <OutputBox value={statement} rows={12} />
      </div>
      <div className="rounded-lg border border-line bg-void p-3">
        <Field label="Try the checker — type a password and watch it judged by YOUR policy (it never leaves this tab)">
          <input type="password" className={inputClass + " font-mono"} value={testPw} onChange={(e) => setTestPw(e.target.value)} placeholder="Type a password to test" autoComplete="off" spellCheck={false} />
        </Field>
        {checks.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {checks.map((c) => (
              <li key={c.rule} className="flex items-center justify-between text-sm">
                <span className="text-zinc-300">{c.rule}</span>
                <span className={c.ok ? "text-emerald-300" : "text-rose-300"}>{c.ok ? "✓" : "✗"} {c.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-zinc-500">A policy is a promise an organization makes to itself. This one is written to be adopted as-is — adjust the settings until the document says what you actually intend to enforce.</p>
    </div>
  );
}
