"use client";

import { useEffect, useMemo, useState } from "react";
import { decodeJwt } from "@/lib/tools/web";
import { auditJwt } from "@/lib/tools/seclab-policy";
import { FindingsList } from "./group-seclab";
import { urlEncode, urlDecode, urlEncodeComponent } from "@/lib/tools/text";
import { ActionButton, CopyButton, ErrorBox, Field, OutputBox, StatGrid, inputClass, textareaClass } from "@/components/ui";

export function UrlTool() {
  const [input, setInput] = useState("https://example.com/search?q=hello world&lang=en");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const run = (kind: "encode" | "decode" | "component") => {
    try {
      setError(null);
      setOutput(kind === "encode" ? urlEncode(input) : kind === "decode" ? urlDecode(input) : urlEncodeComponent(input));
    } catch {
      setError("Input contains a malformed percent-encoding sequence.");
      setOutput("");
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={() => run("encode")}>Encode full URL</ActionButton>
        <ActionButton onClick={() => run("decode")}>Decode</ActionButton>
        <ActionButton onClick={() => run("component")}>Encode one value (strict)</ActionButton>
        <div className="ml-auto"><CopyButton text={output} /></div>
      </div>
      <ErrorBox message={error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Input">
          <textarea className={textareaClass} rows={6} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Output">
          <OutputBox value={output} rows={6} />
        </Field>
      </div>
    </div>
  );
}

export function JwtDecoder() {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<ReturnType<typeof decodeJwt> | null>(null);
  const run = () => {
    try {
      setDecoded(decodeJwt(token));
      setError(null);
    } catch (e) {
      setDecoded(null);
      setError(e instanceof Error ? e.message : "Could not decode token.");
    }
  };
  return (
    <div className="space-y-4">
      <Field label="JWT">
        <textarea className={textareaClass} rows={4} value={token} onChange={(e) => setToken(e.target.value)} placeholder="eyJhbGciOi…" spellCheck={false} />
      </Field>
      <div className="flex gap-2">
        <ActionButton primary onClick={run}>Decode</ActionButton>
        <ActionButton
          onClick={() => {
            setToken("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTUxNjIzOTAyMiwiZXhwIjoxOTk5OTk5OTk5fQ.demo-signature");
          }}
        >
          Load sample
        </ActionButton>
      </div>
      <ErrorBox message={error} />
      {decoded && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Header">
              <OutputBox value={JSON.stringify(decoded.header, null, 2)} rows={6} />
            </Field>
            <Field label="Payload">
              <OutputBox value={JSON.stringify(decoded.payload, null, 2)} rows={6} />
            </Field>
          </div>
          <StatGrid
            stats={[
              { label: "Algorithm", value: String(decoded.header.alg ?? "—") },
              { label: "Type", value: String(decoded.header.typ ?? "—") },
              { label: "Issued at", value: decoded.issuedAt ? decoded.issuedAt.toLocaleString() : "—" },
              { label: "Expires", value: decoded.expiresAt ? decoded.expiresAt.toLocaleString() : "—" },
              { label: "Status", value: decoded.expired === undefined ? "No exp claim" : decoded.expired ? "Expired" : "Not expired" },
              { label: "Signature", value: decoded.signature ? `${decoded.signature.slice(0, 16)}…` : "(empty)" },
            ]}
          />
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">Audit readout</p>
            <FindingsList findings={auditJwt(token)} />
          </div>
          <p className="text-xs text-zinc-500">
            Decoding only — a signature cannot be verified without the issuer&apos;s key. Never paste production tokens into any website, including this one.
          </p>
        </div>
      )}
    </div>
  );
}

export function RegexTester() {
  const [pattern, setPattern] = useState("\\b\\w+@\\w+\\.\\w+\\b");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("Contact ada@example.com or grace@lousuper.dev for details.");
  const result = useMemo(() => {
    try {
      const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
      const matches: { match: string; index: number; groups: string[] }[] = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard++ < 500) {
        matches.push({ match: m[0], index: m.index, groups: m.slice(1).map((g) => g ?? "") });
        if (m[0] === "") re.lastIndex++;
      }
      // Build highlighted segments.
      const segments: { text: string; hit: boolean }[] = [];
      let last = 0;
      for (const mm of matches) {
        if (mm.index > last) segments.push({ text: text.slice(last, mm.index), hit: false });
        segments.push({ text: mm.match, hit: true });
        last = mm.index + mm.match.length;
      }
      if (last < text.length) segments.push({ text: text.slice(last), hit: false });
      return { ok: true as const, matches, segments };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "Invalid regex" };
    }
  }, [pattern, flags, text]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Field label="Pattern">
          <input className={inputClass + " font-mono"} value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Flags">
          <input className={inputClass + " font-mono"} value={flags} onChange={(e) => setFlags(e.target.value.replace(/[^gimsuy]/g, ""))} spellCheck={false} />
        </Field>
      </div>
      <Field label="Test text">
        <textarea className={textareaClass} rows={5} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      </Field>
      <ErrorBox message={result.ok ? null : result.error} />
      {result.ok && (
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">
            {result.matches.length} match{result.matches.length === 1 ? "" : "es"}
          </p>
          <div className="whitespace-pre-wrap break-words rounded-lg border border-line bg-void p-3 font-mono text-sm leading-relaxed">
            {result.segments.map((s, i) =>
              s.hit ? (
                <mark key={i} className="rounded bg-cyan-500/30 px-0.5 text-cyan-100">{s.text}</mark>
              ) : (
                <span key={i}>{s.text}</span>
              )
            )}
          </div>
          {result.matches.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-pane text-zinc-400">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Match</th><th className="px-3 py-2">Index</th><th className="px-3 py-2">Groups</th></tr>
                </thead>
                <tbody>
                  {result.matches.map((m, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="px-3 py-1.5">{i + 1}</td>
                      <td className="px-3 py-1.5 text-cyan-200">{m.match}</td>
                      <td className="px-3 py-1.5">{m.index}</td>
                      <td className="px-3 py-1.5">{m.groups.join(", ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TimestampConverter() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const [tsInput, setTsInput] = useState("");
  const [unit, setUnit] = useState<"s" | "ms">("s");
  const [dateInput, setDateInput] = useState("");

  const fromTs = useMemo(() => {
    const n = Number(tsInput);
    if (!tsInput || isNaN(n)) return null;
    const d = new Date(unit === "s" ? n * 1000 : n);
    return isNaN(d.getTime()) ? null : d;
  }, [tsInput, unit]);
  const fromDate = useMemo(() => {
    if (!dateInput) return null;
    const d = new Date(dateInput);
    return isNaN(d.getTime()) ? null : d;
  }, [dateInput]);

  return (
    <div className="space-y-6">
      <StatGrid
        stats={[
          { label: "Current Unix (seconds)", value: String(now) },
          { label: "Current Unix (ms)", value: String(now * 1000) },
          { label: "Current UTC", value: new Date(now * 1000).toUTCString() },
          { label: "Current ISO", value: new Date(now * 1000).toISOString() },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <Field label="Timestamp → date">
            <div className="flex gap-2">
              <input className={inputClass} value={tsInput} onChange={(e) => setTsInput(e.target.value)} placeholder="1700000000" inputMode="numeric" />
              <select value={unit} onChange={(e) => setUnit(e.target.value as "s" | "ms")} className="rounded-lg border border-line bg-pane px-2 text-sm" aria-label="Timestamp unit">
                <option value="s">seconds</option>
                <option value="ms">milliseconds</option>
              </select>
            </div>
          </Field>
          {fromTs && (
            <StatGrid
              stats={[
                { label: "UTC", value: fromTs.toUTCString() },
                { label: "Local", value: fromTs.toLocaleString() },
                { label: "ISO 8601", value: fromTs.toISOString() },
                { label: "Relative", value: relativeTime(fromTs) },
              ]}
            />
          )}
        </div>
        <div className="space-y-3">
          <Field label="Date → timestamp">
            <input type="datetime-local" className={inputClass} value={dateInput} onChange={(e) => setDateInput(e.target.value)} />
          </Field>
          {fromDate && (
            <StatGrid
              stats={[
                { label: "Unix seconds", value: String(Math.floor(fromDate.getTime() / 1000)) },
                { label: "Unix ms", value: String(fromDate.getTime()) },
                { label: "ISO 8601", value: fromDate.toISOString() },
                { label: "UTC", value: fromDate.toUTCString() },
              ]}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function relativeTime(d: Date): string {
  const diff = d.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [86400000 * 365, "year"],
    [86400000 * 30, "month"],
    [86400000, "day"],
    [3600000, "hour"],
    [60000, "minute"],
    [1000, "second"],
  ];
  for (const [ms, name] of units) {
    if (abs >= ms) {
      const v = Math.round(abs / ms);
      return diff > 0 ? `in ${v} ${name}${v === 1 ? "" : "s"}` : `${v} ${name}${v === 1 ? "" : "s"} ago`;
    }
  }
  return "now";
}
