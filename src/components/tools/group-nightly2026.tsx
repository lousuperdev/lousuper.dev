"use client";
import { useMemo, useState } from "react";
import { ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox, inputClass, textareaClass } from "@/components/ui";
import { AI_BOTS, PRESETS, buildRobotsTxt, type Policy } from "@/lib/tools/crawler-control";
import { scrubText, restoreText, type Finding } from "@/lib/tools/secret-scrubber";
import { parseCurl, toAxios, toFetch, toGo, toPython, secretNotes } from "@/lib/tools/curl-converter";

export function AiCrawlerControl() {
  const [policy, setPolicy] = useState<Record<string, Policy>>(() => PRESETS["block-training"].apply());
  const [paths, setPaths] = useState("/");
  const [sitemap, setSitemap] = useState("");
  const result = useMemo(() => buildRobotsTxt(policy, paths, sitemap), [policy, paths, sitemap]);
  const kinds: { id: string; label: string }[] = [
    { id: "training", label: "AI training crawlers" }, { id: "ai-search", label: "AI search crawlers" },
    { id: "user-fetch", label: "User-triggered fetchers" }, { id: "search", label: "Classic search" },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{Object.entries(PRESETS).map(([id, p]) => (<ActionButton key={id} onClick={() => setPolicy(p.apply())}>{p.label}</ActionButton>))}</div>
      {kinds.map(k => (
        <section key={k.id} className="space-y-2 rounded-xl border border-line bg-pane p-4">
          <h3 className="text-sm font-semibold text-zinc-200">{k.label}</h3>
          {AI_BOTS.filter(b => b.kind === k.id).map(b => (
            <div key={b.agent} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-zinc-300"><span className="font-mono">{b.agent}</span> <span className="text-zinc-500">({b.owner}) — {b.note}</span></span>
              <select aria-label={`Policy for ${b.agent}`} className={inputClass + " w-auto"} value={policy[b.agent] ?? "allow"} onChange={e => setPolicy(prev => ({ ...prev, [b.agent]: e.target.value as Policy }))}>
                <option value="allow">Allow</option><option value="block">Block</option>
              </select>
            </div>))}
        </section>))}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Paths blocked bots cannot take (one per line)"><textarea className={textareaClass} rows={3} value={paths} onChange={e => setPaths(e.target.value)} /></Field>
        <Field label="Sitemap URL (optional)"><input className={inputClass} value={sitemap} onChange={e => setSitemap(e.target.value)} placeholder="https://example.com/sitemap.xml" /></Field>
      </div>
      <p className="text-sm text-zinc-400">Honest limit: robots.txt is a request, not a lock — well-behaved crawlers honor it, bad actors may not. Blocking Google-Extended or Applebot-Extended only stops training use; it does not remove you from search.</p>
      {result.ok ? (<><OutputBox value={result.text} rows={14} /><div className="flex gap-2"><CopyButton text={result.text} label="Copy robots.txt" /><DownloadButton text={result.text} filename="robots.txt" label="Download robots.txt" /></div></>) : <ErrorBox message={result.error} />}
    </div>
  );
}

export function SecretScrubber() {
  const [input, setInput] = useState("");
  const [findings, setFindings] = useState<Finding[]>([]);
  const [scrubbed, setScrubbed] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState("");
  const run = () => { const r = scrubText(input); if (!r.ok) { setError(r.error); setScrubbed(""); setFindings([]); } else { setError(null); setScrubbed(r.text); setFindings(r.findings); setRestored(""); } };
  return (
    <div className="space-y-4">
      <Field label="Paste the text you want to share — a log, a config, a chat with an AI"><textarea className={textareaClass} rows={8} value={input} onChange={e => setInput(e.target.value)} placeholder="Paste here. Nothing leaves your browser." /></Field>
      <ActionButton onClick={run}>Scrub it</ActionButton>
      <ErrorBox message={error} />
      {scrubbed && (<>
        <p className="text-sm text-zinc-300">{findings.length === 0 ? "No likely secrets found. That is a pattern check, not a guarantee — read it once yourself before sharing." : `${findings.length} item${findings.length === 1 ? "" : "s"} replaced: ${[...new Set(findings.map(f => f.kind))].join(", ")}`}</p>
        <OutputBox value={scrubbed} rows={8} />
        <div className="flex flex-wrap gap-2"><CopyButton text={scrubbed} label="Copy scrubbed text" />{findings.length > 0 && <ActionButton onClick={() => setRestored(restoreText(scrubbed, findings))}>Restore originals (this tab only)</ActionButton>}</div>
        {restored && <OutputBox value={restored} rows={8} />}
        <p className="text-sm text-zinc-400">The restore map lives only in this tab&apos;s memory. Close the tab and the originals are gone from here — keep your own copy somewhere safe.</p>
      </>)}
    </div>
  );
}

export function CurlConverter() {
  const [input, setInput] = useState("curl https://api.example.com/v1/items -H \"Authorization: Bearer example-token-1234567890\" -H \"Content-Type: application/json\" -d '{\"name\":\"demo\"}'");
  const [lang, setLang] = useState("fetch");
  const parsed = useMemo(() => parseCurl(input), [input]);
  const code = parsed.ok ? (lang === "fetch" ? toFetch(parsed.req) : lang === "axios" ? toAxios(parsed.req) : lang === "python" ? toPython(parsed.req) : toGo(parsed.req)) : "";
  return (
    <div className="space-y-4">
      <Field label="Paste a curl command"><textarea className={textareaClass} rows={6} value={input} onChange={e => setInput(e.target.value)} /></Field>
      {!parsed.ok && <ErrorBox message={parsed.error} />}
      {parsed.ok && (<>
        <div className="flex flex-wrap gap-2">{["fetch", "axios", "python", "go"].map(l => (<ActionButton key={l} onClick={() => setLang(l)}>{l === "python" ? "Python requests" : l === "go" ? "Go" : l}</ActionButton>))}</div>
        <p className="text-sm text-zinc-300">{parsed.req.method} {parsed.req.url} · {parsed.req.headers.length} header{parsed.req.headers.length === 1 ? "" : "s"}{parsed.req.body !== undefined ? " · with body" : ""}</p>
        {[...parsed.warnings, ...secretNotes(parsed.req)].map((w, i) => <p key={i} className="text-sm text-amber-300">{w}</p>)}
        <OutputBox value={code} rows={14} /><CopyButton text={code} label="Copy code" />
        <p className="text-sm text-zinc-400">Conversion runs entirely in your browser — unlike server-side converters, a command containing a live token is never sent anywhere to be translated.</p>
      </>)}
    </div>
  );
}
