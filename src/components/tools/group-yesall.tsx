"use client";

import { useState } from "react";
import {
  ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox, StatGrid,
  inputClass, textareaClass,
} from "@/components/ui";
import { selectClass } from "./group-studio";
import { checkResume, type AtsResult } from "@/lib/tools/ats";
import {
  COMMON_DKIM_SELECTORS, dkimFindings, gradeDkim, gradeDmarc, gradeMx, gradeSpf,
  type CheckGrade, type DohResponse,
} from "@/lib/tools/emailhealth";
import {
  SAMPLE_SOW, buildLateLetter, buildSow, lateFee, money, scopeCreep,
  type CreepChange, type LateTone, type SowData,
} from "@/lib/tools/getpaid";

// ======================================================================
// ATS RESUME CHECKER (ROBOT READER) — Everyday
// ======================================================================

const SAMPLE_POSTING = `Operations Coordinator

We are looking for an operations coordinator with strong spreadsheet skills and experience with inventory tracking. You will maintain vendor records, reconcile invoices in QuickBooks, and build weekly reports in Excel. Experience with logistics scheduling, purchase orders, and warehouse communication is a plus. Must be comfortable with data entry accuracy, deadline tracking, and cross-team follow-up. Familiarity with Shopify orders and returns processing preferred.`;

const SAMPLE_RESUME = `Jordan Rivera — Operations Assistant

Managed inventory tracking for a 40-person warehouse team. Built weekly Excel reports and reconciled vendor invoices. Handled purchase orders, delivery scheduling, and returns processing. Known for data entry accuracy and calm deadline tracking.`;

export function AtsResumeChecker() {
  const [posting, setPosting] = useState("");
  const [resume, setResume] = useState("");
  const [result, setResult] = useState<AtsResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    if (!posting.trim() || !resume.trim()) {
      setError("Paste both: the job posting and your resume. The mirror needs both sides.");
      return;
    }
    setError(null);
    setResult(checkResume(posting, resume));
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="The job posting (paste the whole thing)">
          <textarea className={textareaClass} rows={10} value={posting} onChange={(e) => setPosting(e.target.value)} placeholder="Paste the job ad here…" />
        </Field>
        <Field label="Your resume (paste the text)">
          <textarea className={textareaClass} rows={10} value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste your resume here — it never leaves this tab…" />
        </Field>
      </div>
      <div className="flex gap-3">
        <ActionButton primary onClick={run}>Check the match</ActionButton>
        <ActionButton onClick={() => { setPosting(SAMPLE_POSTING); setResume(SAMPLE_RESUME); setResult(checkResume(SAMPLE_POSTING, SAMPLE_RESUME)); }}>
          Try the sample pair
        </ActionButton>
      </div>
      <ErrorBox message={error} />
      {result && (
        <div className="space-y-4">
          <StatGrid stats={[
            { label: "Keyword coverage", value: `${result.coveragePct}%` },
            { label: "Keywords found in posting", value: String(result.keywords.length) },
            { label: "You use", value: String(result.matched.length) },
            { label: "You're missing", value: String(result.missing.length) },
          ]} />
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-emerald-300">In your resume ✓</h3>
            <div className="flex flex-wrap gap-1.5">
              {result.matched.map((k) => (
                <span key={k.term} className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200">
                  {k.term}{k.count > 1 ? ` ×${k.count}` : ""}
                </span>
              ))}
              {!result.matched.length && <span className="text-sm text-zinc-500">Nothing matched yet.</span>}
            </div>
          </div>
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-red-300">In the posting, not in your resume</h3>
            <div className="flex flex-wrap gap-1.5">
              {result.missing.map((k) => (
                <span key={k.term} className="rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs text-red-200">
                  {k.term}{k.count > 1 ? ` ×${k.count}` : ""}
                </span>
              ))}
              {!result.missing.length && <span className="text-sm text-zinc-500">Full coverage — the posting&apos;s vocabulary is all in there.</span>}
            </div>
          </div>
        </div>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Honest framing, because this corner of the internet lies a lot: this is a <strong>keyword mirror</strong>,
        not a recruiter oracle. It extracts the words and two-word phrases the posting leans on and checks
        which ones your resume actually uses — the same first-pass trick real applicant tracking systems are
        famous for. It cannot judge whether you&apos;re good at the job, and no score here guarantees an
        interview. Use the missing list as a checklist: if you genuinely have that experience, say so in the
        posting&apos;s own words. If you don&apos;t, don&apos;t stuff it in — humans read the finalists.
        And your resume text never leaves this tab; resumes are exactly the document you should never
        upload to a stranger&apos;s server.
      </p>
    </div>
  );
}

// ======================================================================
// DOMAIN EMAIL HEALTH CHECK (POSTMASTER) — IT Admins
// Live DNS-over-HTTPS lookups; grading logic lives in emailhealth.ts.
// ======================================================================

async function doh(name: string, type: string): Promise<DohResponse | null> {
  try {
    const url = `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`;
    const res = await fetch(url, { headers: { Accept: "application/dns-json" } });
    if (!res.ok) return null;
    return (await res.json()) as DohResponse;
  } catch {
    return null;
  }
}

const STATUS_STYLE: Record<CheckGrade["status"], string> = {
  pass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
  warn: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  fail: "border-red-500/40 bg-red-500/10 text-red-200",
  unknown: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
};
const STATUS_LABEL: Record<CheckGrade["status"], string> = {
  pass: "PASS", warn: "WARN", fail: "FAIL", unknown: "UNVERIFIED",
};

export function EmailHealthCheck() {
  const [domain, setDomain] = useState("");
  const [selector, setSelector] = useState("");
  const [busy, setBusy] = useState(false);
  const [grades, setGrades] = useState<CheckGrade[] | null>(null);
  const [checkedDomain, setCheckedDomain] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function run() {
    const d = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) {
      setError("Enter a bare domain like example.com — no https://, no path.");
      return;
    }
    setError(null);
    setBusy(true);
    setGrades(null);
    try {
      const [mx, txt, dmarc] = await Promise.all([
        doh(d, "MX"),
        doh(d, "TXT"),
        doh(`_dmarc.${d}`, "TXT"),
      ]);
      const custom = selector.trim();
      const selectors = custom ? [custom] : COMMON_DKIM_SELECTORS;
      const dkimResults = await Promise.all(
        selectors.map(async (s) => ({ selector: s, res: await doh(`${s}._domainkey.${d}`, "TXT") }))
      );
      setGrades([
        gradeMx(mx),
        gradeSpf(txt),
        gradeDmarc(dmarc),
        gradeDkim(dkimFindings(dkimResults), true, custom || null),
      ]);
      setCheckedDomain(d);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-56 flex-1">
          <Field label="Domain to check">
            <input className={inputClass} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" />
          </Field>
        </div>
        <div className="min-w-44">
          <Field label="DKIM selector (optional — see below)">
            <input className={inputClass} value={selector} onChange={(e) => setSelector(e.target.value)} placeholder="e.g. google, selector1" />
          </Field>
        </div>
        <ActionButton primary onClick={() => void run()}>{busy ? "Checking DNS…" : "Check this domain"}</ActionButton>
      </div>
      <ErrorBox message={error} />
      {grades && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">
            Report card for {checkedDomain}
          </h3>
          {grades.map((g) => (
            <div key={g.id} className={`rounded-lg border px-4 py-3 ${STATUS_STYLE[g.status]}`}>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-display text-xs font-bold tracking-widest">{STATUS_LABEL[g.status]}</span>
                <span className="font-display text-sm font-semibold text-zinc-100">{g.label}</span>
                <span className="text-sm">{g.headline}</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">{g.detail}</p>
              {g.fix && <p className="mt-1 text-sm leading-relaxed"><span className="font-semibold text-zinc-100">Fix:</span> <span className="text-zinc-300">{g.fix}</span></p>}
              {g.records.length > 0 && (
                <ul className="mt-2 space-y-0.5 font-mono text-xs text-zinc-400">
                  {g.records.map((r, i) => <li key={i} className="break-all">{r}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The lookups go from your browser to Google&apos;s public DNS-over-HTTPS resolver — public DNS data,
        fetched in the open. One honest limit, stated on the card too: <strong>DKIM can&apos;t be fully
        verified from DNS alone.</strong> A selector is an arbitrary name each provider picks, so without
        one we probe the common selectors and report exactly that. Your provider&apos;s DKIM settings page
        names your selector — enter it above for a direct check. (Whether mail is actually being
        <em> signed</em> is only provable from a real message&apos;s headers — try the Email Header Analyzer
        in the Security Lab.)
      </p>
    </div>
  );
}

// ======================================================================
// THE GET-PAID KIT (GET PAID) — Everyday: SOW builder, scope-creep
// calculator, late-payment letter. Sample data is clearly fake.
// ======================================================================

type KitTab = "sow" | "creep" | "late";

export function GetPaidKit() {
  const [tab, setTab] = useState<KitTab>("sow");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {([
          ["sow", "Scope-of-Work Builder"],
          ["creep", "Scope-Creep Calculator"],
          ["late", "Late-Payment Letter"],
        ] as [KitTab, string][]).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-4 py-2 font-display text-sm font-medium transition ${
              tab === id
                ? "bg-cyan-400 font-semibold text-void"
                : "border border-line bg-pane2 text-zinc-200 hover:bg-pane3"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "sow" && <SowBuilder />}
      {tab === "creep" && <CreepCalculator />}
      {tab === "late" && <LateLetter />}
    </div>
  );
}

function SowBuilder() {
  const [d, setD] = useState<SowData>(SAMPLE_SOW);
  const doc = buildSow(d);
  const set = (patch: Partial<SowData>) => setD((prev) => ({ ...prev, ...patch }));
  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-zinc-400">
        The sample below is fake on purpose — type over it. A scope of work is the document that makes
        &quot;that wasn&apos;t included&quot; a fact instead of an argument.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name / business"><input className={inputClass} value={d.freelancerName} onChange={(e) => set({ freelancerName: e.target.value })} /></Field>
        <Field label="Client"><input className={inputClass} value={d.clientName} onChange={(e) => set({ clientName: e.target.value })} /></Field>
        <Field label="Project title"><input className={inputClass} value={d.projectTitle} onChange={(e) => set({ projectTitle: e.target.value })} /></Field>
        <Field label="Total fee (as text)"><input className={inputClass} value={d.totalFee} onChange={(e) => set({ totalFee: e.target.value })} /></Field>
        <Field label="Start date"><input type="date" className={inputClass} value={d.startDate} onChange={(e) => set({ startDate: e.target.value })} /></Field>
        <Field label="Delivery date"><input type="date" className={inputClass} value={d.deliveryDate} onChange={(e) => set({ deliveryDate: e.target.value })} /></Field>
        <Field label="Revision rounds included"><input type="number" min={0} className={inputClass} value={d.revisionsIncluded} onChange={(e) => set({ revisionsIncluded: Number(e.target.value) })} /></Field>
        <Field label="Extra work rate (as text)"><input className={inputClass} value={d.extraRevisionRate} onChange={(e) => set({ extraRevisionRate: e.target.value })} /></Field>
        <Field label="Deposit %"><input type="number" min={0} max={100} className={inputClass} value={d.depositPercent} onChange={(e) => set({ depositPercent: Number(e.target.value) })} /></Field>
        <Field label="Kill fee % (of remaining work)"><input type="number" min={0} max={100} className={inputClass} value={d.killFeePercent} onChange={(e) => set({ killFeePercent: Number(e.target.value) })} /></Field>
      </div>
      <Field label="Deliverables (one per line, dash first)">
        <textarea className={textareaClass} rows={4} value={d.deliverables} onChange={(e) => set({ deliverables: e.target.value })} />
      </Field>
      <Field label="Payment terms">
        <input className={inputClass} value={d.paymentTerms} onChange={(e) => set({ paymentTerms: e.target.value })} />
      </Field>
      <div className="flex gap-3">
        <CopyButton text={doc} label="Copy the SOW" />
        <DownloadButton text={doc} filename="scope-of-work.txt" label="Download .txt" />
      </div>
      <OutputBox value={doc} rows={18} />
    </div>
  );
}

function CreepCalculator() {
  const [originalHours, setOriginalHours] = useState(20);
  const [rate, setRate] = useState(75);
  const [changes, setChanges] = useState<CreepChange[]>([
    { label: "Add a second logo concept", hours: 3 },
    { label: "Rewrite the about page", hours: 2 },
  ]);
  const result = scopeCreep(originalHours, rate, changes);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Field label="Original estimate (hours)"><input type="number" min={0} className={inputClass + " w-36"} value={originalHours} onChange={(e) => setOriginalHours(Number(e.target.value))} /></Field>
        <Field label="Your hourly rate ($)"><input type="number" min={0} className={inputClass + " w-36"} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></Field>
      </div>
      <div className="space-y-2">
        <span className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">The &quot;tiny changes&quot;</span>
        {changes.map((c, i) => (
          <div key={i} className="flex gap-2">
            <input className={inputClass} value={c.label} placeholder="What they asked for"
              onChange={(e) => setChanges((prev) => prev.map((p, j) => (j === i ? { ...p, label: e.target.value } : p)))} />
            <input type="number" min={0} step={0.5} className={inputClass + " w-28"} value={c.hours} aria-label="Hours"
              onChange={(e) => setChanges((prev) => prev.map((p, j) => (j === i ? { ...p, hours: Number(e.target.value) } : p)))} />
            <button type="button" aria-label="Remove change"
              onClick={() => setChanges((prev) => prev.filter((_, j) => j !== i))}
              className="rounded-md border border-line bg-pane2 px-2 text-xs text-zinc-300 transition hover:bg-pane3">✕</button>
          </div>
        ))}
        <ActionButton onClick={() => setChanges((prev) => [...prev, { label: "", hours: 1 }])}>+ Add a change</ActionButton>
      </div>
      <StatGrid stats={[
        { label: "Original quote", value: money(result.originalCost) },
        { label: "Creep adds", value: `${result.addedHours}h · ${money(result.addedCost)}` },
        { label: "Project grows by", value: `${result.percentIncrease}%` },
        { label: "New total", value: money(result.newTotal) },
      ]} />
      <Field label="The polite sentence that charges for it">
        <OutputBox value={result.sentence} rows={4} />
      </Field>
      <CopyButton text={result.sentence} label="Copy the sentence" />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Scope creep isn&apos;t the client being evil — it&apos;s a project quietly becoming a different,
        bigger project. The math makes it visible; the sentence makes it billable without making it a fight.
      </p>
    </div>
  );
}

function LateLetter() {
  const [freelancerName, setFreelancerName] = useState("Sam Sample (sample)");
  const [clientName, setClientName] = useState("Pat Example (sample)");
  const [invoiceNumber, setInvoiceNumber] = useState("INV-1042");
  const [amount, setAmount] = useState(1200);
  const [dueDate, setDueDate] = useState("2026-01-15");
  const [daysOverdue, setDaysOverdue] = useState(21);
  const [feePct, setFeePct] = useState(1.5);
  const [tone, setTone] = useState<LateTone>("warm");
  const result = buildLateLetter({
    freelancerName, clientName, invoiceNumber, amount, dueDate, daysOverdue,
    lateFeePercentPerMonth: feePct, tone,
  });
  const previewFee = lateFee(amount, feePct, daysOverdue);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name"><input className={inputClass} value={freelancerName} onChange={(e) => setFreelancerName(e.target.value)} /></Field>
        <Field label="Client name"><input className={inputClass} value={clientName} onChange={(e) => setClientName(e.target.value)} /></Field>
        <Field label="Invoice number"><input className={inputClass} value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} /></Field>
        <Field label="Amount owed ($)"><input type="number" min={0} className={inputClass} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
        <Field label="Due date"><input type="date" className={inputClass} value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        <Field label="Days overdue"><input type="number" min={0} className={inputClass} value={daysOverdue} onChange={(e) => setDaysOverdue(Number(e.target.value))} /></Field>
        <Field label="Late fee in your terms (% per month, 0 = none)">
          <input type="number" min={0} step={0.5} className={inputClass} value={feePct} onChange={(e) => setFeePct(Number(e.target.value))} />
        </Field>
        <Field label="Tone">
          <select className={selectClass} value={tone} onChange={(e) => setTone(e.target.value as LateTone)}>
            <option value="warm">Warm — first nudge</option>
            <option value="firm">Firm — second follow-up</option>
            <option value="final">Final — before collections/small claims</option>
          </select>
        </Field>
      </div>
      <StatGrid stats={[
        { label: "Amount owed", value: money(amount) },
        { label: "Late fee accrued", value: money(previewFee) },
        { label: "Total due now", value: money(result.totalDue) },
      ]} />
      <div className="flex gap-3">
        <CopyButton text={result.letter} label="Copy the letter" />
        <DownloadButton text={result.letter} filename="late-payment-letter.txt" label="Download .txt" />
      </div>
      <OutputBox value={result.letter} rows={14} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Only charge a late fee your signed terms actually include — the field is there so the letter matches
        your paperwork, not to invent one. Not legal advice; for real disputes, a local attorney beats a
        template.
      </p>
    </div>
  );
}
