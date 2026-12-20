"use client";

import { useMemo, useState } from "react";
import { formatJson, minifyJson, validateJson, jsonToCsv, csvToJson, jsonToTypeScript } from "@/lib/tools/json";
import { base64Encode, base64Decode, base64UrlEncode, base64UrlDecode } from "@/lib/tools/text";
import { generateUuids } from "@/lib/tools/generators";
import { ActionButton, CopyButton, ErrorBox, Field, OutputBox, inputClass, textareaClass } from "@/components/ui";

export function JsonFormatter() {
  const [input, setInput] = useState('{\n  "name": "lousuper.dev",\n  "tools": ["json", "regex"],\n  "nested": { "ok": true }\n}');
  const [indent, setIndent] = useState(2);
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const run = (fn: (s: string) => { ok: boolean; output: string; error?: string }) => {
    const r = fn(input);
    setError(r.ok ? null : r.error ?? "Invalid JSON");
    setOutput(r.ok ? r.output : "");
    setStatus(r.ok ? "Valid JSON" : null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton primary onClick={() => run((s) => formatJson(s, indent))}>Format</ActionButton>
        <ActionButton onClick={() => run(minifyJson)}>Minify</ActionButton>
        <ActionButton
          onClick={() => {
            const v = validateJson(input);
            setError(v.valid ? null : v.error ?? "Invalid JSON");
            setStatus(v.valid ? "Valid JSON" : null);
            if (v.valid) setOutput("");
          }}
        >
          Validate only
        </ActionButton>
        <label className="ml-2 flex items-center gap-2 text-sm text-zinc-400">
          Indent
          <select
            value={indent}
            onChange={(e) => setIndent(+e.target.value)}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100"
            aria-label="Indent size"
          >
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
            <option value={0}>Tab</option>
          </select>
        </label>
        <div className="ml-auto"><CopyButton text={output} /></div>
      </div>
      {status && <p className="text-sm text-emerald-400">{status}</p>}
      <ErrorBox message={error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Input JSON">
          <textarea className={textareaClass} rows={14} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Output">
          <OutputBox value={output} rows={14} placeholder="Formatted output appears here" />
        </Field>
      </div>
    </div>
  );
}

export function JsonCsvConverter() {
  const [mode, setMode] = useState<"json2csv" | "csv2json">("json2csv");
  const [input, setInput] = useState('[{"name":"Ada","role":"engineer"},{"name":"Grace","role":"admin","team":"ops"}]');
  const result = useMemo(() => (mode === "json2csv" ? jsonToCsv(input) : csvToJson(input)), [mode, input]);
  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="tablist" aria-label="Conversion direction">
        <ActionButton primary={mode === "json2csv"} onClick={() => setMode("json2csv")}>JSON → CSV</ActionButton>
        <ActionButton primary={mode === "csv2json"} onClick={() => setMode("csv2json")}>CSV → JSON</ActionButton>
        <div className="ml-auto"><CopyButton text={result.ok ? result.output : ""} /></div>
      </div>
      <ErrorBox message={result.ok ? null : result.error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label={mode === "json2csv" ? "JSON input" : "CSV input"}>
          <textarea className={textareaClass} rows={12} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Output">
          <OutputBox value={result.ok ? result.output : ""} rows={12} />
        </Field>
      </div>
    </div>
  );
}

export function Base64Tool() {
  const [input, setInput] = useState("Hello, lousuper.dev!");
  const [mode, setMode] = useState<"std" | "url">("std");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const run = (dir: "encode" | "decode") => {
    try {
      setError(null);
      setOutput(
        dir === "encode"
          ? mode === "std" ? base64Encode(input) : base64UrlEncode(input)
          : mode === "std" ? base64Decode(input) : base64UrlDecode(input)
      );
    } catch {
      setError("Input is not valid Base64.");
      setOutput("");
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={() => run("encode")}>Encode</ActionButton>
        <ActionButton onClick={() => run("decode")}>Decode</ActionButton>
        <label className="flex items-center gap-2 text-sm text-zinc-400">
          <input type="radio" name="b64mode" checked={mode === "std"} onChange={() => setMode("std")} className="accent-cyan-500" /> Standard
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-400">
          <input type="radio" name="b64mode" checked={mode === "url"} onChange={() => setMode("url")} className="accent-cyan-500" /> URL-safe
        </label>
        <div className="ml-auto"><CopyButton text={output} /></div>
      </div>
      <ErrorBox message={error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Input">
          <textarea className={textareaClass} rows={8} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Output">
          <OutputBox value={output} rows={8} />
        </Field>
      </div>
    </div>
  );
}

export function UuidGenerator() {
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [list, setList] = useState<string[]>(() => generateUuids(5));
  const display = list.map((u) => {
    let s = noHyphens ? u.replace(/-/g, "") : u;
    if (uppercase) s = s.toUpperCase();
    return s;
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Count (1–100)">
          <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(+e.target.value)} className={inputClass + " w-28"} />
        </Field>
        <label className="flex items-center gap-2 pb-2 text-sm text-zinc-300">
          <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="accent-cyan-500" /> Uppercase
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-zinc-300">
          <input type="checkbox" checked={noHyphens} onChange={(e) => setNoHyphens(e.target.checked)} className="accent-cyan-500" /> No hyphens
        </label>
        <ActionButton primary onClick={() => setList(generateUuids(count))}>Generate</ActionButton>
        <CopyButton text={display.join("\n")} label="Copy all" />
      </div>
      <OutputBox value={display.join("\n")} rows={Math.min(display.length + 1, 14)} />
    </div>
  );
}

export function JsonToTs() {
  const [input, setInput] = useState('{"id": 1, "name": "Ada", "tags": ["a"], "address": {"city": "Green Bay", "zip": "54301"}}');
  const [rootName, setRootName] = useState("Root");
  const result = useMemo(() => jsonToTypeScript(input, rootName || "Root"), [input, rootName]);
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <Field label="Root interface name">
          <input value={rootName} onChange={(e) => setRootName(e.target.value.replace(/[^A-Za-z0-9_$]/g, ""))} className={inputClass + " w-48"} />
        </Field>
        <CopyButton text={result.ok ? result.output : ""} />
      </div>
      <ErrorBox message={result.ok ? null : result.error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="JSON sample">
          <textarea className={textareaClass} rows={12} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="TypeScript">
          <OutputBox value={result.ok ? result.output : ""} rows={12} />
        </Field>
      </div>
    </div>
  );
}
