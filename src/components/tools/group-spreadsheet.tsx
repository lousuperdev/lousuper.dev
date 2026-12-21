"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { parseCsv } from "@/lib/tools/json";
import { rowsToCsv } from "@/lib/tools/csv";
import {
  GRID_COLS,
  GRID_ROWS,
  buildPivot,
  csvToSql,
  diffTables,
  errorExplanation,
  evaluateSheet,
  formatCellValue,
  indexToCol,
  makeRef,
  normalizeRef,
  schemaToDdl,
  sheetFromCsv,
  sheetToCsv,
  type PivotAgg,
  type SchemaColumn,
  type SchemaColumnType,
  type SchemaTable,
  type SheetCells,
  type SqlDialect,
} from "@/lib/tools/spreadsheet";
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

const PRIVACY_NOTE = "Everything runs in your browser — your data never leaves this device and nothing is uploaded.";

function FileLoader({ onText, label = "Open a .csv file…" }: { onText: (t: string) => void; label?: string }) {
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
      <ActionButton onClick={() => ref.current?.click()}>{label}</ActionButton>
    </>
  );
}

function fmtNum(n: number | null): string {
  if (n === null) return "—";
  return Number(n.toPrecision(12)).toLocaleString(undefined, { maximumFractionDigits: 6 });
}

// --------------------------------------------------------- SpreadsheetStudio

const SAMPLE_SHEET: SheetCells = {
  A1: "Item", B1: "Qty", C1: "Price", D1: "Line total",
  A2: "Notebooks", B2: "3", C2: "4.5", D2: "=B2*C2",
  A3: "Pens", B3: "10", C3: "1.25", D3: "=B3*C3",
  A4: "Total", D4: "=SUM(D2:D3)",
};

export function SpreadsheetStudio() {
  const [cells, setCells] = useState<SheetCells>(SAMPLE_SHEET);
  const [selected, setSelected] = useState("A1");
  const [barValue, setBarValue] = useState(SAMPLE_SHEET.A1);
  const [barDirty, setBarDirty] = useState(false);
  const [importText, setImportText] = useState("");
  const [importNote, setImportNote] = useState<string | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);

  const evaluated = useMemo(() => evaluateSheet(cells), [cells]);
  const selectedResult = evaluated[selected];
  const selectedRaw = cells[selected] ?? "";

  const maxUsedRow = useMemo(() => {
    let m = 10;
    for (const k of Object.keys(cells)) {
      const p = normalizeRef(k);
      if (p) m = Math.max(m, Number(p.slice(1)));
    }
    return m;
  }, [cells]);
  const displayRows = showAllRows ? GRID_ROWS : Math.min(GRID_ROWS, maxUsedRow + 5);

  function select(ref: string) {
    setSelected(ref);
    setBarValue(cells[ref] ?? "");
    setBarDirty(false);
  }

  function commit() {
    setCells((prev) => {
      const next = { ...prev };
      if (barValue.trim() === "") delete next[selected];
      else next[selected] = barValue;
      return next;
    });
    setBarDirty(false);
  }

  function onGridKey(e: React.KeyboardEvent) {
    const p = normalizeRef(selected);
    if (!p) return;
    const col = p.charCodeAt(0) - 65;
    const row = Number(p.slice(1));
    let nc = col, nr = row;
    if (e.key === "ArrowUp") nr = Math.max(1, row - 1);
    else if (e.key === "ArrowDown") nr = Math.min(GRID_ROWS, row + 1);
    else if (e.key === "ArrowLeft") nc = Math.max(0, col - 1);
    else if (e.key === "ArrowRight") nc = Math.min(GRID_COLS - 1, col + 1);
    else return;
    e.preventDefault();
    select(makeRef(nc, nr));
  }

  function doImport(text: string) {
    try {
      const { cells: imported, truncated, rowCount } = sheetFromCsv(text);
      setCells(imported);
      select("A1");
      setImportNote(
        truncated
          ? `Imported the first ${rowCount} rows × ${GRID_COLS} columns — the grid is ${GRID_COLS} columns (A–Z) by ${GRID_ROWS} rows, so the rest was left behind.`
          : `Imported ${rowCount} row${rowCount === 1 ? "" : "s"}. Values that start with = become formulas.`,
      );
    } catch {
      setImportNote("That file could not be read as CSV — check it is a plain .csv file and try again.");
    }
  }

  const exportCsv = useMemo(() => sheetToCsv(cells), [cells]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
        This is a quick-job spreadsheet — open, paste, compute, export. Not an Excel replacement: no charts, no
        pivot (there&apos;s a separate tool for that), no multi-sheet workbooks, and no XLSX in this pass — CSV in
        and out only. The grid is {GRID_COLS} columns (A–Z) by {GRID_ROWS} rows, with a hand-built formula engine:
        SUM, VLOOKUP, XLOOKUP, IF, SUMIF and around 40 functions in total. Dates from TODAY() and DATE() come out
        as ISO date strings (2026-01-15), and arithmetic on dates is out of scope.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md border border-line bg-pane2 px-3 py-2 font-mono text-sm font-semibold text-cyan-300">{selected}</span>
        <input
          className={inputClass + " min-w-0 flex-1 font-mono"}
          value={barDirty ? barValue : selectedRaw}
          onChange={(e) => { setBarValue(e.target.value); setBarDirty(true); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") { setBarValue(selectedRaw); setBarDirty(false); }
          }}
          placeholder="Type a value, or a formula starting with =  (Enter commits)"
          aria-label={`Formula bar for cell ${selected}`}
          spellCheck={false}
        />
        <ActionButton primary onClick={commit}>Set cell</ActionButton>
      </div>

      {selectedResult?.error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          <strong className="font-mono">{selectedResult.error}</strong> — {errorExplanation(selectedResult.error)}{" "}
          The formula in {selected} is <span className="font-mono">{selectedRaw}</span> — check the cells it points at.
        </div>
      )}
      {selectedResult && !selectedResult.error && selectedRaw.trimStart().startsWith("=") && (
        <p className="text-sm text-zinc-400">
          {selected} = <span className="font-mono text-zinc-100">{formatCellValue(selectedResult)}</span>
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} onKeyDown={onGridKey} aria-label="Spreadsheet grid — arrow keys move the selection">
        <table className="border-collapse font-mono text-xs">
          <thead>
            <tr className="bg-pane2">
              <th className="sticky left-0 bg-pane2 px-2 py-1 text-zinc-500" />
              {Array.from({ length: GRID_COLS }, (_, c) => (
                <th key={c} className="min-w-20 px-2 py-1 text-center font-display text-[11px] uppercase tracking-wider text-zinc-400">{indexToCol(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: displayRows }, (_, r) => (
              <tr key={r}>
                <th className="sticky left-0 bg-pane2 px-2 py-1 text-right font-normal text-zinc-500">{r + 1}</th>
                {Array.from({ length: GRID_COLS }, (_, c) => {
                  const ref = makeRef(c, r + 1);
                  const res = evaluated[ref];
                  const isSel = ref === selected;
                  return (
                    <td
                      key={c}
                      onClick={() => select(ref)}
                      onDoubleClick={() => { select(ref); }}
                      className={`cursor-cell border border-line/50 px-2 py-1 whitespace-nowrap ${isSel ? "bg-cyan-400/20 outline-2 outline-cyan-400" : "odd:bg-field/40"} ${res?.error ? "text-red-300" : "text-zinc-200"}`}
                      title={cells[ref] ?? ""}
                    >
                      {res ? formatCellValue(res) : ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        {!showAllRows && displayRows < GRID_ROWS && <ActionButton onClick={() => setShowAllRows(true)}>Show all {GRID_ROWS} rows</ActionButton>}
        <DownloadButton text={exportCsv} filename="spreadsheet.csv" mime="text/csv" label="Export CSV (values)" />
        <ActionButton onClick={() => { setCells({}); select("A1"); }}>Clear the sheet</ActionButton>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="Import CSV — paste it here, then import">
          <textarea className={textareaClass} rows={4} value={importText} onChange={(e) => setImportText(e.target.value)} placeholder={"a,b,c\n1,2,3"} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <ActionButton primary onClick={() => doImport(importText)}>Import pasted CSV</ActionButton>
          <FileLoader onText={doImport} />
        </div>
      </div>
      {importNote && <ErrorBox message={importNote} />}
    </div>
  );
}

// --------------------------------------------------------- PivotTableBuilder

const SAMPLE_PIVOT = `region,product,amount
North,Widgets,120
North,Gadgets,80
South,Widgets,150
South,Gadgets,60
North,Widgets,30
East,Gadgets,200`;

export function PivotTableBuilder() {
  const [text, setText] = useState(SAMPLE_PIVOT);
  const parsed = useMemo(() => {
    if (!text.trim()) return { headers: [] as string[], rows: [] as string[][] };
    const all = parseCsv(text);
    return { headers: all[0]?.map((h) => h.trim()) ?? [], rows: all };
  }, [text]);
  const [rowField, setRowField] = useState("region");
  const [colField, setColField] = useState("product");
  const [valueField, setValueField] = useState("amount");
  const [agg, setAgg] = useState<PivotAgg>("sum");

  const result = useMemo(() => {
    if (parsed.rows.length === 0) return { data: null, error: "Nothing to pivot yet — paste some CSV with a header row first." as string | null };
    try {
      return {
        data: buildPivot(parsed.rows, { rowField, colField: colField || undefined, valueField: agg === "count" ? undefined : valueField, agg }),
        error: null,
      };
    } catch (e) {
      return { data: null, error: e instanceof Error ? e.message : "That data could not be pivoted." };
    }
  }, [parsed, rowField, colField, valueField, agg]);

  const pivotCsv = useMemo(() => {
    if (!result.data) return "";
    const headers = [rowField, ...result.data.colKeys, "Total"];
    const rows = result.data.rowKeys.map((rk, i) => [
      rk,
      ...result.data!.cells[i].map((v) => (v === null ? "" : String(v))),
      result.data!.rowTotals[i] === null ? "" : String(result.data!.rowTotals[i]),
    ]);
    rows.push(["Total", ...result.data.colTotals.map((v) => (v === null ? "" : String(v))), result.data.grandTotal === null ? "" : String(result.data.grandTotal)]);
    return rowsToCsv(headers, rows);
  }, [result, rowField]);

  const fieldSelect = (label: string, value: string, set: (v: string) => void, allowNone = false) => (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(e) => set(e.target.value)}>
        {allowNone && <option value="">(none)</option>}
        {parsed.headers.map((h) => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>
    </Field>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="CSV data — first row must be the header">
          <textarea className={textareaClass} rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <FileLoader onText={setText} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {fieldSelect("Row field", rowField, setRowField)}
        {fieldSelect("Column field", colField, setColField, true)}
        {fieldSelect("Value field", valueField, setValueField)}
        <Field label="Aggregate">
          <select className={inputClass} value={agg} onChange={(e) => setAgg(e.target.value as PivotAgg)}>
            <option value="sum">Sum</option>
            <option value="count">Count rows</option>
            <option value="average">Average</option>
            <option value="min">Minimum</option>
            <option value="max">Maximum</option>
          </select>
        </Field>
      </div>
      {result.error ? (
        <ErrorBox message={result.error} />
      ) : result.data ? (
        <>
          <StatGrid
            stats={[
              { label: "Data rows", value: result.data.rowCount.toLocaleString() },
              { label: "Row groups", value: String(result.data.rowKeys.length) },
              { label: "Column groups", value: String(result.data.colKeys.length) },
              { label: "Non-numeric values skipped", value: String(result.data.skipped) },
            ]}
          />
          {result.data.skipped > 0 && agg !== "count" && (
            <p className="text-sm text-amber-300">
              {result.data.skipped} value{result.data.skipped === 1 ? "" : "s"} in “{valueField}” could not be read as a
              number and {result.data.skipped === 1 ? "was" : "were"} skipped rather than guessed at. (Count mode counts
              every row regardless.)
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
                <tr>
                  <th className="px-3 py-2">{rowField}</th>
                  {result.data.colKeys.map((ck) => (
                    <th key={ck} className="px-3 py-2 text-right">{ck}</th>
                  ))}
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {result.data.rowKeys.map((rk, i) => (
                  <tr key={rk} className="odd:bg-field/60">
                    <td className="px-3 py-1.5 text-zinc-100">{rk}</td>
                    {result.data!.cells[i].map((v, j) => (
                      <td key={j} className="px-3 py-1.5 text-right">{fmtNum(v)}</td>
                    ))}
                    <td className="px-3 py-1.5 text-right font-semibold text-zinc-100">{fmtNum(result.data!.rowTotals[i])}</td>
                  </tr>
                ))}
                <tr className="bg-pane2 font-semibold text-zinc-100">
                  <td className="px-3 py-1.5">Total</td>
                  {result.data.colTotals.map((v, j) => (
                    <td key={j} className="px-3 py-1.5 text-right">{fmtNum(v)}</td>
                  ))}
                  <td className="px-3 py-1.5 text-right">{fmtNum(result.data.grandTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <DownloadButton text={pivotCsv} filename="pivot.csv" mime="text/csv" label="Download pivot as CSV" />
            <CopyButton text={pivotCsv} label="Copy pivot CSV" />
          </div>
        </>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ CsvToSql

const SAMPLE_SQL_CSV = `id,name,price,active,note
1,O'Brien Chair,49.99,true,
2,Lamp,25,false,NULL
3,Desk,199.5,true,Ships free`;

export function CsvToSql() {
  const [text, setText] = useState(SAMPLE_SQL_CSV);
  const [table, setTable] = useState("products");
  const [dialect, setDialect] = useState<SqlDialect>("postgres");
  const [batchSize, setBatchSize] = useState("100");
  const [emptyAsNull, setEmptyAsNull] = useState(true);

  const result = useMemo(() => {
    try {
      const bs = Number(batchSize);
      return {
        data: csvToSql(text, { table, dialect, batchSize: Number.isFinite(bs) && bs > 0 ? bs : 100, emptyAsNull }),
        error: null as string | null,
      };
    } catch (e) {
      return { data: null, error: e instanceof Error ? e.message : "That CSV could not be converted." };
    }
  }, [text, table, dialect, batchSize, emptyAsNull]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
        Numbers stay unquoted, true/false become TRUE/FALSE in Postgres and 1/0 in MySQL and SQLite, and text is
        quoted with each dialect&apos;s own escaping. Want to actually run the result?{" "}
        <Link href="/tools/sql-playground" className="text-cyan-300 underline underline-offset-2">Open the SQL Playground</Link>{" "}
        and run it there — this tool only writes the INSERTs.
      </p>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <Field label="CSV data — first row must be the header">
          <textarea className={textareaClass} rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-2">
          <FileLoader onText={setText} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Table name">
          <input className={inputClass} value={table} onChange={(e) => setTable(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Dialect">
          <select className={inputClass} value={dialect} onChange={(e) => setDialect(e.target.value as SqlDialect)}>
            <option value="postgres">PostgreSQL</option>
            <option value="mysql">MySQL</option>
            <option value="sqlite">SQLite</option>
          </select>
        </Field>
        <Field label="Rows per INSERT">
          <input className={inputClass} inputMode="numeric" value={batchSize} onChange={(e) => setBatchSize(e.target.value)} />
        </Field>
        <div>
          <span className={labelClass}>Empty cells</span>
          <label className="flex min-h-11 items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={emptyAsNull} onChange={(e) => setEmptyAsNull(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            Empty / “NULL” becomes SQL NULL
          </label>
        </div>
      </div>
      {result.error ? (
        <ErrorBox message={result.error} />
      ) : result.data ? (
        <>
          <StatGrid
            stats={[
              { label: "Rows", value: result.data.rowCount.toLocaleString() },
              { label: "INSERT statements", value: String(result.data.statements.length) },
              { label: "Columns", value: result.data.columns.join(", ") },
            ]}
          />
          <Field label="SQL output">
            <textarea className={textareaClass} rows={10} readOnly value={result.data.sql} spellCheck={false} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={result.data.sql} label="Copy SQL" />
            <DownloadButton text={result.data.sql} filename="inserts.sql" mime="text/sql" label="Download .sql" />
          </div>
        </>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ TableDiff

const SAMPLE_A = `sku,name,price
A1,Chair,50
A2,Lamp,25
A3,Desk,200
A4,Stool,40`;

const SAMPLE_B = `sku,name,price
A1,Chair,55
A2,Lamp,25
A3,Desk,200
A5,Rug,90`;

export function TableDiff() {
  const [aText, setAText] = useState(SAMPLE_A);
  const [bText, setBText] = useState(SAMPLE_B);
  const [keyColumn, setKeyColumn] = useState("sku");

  const sharedHeaders = useMemo(() => {
    const ha = parseCsv(aText)[0]?.map((h) => h.trim()) ?? [];
    const hb = new Set(parseCsv(bText)[0]?.map((h) => h.trim()) ?? []);
    return ha.filter((h) => hb.has(h));
  }, [aText, bText]);

  const result = useMemo(() => {
    try {
      return { data: diffTables(aText, bText, keyColumn), error: null as string | null };
    } catch (e) {
      return { data: null, error: e instanceof Error ? e.message : "Those tables could not be compared." };
    }
  }, [aText, bText, keyColumn]);

  const rowLine = (row: Record<string, string>) => Object.entries(row).map(([k, v]) => `${k}: ${v}`).join(" · ");

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <Field label="Table A (the old one)">
            <textarea className={textareaClass} rows={7} value={aText} onChange={(e) => setAText(e.target.value)} spellCheck={false} />
          </Field>
          <FileLoader onText={setAText} label="Load table A from a .csv…" />
        </div>
        <div className="space-y-2">
          <Field label="Table B (the new one)">
            <textarea className={textareaClass} rows={7} value={bText} onChange={(e) => setBText(e.target.value)} spellCheck={false} />
          </Field>
          <FileLoader onText={setBText} label="Load table B from a .csv…" />
        </div>
      </div>
      <Field label="Key column (must exist in both, with unique values)">
        <select className={inputClass} value={keyColumn} onChange={(e) => setKeyColumn(e.target.value)}>
          {sharedHeaders.length === 0 && <option value={keyColumn}>{keyColumn}</option>}
          {sharedHeaders.map((h) => (
            <option key={h} value={h}>{h}</option>
          ))}
        </select>
      </Field>
      {result.error ? (
        <ErrorBox message={result.error} />
      ) : result.data ? (
        <>
          <StatGrid
            stats={[
              { label: "Added in B", value: String(result.data.added.length) },
              { label: "Removed from A", value: String(result.data.removed.length) },
              { label: "Changed", value: String(result.data.changed.length) },
              { label: "Unchanged", value: String(result.data.unchangedCount) },
            ]}
          />
          {result.data.added.length === 0 && result.data.removed.length === 0 && result.data.changed.length === 0 && (
            <p className="text-sm text-emerald-300">The two tables are identical on every shared column — nothing added, removed, or changed.</p>
          )}
          {result.data.added.length > 0 && (
            <section>
              <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-emerald-300">Added in B ({result.data.added.length})</h3>
              <ul className="list-disc space-y-1 pl-5 font-mono text-xs text-zinc-300">
                {result.data.added.map((r, i) => <li key={i}>{rowLine(r)}</li>)}
              </ul>
            </section>
          )}
          {result.data.removed.length > 0 && (
            <section>
              <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-red-300">Removed from A ({result.data.removed.length})</h3>
              <ul className="list-disc space-y-1 pl-5 font-mono text-xs text-zinc-300">
                {result.data.removed.map((r, i) => <li key={i}>{rowLine(r)}</li>)}
              </ul>
            </section>
          )}
          {result.data.changed.length > 0 && (
            <section>
              <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-amber-300">Changed ({result.data.changed.length})</h3>
              <ul className="space-y-2 font-mono text-xs text-zinc-300">
                {result.data.changed.map((c) => (
                  <li key={c.key}>
                    <span className="text-zinc-100">{keyColumn} = {c.key}</span>
                    <ul className="list-disc pl-5">
                      {c.changes.map((ch) => (
                        <li key={ch.column}>{ch.column}: <span className="text-red-300">{ch.from || "(empty)"}</span> → <span className="text-emerald-300">{ch.to || "(empty)"}</span></li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}

// -------------------------------------------------------------- SchemaSketcher

const COLUMN_TYPES: SchemaColumnType[] = ["TEXT", "VARCHAR", "INTEGER", "BIGINT", "REAL", "BOOLEAN", "DATE", "TIMESTAMP", "SERIAL"];

const SAMPLE_SCHEMA: SchemaTable[] = [
  {
    name: "users",
    columns: [
      { name: "id", type: "SERIAL", primaryKey: true },
      { name: "email", type: "VARCHAR", length: 255, notNull: true, unique: true },
      { name: "display_name", type: "TEXT" },
      { name: "created_at", type: "TIMESTAMP", notNull: true, default: "CURRENT_TIMESTAMP" },
    ],
  },
  {
    name: "orders",
    columns: [
      { name: "id", type: "SERIAL", primaryKey: true },
      { name: "user_id", type: "INTEGER", notNull: true },
      { name: "total", type: "REAL", notNull: true, default: "0" },
    ],
  },
];

let uidCounter = 0;
const uid = () => ++uidCounter;

export function SchemaSketcher() {
  const [tables, setTables] = useState<SchemaTable[]>(SAMPLE_SCHEMA);
  const [dialect, setDialect] = useState<SqlDialect>("postgres");
  // Stable keys for React lists, parallel to the data (not part of the lib types).
  const [keys, setKeys] = useState<{ table: number; cols: number[] }[]>(() =>
    SAMPLE_SCHEMA.map((t) => ({ table: uid(), cols: t.columns.map(() => uid()) })),
  );

  const result = useMemo(() => {
    try {
      return { ddl: schemaToDdl(tables, dialect), error: null as string | null };
    } catch (e) {
      return { ddl: "", error: e instanceof Error ? e.message : "That schema could not be rendered." };
    }
  }, [tables, dialect]);

  function updateTable(ti: number, next: SchemaTable, nextKeys?: { table: number; cols: number[] }) {
    setTables((prev) => prev.map((t, i) => (i === ti ? next : t)));
    if (nextKeys) setKeys((prev) => prev.map((k, i) => (i === ti ? nextKeys : k)));
  }

  function updateColumn(ti: number, ci: number, patch: Partial<SchemaColumn>) {
    const t = tables[ti];
    updateTable(ti, { ...t, columns: t.columns.map((c, i) => (i === ci ? { ...c, ...patch } : c)) });
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-400">{PRIVACY_NOTE}</p>
      <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
        Sketch tables and columns, get clean CREATE TABLE statements. SERIAL is a Postgres auto-increment; for
        MySQL it becomes INT AUTO_INCREMENT and for SQLite INTEGER PRIMARY KEY AUTOINCREMENT — the closest honest
        equivalent in each dialect. Foreign keys and indexes are out of scope for this sketcher.
      </p>
      <Field label="Dialect">
        <select className={inputClass + " sm:max-w-xs"} value={dialect} onChange={(e) => setDialect(e.target.value as SqlDialect)}>
          <option value="postgres">PostgreSQL</option>
          <option value="mysql">MySQL</option>
          <option value="sqlite">SQLite</option>
        </select>
      </Field>

      {tables.map((table, ti) => (
        <section key={keys[ti]?.table ?? ti} className="space-y-3 rounded-lg border border-line bg-pane p-4">
          <div className="flex flex-wrap items-end gap-3">
            <Field label={`Table ${ti + 1} name`}>
              <input className={inputClass} value={table.name} onChange={(e) => updateTable(ti, { ...table, name: e.target.value })} spellCheck={false} />
            </Field>
            <ActionButton onClick={() => {
              setTables((prev) => prev.filter((_, i) => i !== ti));
              setKeys((prev) => prev.filter((_, i) => i !== ti));
            }}>Remove table</ActionButton>
          </div>
          <div className="space-y-2">
            {table.columns.map((col, ci) => (
              <div key={keys[ti]?.cols[ci] ?? ci} className="grid items-end gap-2 sm:grid-cols-[1fr_130px_80px_auto_auto_auto_1fr_auto]">
                <Field label={ci === 0 ? "Column name" : ""}>
                  <input className={inputClass} value={col.name} onChange={(e) => updateColumn(ti, ci, { name: e.target.value })} spellCheck={false} aria-label="Column name" />
                </Field>
                <Field label={ci === 0 ? "Type" : ""}>
                  <select className={inputClass} value={col.type} onChange={(e) => updateColumn(ti, ci, { type: e.target.value as SchemaColumnType })} aria-label="Column type">
                    {COLUMN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
                {col.type === "VARCHAR" ? (
                  <Field label={ci === 0 ? "Length" : ""}>
                    <input className={inputClass} inputMode="numeric" value={col.length ?? 255} onChange={(e) => updateColumn(ti, ci, { length: Number(e.target.value) || 255 })} aria-label="VARCHAR length" />
                  </Field>
                ) : <span />}
                <label className="flex min-h-11 items-center gap-1.5 text-xs text-zinc-300">
                  <input type="checkbox" checked={!!col.primaryKey} onChange={(e) => updateColumn(ti, ci, { primaryKey: e.target.checked })} className="h-4 w-4 accent-cyan-400" /> PK
                </label>
                <label className="flex min-h-11 items-center gap-1.5 text-xs text-zinc-300">
                  <input type="checkbox" checked={!!col.notNull} onChange={(e) => updateColumn(ti, ci, { notNull: e.target.checked })} className="h-4 w-4 accent-cyan-400" /> Not null
                </label>
                <label className="flex min-h-11 items-center gap-1.5 text-xs text-zinc-300">
                  <input type="checkbox" checked={!!col.unique} onChange={(e) => updateColumn(ti, ci, { unique: e.target.checked })} className="h-4 w-4 accent-cyan-400" /> Unique
                </label>
                <Field label={ci === 0 ? "Default (optional)" : ""}>
                  <input className={inputClass} value={col.default ?? ""} onChange={(e) => updateColumn(ti, ci, { default: e.target.value })} spellCheck={false} aria-label="Default value" />
                </Field>
                <ActionButton onClick={() => {
                  updateTable(ti, { ...table, columns: table.columns.filter((_, i) => i !== ci) }, { table: keys[ti].table, cols: keys[ti].cols.filter((_, i) => i !== ci) });
                }}>Remove</ActionButton>
              </div>
            ))}
          </div>
          <ActionButton onClick={() => {
            updateTable(
              ti,
              { ...table, columns: [...table.columns, { name: `column_${table.columns.length + 1}`, type: "TEXT" }] },
              { table: keys[ti].table, cols: [...keys[ti].cols, uid()] },
            );
          }}>Add column</ActionButton>
        </section>
      ))}
      <ActionButton onClick={() => {
        setTables((prev) => [...prev, { name: `table_${prev.length + 1}`, columns: [{ name: "id", type: "SERIAL", primaryKey: true }] }]);
        setKeys((prev) => [...prev, { table: uid(), cols: [uid()] }]);
      }}>Add table</ActionButton>

      {result.error ? (
        <ErrorBox message={result.error} />
      ) : (
        <>
          <Field label="CREATE TABLE DDL">
            <textarea className={textareaClass} rows={12} readOnly value={result.ddl} spellCheck={false} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={result.ddl} label="Copy DDL" />
            <DownloadButton text={result.ddl} filename="schema.sql" mime="text/sql" label="Download .sql" />
          </div>
        </>
      )}
    </div>
  );
}
