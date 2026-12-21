"use client";

import { useState } from "react";
import { ActionButton, CopyButton, ErrorBox, Field, inputClass } from "@/components/ui";

interface Endpoint {
  method: "GET" | "POST";
  path: string;
  tool: string;
  codename: string;
  description: string;
  curl: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: "POST",
    path: "/api/v1/hash",
    tool: "Hash Generator",
    codename: "HASH SLINGER",
    description: 'Body: { "text": string, "algo"?: "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512" } → { algo, digest }',
    curl: `curl -X POST https://lousuper.dev/api/v1/hash \\
  -H "Content-Type: application/json" \\
  -d '{"text":"hello","algo":"SHA-256"}'`,
  },
  {
    method: "POST",
    path: "/api/v1/base64",
    tool: "Base64 Encoder / Decoder",
    codename: "BASE JUMPER",
    description: 'Body: { "text": string, "mode": "encode" | "decode", "urlSafe"?: boolean } → { result }',
    curl: `curl -X POST https://lousuper.dev/api/v1/base64 \\
  -H "Content-Type: application/json" \\
  -d '{"text":"hello","mode":"encode"}'`,
  },
  {
    method: "GET",
    path: "/api/v1/uuid",
    tool: "UUID Generator",
    codename: "SNOWFLAKE",
    description: "Query: ?count=n (clamped to 1–100) → { uuids: string[] }",
    curl: `curl "https://lousuper.dev/api/v1/uuid?count=3"`,
  },
  {
    method: "POST",
    path: "/api/v1/validate",
    tool: "Validator",
    codename: "DOUBLE CHECK",
    description: 'Body: { "kind": "json" | "email" | "url" | "semver", "value": string } → { valid, details }',
    curl: `curl -X POST https://lousuper.dev/api/v1/validate \\
  -H "Content-Type: application/json" \\
  -d '{"kind":"semver","value":"1.2.3"}'`,
  },
];

type TryKind = "hash" | "base64" | "uuid" | "validate";

export function OpenKitchenDocs() {
  const [kind, setKind] = useState<TryKind>("hash");
  const [text, setText] = useState("hello");
  const [algo, setAlgo] = useState("SHA-256");
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [count, setCount] = useState(3);
  const [validateKind, setValidateKind] = useState("semver");
  const [value, setValue] = useState("1.2.3");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    setOutput("");
    try {
      let res: Response;
      if (kind === "uuid") {
        res = await fetch(`/api/v1/uuid?count=${count}`);
      } else if (kind === "hash") {
        res = await fetch("/api/v1/hash", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, algo }),
        });
      } else if (kind === "base64") {
        res = await fetch("/api/v1/base64", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, mode }),
        });
      } else {
        res = await fetch("/api/v1/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: validateKind, value }),
        });
      }
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          data && typeof data === "object" && "error" in data
            ? String((data as { error: unknown }).error)
            : `Request failed with status ${res.status}.`;
        setError(message);
      } else {
        setOutput(JSON.stringify(data, null, 2));
      }
    } catch {
      setError("The request could not be completed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        OPEN KITCHEN is a small, free, same-origin JSON API for the toolbox: no sign-up, no API key,
        no tracking. Every response is JSON and carries <code className="font-mono text-cyan-200">&quot;api&quot;: &quot;OPEN KITCHEN&quot;</code> plus
        the codename of the tool doing the work. Bad input gets a <code className="font-mono text-cyan-200">400</code> with an{" "}
        <code className="font-mono text-cyan-200">error</code> field explaining what to fix.
      </p>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-pane text-zinc-300">
              <th className="px-4 py-3 font-display text-xs uppercase tracking-widest">Endpoint</th>
              <th className="px-4 py-3 font-display text-xs uppercase tracking-widest">Tool</th>
              <th className="px-4 py-3 font-display text-xs uppercase tracking-widest">What it does</th>
            </tr>
          </thead>
          <tbody>
            {ENDPOINTS.map((e) => (
              <tr key={e.path} className="border-b border-line/60 last:border-0 align-top">
                <td className="px-4 py-3">
                  <span className={`mr-2 rounded px-1.5 py-0.5 font-mono text-xs font-bold ${e.method === "GET" ? "bg-emerald-500/15 text-emerald-300" : "bg-cyan-500/15 text-cyan-300"}`}>{e.method}</span>
                  <code className="font-mono text-cyan-100">{e.path}</code>
                </td>
                <td className="px-4 py-3 text-zinc-300">
                  {e.tool}
                  <span className="block font-display text-[10px] uppercase tracking-widest text-zinc-500">{e.codename}</span>
                </td>
                <td className="px-4 py-3 font-mono text-xs leading-relaxed text-zinc-400">{e.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="rounded-lg border border-line bg-pane px-4 py-3 text-sm text-zinc-400">
        <strong className="text-zinc-200">Rate limit:</strong> 120 requests per minute per IP, per endpoint.
        Go over and you get <code className="font-mono text-cyan-200">429</code> with a{" "}
        <code className="font-mono text-cyan-200">Retry-After</code> header — wait it out, no key or account unlocks more.
      </p>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-white">Try it live</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Endpoint to try">
          {ENDPOINTS.map((e) => {
            const id = e.path.split("/").pop() as TryKind;
            return (
              <button
                key={e.path}
                type="button"
                onClick={() => setKind(id)}
                aria-pressed={kind === id}
                className={`rounded-lg border px-3 py-1.5 font-display text-xs font-semibold ${kind === id ? "border-cyan-400 bg-cyan-400/10 text-cyan-200" : "border-line text-zinc-400 hover:text-zinc-200"}`}
              >
                {e.method} {e.path}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-4">
          {(kind === "hash" || kind === "base64") && (
            <Field label="Text">
              <input className={inputClass + " w-72 font-mono"} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
            </Field>
          )}
          {kind === "hash" && (
            <Field label="Algorithm">
              <select value={algo} onChange={(e) => setAlgo(e.target.value)} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Hash algorithm">
                {["SHA-1", "SHA-256", "SHA-384", "SHA-512"].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </Field>
          )}
          {kind === "base64" && (
            <Field label="Mode">
              <select value={mode} onChange={(e) => setMode(e.target.value as "encode" | "decode")} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Base64 mode">
                <option value="encode">encode</option>
                <option value="decode">decode</option>
              </select>
            </Field>
          )}
          {kind === "uuid" && (
            <Field label="Count (1–100)">
              <input type="number" min={1} max={100} className={inputClass + " w-28 font-mono"} value={count} onChange={(e) => setCount(Number(e.target.value))} />
            </Field>
          )}
          {kind === "validate" && (
            <>
              <Field label="Kind">
                <select value={validateKind} onChange={(e) => setValidateKind(e.target.value)} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Validation kind">
                  {["json", "email", "url", "semver"].map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </Field>
              <Field label="Value">
                <input className={inputClass + " w-72 font-mono"} value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} />
              </Field>
            </>
          )}
          <ActionButton primary onClick={run}>{busy ? "Calling…" : "Send request"}</ActionButton>
        </div>

        {error && <ErrorBox message={error} />}
        {output && (
          <div className="space-y-2">
            <pre className="max-h-80 overflow-auto rounded-lg border border-line bg-void p-4 font-mono text-sm text-cyan-100">{output}</pre>
            <CopyButton text={output} label="Copy response" />
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-white">Example calls</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {ENDPOINTS.map((e) => (
            <div key={e.path} className="space-y-2 rounded-xl border border-line p-4">
              <p className="font-mono text-sm text-zinc-200">
                {e.method} {e.path} <span className="text-zinc-500">— {e.codename}</span>
              </p>
              <pre className="overflow-x-auto rounded-lg bg-void p-3 font-mono text-xs leading-relaxed text-cyan-100">{e.curl}</pre>
              <CopyButton text={e.curl} label="Copy curl" />
            </div>
          ))}
        </div>
      </section>

      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Prefer the terminal or an AI assistant? The same toolbox ships as the COMMAND DECK command-line
        tool and the OPEN SESAME MCP server — see the packages in the lousuper.dev repository.
      </p>
    </div>
  );
}
