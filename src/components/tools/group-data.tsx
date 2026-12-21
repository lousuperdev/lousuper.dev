"use client";

import { useMemo, useRef, useState } from "react";
import { parseCsv } from "@/lib/tools/json";
import { rowsToCsv } from "@/lib/tools/csv";
import {
  MAX_ROWS,
  barSeries,
  cleanDataset,
  histogramBins,
  numericColumn,
  olsRegression,
  profileDataset,
  sampleSizeMeans,
  sampleSizeProportions,
  theilSen,
  twoProportionTest,
  xyPoints,
  type CleanOps,
  type Point,
} from "@/lib/tools/datascience";
import {
  ActionButton,
  CopyButton,
  DownloadButton,
  ErrorBox,
  Field,
  StatGrid,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui";

const PRIVACY_NOTE = "Everything runs in your browser — your files never leave this device and nothing is uploaded.";

const SAMPLE_CSV = `name,age,city,score,plan
Ada,34,London,88,pro
Grace,29,New York,92,pro
Alan,,London,74,free
Edsger,41,Austin,,pro
Margaret,36,Boston,95,free
Ada,34,London,88,pro
Katherine,,Hampton,81,free
Radia,38,Seattle,79,pro`;

const SAMPLE_DIRTY = `name , age , city
  Ada Lovelace  , 34 , London
Grace Hopper,,New York
Ada Lovelace,34,London
  Alan Turing , , London`;

function parseTable(text: string, hasHeader: boolean): { headers: string[]; rows: string[][]; error: string | null; truncated: boolean } {
  if (!text.trim()) return { headers: [], rows: [], error: "Nothing to look at yet — paste some CSV data or load a file first.", truncated: false };
  const all = parseCsv(text);
  if (all.length === 0) return { headers: [], rows: [], error: "No rows could be parsed. Check the data is really comma-separated CSV.", truncated: false };
  const width = Math.max(...all.map((r) => r.length));
  if (width < 1) return { headers: [], rows: [], error: "No columns could be parsed from that data.", truncated: false };
  const norm = all.map((r) => [...r, ...Array(Math.max(0, width - r.length)).fill("")]);
  const headers = hasHeader ? norm[0].map((h, i) => h.trim() || `Column ${i + 1}`) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
  const rows = hasHeader ? norm.slice(1) : norm;
  return { headers, rows: rows.slice(0, MAX_ROWS), error: null, truncated: rows.length > MAX_ROWS };
}

function FileLoader({ onText }: { onText: (t: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onText(await f.text());
          e.target.value = "";
        }}
      />
      <ActionButton onClick={() => ref.current?.click()}>Open a .csv file…</ActionButton>
    </>
  );
}

function fmt(n: number, digits = 2): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function pct(n: number, digits = 2): string {
  return `${(n * 100).toFixed(digits)}%`;
}

// -------------------------------------------------------------- CsvProfiler

export function CsvProfiler() {
  const [text, setText] = useState(SAMPLE_CSV);
  const [hasHeader, setHasHeader] = useState(true);
  const parsed = useMemo(() => parseTable(text, hasHeader), [text, hasHeader]);
  const profile = useMemo(() => {
    if (parsed.error || parsed.headers.length === 0) return null;
    try {
      return profileDataset(parsed.headers, parsed.rows);
    } catch {
      return null;
    }
  }, [parsed]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="CSV data — paste it, or load a file">
          <textarea className={textareaClass} rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <FileLoader onText={setText} />
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            First row is a header
          </label>
        </div>
      </div>
      {parsed.truncated && <ErrorBox message={`Heads up: only the first ${MAX_ROWS.toLocaleString()} rows were profiled (in-browser cap).`} />}
      {parsed.error ? (
        <ErrorBox message={parsed.error} />
      ) : !profile ? (
        <ErrorBox message="That data could not be profiled — try checking the CSV formatting." />
      ) : (
        <>
          <StatGrid
            stats={[
              { label: "Rows", value: profile.rowCount.toLocaleString() },
              { label: "Columns", value: String(profile.columnCount) },
              { label: "Duplicate rows", value: String(profile.duplicateRowCount) },
              { label: "Quality notes", value: String(profile.issues.length) },
            ]}
          />
          {profile.issues.length > 0 && (
            <section>
              <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-amber-300">Data-quality notes</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
                {profile.issues.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </section>
          )}
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
                <tr>
                  {["Column", "Kind", "Empty", "Unique", "Min", "Max", "Mean", "Median", "Top values"].map((h) => (
                    <th key={h} className="px-3 py-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profile.columns.map((c) => (
                  <tr key={c.index} className="odd:bg-field/60 align-top">
                    <td className="px-3 py-1.5 text-zinc-100">{c.name}</td>
                    <td className="px-3 py-1.5"><span className="rounded-full bg-cyan-400/10 px-2 py-0.5 font-display text-[11px] font-semibold text-cyan-300">{c.kind}</span></td>
                    <td className="px-3 py-1.5">{c.nullCount} ({fmt(c.nullPct, 0)}%)</td>
                    <td className="px-3 py-1.5">{c.uniqueCount}</td>
                    <td className="px-3 py-1.5">{c.min !== undefined ? fmt(c.min) : "—"}</td>
                    <td className="px-3 py-1.5">{c.max !== undefined ? fmt(c.max) : "—"}</td>
                    <td className="px-3 py-1.5">{c.mean !== undefined ? fmt(c.mean) : "—"}</td>
                    <td className="px-3 py-1.5">{c.median !== undefined ? fmt(c.median) : "—"}</td>
                    <td className="px-3 py-1.5">{c.topValues ? c.topValues.map((t) => `${t.value} (${t.count})`).join(", ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {profile.columns.filter((c) => c.numericValues.length > 0).slice(0, 3).map((c) => {
            const bins = histogramBins(c.numericValues, 10);
            const maxCount = Math.max(1, ...bins.map((b) => b.count));
            return (
              <section key={c.index}>
                <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
                  Distribution — {c.name} <span className="normal-case text-zinc-500">(std dev {c.stdDev !== undefined ? fmt(c.stdDev) : "—"}, Q1 {c.q1 !== undefined ? fmt(c.q1) : "—"}, Q3 {c.q3 !== undefined ? fmt(c.q3) : "—"})</span>
                </h3>
                <div className="flex h-24 items-end gap-1" role="img" aria-label={`Histogram of ${c.name}`}>
                  {bins.map((b, i) => (
                    <div key={i} className="flex-1 rounded-t bg-cyan-400/70" style={{ height: `${Math.max(4, (b.count / maxCount) * 100)}%` }} title={`${fmt(b.min)}–${fmt(b.max)}: ${b.count}`} />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

// -------------------------------------------------------------- DataCleaner

export function DataCleaner() {
  const [text, setText] = useState(SAMPLE_DIRTY);
  const [hasHeader, setHasHeader] = useState(true);
  const [trim, setTrim] = useState(true);
  const [dedupe, setDedupe] = useState(true);
  const [dropEmptyRowsOpt, setDropEmptyRowsOpt] = useState(false);
  const [dropEmptyCols, setDropEmptyCols] = useState(false);
  const [fillStrategy, setFillStrategy] = useState<"none" | "value" | "median" | "mode" | "drop-rows">("none");
  const [fillValue, setFillValue] = useState("Unknown");
  const [find, setFind] = useState("");
  const [replaceWith, setReplaceWith] = useState("");
  const [caseMode, setCaseMode] = useState<"none" | "lower" | "upper" | "title">("none");
  const [caseColumn, setCaseColumn] = useState("all");

  const parsed = useMemo(() => parseTable(text, hasHeader), [text, hasHeader]);
  const cleaned = useMemo(() => {
    if (parsed.error) return null;
    const ops: CleanOps = {
      trimWhitespace: trim,
      dedupeRows: dedupe,
      dropEmptyRows: dropEmptyRowsOpt,
      dropEmptyColumns: dropEmptyCols,
      fillNulls: fillStrategy === "none" ? undefined : { strategy: fillStrategy, value: fillValue },
      replace: find ? [{ find, replace: replaceWith }] : undefined,
      caseTransform: caseMode === "none" ? undefined : { column: caseColumn === "all" ? "all" : caseColumn, mode: caseMode },
    };
    return cleanDataset(parsed.headers, parsed.rows, ops);
  }, [parsed, trim, dedupe, dropEmptyRowsOpt, dropEmptyCols, fillStrategy, fillValue, find, replaceWith, caseMode, caseColumn]);
  const cleanedCsv = cleaned ? rowsToCsv(cleaned.headers, cleaned.rows) : "";

  const check = (label: string, checked: boolean, set: (v: boolean) => void) => (
    <label className="flex items-center gap-2 text-sm text-zinc-300">
      <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
      {label}
    </label>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="Messy CSV — paste it, or load a file">
          <textarea className={textareaClass} rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <FileLoader onText={setText} />
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            First row is a header
          </label>
        </div>
      </div>
      {parsed.truncated && <ErrorBox message={`Heads up: only the first ${MAX_ROWS.toLocaleString()} rows were processed (in-browser cap).`} />}
      {parsed.error ? (
        <ErrorBox message={parsed.error} />
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {check("Trim whitespace in every cell", trim, setTrim)}
            {check("Remove exact duplicate rows", dedupe, setDedupe)}
            {check("Drop completely empty rows", dropEmptyRowsOpt, setDropEmptyRowsOpt)}
            {check("Drop completely empty columns", dropEmptyCols, setDropEmptyCols)}
          </section>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Fill empty cells">
              <select className={inputClass} value={fillStrategy} onChange={(e) => setFillStrategy(e.target.value as typeof fillStrategy)}>
                <option value="none">Leave them</option>
                <option value="value">With a fixed value…</option>
                <option value="median">With the column median (numbers)</option>
                <option value="mode">With the column mode (most common)</option>
                <option value="drop-rows">Drop rows that have empties</option>
              </select>
            </Field>
            {fillStrategy === "value" && (
              <Field label="Fill value">
                <input className={inputClass} value={fillValue} onChange={(e) => setFillValue(e.target.value)} />
              </Field>
            )}
            <Field label="Find (optional)">
              <input className={inputClass} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Text to replace" />
            </Field>
            <Field label="Replace with">
              <input className={inputClass} value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} />
            </Field>
            <Field label="Change letter case">
              <select className={inputClass} value={caseMode} onChange={(e) => setCaseMode(e.target.value as typeof caseMode)}>
                <option value="none">No change</option>
                <option value="lower">lowercase</option>
                <option value="upper">UPPERCASE</option>
                <option value="title">Title Case</option>
              </select>
            </Field>
            {caseMode !== "none" && (
              <Field label="Case applies to">
                <select className={inputClass} value={caseColumn} onChange={(e) => setCaseColumn(e.target.value)}>
                  <option value="all">All columns</option>
                  {parsed.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          {cleaned && (
            <>
              <StatGrid
                stats={[
                  { label: "Rows before", value: parsed.rows.length.toLocaleString() },
                  { label: "Rows after", value: cleaned.rows.length.toLocaleString() },
                  { label: "Columns after", value: String(cleaned.headers.length) },
                ]}
              />
              <section>
                <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">What changed</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
                  {cleaned.report.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </section>
              <Field label="Cleaned CSV">
                <textarea className={textareaClass} rows={7} readOnly value={cleanedCsv} spellCheck={false} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <DownloadButton text={cleanedCsv} filename="cleaned.csv" mime="text/csv" label="Download cleaned CSV" />
                <CopyButton text={cleanedCsv} label="Copy cleaned CSV" />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

// ----------------------------------------------------------- AbTestCalculator

export function AbTestCalculator() {
  const [aConv, setAConv] = useState("120");
  const [aN, setAN] = useState("1000");
  const [bConv, setBConv] = useState("150");
  const [bN, setBN] = useState("1000");

  const result = useMemo(() => {
    const vals = [aConv, aN, bConv, bN].map((v) => Number(v));
    if ([aConv, aN, bConv, bN].some((v) => v.trim() === "") || vals.some((v) => !Number.isFinite(v))) {
      return { error: "Fill in all four numbers — conversions and visitors for both groups." as string, data: null };
    }
    if (vals.some((v) => !Number.isInteger(v) || v < 0)) {
      return { error: "Conversions and visitors must be whole numbers, 0 or more. People do not come in fractions.", data: null };
    }
    try {
      return { error: null, data: twoProportionTest(vals[0], vals[1], vals[2], vals[3]) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Those numbers do not make a valid test.", data: null };
    }
  }, [aConv, aN, bConv, bN]);

  const numField = (label: string, value: string, set: (v: string) => void) => (
    <Field label={label}>
      <input className={inputClass} inputMode="numeric" value={value} onChange={(e) => set(e.target.value)} aria-label={label} />
    </Field>
  );

  const d = result.data;
  const winner = d ? (d.diff > 0 ? "B" : d.diff < 0 ? "A" : null) : null;

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {numField("A — conversions", aConv, setAConv)}
        {numField("A — visitors", aN, setAN)}
        {numField("B — conversions", bConv, setBConv)}
        {numField("B — visitors", bN, setBN)}
      </div>
      {result.error && <ErrorBox message={result.error} />}
      {d && (
        <>
          <div className={`rounded-lg border p-4 ${d.significant ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"}`}>
            <p className="font-display text-lg font-bold text-white">
              {winner === null
                ? "The two groups converted at exactly the same rate."
                : d.significant
                  ? `${winner} beats ${winner === "B" ? "A" : "B"} — this difference is statistically significant at the 95% level.`
                  : "Not enough evidence yet — the gap could easily be luck. Keep collecting data."}
            </p>
            <p className="mt-1 text-sm text-zinc-300">
              A converted at {pct(d.rateA)}, B at {pct(d.rateB)} — a difference of {pct(d.diff)} ({d.relativeLift === null ? "lift undefined (A is 0%)" : `${d.relativeLift >= 0 ? "+" : ""}${pct(d.relativeLift, 1)} relative`}).
            </p>
          </div>
          <StatGrid
            stats={[
              { label: "Rate A", value: pct(d.rateA) },
              { label: "Rate B", value: pct(d.rateB) },
              { label: "Difference (B − A)", value: pct(d.diff) },
              { label: "Relative lift", value: d.relativeLift === null ? "—" : pct(d.relativeLift, 1) },
              { label: "z-score", value: fmt(d.z, 3) },
              { label: "p-value", value: d.pValue < 0.001 ? d.pValue.toExponential(2) : fmt(d.pValue, 4) },
              { label: "Chi-square (z²)", value: fmt(d.chiSquare, 3) },
              { label: "95% CI for difference", value: `${pct(d.ciLow, 1)} to ${pct(d.ciHigh, 1)}` },
            ]}
          />
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
            Two-proportion z-test: the z-score uses the pooled standard error, the confidence interval uses the
            unpooled one, and the chi-square shown is exactly z² — no Yates continuity correction. A p-value under
            0.05 is the usual “significant at 95%” line; it is evidence, not proof, and it says nothing about whether
            the difference is big enough to matter.
          </p>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------- SampleSizeCalculator

export function SampleSizeCalculator() {
  const [mode, setMode] = useState<"proportions" | "means">("proportions");
  const [baseline, setBaseline] = useState("10");
  const [mde, setMde] = useState("2");
  const [mdeKind, setMdeKind] = useState<"absolute" | "relative">("absolute");
  const [effect, setEffect] = useState("0.5");
  const [alpha, setAlpha] = useState("0.05");
  const [power, setPower] = useState("0.8");

  const result = useMemo(() => {
    try {
      if (mode === "proportions") {
        const p1 = Number(baseline) / 100;
        const m = Number(mde);
        if (!Number.isFinite(p1) || !Number.isFinite(m)) return { error: "Enter a baseline rate and a minimum detectable effect as numbers." };
        const p2 = mdeKind === "absolute" ? p1 + m / 100 : p1 * (1 + m / 100);
        if (!(p2 > 0 && p2 < 1)) return { error: "That target rate lands outside 0–100%. Try a smaller effect or a different baseline." };
        const r = sampleSizeProportions(p1, p2, Number(alpha), Number(power), true);
        return { error: null, perGroup: r.perGroup, total: r.total, summary: `To reliably detect a move from ${baseline}% to ${fmt(p2 * 100)}% (at ${Number(power) * 100}% power, alpha ${alpha}), you need about ${r.perGroup.toLocaleString()} visitors in each group — ${r.total.toLocaleString()} in total, split evenly.` };
      }
      const dVal = Number(effect);
      if (!Number.isFinite(dVal)) return { error: "Enter an effect size (Cohen's d) as a number, e.g. 0.5." };
      const r = sampleSizeMeans(dVal, Number(alpha), Number(power), true);
      return { error: null, perGroup: r.perGroup, total: r.total, summary: `To reliably detect an effect of d = ${effect} (at ${Number(power) * 100}% power, alpha ${alpha}), you need about ${r.perGroup.toLocaleString()} people in each group — ${r.total.toLocaleString()} in total, split evenly.` };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Those inputs do not produce a sample size." };
    }
  }, [mode, baseline, mde, mdeKind, effect, alpha, power]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Calculator mode">
        <ActionButton primary={mode === "proportions"} onClick={() => setMode("proportions")}>Conversion rates (A/B test)</ActionButton>
        <ActionButton primary={mode === "means"} onClick={() => setMode("means")}>Averages (effect size)</ActionButton>
      </div>
      {mode === "proportions" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Baseline conversion rate (%)">
            <input className={inputClass} inputMode="decimal" value={baseline} onChange={(e) => setBaseline(e.target.value)} />
          </Field>
          <Field label="Minimum detectable effect">
            <input className={inputClass} inputMode="decimal" value={mde} onChange={(e) => setMde(e.target.value)} />
          </Field>
          <Field label="Effect is…">
            <select className={inputClass} value={mdeKind} onChange={(e) => setMdeKind(e.target.value as typeof mdeKind)}>
              <option value="absolute">Percentage points (10% → 12%)</option>
              <option value="relative">Relative % (10% → 12% is +20%)</option>
            </select>
          </Field>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Effect size — Cohen's d">
              <input className={inputClass} inputMode="decimal" value={effect} onChange={(e) => setEffect(e.target.value)} />
            </Field>
            <div>
              <span className={labelClass}>Quick picks</span>
              <div className="flex flex-wrap gap-2">
                {[{ v: "0.2", t: "0.2 — small" }, { v: "0.5", t: "0.5 — medium" }, { v: "0.8", t: "0.8 — large" }].map((c) => (
                  <ActionButton key={c.v} primary={effect === c.v} onClick={() => setEffect(c.v)}>{c.t}</ActionButton>
                ))}
              </div>
            </div>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
            Cohen&apos;s d is the difference between two group averages measured in standard deviations: 0.2 is a
            subtle nudge, 0.5 is a difference you can see with the naked eye in daily data, 0.8 is a whopper. This
            calculator uses the normal approximation, which is standard for planning; exact t-test planners give
            near-identical answers at these sizes.
          </p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Significance level (alpha)">
          <select className={inputClass} value={alpha} onChange={(e) => setAlpha(e.target.value)}>
            <option value="0.05">0.05 — 95% confidence (standard)</option>
            <option value="0.01">0.01 — 99% confidence (strict)</option>
          </select>
        </Field>
        <Field label="Power">
          <select className={inputClass} value={power} onChange={(e) => setPower(e.target.value)}>
            <option value="0.8">80% (standard)</option>
            <option value="0.9">90% (safer)</option>
          </select>
        </Field>
      </div>
      {result.error ? (
        <ErrorBox message={result.error} />
      ) : (
        <>
          <StatGrid
            stats={[
              { label: "Per group", value: result.perGroup!.toLocaleString() },
              { label: "Total (both groups)", value: result.total!.toLocaleString() },
            ]}
          />
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-300">{result.summary}</p>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------- RegressionPlayground

const SAMPLE_XY = `1,2
2,4
3,5
4,4
5,5`;

function parsePoints(text: string): { points: Point[]; error: string | null } {
  const points: Point[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const parts = t.split(/[,\t; ]+/).filter(Boolean);
    if (parts.length < 2) continue;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) points.push({ x, y });
  }
  if (points.length < 2) return { points, error: "Add at least two lines of numbers, one x,y pair per line (e.g. “3, 5”). Non-numeric lines are skipped." };
  return { points, error: null };
}

export function RegressionPlayground() {
  const [text, setText] = useState(SAMPLE_XY);
  const [showTs, setShowTs] = useState(true);
  const [predictX, setPredictX] = useState("6");
  const { points, error: parseError } = useMemo(() => parsePoints(text), [text]);

  const fits = useMemo(() => {
    if (parseError) return null;
    try {
      return { ols: olsRegression(points), ts: theilSen(points), error: null as string | null };
    } catch (e) {
      return { ols: null, ts: null, error: e instanceof Error ? e.message : "Those points cannot be fitted." };
    }
  }, [points, parseError]);

  const W = 640;
  const H = 360;
  const PAD = 44;
  const chart = useMemo(() => {
    if (!fits?.ols) return null;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys, fits.ols.predict(minX), fits.ols.predict(maxX));
    const maxY = Math.max(...ys, fits.ols.predict(minX), fits.ols.predict(maxX));
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const sx = (x: number) => PAD + ((x - minX) / spanX) * (W - PAD * 2);
    const sy = (y: number) => H - PAD - ((y - minY) / spanY) * (H - PAD * 2);
    return { sx, sy, minX, maxX, minY, maxY };
  }, [fits, points]);

  const px = Number(predictX);

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          <Field label="Points — one x,y pair per line (two-column CSV paste works too)">
            <textarea className={textareaClass} rows={8} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={showTs} onChange={(e) => setShowTs(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            Show the Theil–Sen (robust) line
          </label>
          <Field label="Predict y at x =">
            <input className={inputClass} inputMode="decimal" value={predictX} onChange={(e) => setPredictX(e.target.value)} />
          </Field>
        </div>
        <div>
          {parseError && <ErrorBox message={parseError} />}
          {fits?.error && <ErrorBox message={fits.error} />}
          {fits?.ols && chart && (
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-line bg-void" role="img" aria-label="Scatter plot with regression lines">
              <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#3f3f46" />
              <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="#3f3f46" />
              <text x={W - PAD} y={H - 12} fill="#a1a1aa" fontSize="11" textAnchor="end">x: {fmt(chart.minX)} → {fmt(chart.maxX)}</text>
              <text x={10} y={PAD - 8} fill="#a1a1aa" fontSize="11">y: {fmt(chart.minY)} → {fmt(chart.maxY)}</text>
              <line x1={chart.sx(chart.minX)} y1={chart.sy(fits.ols.predict(chart.minX))} x2={chart.sx(chart.maxX)} y2={chart.sy(fits.ols.predict(chart.maxX))} stroke="#22d3ee" strokeWidth="2" />
              {showTs && fits.ts && (
                <line x1={chart.sx(chart.minX)} y1={chart.sy(fits.ts.predict(chart.minX))} x2={chart.sx(chart.maxX)} y2={chart.sy(fits.ts.predict(chart.maxX))} stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 4" />
              )}
              {points.map((p, i) => (
                <circle key={i} cx={chart.sx(p.x)} cy={chart.sy(p.y)} r="5" fill="#e4e4e7" stroke="#18181b" strokeWidth="1.5" />
              ))}
            </svg>
          )}
        </div>
      </div>
      {fits?.ols && (
        <>
          <StatGrid
            stats={[
              { label: "OLS slope", value: fmt(fits.ols.slope, 4) },
              { label: "OLS intercept", value: fmt(fits.ols.intercept, 4) },
              { label: "r", value: fmt(fits.ols.r, 4) },
              { label: "r²", value: fmt(fits.ols.rSquared, 4) },
              ...(fits.ts ? [{ label: "Theil–Sen slope", value: fmt(fits.ts.slope, 4) }, { label: "Theil–Sen intercept", value: fmt(fits.ts.intercept, 4) }] : []),
              ...(Number.isFinite(px) ? [{ label: `OLS prediction at x=${predictX}`, value: fmt(fits.ols.predict(px), 4) }, ...(fits.ts ? [{ label: `Theil–Sen prediction at x=${predictX}`, value: fmt(fits.ts.predict(px), 4) }] : [])] : []),
            ]}
          />
          <section>
            <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Residuals (actual − OLS prediction)</h3>
            <p className="font-mono text-xs leading-relaxed text-zinc-300">{fits.ols.residuals.map((r, i) => `#${i + 1}: ${r >= 0 ? "+" : ""}${fmt(r, 3)}`).join("   ")}</p>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">
              Ordinary least squares (cyan) minimises squared errors, so one wild point can drag it. Theil–Sen
              (amber, dashed) takes the median pairwise slope and shrugs outliers off — when the two lines disagree,
              an outlier is usually why.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

// -------------------------------------------------------------- ChartBuilder

type ChartType = "bar" | "line" | "scatter" | "histogram";

export function ChartBuilder() {
  const [text, setText] = useState(SAMPLE_CSV);
  const [hasHeader, setHasHeader] = useState(true);
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [xCol, setXCol] = useState(2); // city
  const [yCol, setYCol] = useState(3); // score
  const [includeCredit, setIncludeCredit] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);

  const parsed = useMemo(() => parseTable(text, hasHeader), [text, hasHeader]);

  const W = 720;
  const H = 420;
  const PAD_L = 56;
  const PAD_B = 64;
  const PAD_T = 36;
  const PAD_R = 20;

  const model = useMemo(() => {
    if (parsed.error) return { error: parsed.error, nodes: null as React.ReactNode, title: "" };
    const { headers, rows } = parsed;
    if (xCol >= headers.length || yCol >= headers.length) return { error: "Pick columns that exist in this data.", nodes: null, title: "" };
    const innerW = W - PAD_L - PAD_R;
    const innerH = H - PAD_T - PAD_B;
    const axes = (
      <>
        <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={PAD_T + innerH} stroke="#52525b" />
        <line x1={PAD_L} y1={PAD_T + innerH} x2={PAD_L + innerW} y2={PAD_T + innerH} stroke="#52525b" />
      </>
    );
    if (chartType === "bar") {
      const series = barSeries(headers, rows, xCol, yCol);
      if (series.length === 0) return { error: `No numeric values found in “${headers[yCol]}” — pick a numeric value column for a bar chart.`, nodes: null, title: "" };
      const maxV = Math.max(...series.map((s) => s.value), 0);
      const minV = Math.min(...series.map((s) => s.value), 0);
      const range = maxV - minV || 1;
      const bw = innerW / series.length;
      return {
        error: null,
        title: `${headers[yCol]} by ${headers[xCol]}`,
        nodes: (
          <>
            {axes}
            {series.map((s, i) => {
              const yPix = (v: number) => PAD_T + innerH - ((v - minV) / range) * innerH;
              const top = yPix(Math.max(0, s.value));
              const height = Math.max(1, Math.abs(yPix(s.value) - yPix(0)));
              return (
                <g key={i}>
                  <rect x={PAD_L + i * bw + 4} y={top} width={Math.max(2, bw - 8)} height={height} fill="#22d3ee" />
                  <text x={PAD_L + i * bw + bw / 2} y={PAD_T + innerH + 16} fill="#a1a1aa" fontSize="10" textAnchor="middle">{s.label.length > 12 ? s.label.slice(0, 11) + "…" : s.label}</text>
                  <text x={PAD_L + i * bw + bw / 2} y={top - 4} fill="#e4e4e7" fontSize="10" textAnchor="middle">{fmt(s.value, 0)}</text>
                </g>
              );
            })}
            <text x={PAD_L} y={20} fill="#e4e4e7" fontSize="13" fontWeight="600">{headers[yCol]} by {headers[xCol]} (summed)</text>
          </>
        ),
      };
    }
    if (chartType === "histogram") {
      const values = numericColumn(headers, rows, yCol);
      if (values.length === 0) return { error: `No numeric values found in “${headers[yCol]}” — pick a numeric column for a histogram.`, nodes: null, title: "" };
      const bins = histogramBins(values, 12);
      const maxC = Math.max(...bins.map((b) => b.count), 1);
      const bw = innerW / bins.length;
      return {
        error: null,
        title: `Distribution of ${headers[yCol]}`,
        nodes: (
          <>
            {axes}
            {bins.map((b, i) => {
              const h = (b.count / maxC) * innerH;
              return (
                <g key={i}>
                  <rect x={PAD_L + i * bw + 1} y={PAD_T + innerH - h} width={Math.max(2, bw - 2)} height={h} fill="#22d3ee" />
                  <text x={PAD_L + i * bw + bw / 2} y={PAD_T + innerH + 16} fill="#a1a1aa" fontSize="9" textAnchor="middle">{fmt(b.min, 0)}</text>
                  <text x={PAD_L + i * bw + bw / 2} y={PAD_T + innerH - h - 4} fill="#e4e4e7" fontSize="10" textAnchor="middle">{b.count || ""}</text>
                </g>
              );
            })}
            <text x={PAD_L} y={20} fill="#e4e4e7" fontSize="13" fontWeight="600">Distribution of {headers[yCol]} ({values.length} values)</text>
          </>
        ),
      };
    }
    // line + scatter share xy extraction; line uses the y column in row order.
    if (chartType === "line") {
      const values = numericColumn(headers, rows, yCol);
      if (values.length < 2) return { error: `Need at least 2 numeric values in “${headers[yCol]}” for a line chart.`, nodes: null, title: "" };
      const minV = Math.min(...values);
      const maxV = Math.max(...values);
      const range = maxV - minV || 1;
      const pts = values.map((v, i) => `${PAD_L + (i / (values.length - 1)) * innerW},${PAD_T + innerH - ((v - minV) / range) * innerH}`).join(" ");
      return {
        error: null,
        title: headers[yCol],
        nodes: (
          <>
            {axes}
            <polyline points={pts} fill="none" stroke="#22d3ee" strokeWidth="2" />
            {values.map((v, i) => (
              <circle key={i} cx={PAD_L + (i / (values.length - 1)) * innerW} cy={PAD_T + innerH - ((v - minV) / range) * innerH} r="3" fill="#e4e4e7" />
            ))}
            <text x={PAD_L} y={20} fill="#e4e4e7" fontSize="13" fontWeight="600">{headers[yCol]} over {values.length} rows (min {fmt(minV)}, max {fmt(maxV)})</text>
          </>
        ),
      };
    }
    const pts = xyPoints(headers, rows, xCol, yCol);
    if (pts.length < 2) return { error: `Need at least 2 rows where both “${headers[xCol]}” and “${headers[yCol]}” are numbers for a scatter chart.`, nodes: null, title: "" };
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    const rx = maxX - minX || 1;
    const ry = maxY - minY || 1;
    return {
      error: null,
      title: `${headers[yCol]} vs ${headers[xCol]}`,
      nodes: (
        <>
          {axes}
          {pts.map((p, i) => (
            <circle key={i} cx={PAD_L + ((p.x - minX) / rx) * innerW} cy={PAD_T + innerH - ((p.y - minY) / ry) * innerH} r="4" fill="#22d3ee" fillOpacity="0.8" />
          ))}
          <text x={PAD_L} y={20} fill="#e4e4e7" fontSize="13" fontWeight="600">{headers[yCol]} vs {headers[xCol]}</text>
          <text x={PAD_L + innerW} y={PAD_T + innerH + 32} fill="#a1a1aa" fontSize="11" textAnchor="end">{headers[xCol]}: {fmt(minX)} → {fmt(maxX)}</text>
          <text x={PAD_L} y={PAD_T + innerH + 32} fill="#a1a1aa" fontSize="11">{headers[yCol]}: {fmt(minY)} → {fmt(maxY)}</text>
        </>
      ),
    };
  }, [parsed, chartType, xCol, yCol]);

  function svgString(): string | null {
    if (!svgRef.current) return null;
    return new XMLSerializer().serializeToString(svgRef.current);
  }

  function downloadSvg() {
    const s = svgString();
    if (!s) return;
    const blob = new Blob([s], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chart.svg";
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    const s = svgString();
    if (!s) return;
    const blob = new Blob([s], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = W * 2;
      canvas.height = H * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#09090b";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = "chart.png";
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  const colSelect = (label: string, value: number, set: (n: number) => void) => (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(e) => set(Number(e.target.value))}>
        {parsed.headers.map((h, i) => (
          <option key={i} value={i}>{h}</option>
        ))}
      </select>
    </Field>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="CSV data — paste it, or load a file">
          <textarea className={textareaClass} rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <FileLoader onText={setText} />
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            First row is a header
          </label>
        </div>
      </div>
      {parsed.truncated && <ErrorBox message={`Heads up: only the first ${MAX_ROWS.toLocaleString()} rows were charted (in-browser cap).`} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Chart type">
          <select className={inputClass} value={chartType} onChange={(e) => setChartType(e.target.value as ChartType)}>
            <option value="bar">Bar</option>
            <option value="line">Line</option>
            <option value="scatter">Scatter</option>
            <option value="histogram">Histogram</option>
          </select>
        </Field>
        {chartType !== "line" && chartType !== "histogram" && colSelect(chartType === "bar" ? "Label column" : "X column", xCol, setXCol)}
        {colSelect(chartType === "histogram" ? "Numeric column" : "Value / Y column", yCol, setYCol)}
      </div>
      {model.error ? (
        <ErrorBox message={model.error} />
      ) : (
        <>
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-line bg-void" role="img" aria-label={model.title} xmlns="http://www.w3.org/2000/svg">
            <rect x={0} y={0} width={W} height={H} fill="#09090b" />
            {model.nodes}
            {includeCredit && (
              <text x={W - PAD_R} y={H - 10} fill="#71717a" fontSize="11" textAnchor="end">Made with lousuper.dev</text>
            )}
          </svg>
          <label className="flex items-start gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={includeCredit} onChange={(e) => setIncludeCredit(e.target.checked)} className="mt-0.5 h-4 w-4 accent-cyan-400" />
            <span>
              Show <strong className="text-zinc-100">“Made with lousuper.dev”</strong> on my export. It&apos;s how other
              people find these tools — uncheck it any time and the credit disappears, no questions asked.
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <ActionButton primary onClick={downloadPng}>Download PNG</ActionButton>
            <ActionButton onClick={downloadSvg}>Download SVG</ActionButton>
          </div>
          <p className="text-sm text-zinc-400">
            Bar charts sum the value column per label; histograms and line charts skip non-numeric cells instead of
            guessing at them.
          </p>
        </>
      )}
    </div>
  );
}
