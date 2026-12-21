"use client";

import { useMemo, useState } from "react";
import {
  ActionButton,
  CopyButton,
  DownloadButton,
  ErrorBox,
  Field,
  OutputBox,
  StatGrid,
  inputClass,
  textareaClass,
} from "@/components/ui";
import {
  FANCY_STYLES,
  MOCK_FIELDS,
  NAME_MODES,
  TRANSFORM_OPS,
  convertFancyText,
  generateMockData,
  generateNames,
  mockRowsToCsv,
  mockRowsToJson,
  mockRowsToSql,
  sanitizeKeyword,
  transformText,
  wordFrequencies,
  type MockFieldId,
  type MockRow,
  type NameMode,
  type TransformOp,
} from "@/lib/tools/textgen";

const selectClass = inputClass + " appearance-none";
const hintClass = "text-sm text-zinc-400";
const checkboxLabelClass =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-200";

function download(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------------------------- Mock data tool ----------------------------- */

const DEFAULT_FIELDS: MockFieldId[] = [
  "id", "fullName", "email", "company", "streetAddress", "city", "state", "zipCode", "loremSentence",
];

export function MockDataGenerator() {
  const [rows, setRows] = useState(25);
  const [seed, setSeed] = useState(42);
  const [fields, setFields] = useState<MockFieldId[]>(DEFAULT_FIELDS);
  const [intMin, setIntMin] = useState(1);
  const [intMax, setIntMax] = useState(100);
  const [decMin, setDecMin] = useState(0);
  const [decMax, setDecMax] = useState(1000);
  const [format, setFormat] = useState<"json" | "csv" | "sql">("json");
  const [table, setTable] = useState("mock_people");
  const [generated, setGenerated] = useState<MockRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: MockFieldId) =>
    setFields((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));

  const generate = () => {
    const r = generateMockData({ rows, seed, fields, intMin, intMax, decMin, decMax });
    if (!r.ok) {
      setError(r.error);
      setGenerated(null);
      return;
    }
    setError(null);
    setGenerated(r.rows);
  };

  const exportText = useMemo(() => {
    if (!generated) return { text: "", error: null as string | null };
    if (format === "json") return { text: mockRowsToJson(generated), error: null };
    if (format === "csv") return { text: mockRowsToCsv(generated, fields), error: null };
    const sql = mockRowsToSql(generated, fields, table);
    return sql.ok ? { text: sql.output, error: null } : { text: "", error: sql.error };
  }, [generated, format, fields, table]);

  const preview = generated?.slice(0, 5) ?? [];

  return (
    <div className="space-y-5">
      <p className="rounded-lg border border-lime-400/40 bg-lime-400/10 px-3 py-2 text-sm text-lime-200">
        Every row is invented: names are fictional combinations, emails use the reserved example.com
        domain, and phone numbers sit in the 555-01xx range reserved for fiction. Safe for demos,
        tests, and screenshots — never a real person.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Rows (1–5,000)">
          <input type="number" min={1} max={5000} className={inputClass} value={rows} onChange={(e) => setRows(+e.target.value)} />
        </Field>
        <Field label="Seed (same seed = same data)">
          <input type="number" className={inputClass} value={seed} onChange={(e) => setSeed(+e.target.value)} />
        </Field>
        <Field label="Export format">
          <select className={selectClass} value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
            <option value="json">JSON</option>
            <option value="csv">CSV</option>
            <option value="sql">SQL INSERTs</option>
          </select>
        </Field>
      </div>
      {format === "sql" && (
        <Field label="Table name for the INSERTs">
          <input className={inputClass} value={table} onChange={(e) => setTable(e.target.value)} spellCheck={false} />
        </Field>
      )}
      <fieldset>
        <legend className="mb-1.5 block font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
          Fields
        </legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {MOCK_FIELDS.map((f) => (
            <label key={f.id} className={checkboxLabelClass}>
              <input
                type="checkbox"
                className="h-5 w-5 accent-lime-400"
                checked={fields.includes(f.id)}
                onChange={() => toggle(f.id)}
              />
              {f.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Integer from">
          <input type="number" className={inputClass} value={intMin} onChange={(e) => setIntMin(+e.target.value)} />
        </Field>
        <Field label="Integer to">
          <input type="number" className={inputClass} value={intMax} onChange={(e) => setIntMax(+e.target.value)} />
        </Field>
        <Field label="Decimal from">
          <input type="number" step="0.01" className={inputClass} value={decMin} onChange={(e) => setDecMin(+e.target.value)} />
        </Field>
        <Field label="Decimal to">
          <input type="number" step="0.01" className={inputClass} value={decMax} onChange={(e) => setDecMax(+e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={generate}>
          Generate data
        </ActionButton>
        <ActionButton onClick={() => setSeed((s) => s + 1)}>New seed</ActionButton>
      </div>
      <ErrorBox message={error} />
      {generated && (
        <div className="space-y-4">
          <StatGrid
            stats={[
              { label: "Rows generated", value: generated.length.toLocaleString() },
              { label: "Fields per row", value: String(fields.length) },
              { label: "Seed", value: String(seed) },
              { label: "Format", value: format.toUpperCase() },
            ]}
          />
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-left font-mono text-xs text-zinc-200">
              <thead>
                <tr className="border-b border-line bg-pane2">
                  {fields.map((f) => (
                    <th key={f} className="px-3 py-2 font-semibold">{f}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((r, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    {fields.map((f) => (
                      <td key={f} className="max-w-56 truncate px-3 py-2">{String(r[f])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={hintClass}>Preview shows the first 5 rows — the export below has all {generated.length.toLocaleString()}.</p>
          <ErrorBox message={exportText.error} />
          <OutputBox value={exportText.text} rows={12} />
          <div className="flex flex-wrap gap-2">
            <CopyButton text={exportText.text} label="Copy export" />
            <button
              type="button"
              disabled={!exportText.text}
              onClick={() =>
                download(
                  format === "json" ? "mock-data.json" : format === "csv" ? "mock-data.csv" : "mock-data.sql",
                  exportText.text,
                  format === "json" ? "application/json" : format === "csv" ? "text/csv" : "text/plain"
                )
              }
              className="min-h-9 rounded-md border border-line bg-pane2 px-3 py-2 font-display text-xs font-medium text-zinc-200 transition hover:bg-pane3 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Download export
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------- Name generator ----------------------------- */

export function NameGenerator() {
  const [mode, setMode] = useState<NameMode>("gamertag");
  const [keyword, setKeyword] = useState("");
  const [count, setCount] = useState(12);
  const [seed, setSeed] = useState(7);
  const names = useMemo(() => generateNames({ mode, keyword, count, seed }), [mode, keyword, count, seed]);
  const cleaned = sanitizeKeyword(keyword);
  const wasCleaned = keyword.trim() !== "" && cleaned !== keyword.trim().toLowerCase();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="What are you naming?">
        {NAME_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            aria-pressed={mode === m.id}
            className={
              mode === m.id
                ? "min-h-11 rounded-full bg-amber-400 px-4 py-2 font-display text-sm font-semibold text-void"
                : "min-h-11 rounded-full border border-line bg-pane2 px-4 py-2 font-display text-sm text-zinc-300 transition hover:bg-pane3"
            }
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Keyword (optional)">
          <input
            className={inputClass}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="e.g. pixel, coffee, lunar"
            spellCheck={false}
          />
        </Field>
        <Field label="How many (1–50)">
          <input
            type="number"
            min={1}
            max={50}
            className={inputClass}
            value={count}
            onChange={(e) => setCount(Math.min(50, Math.max(1, Math.floor(+e.target.value) || 1)))}
          />
        </Field>
        <div className="flex items-end">
          <ActionButton onClick={() => setSeed((s) => s + 1)}>Shuffle new batch</ActionButton>
        </div>
      </div>
      {wasCleaned && (
        <p className={hintClass}>
          Your keyword was cleaned to “{cleaned || "(nothing usable)"}” — names can only use letters and numbers, so
          spaces and symbols were dropped.
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {names.map((n) => (
          <li
            key={n}
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-line bg-pane px-3 py-2"
          >
            <span className="break-all font-mono text-sm text-zinc-100">{n}</span>
            <CopyButton text={n} label="Copy" />
          </li>
        ))}
      </ul>
      <p className={hintClass}>
        Ideas, not clearances: before a business or brand name goes public, check the trademark register and
        domain availability yourself — this tool doesn&apos;t look either up.
      </p>
    </div>
  );
}

/* ----------------------------- Fancy text -------------------------------- */

const MAX_FANCY_CHARS = 500;

export function FancyTextGenerator() {
  const [text, setText] = useState("your name here");
  const [truncated, setTruncated] = useState(false);
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
        Read this first: styled letters are decoration, not text. Screen readers may skip them or spell out
        every character&apos;s Unicode name, and search, hashtags, and @mentions usually can&apos;t find them.
        Use a styled word or two for flair — keep your name, links, and anything people need to find or hear
        in plain text.
      </div>
      <Field label="Your text">
        <input
          className={inputClass}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setTruncated(v.length > MAX_FANCY_CHARS);
            setText(v.slice(0, MAX_FANCY_CHARS));
          }}
          placeholder="Type a word or short line…"
          aria-label="Text to style"
        />
      </Field>
      {truncated && (
        <ErrorBox message={`Long text was trimmed to ${MAX_FANCY_CHARS} characters — fancy styles are for short lines, and a wall of them is unreadable anyway.`} />
      )}
      {text.trim() === "" ? (
        <p className={hintClass}>The box is empty — type something and every style below fills in.</p>
      ) : (
        <div className="space-y-2">
          {FANCY_STYLES.map((s) => {
            const styled = convertFancyText(text, s.id);
            return (
              <div key={s.id} className="rounded-lg border border-line bg-pane px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">{s.label}</p>
                    <p className="mt-1 break-all text-lg text-zinc-50">{styled}</p>
                    {s.note && <p className="mt-1 text-xs text-zinc-500">{s.note}</p>}
                  </div>
                  <CopyButton text={styled} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- Text transformer --------------------------- */

export function TextTransformer() {
  const [input, setInput] = useState("banana\napple\nbanana\ncherry\napple pie 42\n10 green bottles");
  const [op, setOp] = useState<TransformOp>("dedupe-lines");
  const [repeatCount, setRepeatCount] = useState(3);
  const [separator, setSeparator] = useState("\n");
  const [caseInsensitive, setCaseInsensitive] = useState(true);
  const [trimLines, setTrimLines] = useState(true);
  const [freqLimit, setFreqLimit] = useState(10);

  const result = useMemo(
    () =>
      transformText(input, op, {
        repeatCount,
        separator: separator.replace(/\\n/g, "\n").replace(/\\t/g, "\t"),
        caseInsensitive,
        trimLines,
      }),
    [input, op, repeatCount, separator, caseInsensitive, trimLines]
  );
  const freq = useMemo(() => wordFrequencies(input, freqLimit), [input, freqLimit]);

  return (
    <div className="space-y-5">
      <Field label="Your text">
        <textarea
          className={textareaClass}
          rows={8}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste or type text…"
          aria-label="Text to transform"
        />
      </Field>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Transformation">
        {TRANSFORM_OPS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setOp(o.id)}
            aria-pressed={op === o.id}
            className={
              op === o.id
                ? "min-h-11 rounded-full bg-pink-400 px-4 py-2 font-display text-sm font-semibold text-void"
                : "min-h-11 rounded-full border border-line bg-pane2 px-4 py-2 font-display text-sm text-zinc-300 transition hover:bg-pane3"
            }
          >
            {o.label}
          </button>
        ))}
      </div>
      {op === "repeat" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Copies">
            <input type="number" min={1} max={1000} className={inputClass} value={repeatCount} onChange={(e) => setRepeatCount(Math.floor(+e.target.value) || 0)} />
          </Field>
          <Field label="Between copies (type \n for a new line)">
            <input className={inputClass} value={separator} onChange={(e) => setSeparator(e.target.value)} spellCheck={false} />
          </Field>
        </div>
      )}
      {op === "dedupe-lines" && (
        <div className="flex flex-wrap gap-2">
          <label className={checkboxLabelClass}>
            <input type="checkbox" className="h-5 w-5 accent-pink-400" checked={caseInsensitive} onChange={(e) => setCaseInsensitive(e.target.checked)} />
            Ignore letter case
          </label>
          <label className={checkboxLabelClass}>
            <input type="checkbox" className="h-5 w-5 accent-pink-400" checked={trimLines} onChange={(e) => setTrimLines(e.target.checked)} />
            Ignore spaces at line edges
          </label>
        </div>
      )}
      {op === "sort-numeric" && (
        <p className={hintClass}>Lines sort by the first number they start with. Lines with no number go last, in A–Z order — nothing is dropped.</p>
      )}
      {input !== "" && !result.ok && <ErrorBox message={result.error} />}
      {input === "" && <p className={hintClass}>The box is empty — type something and the transformed result appears here.</p>}
      {input !== "" && result.ok && (
        <div className="space-y-2">
          <OutputBox value={result.output} rows={8} />
          <div className="flex flex-wrap gap-2">
            <CopyButton text={result.output} label="Copy result" />
            <DownloadButton text={result.output} filename="transformed.txt" label="Download result" />
          </div>
        </div>
      )}
      <section className="space-y-3 rounded-xl border border-line bg-pane p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-zinc-100">Word frequency</h3>
          <Field label="Show top">
            <input
              type="number"
              min={1}
              max={100}
              className={inputClass + " w-24"}
              value={freqLimit}
              onChange={(e) => setFreqLimit(Math.min(100, Math.max(1, Math.floor(+e.target.value) || 1)))}
            />
          </Field>
        </div>
        {!freq.ok && <p className={hintClass}>{freq.error}</p>}
        {freq.ok && (
          <>
            <p className={hintClass}>
              {freq.total.toLocaleString()} words, {freq.unique.toLocaleString()} different — case and punctuation
              don&apos;t split a word into two.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left font-mono text-sm text-zinc-200">
                <thead>
                  <tr className="border-b border-line">
                    <th className="py-2 pr-3 font-semibold">Word</th>
                    <th className="py-2 pr-3 font-semibold">Count</th>
                    <th className="py-2 font-semibold">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {freq.rows.map((r) => (
                    <tr key={r.word} className="border-b border-line/60 last:border-0">
                      <td className="py-1.5 pr-3">{r.word}</td>
                      <td className="py-1.5 pr-3">{r.count}</td>
                      <td className="py-1.5">{(r.share * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
