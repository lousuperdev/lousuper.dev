"use client";

// Kit-specific mini-generators for the Life-Event Kits:
// - MovingBoxLabelMaker (moving-house)
// - WeddingBudgetSplitter (wedding)
// Both are pure client-side: nothing leaves the browser.

import { useMemo, useState } from "react";
import { ActionButton, CopyButton, Field, StatGrid, inputClass, textareaClass } from "@/components/ui";

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 === 0 ? 0 : 2 });

// ---------------------------------------------------------------------------
// Moving box label maker
// ---------------------------------------------------------------------------

const ROOMS = ["Kitchen", "Living room", "Bedroom", "Kids' room", "Bathroom", "Office", "Garage", "Hallway", "Storage", "Other"];
const FRAGILITY = ["Sturdy", "Handle with care", "Fragile", "Very fragile — this side up"] as const;

export function MovingBoxLabelMaker() {
  const [room, setRoom] = useState(ROOMS[0]);
  const [contents, setContents] = useState("Kettle, mugs, cutlery");
  const [fragility, setFragility] = useState<(typeof FRAGILITY)[number]>("Handle with care");
  const [boxNumber, setBoxNumber] = useState(1);

  const labelText = [
    `BOX ${boxNumber} — ${room.toUpperCase()}`,
    `Contents: ${contents || "—"}`,
    `Fragility: ${fragility}`,
  ].join("\n");

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Room">
          <select className={inputClass} value={room} onChange={(e) => setRoom(e.target.value)}>
            {ROOMS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </Field>
        <Field label="Box number">
          <input type="number" min={1} className={inputClass} value={boxNumber} onChange={(e) => setBoxNumber(Math.max(1, Number(e.target.value) || 1))} />
        </Field>
        <Field label="Fragility">
          <select className={inputClass} value={fragility} onChange={(e) => setFragility(e.target.value as (typeof FRAGILITY)[number])}>
            {FRAGILITY.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </Field>
        <Field label="Contents">
          <input className={inputClass} value={contents} onChange={(e) => setContents(e.target.value)} placeholder="What's in the box?" />
        </Field>
      </div>

      <div id="moving-box-label" className="rounded-xl border-4 border-dashed border-zinc-400 bg-white p-6 text-center text-zinc-900">
        <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-zinc-500">Box {boxNumber}</p>
        <p className="mt-1 font-display text-4xl font-black uppercase tracking-tight">{room}</p>
        <p className="mt-2 text-base">{contents || "Contents: a mystery (label it properly!)"}</p>
        <p className={`mt-3 inline-block rounded px-3 py-1 font-display text-sm font-bold uppercase tracking-widest ${fragility.startsWith("Fragile") || fragility.startsWith("Very") ? "bg-red-100 text-red-700" : "bg-zinc-100 text-zinc-600"}`}>
          {fragility}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={() => window.print()}>Print label</ActionButton>
        <CopyButton text={labelText} label="Copy label as text" />
        <ActionButton onClick={() => setBoxNumber((n) => n + 1)}>Next box (+1)</ActionButton>
      </div>
      <style>{`@media print { body * { visibility: hidden; } #moving-box-label, #moving-box-label * { visibility: visible; } #moving-box-label { position: absolute; inset: 0; } }`}</style>
      <p className="text-sm text-zinc-500">Print sticks the label at the top of the page — tape it to the box, and write the same room name on two sides plus the top.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Wedding budget splitter
// ---------------------------------------------------------------------------

interface BudgetCategory {
  id: string;
  label: string;
  pct: number;
}

const DEFAULT_CATEGORIES: BudgetCategory[] = [
  { id: "venue", label: "Venue & catering", pct: 40 },
  { id: "photo", label: "Photo & video", pct: 12 },
  { id: "music", label: "Music & entertainment", pct: 8 },
  { id: "attire", label: "Attire & rings", pct: 12 },
  { id: "flowers", label: "Flowers & decor", pct: 8 },
  { id: "other", label: "Everything else", pct: 20 },
];

export function WeddingBudgetSplitter() {
  const [total, setTotal] = useState(20000);
  const [cats, setCats] = useState<BudgetCategory[]>(DEFAULT_CATEGORIES);

  const sum = cats.reduce((acc, c) => acc + c.pct, 0);
  const rows = useMemo(
    () => cats.map((c) => ({ ...c, amount: (total * c.pct) / 100 })),
    [cats, total],
  );

  const setPct = (id: string, pct: number) =>
    setCats((prev) => prev.map((c) => (c.id === id ? { ...c, pct: Math.max(0, Math.min(100, pct)) } : c)));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Total budget ($)">
          <input type="number" min={0} className={inputClass} value={total} onChange={(e) => setTotal(Math.max(0, Number(e.target.value) || 0))} />
        </Field>
        <div className="self-end">
          <StatGrid
            stats={[
              { label: "Allocated", value: `${sum}%` },
              { label: "Status", value: sum === 100 ? "Balanced" : sum < 100 ? `${100 - sum}% unassigned` : `${sum - 100}% over` },
            ]}
          />
        </div>
      </div>
      <div className="space-y-3">
        {cats.map((c) => (
          <div key={c.id} className="grid items-center gap-2 sm:grid-cols-[10rem_1fr_5rem]">
            <label className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400" htmlFor={`budget-${c.id}`}>
              {c.label}
            </label>
            <input
              id={`budget-${c.id}`}
              type="range"
              min={0}
              max={80}
              step={1}
              value={c.pct}
              onChange={(e) => setPct(c.id, Number(e.target.value))}
              className="w-full accent-pink-400"
            />
            <span className="font-mono text-sm text-zinc-200">{c.pct}%</span>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
            <tr><th className="px-3 py-2">Category</th><th className="px-3 py-2">Share</th><th className="px-3 py-2">Amount</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="odd:bg-field/60">
                <td className="px-3 py-2 font-display text-zinc-200">{r.label}</td>
                <td className="px-3 py-2 text-zinc-300">{r.pct}%</td>
                <td className="px-3 py-2 font-mono text-zinc-100">{money(r.amount)}</td>
              </tr>
            ))}
            <tr className="border-t border-line">
              <td className="px-3 py-2 font-display font-bold text-zinc-100">Total allocated</td>
              <td className="px-3 py-2 text-zinc-300">{sum}%</td>
              <td className="px-3 py-2 font-mono font-bold text-zinc-100">{money((total * sum) / 100)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-sm text-zinc-500">
        {sum === 100
          ? "Balanced — every dollar has a job. Keep a 5–10% contingency inside “Everything else” for the surprise nobody budgeted for."
          : "Aim for 100%: unassigned money gets spent by accident, and over-allocated money is a loan from future you."}
      </p>
      <textarea readOnly rows={rows.length + 1} className={textareaClass + " bg-void"} aria-label="Budget summary"
        value={[`Wedding budget — total ${money(total)}`, ...rows.map((r) => `${r.label}: ${r.pct}% = ${money(r.amount)}`)].join("\n")} />
    </div>
  );
}
