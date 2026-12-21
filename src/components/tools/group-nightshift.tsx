"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ActionButton,
  CopyButton,
  ErrorBox,
  Field,
  OutputBox,
  StatGrid,
  inputClass,
  textareaClass,
} from "@/components/ui";
import {
  MAX_TEXT_CHARS,
  UNIT_CATEGORIES,
  cleanDomain,
  cleanPeople,
  computeBalances,
  convertCases,
  convertUnits,
  discountPrice,
  formatMoney,
  formatNumber,
  jsonToYaml,
  parseDohResponse,
  parseMoney,
  percentChange,
  percentOf,
  settleUp,
  whatPercent,
  yamlToJson,
  DNS_TYPES,
  type DnsRow,
  type SplitExpense,
} from "@/lib/tools/nightshift";

const selectClass = inputClass + " appearance-none";
const resultClass = "font-mono text-2xl font-semibold text-cyan-300";
const hintClass = "text-sm text-zinc-400";

/* --------------------------- Percentage Calculator -------------------------- */

function PercentRow({
  title,
  aLabel,
  bLabel,
  a,
  b,
  setA,
  setB,
  compute,
}: {
  title: string;
  aLabel: string;
  bLabel: string;
  a: string;
  b: string;
  setA: (v: string) => void;
  setB: (v: string) => void;
  compute: () => { ok: true; text: string } | { ok: false; error: string } | null;
}) {
  const result = compute();
  return (
    <section className="space-y-3 rounded-xl border border-line bg-pane p-4">
      <h3 className="text-sm font-semibold text-zinc-200">{title}</h3>
      <div className="grid grid-cols-2 gap-3">
        <Field label={aLabel}>
          <input className={inputClass} inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} placeholder="0" />
        </Field>
        <Field label={bLabel}>
          <input className={inputClass} inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} placeholder="0" />
        </Field>
      </div>
      {result === null && <p className={hintClass}>Fill in both numbers and the answer appears here — no equals button, no ads.</p>}
      {result?.ok && <p className={resultClass}>{result.text}</p>}
      {result && !result.ok && <ErrorBox message={result.error} />}
    </section>
  );
}

export function PercentageCalculator() {
  const [a1, setA1] = useState("20");
  const [b1, setB1] = useState("150");
  const [a2, setA2] = useState("30");
  const [b2, setB2] = useState("150");
  const [a3, setA3] = useState("80");
  const [b3, setB3] = useState("100");
  const [a4, setA4] = useState("200");
  const [b4, setB4] = useState("25");
  const ready = (x: string, y: string) => x.trim() !== "" && y.trim() !== "";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PercentRow
        title="What is X% of Y?"
        aLabel="Percent (%)"
        bLabel="Of this number"
        a={a1}
        b={b1}
        setA={setA1}
        setB={setB1}
        compute={() => {
          if (!ready(a1, b1)) return null;
          const r = percentOf(a1, b1);
          return r.ok ? { ok: true as const, text: formatNumber(r.value) } : r;
        }}
      />
      <PercentRow
        title="X is what percent of Y?"
        aLabel="This number"
        bLabel="Is what % of"
        a={a2}
        b={b2}
        setA={setA2}
        setB={setB2}
        compute={() => {
          if (!ready(a2, b2)) return null;
          const r = whatPercent(a2, b2);
          return r.ok ? { ok: true as const, text: `${formatNumber(r.value)}%` } : r;
        }}
      />
      <PercentRow
        title="Percent change"
        aLabel="From"
        bLabel="To"
        a={a3}
        b={b3}
        setA={setA3}
        setB={setB3}
        compute={() => {
          if (!ready(a3, b3)) return null;
          const r = percentChange(a3, b3);
          return r.ok
            ? { ok: true as const, text: `${r.value > 0 ? "+" : ""}${formatNumber(r.value)}% (${r.direction})` }
            : r;
        }}
      />
      <PercentRow
        title="Discount"
        aLabel="Price"
        bLabel="Percent off (%)"
        a={a4}
        b={b4}
        setA={setA4}
        setB={setB4}
        compute={() => {
          if (!ready(a4, b4)) return null;
          const r = discountPrice(a4, b4);
          return r.ok
            ? { ok: true as const, text: `${formatMoney(Math.round(r.finalPrice * 100))} — you save ${formatMoney(Math.round(r.saved * 100))}` }
            : r;
        }}
      />
    </div>
  );
}

/* ------------------------------ Unit Converter ------------------------------ */

export function UnitConverter() {
  const [categoryId, setCategoryId] = useState("length");
  const category = UNIT_CATEGORIES.find((c) => c.id === categoryId) ?? UNIT_CATEGORIES[0];
  const [value, setValue] = useState("1");
  const [fromId, setFromId] = useState("mi");
  const [toId, setToId] = useState("km");

  const pickCategory = (id: string) => {
    const next = UNIT_CATEGORIES.find((c) => c.id === id) ?? UNIT_CATEGORIES[0];
    setCategoryId(id);
    setFromId(next.units[0].id);
    setToId(next.units[Math.min(2, next.units.length - 1)].id);
  };

  const main = convertUnits(categoryId, value, fromId, toId);
  const table = useMemo(() => {
    if (value.trim() === "") return [];
    return category.units
      .map((unit) => {
        const r = convertUnits(categoryId, value, fromId, unit.id);
        return r.ok ? { label: unit.label, symbol: unit.symbol, text: formatNumber(r.value) } : null;
      })
      .filter((x): x is { label: string; symbol: string; text: string } => x !== null);
  }, [category, categoryId, value, fromId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Unit category">
        {UNIT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => pickCategory(c.id)}
            className={
              c.id === categoryId
                ? "min-h-11 rounded-full bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void"
                : "min-h-11 rounded-full border border-line bg-pane2 px-4 py-2 font-display text-sm text-zinc-300 transition hover:bg-pane3"
            }
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_1fr] sm:items-end">
        <Field label="Value">
          <input className={inputClass} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" />
        </Field>
        <Field label="From">
          <select className={selectClass} value={fromId} onChange={(e) => setFromId(e.target.value)} aria-label="From unit">
            {category.units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.label} ({unit.symbol})
              </option>
            ))}
          </select>
        </Field>
        <button
          type="button"
          aria-label="Swap units"
          onClick={() => {
            setFromId(toId);
            setToId(fromId);
          }}
          className="min-h-11 rounded-md border border-line bg-pane2 px-4 py-2.5 font-display text-sm text-zinc-200 transition hover:bg-pane3"
        >
          ⇄ Swap
        </button>
        <Field label="To">
          <select className={selectClass} value={toId} onChange={(e) => setToId(e.target.value)} aria-label="To unit">
            {category.units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.label} ({unit.symbol})
              </option>
            ))}
          </select>
        </Field>
      </div>
      {value.trim() === "" && <p className={hintClass}>Type a number and every conversion appears at once.</p>}
      {value.trim() !== "" && !main.ok && <ErrorBox message={main.error} />}
      {value.trim() !== "" && main.ok && (
        <p className={resultClass}>
          {formatNumber(Number(value.replace(/[$,\s]/g, "")) || 0)} {category.units.find((x) => x.id === fromId)?.symbol} ={" "}
          {formatNumber(main.value)} {category.units.find((x) => x.id === toId)?.symbol}
        </p>
      )}
      {table.length > 0 && (
        <StatGrid stats={table.map((t) => ({ label: t.label, value: `${t.text} ${t.symbol}` }))} />
      )}
    </div>
  );
}

/* ------------------------------ Case Converter ------------------------------ */

export function CaseConverter() {
  const [text, setText] = useState("the quick brown fox jumps over the lazy dog");
  const [truncated, setTruncated] = useState(false);
  const rows = useMemo(() => convertCases(text), [text]);
  return (
    <div className="space-y-4">
      <Field label="Your text">
        <textarea
          className={textareaClass}
          rows={4}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setTruncated(v.length > MAX_TEXT_CHARS);
            setText(v.slice(0, MAX_TEXT_CHARS));
          }}
          placeholder="Type or paste text…"
          aria-label="Text to convert"
        />
      </Field>
      {truncated && (
        <ErrorBox message={`That paste was over ${MAX_TEXT_CHARS.toLocaleString()} characters, so it was trimmed to the limit — the conversions below cover the first part.`} />
      )}
      {text.trim() === "" && <p className={hintClass}>The box is empty — type something and eleven versions of it appear, each with its own copy button.</p>}
      {text.trim() !== "" && (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-3 rounded-lg border border-line bg-pane px-3 py-2.5">
              <span className="w-32 shrink-0 font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">
                {row.label}
              </span>
              <span className="min-w-0 flex-1 break-all font-mono text-sm text-zinc-100">{row.value || "—"}</span>
              <CopyButton text={row.value} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- YAML <-> JSON --------------------------------- */

export function YamlJsonConverter() {
  const [direction, setDirection] = useState<"yaml2json" | "json2yaml">("yaml2json");
  const [indent, setIndent] = useState(2);
  const [input, setInput] = useState("name: lousuper.dev\nfree: true\ntools:\n  - percentages\n  - units\n");
  const result = useMemo(
    () => (direction === "yaml2json" ? yamlToJson(input, indent) : jsonToYaml(input)),
    [direction, indent, input],
  );
  const swap = () => {
    if (result.ok) setInput(result.output);
    setDirection((d) => (d === "yaml2json" ? "json2yaml" : "yaml2json"));
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDirection("yaml2json")}
          className={
            direction === "yaml2json"
              ? "min-h-11 rounded-full bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void"
              : "min-h-11 rounded-full border border-line bg-pane2 px-4 py-2 font-display text-sm text-zinc-300 transition hover:bg-pane3"
          }
        >
          YAML → JSON
        </button>
        <button
          type="button"
          onClick={() => setDirection("json2yaml")}
          className={
            direction === "json2yaml"
              ? "min-h-11 rounded-full bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void"
              : "min-h-11 rounded-full border border-line bg-pane2 px-4 py-2 font-display text-sm text-zinc-300 transition hover:bg-pane3"
          }
        >
          JSON → YAML
        </button>
        <ActionButton onClick={swap}>⇄ Convert the output back</ActionButton>
        {direction === "yaml2json" && (
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            Indent
            <select
              className={selectClass + " w-24"}
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
              aria-label="JSON indent"
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
              <option value={0}>Minified</option>
            </select>
          </label>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label={direction === "yaml2json" ? "YAML in" : "JSON in"}>
          <textarea
            className={textareaClass}
            rows={14}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            aria-label="Input"
          />
        </Field>
        <div className="space-y-2">
          <Field label={direction === "yaml2json" ? "JSON out" : "YAML out"}>
            <OutputBox value={result.ok ? result.output : ""} rows={14} placeholder="Converted output appears here…" />
          </Field>
          <CopyButton text={result.ok ? result.output : ""} label="Copy output" />
        </div>
      </div>
      {!result.ok && <ErrorBox message={result.error} />}
    </div>
  );
}

/* -------------------------------- DNS Lookup -------------------------------- */

export function DnsLookup() {
  const [domain, setDomain] = useState("lousuper.dev");
  const [type, setType] = useState<(typeof DNS_TYPES)[number]>("A");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<DnsRow[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lookup = async () => {
    const cleaned = cleanDomain(domain);
    if (!cleaned.ok) {
      setError(cleaned.error);
      setRows(null);
      setNote(null);
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    setRows(null);
    try {
      const url = `https://dns.google/resolve?name=${encodeURIComponent(cleaned.domain)}&type=${type}`;
      const res = await fetch(url, { headers: { accept: "application/dns-json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: unknown = await res.json();
      const answer = parseDohResponse(json, type);
      if (answer.kind === "records") {
        setRows(answer.rows);
      } else if (answer.kind === "error") {
        setError(answer.message);
      } else {
        setNote(answer.message);
      }
    } catch {
      setError("Couldn't reach the DNS service — check your connection and try again. Nothing was sent anywhere except the public DNS query itself.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
        <Field label="Domain">
          <input
            className={inputClass + " font-mono"}
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void lookup();
            }}
            placeholder="example.com"
            spellCheck={false}
          />
        </Field>
        <Field label="Record type">
          <select className={selectClass} value={type} onChange={(e) => setType(e.target.value as (typeof DNS_TYPES)[number])} aria-label="Record type">
            {DNS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <ActionButton primary onClick={() => void lookup()}>
          {busy ? "Looking up…" : "Look up"}
        </ActionButton>
      </div>
      <ErrorBox message={error} />
      {note && <p className="rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-300">{note}</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">TTL</th>
                <th className="px-3 py-2 font-medium">Data</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-line/60 last:border-0">
                  <td className="px-3 py-2 font-mono text-zinc-300">{row.name}</td>
                  <td className="px-3 py-2 font-mono text-cyan-300">{row.type}</td>
                  <td className="px-3 py-2 font-mono text-zinc-300">{row.ttl}s</td>
                  <td className="break-all px-3 py-2 font-mono text-zinc-100">{row.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows === null && !note && !error && (
        <p className={hintClass}>Pick a record type and look it up — the answer comes straight from public DNS, the same records every mail server and browser reads.</p>
      )}
    </div>
  );
}

/* ----------------------------- Expense Splitter ----------------------------- */

const SPLITTER_KEY = "lousuper.dev:expense-splitter:v1";

interface SplitterState {
  people: string[];
  expenses: SplitExpense[];
}

function isValidStoredState(v: unknown): v is SplitterState {
  if (typeof v !== "object" || v === null) return false;
  const s = v as { people?: unknown; expenses?: unknown };
  if (!Array.isArray(s.people) || !s.people.every((p) => typeof p === "string")) return false;
  if (!Array.isArray(s.expenses)) return false;
  return s.expenses.every((e) => {
    if (typeof e !== "object" || e === null) return false;
    const x = e as Record<string, unknown>;
    return (
      typeof x.id === "string" &&
      typeof x.label === "string" &&
      typeof x.amountCents === "number" &&
      Number.isSafeInteger(x.amountCents) &&
      (x.amountCents as number) > 0 &&
      typeof x.paidBy === "string" &&
      Array.isArray(x.splitAmong) &&
      (x.splitAmong as unknown[]).every((n) => typeof n === "string")
    );
  });
}

const STARTER_STATE: SplitterState = {
  people: ["Alex", "Sam"],
  expenses: [
    { id: "sample-1", label: "Groceries (sample — delete me)", amountCents: 6000, paidBy: "Alex", splitAmong: ["Alex", "Sam"] },
  ],
};

/** Read the saved group from this browser only. Anything malformed —
    corrupted JSON, a shape from an older version — falls back to the
    starter state rather than crashing the page. */
function loadInitialState(): SplitterState {
  try {
    const raw = localStorage.getItem(SPLITTER_KEY);
    if (!raw) return STARTER_STATE;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidStoredState(parsed)) return STARTER_STATE;
    const cleaned = cleanPeople(parsed.people);
    if (cleaned.length < 2) return STARTER_STATE;
    const kept = parsed.expenses
      .map((e) => ({ ...e, splitAmong: e.splitAmong.filter((n) => cleaned.includes(n)) }))
      .filter((e) => cleaned.includes(e.paidBy) && e.splitAmong.length > 0);
    return { people: cleaned, expenses: kept };
  } catch {
    return STARTER_STATE;
  }
}

export function ExpenseSplitter() {
  const [initial] = useState<SplitterState>(loadInitialState);
  const [people, setPeople] = useState<string[]>(initial.people);
  const [expenses, setExpenses] = useState<SplitExpense[]>(initial.expenses);
  const [newName, setNewName] = useState("");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(initial.people[0]);
  const [among, setAmong] = useState<string[]>(initial.people);
  const [error, setError] = useState<string | null>(null);
  const [idCounter, setIdCounter] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(SPLITTER_KEY, JSON.stringify({ people, expenses }));
    } catch {
      // Storage full or blocked: the tool keeps working in this tab.
    }
  }, [people, expenses]);

  const balances = useMemo(() => computeBalances(people, expenses), [people, expenses]);
  const transfers = useMemo(() => settleUp(balances), [balances]);
  const totalCents = expenses.reduce((a, e) => a + e.amountCents, 0);

  const addPerson = () => {
    const name = newName.trim();
    if (name === "") return;
    if (people.some((p) => p.toLowerCase() === name.toLowerCase())) {
      setError(`${name} is already in the group — names have to be unique so the math can't confuse two people.`);
      return;
    }
    setError(null);
    setPeople((p) => [...p, name]);
    setAmong((a) => [...a, name]);
    setNewName("");
  };

  const removePerson = (name: string) => {
    const referenced = expenses.some((e) => e.paidBy === name || e.splitAmong.includes(name));
    if (referenced) {
      setError(`Can't remove ${name} yet — they're on an expense below. Delete those expenses first, then remove the name.`);
      return;
    }
    if (people.length <= 2) {
      setError("A group needs at least two people to split anything.");
      return;
    }
    setError(null);
    const next = people.filter((p) => p !== name);
    setPeople(next);
    setAmong((a) => a.filter((n) => n !== name));
    if (paidBy === name) setPaidBy(next[0]);
  };

  const addExpense = () => {
    const parsed = parseMoney(amount);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (!people.includes(paidBy)) {
      setError("Pick who paid from the group's names.");
      return;
    }
    if (among.length === 0) {
      setError("Tick at least one person to split this expense among.");
      return;
    }
    setError(null);
    const id = `e${Date.now().toString(36)}-${idCounter}`;
    setIdCounter((c) => c + 1);
    setExpenses((list) => [
      ...list,
      { id, label: label.trim() || "Expense", amountCents: parsed.cents, paidBy, splitAmong: [...among] },
    ]);
    setLabel("");
    setAmount("");
  };

  const summaryText = [
    ...balances.map(
      (b) =>
        `${b.name}: paid ${formatMoney(b.paidCents)}, share ${formatMoney(b.shareCents)}, ${
          b.balanceCents > 0 ? `gets back ${formatMoney(b.balanceCents)}` : b.balanceCents < 0 ? `owes ${formatMoney(-b.balanceCents)}` : "even"
        }`,
    ),
    ...(transfers.length > 0 ? ["", "Settle up:", ...transfers.map((t) => `${t.from} pays ${t.to} ${formatMoney(t.cents)}`)] : []),
  ].join("\n");

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">The group</h3>
        <div className="flex flex-wrap gap-2">
          {people.map((name) => (
            <span key={name} className="inline-flex items-center gap-2 rounded-full border border-line bg-pane px-3 py-1.5 text-sm text-zinc-100">
              {name}
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => removePerson(name)}
                className="text-zinc-500 transition hover:text-red-300"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className={inputClass}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addPerson();
            }}
            placeholder="Add a name…"
            aria-label="New person's name"
          />
          <ActionButton onClick={addPerson}>Add</ActionButton>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">Add an expense</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="What for">
            <input className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Dinner, gas, tickets…" />
          </Field>
          <Field label="Amount">
            <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="42.50" />
          </Field>
          <Field label="Paid by">
            <select className={selectClass} value={paidBy} onChange={(e) => setPaidBy(e.target.value)} aria-label="Who paid">
              {people.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div>
          <span className="mb-1.5 block font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Split among</span>
          <div className="flex flex-wrap gap-2">
            {people.map((name) => {
              const on = among.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setAmong((a) => (on ? a.filter((n) => n !== name) : [...a, name]))}
                  className={
                    on
                      ? "min-h-11 rounded-full bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void"
                      : "min-h-11 rounded-full border border-line bg-pane2 px-4 py-2 font-display text-sm text-zinc-300 transition hover:bg-pane3"
                  }
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
        <ActionButton primary onClick={addExpense}>
          Add expense
        </ActionButton>
        <ErrorBox message={error} />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">Expenses {expenses.length > 0 && <span className="text-zinc-500">— {formatMoney(totalCents)} total</span>}</h3>
        {expenses.length === 0 && (
          <p className={hintClass}>Nothing here yet. Add the first expense above — a dinner, a tank of gas, the Airbnb — and the settling math appears below.</p>
        )}
        <ul className="space-y-2">
          {expenses.map((e) => (
            <li key={e.id} className="flex items-center gap-3 rounded-lg border border-line bg-pane px-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate text-zinc-100">{e.label}</span>
              <span className="font-mono text-zinc-300">{formatMoney(e.amountCents)}</span>
              <span className="hidden text-zinc-500 sm:inline">
                {e.paidBy} paid · split {e.splitAmong.length === people.length ? "by everyone" : `among ${e.splitAmong.join(", ")}`}
              </span>
              <button
                type="button"
                aria-label={`Delete ${e.label}`}
                onClick={() => setExpenses((list) => list.filter((x) => x.id !== e.id))}
                className="text-zinc-500 transition hover:text-red-300"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </section>

      {expenses.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-200">Who owes whom</h3>
          <StatGrid
            stats={balances.map((b) => ({
              label: b.name,
              value:
                b.balanceCents > 0
                  ? `gets back ${formatMoney(b.balanceCents)}`
                  : b.balanceCents < 0
                    ? `owes ${formatMoney(-b.balanceCents)}`
                    : "all even",
            }))}
          />
          {transfers.length > 0 ? (
            <ul className="space-y-1.5">
              {transfers.map((t, i) => (
                <li key={i} className="rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-100">
                  <strong className="font-semibold">{t.from}</strong> pays <strong className="font-semibold">{t.to}</strong>{" "}
                  <span className="font-mono text-cyan-300">{formatMoney(t.cents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={hintClass}>Everyone is already even — nobody owes anybody anything.</p>
          )}
          <CopyButton text={summaryText} label="Copy the summary" />
        </section>
      )}
    </div>
  );
}
