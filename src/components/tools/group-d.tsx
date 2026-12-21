"use client";

import { useEffect, useMemo, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import QRCode from "qrcode";
import { countText, generateLorem, diffLines } from "@/lib/tools/text";
import { GITIGNORE_TEMPLATES, buildGitignore } from "@/lib/tools/gitignore";
import { parseSemver, isValidSemver, compareSemver, bumpSemver, explainRange } from "@/lib/tools/web";
import { ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox, StatGrid, inputClass, textareaClass } from "@/components/ui";

export function MarkdownEditor() {
  const [md, setMd] = useState("# Hello\n\nWrite **Markdown** on the left, see it rendered on the right.\n\n- Lists\n- `code`\n- [Links](https://lousuper.dev)\n\n> Quotes work too.\n");
  const [html, setHtml] = useState("");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const raw = await marked.parse(md);
      if (!cancelled) setHtml(DOMPurify.sanitize(raw));
    })();
    return () => { cancelled = true; };
  }, [md]);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <CopyButton text={md} label="Copy Markdown" />
        <CopyButton text={html} label="Copy HTML" />
        <DownloadButton text={md} filename="document.md" label="Download .md" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Markdown">
          <textarea className={textareaClass} rows={16} value={md} onChange={(e) => setMd(e.target.value)} spellCheck={false} />
        </Field>
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400">Preview</span>
          <div
            className="prose-lousuper-dev min-h-[300px] rounded-lg border border-line bg-void p-4 text-sm leading-relaxed text-zinc-200 [&_a]:text-cyan-400 [&_code]:rounded [&_code]:bg-pane2 [&_code]:px-1 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-zinc-400"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      </div>
    </div>
  );
}

export function TextDiff() {
  const [a, setA] = useState("line one\nline two\nline three");
  const [b, setB] = useState("line one\nline 2 changed\nline three\nline four added");
  const diff = useMemo(() => diffLines(a, b), [a, b]);
  const added = diff.filter((d) => d.type === "added").length;
  const removed = diff.filter((d) => d.type === "removed").length;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Original">
          <textarea className={textareaClass} rows={8} value={a} onChange={(e) => setA(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Changed">
          <textarea className={textareaClass} rows={8} value={b} onChange={(e) => setB(e.target.value)} spellCheck={false} />
        </Field>
      </div>
      <p className="text-sm text-zinc-300">
        <span className="text-emerald-400">+{added} added</span> · <span className="text-red-400">−{removed} removed</span>
      </p>
      <div className="overflow-hidden rounded-lg border border-line font-mono text-sm" aria-label="Diff result">
        {diff.map((line, i) => (
          <div
            key={i}
            className={
              line.type === "added"
                ? "bg-emerald-500/10 px-3 py-1 text-emerald-200"
                : line.type === "removed"
                  ? "bg-red-500/10 px-3 py-1 text-red-200"
                  : "px-3 py-1 text-zinc-300"
            }
          >
            <span className="mr-2 inline-block w-4 select-none text-zinc-500">{line.type === "added" ? "+" : line.type === "removed" ? "−" : " "}</span>
            {line.text || " "}
          </div>
        ))}
      </div>
    </div>
  );
}

export function WordCounter() {
  const [text, setText] = useState("");
  const stats = useMemo(() => countText(text), [text]);
  return (
    <div className="space-y-4">
      <Field label="Text">
        <textarea className={textareaClass} rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or type your text…" />
      </Field>
      <StatGrid
        stats={[
          { label: "Words", value: String(stats.words) },
          { label: "Characters", value: String(stats.characters) },
          { label: "Characters (no spaces)", value: String(stats.charactersNoSpaces) },
          { label: "Sentences", value: String(stats.sentences) },
          { label: "Paragraphs", value: String(stats.paragraphs) },
          { label: "Lines", value: String(stats.lines) },
          { label: "Reading time", value: stats.words ? `~${stats.readingTimeMinutes} min` : "0 min" },
          { label: "Longest word", value: stats.longestWord || "—" },
        ]}
      />
    </div>
  );
}

export function LoremIpsum() {
  const [count, setCount] = useState(3);
  const [unit, setUnit] = useState<"paragraphs" | "sentences" | "words">("paragraphs");
  const [seed, setSeed] = useState(42);
  const [startWithLorem, setStartWithLorem] = useState(true);
  const maxForUnit = unit === "words" ? 1000 : unit === "sentences" ? 200 : 50;
  const output = useMemo(
    () => generateLorem(count, unit, seed, startWithLorem),
    [count, unit, seed, startWithLorem]
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Amount">
          <input type="number" min={1} max={maxForUnit} value={count} onChange={(e) => setCount(+e.target.value)} className={inputClass + " w-24"} />
        </Field>
        <Field label="Unit">
          <select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className={inputClass + " w-36"}>
            <option value="paragraphs">Paragraphs</option>
            <option value="sentences">Sentences</option>
            <option value="words">Words</option>
          </select>
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-200">
          <input
            type="checkbox"
            className="h-5 w-5 accent-pink-400"
            checked={startWithLorem}
            onChange={(e) => setStartWithLorem(e.target.checked)}
          />
          Start with “Lorem ipsum…”
        </label>
        <ActionButton onClick={() => setSeed((s) => s + 1)}>Shuffle</ActionButton>
        <CopyButton text={output} />
      </div>
      <p className="text-sm text-zinc-400">
        Amounts are kept inside the safe range for each unit (50 paragraphs, 200 sentences, 1,000 words), so a
        cleared or runaway number box can&apos;t produce an empty page or a frozen tab. Turn the classic opening
        off when a page full of cards would otherwise all start with the same five words.
      </p>
      <OutputBox value={output} rows={10} />
    </div>
  );
}

export function QrGenerator() {
  const [text, setText] = useState("https://lousuper.dev");
  const [size, setSize] = useState(256);
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(text || " ", { width: size, margin: 2, color: { dark: "#09090b", light: "#ffffff" } })
      .then((url) => { if (!cancelled) { setDataUrl(url); setError(null); } })
      .catch(() => { if (!cancelled) setError("That content is too long for a single QR code."); });
    return () => { cancelled = true; };
  }, [text, size]);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <Field label="Content (URL, text, Wi-Fi string, …)">
          <textarea className={textareaClass} rows={4} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <Field label={`Size: ${size}px`}>
          <input type="range" min={128} max={1024} step={64} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-cyan-500" />
        </Field>
        <p className="text-xs text-zinc-500">Tip: for Wi-Fi use the format <span className="font-mono">WIFI:T:WPA;S:NetworkName;P:password;;</span></p>
        <ErrorBox message={error} />
      </div>
      <div className="flex flex-col items-center gap-3">
        {dataUrl && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={dataUrl} alt="Generated QR code" width={size} height={size} className="max-w-full rounded-lg border border-line bg-white" />
            <a href={dataUrl} download="qr-code.png" className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-cyan-400">
              Download PNG
            </a>
          </>
        )}
      </div>
    </div>
  );
}

export function GitignoreGenerator() {
  const [selected, setSelected] = useState<string[]>(["node", "macos", "editors"]);
  const output = useMemo(() => buildGitignore(selected), [selected]);
  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {GITIGNORE_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => toggle(t.id)}
            aria-pressed={selected.includes(t.id)}
            className={
              selected.includes(t.id)
                ? "rounded-full border border-cyan-500 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200"
                : "rounded-full border border-line px-3 py-1.5 text-xs text-zinc-300 hover:bg-pane2"
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <CopyButton text={output} />
        <DownloadButton text={output} filename=".gitignore" />
      </div>
      <OutputBox value={output} rows={14} placeholder="Select at least one template" />
    </div>
  );
}

export function SemverChecker() {
  const [version, setVersion] = useState("1.4.2-beta.1+build.5");
  const [other, setOther] = useState("1.4.2");
  const [range, setRange] = useState("^1.4.2");
  const parsed = useMemo(() => parseSemver(version), [version]);
  const comparison = useMemo(() => {
    if (!isValidSemver(version) || !isValidSemver(other)) return null;
    const c = compareSemver(version, other);
    return c === 0 ? "equal precedence" : c < 0 ? `${version} < ${other}` : `${version} > ${other}`;
  }, [version, other]);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Version">
          <input className={inputClass + " font-mono"} value={version} onChange={(e) => setVersion(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Compare with">
          <input className={inputClass + " font-mono"} value={other} onChange={(e) => setOther(e.target.value)} spellCheck={false} />
        </Field>
      </div>
      {parsed ? (
        <>
          <StatGrid
            stats={[
              { label: "Major", value: String(parsed.major) },
              { label: "Minor", value: String(parsed.minor) },
              { label: "Patch", value: String(parsed.patch) },
              { label: "Prerelease", value: parsed.prerelease.join(".") || "—" },
              { label: "Build metadata", value: parsed.build.join(".") || "—" },
              { label: "Comparison", value: comparison ?? "—" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-zinc-400">Bump:</span>
            {(["major", "minor", "patch"] as const).map((k) => (
              <ActionButton key={k} onClick={() => setVersion(bumpSemver(version, k))}>{k} → {bumpSemver(version, k)}</ActionButton>
            ))}
          </div>
        </>
      ) : (
        <ErrorBox message={`"${version}" is not a valid semantic version (expected MAJOR.MINOR.PATCH).`} />
      )}
      <div className="space-y-2">
        <Field label="Explain a range (^, ~, exact)">
          <input className={inputClass + " font-mono"} value={range} onChange={(e) => setRange(e.target.value)} spellCheck={false} />
        </Field>
        <p className="text-sm text-zinc-300">{explainRange(range)}</p>
      </div>
    </div>
  );
}
