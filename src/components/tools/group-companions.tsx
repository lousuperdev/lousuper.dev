"use client";

import { useMemo, useState } from "react";
import { zipSync, strToU8 } from "fflate";
import { ActionButton, CopyButton, ErrorBox, Field, OutputBox, inputClass, textareaClass } from "@/components/ui";
import { parseCsv } from "@/lib/tools/officetools";
import {
  translateFormula, appLabel, formatForChat, NOTION_PATTERNS,
  shapeBankRows, shapedToCsv, buildIcs, mergeIcs, icsToAgenda,
  buildVCard, parseVCards, mergeVCards,
  type SheetApp, type BankShapeOptions, type Contact,
} from "@/lib/tools/companions";

const hintClass = "text-sm text-zinc-400";

function dl(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* --------------------------- Formula Translator ---------------------------- */

export function FormulaTranslator() {
  const [input, setInput] = useState("=IFERROR(VLOOKUP(A2, Data!B:C, 2, FALSE), \"not found\")");
  const [from, setFrom] = useState<SheetApp>("excel");
  const [to, setTo] = useState<SheetApp>("sheets");
  const [result, setResult] = useState<ReturnType<typeof translateFormula> | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    setError(null); setResult(null);
    try { setResult(translateFormula(input, from, to)); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't translate that."); }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="From">
          <select className={inputClass} value={from} onChange={(e) => setFrom(e.target.value as SheetApp)}>
            <option value="excel">Excel</option><option value="sheets">Google Sheets</option><option value="libre">LibreOffice Calc</option>
          </select>
        </Field>
        <Field label="To">
          <select className={inputClass} value={to} onChange={(e) => setTo(e.target.value as SheetApp)}>
            <option value="excel">Excel</option><option value="sheets">Google Sheets</option><option value="libre">LibreOffice Calc</option>
          </select>
        </Field>
      </div>
      <Field label="Formula"><textarea className={textareaClass} rows={3} value={input} onChange={(e) => setInput(e.target.value)} /></Field>
      <ActionButton onClick={run}>Translate</ActionButton>
      {error && <ErrorBox message={error} />}
      {result && (
        <div className="space-y-3">
          {result.blockers.length > 0 ? (
            <div className="rounded-lg border border-red-900 bg-red-950/40 p-3">
              <p className="font-medium text-red-200">This formula can&apos;t move to {appLabel(to)} as-is:</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-red-100">{result.blockers.map((b, i) => <li key={i}>{b}</li>)}</ul>
              <p className="mt-2 text-sm text-red-100">The formula is shown below unchanged — a tool that silently mangled it into something wrong would be worse than no translation.</p>
            </div>
          ) : <p className="text-sm text-emerald-300">Translated. Always test the result in {appLabel(to)} with a value you can check by hand.</p>}
          <OutputBox value={result.formula} rows={3} />
          <CopyButton text={result.formula} />
          {result.warnings.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-amber-200">{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
          )}
        </div>
      )}
      <p className={hintClass}>What this does: converts argument separators (LibreOffice&apos;s semicolons follow most locales), unwraps ARRAYFORMULA, and checks every function in the formula against a table of the three apps&apos; function references (verified December 2026). What it will never do: guess. A function that doesn&apos;t exist in the target is flagged with the nearest alternative, not silently swapped.</p>
    </div>
  );
}

/* ---------------------------- Chat Formatters ----------------------------- */

export function ChatFormatters() {
  const [input, setInput] = useState("**Shipped:** the new export is live\n*Next up:* the import fix\nDetails in [the thread](https://example.com/thread)\n- faster\n- cheaper\n`npm run ship` when green");
  const outputs = useMemo(() => formatForChat(input), [input]);
  const panels: { name: string; value: string; note: string }[] = [
    { name: "Slack (mrkdwn)", value: outputs.slack, note: "Slack uses *bold*, _italic_, and <link|text> — paste standard markdown in and it comes out wrong; that's the whole reason this tool exists." },
    { name: "Microsoft Teams", value: outputs.teams, note: "Teams speaks near-standard markdown. Headings become bold lines — Teams chat has no real headings." },
    { name: "Discord", value: outputs.discord, note: "Discord speaks standard markdown, masked links included." },
  ];
  return (
    <div className="space-y-4">
      <Field label="Write once — plain markdown">
        <textarea className={textareaClass} rows={7} value={input} onChange={(e) => setInput(e.target.value)} />
      </Field>
      <p className={hintClass}>Supports **bold**, *italic*, ~~strikethrough~~, [links](https://…), - lists, &gt; quotes, # headings, and `code` (code is never reformatted — what&apos;s inside backticks stays byte-identical in every output).</p>
      {panels.map((panel) => (
        <div key={panel.name} className="space-y-2 rounded-lg border border-zinc-800 p-3">
          <div className="flex items-center justify-between"><span className="font-medium text-zinc-100">{panel.name}</span><CopyButton text={panel.value} /></div>
          <pre className="whitespace-pre-wrap text-sm text-zinc-200">{panel.value}</pre>
          <p className={hintClass}>{panel.note}</p>
        </div>
      ))}
    </div>
  );
}

/* --------------------------- Notion Formula Builder ------------------------ */

export function NotionFormulaBuilder() {
  const [patternId, setPatternId] = useState(NOTION_PATTERNS[0].id);
  const pattern = NOTION_PATTERNS.find((p) => p.id === patternId) ?? NOTION_PATTERNS[0];
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ formula: string; explanation: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function build() {
    setError(null); setResult(null);
    try { setResult(pattern.build(values)); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't build that formula."); }
  }

  return (
    <div className="space-y-4">
      <Field label="What should the formula do?">
        <select className={inputClass} value={patternId} onChange={(e) => { setPatternId(e.target.value); setResult(null); }}>
          {NOTION_PATTERNS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      {pattern.fields.map((field) => (
        <Field key={field.key} label={field.label}>
          <input className={inputClass} placeholder={field.placeholder} value={values[field.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))} />
        </Field>
      ))}
      <ActionButton onClick={build}>Build the formula</ActionButton>
      {error && <ErrorBox message={error} />}
      {result && (
        <div className="space-y-2">
          <OutputBox value={result.formula} rows={3} />
          <CopyButton text={result.formula} />
          <ul className="list-disc pl-5 text-sm text-zinc-300">{result.explanation.map((line, i) => <li key={i}>{line}</li>)}</ul>
        </div>
      )}
      <p className={hintClass}>In Notion: add a Formula property, paste this in, and it runs. Property names must match yours exactly — that&apos;s why the builder asks for them instead of assuming. Formulas follow Notion&apos;s formula syntax 2.0 (the prop()/function style), verified December 2026.</p>
    </div>
  );
}

/* ----------------------------- Bank CSV Shaper ----------------------------- */

export function BankCsvShaper() {
  const [csvText, setCsvText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [opts, setOpts] = useState<BankShapeOptions>({ dateColumn: "", descriptionColumn: "", amountColumn: "", debitColumn: "", creditColumn: "", target: "quickbooks", flipSigns: false });
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load(text: string) {
    setError(null); setOutput(null);
    const parsed = parseCsv(text);
    if (parsed.length < 2) { setError("That file needs a header row plus at least one data row."); return; }
    const heads = parsed[0].map((h) => h.trim());
    setHeaders(heads); setRows(parsed.slice(1));
    setOpts((o) => ({
      ...o,
      dateColumn: heads.find((h) => /date/i.test(h)) ?? heads[0],
      descriptionColumn: heads.find((h) => /desc|memo|name|payee|details/i.test(h)) ?? heads[1] ?? heads[0],
      amountColumn: heads.find((h) => /^amount$/i.test(h)) ?? "",
      debitColumn: heads.find((h) => /debit|withdrawal|money out/i.test(h)) ?? "",
      creditColumn: heads.find((h) => /credit|deposit|money in/i.test(h)) ?? "",
    }));
  }

  function run() {
    setError(null); setOutput(null);
    try {
      const shaped = shapeBankRows(headers, rows, opts);
      setOutput(shapedToCsv(shaped, opts.target));
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't shape that file."); }
  }

  const colSelect = (label: string, value: string, set: (v: string) => void, allowNone: boolean) => (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(e) => set(e.target.value)}>
        {allowNone && <option value="">— none —</option>}
        {headers.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
    </Field>
  );

  return (
    <div className="space-y-4">
      <Field label="Bank or card export (.csv)">
        <input type="file" accept=".csv,text/csv" className={inputClass} onChange={async (e) => { const f = e.target.files?.[0]; if (f) load(await f.text()); }} />
      </Field>
      <Field label="…or paste the CSV">
        <textarea className={textareaClass} rows={4} value={csvText} onChange={(e) => setCsvText(e.target.value)} onBlur={() => { if (csvText.trim()) load(csvText); }} placeholder="Date,Description,Amount" />
      </Field>
      {headers.length > 0 && (
        <>
          <p className={hintClass}>{rows.length} data rows. Map the columns — the guesses are filled in, fix any that are wrong:</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {colSelect("Date column", opts.dateColumn, (v) => setOpts({ ...opts, dateColumn: v }), false)}
            {colSelect("Description column", opts.descriptionColumn, (v) => setOpts({ ...opts, descriptionColumn: v }), false)}
            {colSelect("Amount column (single signed column)", opts.amountColumn, (v) => setOpts({ ...opts, amountColumn: v }), true)}
            {colSelect("Debit / money-out column", opts.debitColumn, (v) => setOpts({ ...opts, debitColumn: v }), true)}
            {colSelect("Credit / money-in column", opts.creditColumn, (v) => setOpts({ ...opts, creditColumn: v }), true)}
            <Field label="Import target">
              <select className={inputClass} value={opts.target} onChange={(e) => setOpts({ ...opts, target: e.target.value as BankShapeOptions["target"] })}>
                <option value="quickbooks">QuickBooks Online (Date, Description, Amount)</option>
                <option value="xero">Xero (Date, Amount, Payee, Description)</option>
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={opts.flipSigns} onChange={(e) => setOpts({ ...opts, flipSigns: e.target.checked })} /> Flip every sign (some banks export spending as positive and deposits as negative)
          </label>
          <ActionButton onClick={run}>Shape the file</ActionButton>
        </>
      )}
      {error && <ErrorBox message={error} />}
      {output && (
        <div className="space-y-2">
          <p className="text-sm text-emerald-300">Preview — check a few rows against your statement before importing:</p>
          <OutputBox value={output} rows={10} />
          <div className="flex gap-3">
            <CopyButton text={output} />
            <ActionButton onClick={() => dl(new Blob([output], { type: "text/csv" }), `${opts.target}-import.csv`)}>Download the import file</ActionButton>
          </div>
        </div>
      )}
      <p className={hintClass}>Import layouts follow QuickBooks Online&apos;s and Xero&apos;s documented bank-import CSV formats (verified December 2026). Amounts in parentheses — (12.34) — are read as negatives, the way banks export them. Dates are understood as YYYY-MM-DD or MM/DD/YYYY; a row with an unreadable date or amount stops the run and names its row number, because a silently mis-shaped import costs more time than a stopped one. Your statement never leaves this browser — bank data is the last thing that should be uploaded to a free website.</p>
    </div>
  );
}

/* ---------------------------- Calendar Studio ------------------------------ */

export function CalendarStudio() {
  const [mode, setMode] = useState<"create" | "merge" | "agenda">("create");
  const [event, setEvent] = useState({ summary: "", start: "", end: "", location: "", description: "", allDay: false });
  const [icsOut, setIcsOut] = useState<string | null>(null);
  const [mergeResult, setMergeResult] = useState<{ ics: string; eventCount: number; duplicatesRemoved: number } | null>(null);
  const [agenda, setAgenda] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function create() {
    setError(null); setIcsOut(null);
    try { setIcsOut(buildIcs([event])); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't build that event."); }
  }

  async function onFiles(files: FileList | null, kind: "merge" | "agenda") {
    setError(null);
    if (!files || files.length === 0) return;
    try {
      const texts = await Promise.all(Array.from(files).map((f) => f.text()));
      if (kind === "merge") setMergeResult(mergeIcs(texts));
      else setAgenda(icsToAgenda(texts.join("\n")));
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't read those files."); }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton onClick={() => setMode("create")}>Create an event (.ics)</ActionButton>
        <ActionButton onClick={() => setMode("merge")}>Merge .ics files</ActionButton>
        <ActionButton onClick={() => setMode("agenda")}>Turn .ics into an agenda</ActionButton>
      </div>
      {mode === "create" && (
        <div className="space-y-3">
          <Field label="Event title"><input className={inputClass} value={event.summary} onChange={(e) => setEvent({ ...event, summary: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={event.allDay ? "Start date" : "Starts"}><input type={event.allDay ? "date" : "datetime-local"} className={inputClass} value={event.start} onChange={(e) => setEvent({ ...event, start: e.target.value })} /></Field>
            <Field label={event.allDay ? "End date" : "Ends"}><input type={event.allDay ? "date" : "datetime-local"} className={inputClass} value={event.end} onChange={(e) => setEvent({ ...event, end: e.target.value })} /></Field>
            <Field label="Location"><input className={inputClass} value={event.location} onChange={(e) => setEvent({ ...event, location: e.target.value })} /></Field>
            <Field label="Description"><input className={inputClass} value={event.description} onChange={(e) => setEvent({ ...event, description: e.target.value })} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={event.allDay} onChange={(e) => setEvent({ ...event, allDay: e.target.checked })} /> All-day event
          </label>
          <ActionButton onClick={create}>Build the .ics file</ActionButton>
          {icsOut && (
            <div className="flex gap-3">
              <ActionButton onClick={() => dl(new Blob([icsOut], { type: "text/calendar" }), "event.ics")}>Download event.ics</ActionButton>
              <CopyButton text={icsOut} />
            </div>
          )}
          <p className={hintClass}>Timed events are written in the local time you entered (a &quot;floating&quot; time — calendar apps treat it as local time wherever it&apos;s opened). For an all-day event, the end date is the day AFTER the last day, which is how the .ics standard counts — a one-day event on the 25th runs 25th → 26th.</p>
        </div>
      )}
      {mode === "merge" && (
        <div className="space-y-3">
          <Field label=".ics files to merge"><input type="file" accept=".ics,text/calendar" multiple className={inputClass} onChange={(e) => void onFiles(e.target.files, "merge")} /></Field>
          {mergeResult && (
            <div className="space-y-2">
              <p className="text-sm text-emerald-300">{mergeResult.eventCount} events merged{mergeResult.duplicatesRemoved > 0 ? `, ${mergeResult.duplicatesRemoved} duplicate${mergeResult.duplicatesRemoved === 1 ? "" : "s"} removed (same event ID)` : ""}.</p>
              <ActionButton onClick={() => dl(new Blob([mergeResult.ics], { type: "text/calendar" }), "merged-calendar.ics")}>Download merged-calendar.ics</ActionButton>
            </div>
          )}
        </div>
      )}
      {mode === "agenda" && (
        <div className="space-y-3">
          <Field label=".ics file to read"><input type="file" accept=".ics,text/calendar" className={inputClass} onChange={(e) => void onFiles(e.target.files, "agenda")} /></Field>
          {agenda && (<><OutputBox value={agenda} rows={10} /><CopyButton text={agenda} /></>)}
        </div>
      )}
      {error && <ErrorBox message={error} />}
    </div>
  );
}

/* ------------------------------ vCard Studio ------------------------------- */

const EMPTY_CONTACT: Contact = { name: "", org: "", title: "", email: "", phone: "", mobile: "", address: "", note: "" };

export function VCardStudio() {
  const [mode, setMode] = useState<"build" | "merge" | "split">("build");
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT);
  const [built, setBuilt] = useState<string | null>(null);
  const [mergeResult, setMergeResult] = useState<{ vcf: string; count: number; duplicatesRemoved: number } | null>(null);
  const [splitContacts, setSplitContacts] = useState<Contact[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Contact>) => setContact((c) => ({ ...c, ...patch }));

  function build() {
    setError(null); setBuilt(null);
    try { setBuilt(buildVCard(contact)); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't build that card."); }
  }

  async function onFiles(files: FileList | null, kind: "merge" | "split") {
    setError(null);
    if (!files || files.length === 0) return;
    try {
      const texts = await Promise.all(Array.from(files).map((f) => f.text()));
      if (kind === "merge") setMergeResult(mergeVCards(texts));
      else {
        const all = texts.flatMap((t) => parseVCards(t));
        if (all.length === 0) throw new Error("No contacts were found in those files. They may not be .vcf vCard files.");
        setSplitContacts(all);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't read those files."); }
  }

  function downloadSplitZip() {
    if (!splitContacts) return;
    const data: Record<string, Uint8Array> = {};
    splitContacts.forEach((c, i) => {
      const safe = c.name.replace(/[\\/:*?"<>|]/g, "-").trim() || `contact-${i + 1}`;
      data[`${String(i + 1).padStart(3, "0")}-${safe}.vcf`] = strToU8(buildVCard(c));
    });
    dl(new Blob([zipSync(data) as BlobPart], { type: "application/zip" }), "contacts-split.zip");
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton onClick={() => setMode("build")}>Build a contact card</ActionButton>
        <ActionButton onClick={() => setMode("merge")}>Merge .vcf files</ActionButton>
        <ActionButton onClick={() => setMode("split")}>Split a .vcf into cards</ActionButton>
      </div>
      {mode === "build" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name"><input className={inputClass} value={contact.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Organization"><input className={inputClass} value={contact.org} onChange={(e) => set({ org: e.target.value })} /></Field>
            <Field label="Job title"><input className={inputClass} value={contact.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field label="Email"><input className={inputClass} value={contact.email} onChange={(e) => set({ email: e.target.value })} /></Field>
            <Field label="Work phone"><input className={inputClass} value={contact.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
            <Field label="Mobile"><input className={inputClass} value={contact.mobile} onChange={(e) => set({ mobile: e.target.value })} /></Field>
            <Field label="Address"><input className={inputClass} value={contact.address} onChange={(e) => set({ address: e.target.value })} /></Field>
            <Field label="Note"><input className={inputClass} value={contact.note} onChange={(e) => set({ note: e.target.value })} /></Field>
          </div>
          <ActionButton onClick={build}>Build the .vcf</ActionButton>
          {built && (
            <div className="flex gap-3">
              <ActionButton onClick={() => dl(new Blob([built], { type: "text/vcard" }), `${contact.name.replace(/[\\/:*?"<>|]/g, "-").trim() || "contact"}.vcf`)}>Download the card</ActionButton>
              <CopyButton text={built} />
            </div>
          )}
          <p className={hintClass}>Cards are written in vCard 3.0 — the version Outlook, Google Contacts, and Apple Contacts all import without complaint. Import the file from your contacts app&apos;s Import command.</p>
        </div>
      )}
      {mode === "merge" && (
        <div className="space-y-3">
          <Field label=".vcf files to merge"><input type="file" accept=".vcf,text/vcard" multiple className={inputClass} onChange={(e) => void onFiles(e.target.files, "merge")} /></Field>
          {mergeResult && (
            <div className="space-y-2">
              <p className="text-sm text-emerald-300">{mergeResult.count} contacts{mergeResult.duplicatesRemoved > 0 ? `, ${mergeResult.duplicatesRemoved} duplicate${mergeResult.duplicatesRemoved === 1 ? "" : "s"} removed (same name + email)` : ""}.</p>
              <ActionButton onClick={() => dl(new Blob([mergeResult.vcf], { type: "text/vcard" }), "contacts-merged.vcf")}>Download contacts-merged.vcf</ActionButton>
            </div>
          )}
        </div>
      )}
      {mode === "split" && (
        <div className="space-y-3">
          <Field label=".vcf file to split"><input type="file" accept=".vcf,text/vcard" className={inputClass} onChange={(e) => void onFiles(e.target.files, "split")} /></Field>
          {splitContacts && (
            <div className="space-y-2">
              <p className="text-sm text-emerald-300">{splitContacts.length} contacts found: {splitContacts.slice(0, 5).map((c) => c.name).join(", ")}{splitContacts.length > 5 ? `, and ${splitContacts.length - 5} more` : ""}.</p>
              <ActionButton onClick={downloadSplitZip}>Download a ZIP of individual cards</ActionButton>
            </div>
          )}
        </div>
      )}
      {error && <ErrorBox message={error} />}
      <p className={hintClass}>Your address book is some of the most personal data you own — it is processed entirely in this browser and never uploaded.</p>
    </div>
  );
}
