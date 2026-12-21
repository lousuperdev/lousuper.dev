"use client";

import { useMemo, useState } from "react";
import { zipSync, strToU8 } from "fflate";
import { ActionButton, CopyButton, ErrorBox, Field, OutputBox, inputClass, textareaClass } from "@/components/ui";
import {
  signatureHtml, signatureText, outOfOfficeMessage, mergeDocuments,
  businessDaysBetween, addBusinessDays, timesheetTotals, formatMinutes,
  buildAgenda, buildMinutes, LABEL_LAYOUTS, labelSheets,
  type SignatureFields, type OooTone, type DayEntry, type AgendaItem, type ActionItem,
} from "@/lib/tools/officetools";

const hintClass = "text-sm text-zinc-400";

function dl(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function printHtml(title: string, bodyHtml: string, css: string) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><title>${title}</title><style>${css}</style></head><body>${bodyHtml}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
  return true;
}

/* --------------------------- Email Signature ------------------------------ */

export function EmailSignature() {
  const [f, setF] = useState<SignatureFields>({ name: "", title: "", company: "", phone: "", mobile: "", email: "", website: "", address: "", accent: "#2563eb" });
  const [copied, setCopied] = useState<string | null>(null);
  const set = (patch: Partial<SignatureFields>) => setF((p) => ({ ...p, ...patch }));
  const html = useMemo(() => signatureHtml(f), [f]);
  const text = useMemo(() => signatureText(f), [f]);

  async function copyRich() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      setCopied("Signature copied with formatting — paste it straight into your mail app's signature box.");
    } catch {
      await navigator.clipboard.writeText(html);
      setCopied("Your browser wouldn't copy rich text, so the HTML source was copied instead — use the 'paste HTML' option in your signature editor, or download the file below.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name"><input className={inputClass} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Jordan Rivera" /></Field>
        <Field label="Job title"><input className={inputClass} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Office Manager" /></Field>
        <Field label="Company"><input className={inputClass} value={f.company} onChange={(e) => set({ company: e.target.value })} /></Field>
        <Field label="Email"><input className={inputClass} value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Phone"><input className={inputClass} value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="Mobile"><input className={inputClass} value={f.mobile} onChange={(e) => set({ mobile: e.target.value })} /></Field>
        <Field label="Website"><input className={inputClass} value={f.website} onChange={(e) => set({ website: e.target.value })} placeholder="example.com" /></Field>
        <Field label="Address (optional)"><input className={inputClass} value={f.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Accent color"><input type="color" className={inputClass} value={f.accent} onChange={(e) => set({ accent: e.target.value })} /></Field>
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-zinc-300">Live preview</p>
        <div className="rounded-lg bg-white p-4" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="flex flex-wrap gap-3">
        <ActionButton onClick={copyRich}>Copy signature (with formatting)</ActionButton>
        <ActionButton onClick={() => dl(new Blob([html], { type: "text/html" }), "signature.html")}>Download the HTML</ActionButton>
        <CopyButton text={text} />
      </div>
      {copied && <p className={hintClass}>{copied}</p>}
      <p className={hintClass}>Where to paste it: Gmail — Settings → See all settings → General → Signature. Outlook on the web — Settings → Mail → Compose and reply. Apple Mail — Settings → Signatures (paste, then untick &quot;Always match my default message font&quot; if it looks plain). The signature is built from tables and inline styles — the only construction every mail client renders the same way. Nothing you type here leaves the browser; the employee details in a signature are exactly the kind of data that shouldn&apos;t be uploaded to a free website.</p>
    </div>
  );
}

/* ------------------------------ Meeting Kit ------------------------------- */

export function MeetingKit() {
  const [mode, setMode] = useState<"agenda" | "minutes">("agenda");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [attendees, setAttendees] = useState("");
  const [items, setItems] = useState<AgendaItem[]>([{ topic: "", owner: "", minutes: 15 }]);
  const [decisions, setDecisions] = useState("");
  const [notes, setNotes] = useState("");
  const [actions, setActions] = useState<ActionItem[]>([{ task: "", owner: "", due: "" }]);
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);

  function generate() {
    setError(null);
    try {
      setOutput(mode === "agenda" ? buildAgenda(title, date, attendees, items) : buildMinutes(title, date, attendees, decisions, notes, actions));
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't build that document."); }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton onClick={() => setMode("agenda")}>Agenda builder</ActionButton>
        <ActionButton onClick={() => setMode("minutes")}>Minutes &amp; actions</ActionButton>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Meeting title"><input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Weekly ops sync" /></Field>
        <Field label="Date"><input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Attendees"><input className={inputClass} value={attendees} onChange={(e) => setAttendees(e.target.value)} placeholder="Sam, Jo, Priya" /></Field>
      </div>
      {mode === "agenda" ? (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
              <input className={inputClass} placeholder="Topic" value={item.topic} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, topic: e.target.value } : x))} />
              <input className={inputClass} placeholder="Owner" value={item.owner} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, owner: e.target.value } : x))} />
              <input type="number" min={0} className={inputClass} placeholder="Minutes" value={item.minutes} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, minutes: Number(e.target.value) || 0 } : x))} />
              <ActionButton onClick={() => setItems(items.filter((_, j) => j !== i))}>Remove</ActionButton>
            </div>
          ))}
          <ActionButton onClick={() => setItems([...items, { topic: "", owner: "", minutes: 15 }])}>Add an item</ActionButton>
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="Decisions (one per line)"><textarea className={textareaClass} rows={3} value={decisions} onChange={(e) => setDecisions(e.target.value)} /></Field>
          <Field label="Notes"><textarea className={textareaClass} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          <div className="space-y-2">
            {actions.map((a, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
                <input className={inputClass} placeholder="Action" value={a.task} onChange={(e) => setActions(actions.map((x, j) => j === i ? { ...x, task: e.target.value } : x))} />
                <input className={inputClass} placeholder="Owner" value={a.owner} onChange={(e) => setActions(actions.map((x, j) => j === i ? { ...x, owner: e.target.value } : x))} />
                <input className={inputClass} placeholder="Due" value={a.due} onChange={(e) => setActions(actions.map((x, j) => j === i ? { ...x, due: e.target.value } : x))} />
                <ActionButton onClick={() => setActions(actions.filter((_, j) => j !== i))}>Remove</ActionButton>
              </div>
            ))}
            <ActionButton onClick={() => setActions([...actions, { task: "", owner: "", due: "" }])}>Add an action</ActionButton>
          </div>
        </div>
      )}
      <ActionButton onClick={generate}>Build the document</ActionButton>
      {error && <ErrorBox message={error} />}
      {output && (
        <div className="space-y-2">
          <OutputBox value={output} />
          <div className="flex gap-3">
            <CopyButton text={output} />
            <ActionButton onClick={() => dl(new Blob([output], { type: "text/plain" }), `${mode === "agenda" ? "agenda" : "minutes"}.txt`)}>Download .txt</ActionButton>
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------- Out-of-Office -------------------------------- */

export function OutOfOffice() {
  const [tone, setTone] = useState<OooTone>("warm");
  const [f, setF] = useState({ name: "", startDate: "", endDate: "", returnDate: "", alternateName: "", alternateEmail: "", limitedAccess: false, reason: "" });
  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));
  const msg = useMemo(() => {
    if (!f.startDate || !f.endDate) return null;
    return outOfOfficeMessage(tone, f);
  }, [tone, f]);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Your name"><input className={inputClass} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Tone">
          <select className={inputClass} value={tone} onChange={(e) => setTone(e.target.value as OooTone)}>
            <option value="warm">Warm</option><option value="formal">Formal</option><option value="brief">Brief</option>
          </select>
        </Field>
        <Field label="First day away"><input type="date" className={inputClass} value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} /></Field>
        <Field label="Last day away"><input type="date" className={inputClass} value={f.endDate} onChange={(e) => set({ endDate: e.target.value })} /></Field>
        <Field label="Back at work on"><input type="date" className={inputClass} value={f.returnDate} onChange={(e) => set({ returnDate: e.target.value })} /></Field>
        <Field label="Reason (optional — e.g. vacation, a conference)"><input className={inputClass} value={f.reason} onChange={(e) => set({ reason: e.target.value })} /></Field>
        <Field label="Covering for you — name"><input className={inputClass} value={f.alternateName} onChange={(e) => set({ alternateName: e.target.value })} /></Field>
        <Field label="Covering for you — email"><input className={inputClass} value={f.alternateEmail} onChange={(e) => set({ alternateEmail: e.target.value })} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" checked={f.limitedAccess} onChange={(e) => set({ limitedAccess: e.target.checked })} /> I&apos;ll have limited email access (rather than none)
      </label>
      {msg ? (
        <div className="space-y-2">
          <p className="text-sm"><span className="text-zinc-400">Subject:</span> {msg.subject}</p>
          <OutputBox value={msg.body} />
          <CopyButton text={`Subject: ${msg.subject}\n\n${msg.body}`} />
        </div>
      ) : <p className={hintClass}>Pick your first and last day away and the message writes itself.</p>}
      <p className={hintClass}>Turning it on: Gmail — Settings → General → Vacation responder (it has its own subject box). Outlook — Settings → Automatic replies. Apple Mail — Settings → General → Auto-reply (iCloud) or Rules for other accounts. Everything is generated locally; your dates and your cover contact never leave this tab.</p>
    </div>
  );
}

/* ----------------------------- Mail Merge Lite ---------------------------- */

export function MailMergeLite() {
  const [template, setTemplate] = useState("Dear {{name}},\n\nYour appointment is on {{date}} at {{time}}. We look forward to seeing you.\n\n— The Front Desk");
  const [csv, setCsv] = useState("name,date,time\nSam Rivera,January 5,9:30 AM\nJo Chen,January 5,10:15 AM");
  const [docs, setDocs] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    setError(null); setDocs(null);
    try { setDocs(mergeDocuments(template, csv).documents); }
    catch (e) { setError(e instanceof Error ? e.message : "The merge failed."); }
  }

  function downloadZip() {
    if (!docs) return;
    const data: Record<string, Uint8Array> = {};
    docs.forEach((doc, i) => { data[`document-${String(i + 1).padStart(3, "0")}.txt`] = strToU8(doc); });
    dl(new Blob([zipSync(data) as BlobPart], { type: "application/zip" }), "merged-documents.zip");
  }

  return (
    <div className="space-y-4">
      <Field label="Template — write once, mark the changing parts with {{columns}}">
        <textarea className={textareaClass} rows={6} value={template} onChange={(e) => setTemplate(e.target.value)} />
      </Field>
      <Field label="Data — paste from a spreadsheet (first row = column names)">
        <textarea className={textareaClass} rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} />
      </Field>
      <Field label="…or load a .csv file">
        <input type="file" accept=".csv,text/csv" className={inputClass} onChange={async (e) => { const file = e.target.files?.[0]; if (file) setCsv(await file.text()); }} />
      </Field>
      <ActionButton onClick={run}>Merge</ActionButton>
      <p className={hintClass}>Up to 500 rows. If a column name in the template doesn&apos;t exist in the data, the merge stops and tells you exactly which one and what the columns are actually called — a half-merged batch is worse than none. Your staff list or customer list is never uploaded; it never leaves this tab.</p>
      {error && <ErrorBox message={error} />}
      {docs && (
        <div className="space-y-3">
          <p className="text-sm text-emerald-300">{docs.length} documents merged.</p>
          <div className="flex flex-wrap gap-3">
            <ActionButton onClick={() => dl(new Blob([docs.join("\n\n----------\n\n")], { type: "text/plain" }), "merged-documents.txt")}>Download all in one file</ActionButton>
            <ActionButton onClick={downloadZip}>Download as a ZIP of separate files</ActionButton>
          </div>
          <div className="max-h-96 space-y-3 overflow-auto">
            {docs.slice(0, 10).map((doc, i) => (
              <div key={i} className="rounded-lg border border-zinc-800 p-3">
                <div className="mb-1 flex items-center justify-between"><span className="text-xs text-zinc-400">Document {i + 1}</span><CopyButton text={doc} /></div>
                <pre className="whitespace-pre-wrap text-sm text-zinc-200">{doc}</pre>
              </div>
            ))}
            {docs.length > 10 && <p className={hintClass}>Showing the first 10 of {docs.length} — all of them are in the downloads.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------- Label Printer ------------------------------- */

export function LabelPrinter() {
  const [addressesText, setAddressesText] = useState("");
  const [layoutId, setLayoutId] = useState(LABEL_LAYOUTS[0].id);
  const [error, setError] = useState<string | null>(null);
  const layout = LABEL_LAYOUTS.find((l) => l.id === layoutId) ?? LABEL_LAYOUTS[0];
  const addresses = useMemo(() => addressesText.split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean), [addressesText]);

  function doPrint() {
    setError(null);
    let sheets: string[][];
    try { sheets = labelSheets(addresses, layout); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't lay those out."); return; }
    const hGap = 0.125, side = (8.5 - (layout.cols * layout.labelWidthIn + (layout.cols - 1) * hGap)) / 2;
    const top = (11 - layout.rows * layout.labelHeightIn) / 2;
    const labelCss = `width:${layout.labelWidthIn}in;height:${layout.labelHeightIn}in;padding:0.12in 0.15in;box-sizing:border-box;overflow:hidden;font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.3;white-space:pre-wrap;`;
    const body = sheets.map((sheet) =>
      `<div class="sheet" style="padding:${top}in ${side}in;display:grid;grid-template-columns:repeat(${layout.cols}, ${layout.labelWidthIn}in);column-gap:${hGap}in;">` +
      sheet.map((a) => `<div style="${labelCss}">${a.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>`).join("") +
      `</div>`).join("");
    const ok = printHtml("Labels", body, `@page { size: Letter; margin: 0; } body { margin: 0; } .sheet { page-break-after: always; } .sheet:last-child { page-break-after: auto; }`);
    if (!ok) setError("Your browser blocked the print window — allow pop-ups for this site and try again.");
  }

  return (
    <div className="space-y-4">
      <Field label="Addresses — one per block, separated by a blank line">
        <textarea className={textareaClass} rows={8} value={addressesText} onChange={(e) => setAddressesText(e.target.value)} placeholder={"Sam Rivera\n12 Oak Street\nSpringfield, IL 62701\n\nJo Chen\n9 Pine Avenue\nOgdenville, WA 98000"} />
      </Field>
      <Field label="Label sheet">
        <select className={inputClass} value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
          {LABEL_LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.note}</option>)}
        </select>
      </Field>
      <p className={hintClass}>{addresses.length} address{addresses.length === 1 ? "" : "es"} ready. Print at 100% scale (never &quot;fit to page&quot;) or the labels drift off their stickers — and run one sheet of plain paper first, held up against a label sheet to check alignment.</p>
      <ActionButton onClick={doPrint}>Open the print sheet</ActionButton>
      {error && <ErrorBox message={error} />}
    </div>
  );
}

/* ---------------------------- Business Days ------------------------------- */

export function BusinessDays() {
  const [mode, setMode] = useState<"between" | "add">("between");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [count, setCount] = useState(10);
  const [extra, setExtra] = useState("");
  const [excludeFederal, setExcludeFederal] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    setError(null); setResult(null);
    const extraList = extra.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    try {
      if (mode === "between") {
        const r = businessDaysBetween(start, end, extraList, excludeFederal);
        setResult(`${r.businessDays} business days — out of ${r.totalDays} calendar days (${r.weekendDays} weekend, ${r.holidayDays} holiday${r.holidayDays === 1 ? "" : "s"}).`);
      } else {
        const d = addBusinessDays(start, count, extraList, excludeFederal);
        setResult(`${count} business days from ${start} lands on ${d}.`);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't compute that."); }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton onClick={() => setMode("between")}>Days between dates</ActionButton>
        <ActionButton onClick={() => setMode("add")}>Add business days</ActionButton>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={mode === "between" ? "Start date" : "From date"}><input type="date" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        {mode === "between"
          ? <Field label="End date (included)"><input type="date" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
          : <Field label="Business days to add (negative goes back)"><input type="number" className={inputClass} value={count} onChange={(e) => setCount(Number(e.target.value) || 0)} /></Field>}
      </div>
      <Field label="Extra days off (optional — YYYY-MM-DD, one per line or comma-separated)">
        <textarea className={textareaClass} rows={2} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="2026-12-24, 2026-12-31" />
      </Field>
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" checked={excludeFederal} onChange={(e) => setExcludeFederal(e.target.checked)} /> Don&apos;t count US federal holidays (they&apos;re on by default, computed for any year — including the observed Friday/Monday when a holiday lands on a weekend)
      </label>
      <ActionButton onClick={run}>Calculate</ActionButton>
      {error && <ErrorBox message={error} />}
      {result && <p className="text-lg font-medium text-emerald-300">{result}</p>}
    </div>
  );
}

/* ------------------------------ Timesheet --------------------------------- */

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function TimesheetBuilder() {
  const [entries, setEntries] = useState<DayEntry[]>(DAY_NAMES.map((day, i) => ({ day, start: i < 5 ? "09:00" : "", end: i < 5 ? "17:00" : "", breakMinutes: i < 5 ? 30 : 0 })));
  const [rate, setRate] = useState(0);
  const [name, setName] = useState("");
  const [weekOf, setWeekOf] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [totals, setTotals] = useState<ReturnType<typeof timesheetTotals> | null>(null);

  function run() {
    setError(null); setTotals(null);
    const worked = entries.filter((e) => e.start && e.end);
    if (worked.length === 0) { setError("Fill in a start and end time for at least one day."); return; }
    try { setTotals(timesheetTotals(worked, rate)); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't total that week."); }
  }

  function sheetText(): string {
    if (!totals) return "";
    const worked = entries.filter((e) => e.start && e.end);
    const lines = [
      `TIMESHEET${name ? ` — ${name}` : ""}${weekOf ? ` — week of ${weekOf}` : ""}`,
      "",
      ...worked.map((e, i) => `${e.day}: ${e.start}–${e.end}, break ${e.breakMinutes}m → ${formatMinutes(totals.perDay[i])}`),
      "",
      `Total: ${formatMinutes(totals.totalMinutes)} (regular ${formatMinutes(totals.regularMinutes)}, overtime ${formatMinutes(totals.overtimeMinutes)})`,
      totals.grossPay !== null ? `Gross pay at $${rate}/h with 1.5× overtime: $${totals.grossPay.toFixed(2)}` : "",
    ].filter(Boolean);
    return lines.join("\n");
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name (optional)"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Week of"><input type="date" className={inputClass} value={weekOf} onChange={(e) => setWeekOf(e.target.value)} /></Field>
        <Field label="Hourly rate (optional — for the pay estimate)"><input type="number" min={0} className={inputClass} value={rate || ""} onChange={(e) => setRate(Number(e.target.value) || 0)} /></Field>
      </div>
      <div className="space-y-2">
        {entries.map((entry, i) => (
          <div key={entry.day} className="grid gap-2 sm:grid-cols-[110px_1fr_1fr_1fr]">
            <span className="self-center text-sm text-zinc-300">{entry.day}</span>
            <input type="time" className={inputClass} value={entry.start} onChange={(e) => setEntries(entries.map((x, j) => j === i ? { ...x, start: e.target.value } : x))} />
            <input type="time" className={inputClass} value={entry.end} onChange={(e) => setEntries(entries.map((x, j) => j === i ? { ...x, end: e.target.value } : x))} />
            <input type="number" min={0} className={inputClass} placeholder="Break (min)" value={entry.breakMinutes || ""} onChange={(e) => setEntries(entries.map((x, j) => j === i ? { ...x, breakMinutes: Number(e.target.value) || 0 } : x))} />
          </div>
        ))}
      </div>
      <ActionButton onClick={run}>Total the week</ActionButton>
      <p className={hintClass}>Overtime is estimated at 1.5× past 40 hours in the week — the common US rule; your state, contract, or union agreement may differ, and the sheet says &quot;estimate&quot; where money is involved. Overnight shifts: split them at midnight — this sheet keeps office hours and says so rather than guessing.</p>
      {error && <ErrorBox message={error} />}
      {totals && (
        <div className="space-y-2">
          <OutputBox value={sheetText()} />
          <div className="flex gap-3">
            <CopyButton text={sheetText()} />
            <ActionButton onClick={() => dl(new Blob([sheetText()], { type: "text/plain" }), "timesheet.txt")}>Download .txt</ActionButton>
          </div>
        </div>
      )}
    </div>
  );
}
