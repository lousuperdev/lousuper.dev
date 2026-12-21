"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, DownloadButton, ErrorBox, Field, StatGrid, inputClass, labelClass, textareaClass } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";
import {
  SAMPLE_TRADE_CSV,
  SPOT_ASSETS,
  btcToSats,
  computeGains,
  fetchDailyCloses,
  fetchSpotPriceUsd,
  fmtUnits,
  fmtUsd,
  formatSats,
  gainsToCsv,
  parseTradeCsv,
  runDca,
  satsToBtc,
  satsToUsd,
  spotAsset,
  usdToSats,
  validateAddress,
  valueHoldings,
  type AddressVerdict,
  type DcaResult,
  type GainsReport,
  type Holding,
} from "@/lib/tools/crypto";

/** The shelf's standing promise, shown on the tools that need it most. */
export function SeedRuleNote() {
  return (
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
      This tool will never ask for a seed phrase or a private key — nothing on this site will. A website that asks for
      your seed is a scam, full stop. These tools read public data and do math; your keys stay wherever you keep them.
    </div>
  );
}

const EMPTY_HOLDINGS: Holding[] = [];

// ----------------------------------------------------------------------
// PAPER TRAIL — Tax-Lot Helper
// ----------------------------------------------------------------------

export function TaxLotHelper() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [reports, setReports] = useState<{ fifo: GainsReport; lifo: GainsReport } | null>(null);
  const [method, setMethod] = useState<"FIFO" | "LIFO">("FIFO");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function loadFile(file: File) {
    setFileName(file.name);
    file.text().then((t) => {
      setText(t);
      analyze(t);
    });
  }

  function analyze(csv: string) {
    const parsed = parseTradeCsv(csv);
    setErrors(parsed.errors);
    if (parsed.trades.length === 0) {
      setReports(null);
      return;
    }
    setReports({ fifo: computeGains(parsed.trades, "FIFO"), lifo: computeGains(parsed.trades, "LIFO") });
  }

  const active = reports ? (method === "FIFO" ? reports.fifo : reports.lifo) : null;

  return (
    <div className="space-y-4">
      <SeedRuleNote />
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) loadFile(f);
        }}
        className={`rounded-lg border border-dashed p-4 text-center text-sm ${dragOver ? "border-cyan-400 bg-cyan-400/10 text-cyan-200" : "border-line bg-field text-zinc-400"}`}
      >
        Drop your exchange trade-history CSV here, or{" "}
        <button type="button" className="text-cyan-300 underline" onClick={() => fileRef.current?.click()}>
          pick the file
        </button>
        . It is parsed in this tab and never uploaded anywhere.
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
          }}
        />
      </div>
      <Field label={fileName ? `CSV contents — ${fileName}` : "…or paste the CSV"}>
        <textarea
          className={textareaClass}
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Date,Asset,Side,Amount,Price,Fee\n2023-01-15,BTC,buy,0.5,21000,25"}
          spellCheck={false}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={() => analyze(text)}>
          Compute gains
        </ActionButton>
        <ActionButton
          onClick={() => {
            setText(SAMPLE_TRADE_CSV);
            setFileName("");
            analyze(SAMPLE_TRADE_CSV);
          }}
        >
          Load the fake sample trades
        </ActionButton>
      </div>
      {errors.length > 0 && (
        <div className="space-y-1">
          {errors.slice(0, 6).map((e, i) => (
            <ErrorBox key={i} message={e} />
          ))}
        </div>
      )}
      {reports && active && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={labelClass + " mb-0"}>Detail view</span>
            {(["FIFO", "LIFO"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${method === m ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-200"}`}
              >
                {m} — total gain {fmtUsd(m === "FIFO" ? reports.fifo.totalGain : reports.lifo.totalGain)}
              </button>
            ))}
            <DownloadButton text={gainsToCsv(active)} filename={`tax-lots-${method.toLowerCase()}.csv`} mime="text/csv" label={`Download ${method} CSV`} />
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2">Bought</th>
                  <th className="px-3 py-2">Sold</th>
                  <th className="px-3 py-2">Realized gain</th>
                  <th className="px-3 py-2">Still holding</th>
                  <th className="px-3 py-2">Remaining basis</th>
                </tr>
              </thead>
              <tbody>
                {active.summary.map((s) => (
                  <tr key={s.asset} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-2 font-mono text-zinc-100">{s.asset}</td>
                    <td className="px-3 py-2 font-mono">{fmtUnits(s.bought)}</td>
                    <td className="px-3 py-2 font-mono">{fmtUnits(s.sold)}</td>
                    <td className={`px-3 py-2 font-mono ${s.realizedGain >= 0 ? "text-emerald-300" : "text-red-300"}`}>{fmtUsd(s.realizedGain)}</td>
                    <td className="px-3 py-2 font-mono">{fmtUnits(s.remainingAmount)}</td>
                    <td className="px-3 py-2 font-mono">{fmtUsd(s.remainingBasis)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
                  <th className="px-3 py-2">Sale date</th>
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Proceeds</th>
                  <th className="px-3 py-2">Cost basis</th>
                  <th className="px-3 py-2">Gain</th>
                  <th className="px-3 py-2">Note</th>
                </tr>
              </thead>
              <tbody>
                {active.sales.map((s, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-2 font-mono">{s.date}</td>
                    <td className="px-3 py-2 font-mono">{s.asset}</td>
                    <td className="px-3 py-2 font-mono">{fmtUnits(s.amount)}</td>
                    <td className="px-3 py-2 font-mono">{fmtUsd(s.proceeds)}</td>
                    <td className="px-3 py-2 font-mono">{fmtUsd(s.costBasis)}</td>
                    <td className={`px-3 py-2 font-mono ${s.gain >= 0 ? "text-emerald-300" : "text-red-300"}`}>{fmtUsd(s.gain)}</td>
                    <td className="px-3 py-2 text-zinc-400">{s.uncovered > 0 ? `${fmtUnits(s.uncovered)} sold beyond recorded buys — basis unknown` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">
            Estimates for your own records, computed from the file you provided — not tax advice. Exchanges, staking rewards, gifts, and
            transfers between your own wallets all have their own rules; a tax professional earns their fee here.
          </p>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// SLOW DRIP — DCA Backtester
// ----------------------------------------------------------------------

function isoYearsAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

export function DcaBacktester() {
  const [symbol, setSymbol] = useState("BTC");
  const [amount, setAmount] = useState("50");
  const [frequency, setFrequency] = useState<"weekly" | "monthly">("weekly");
  const [start, setStart] = useState(isoYearsAgo(3));
  const [end, setEnd] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DcaResult | null>(null);

  async function run() {
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError("Enter an amount above zero.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const series = await fetchDailyCloses(spotAsset(symbol).product, start, end);
      if (series.length === 0) throw new Error("Coinbase returned no price history for that range.");
      const r = runDca(series, { amount: amt, frequency, start, end });
      if (r.purchases.length === 0) throw new Error("No purchase dates landed inside the available price history.");
      setResult(r);
    } catch (e) {
      setError(
        `Couldn't load price history from Coinbase's public API (${e instanceof Error ? e.message : "network error"}). The backtester needs that history and won't invent it — check your connection and try again.`
      );
    } finally {
      setLoading(false);
    }
  }

  const chart = useMemo(() => {
    if (!result || result.curve.length < 2) return null;
    const W = 640;
    const H = 200;
    const max = Math.max(...result.curve.map((p) => Math.max(p.invested, p.value))) * 1.05;
    const xs = (i: number) => (i / (result.curve.length - 1)) * W;
    const ys = (v: number) => H - (v / max) * H;
    const line = (key: "invested" | "value") => result.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xs(i).toFixed(1)},${ys(p[key]).toFixed(1)}`).join(" ");
    return { invested: line("invested"), value: line("value"), W, H };
  }, [result]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Field label="Asset">
          <select className={inputClass} value={symbol} onChange={(e) => setSymbol(e.target.value)}>
            {SPOT_ASSETS.slice(0, 2).map((a) => (
              <option key={a.symbol} value={a.symbol}>
                {a.symbol} — {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Each buy (USD)">
          <input className={inputClass} type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Frequency">
          <select className={inputClass} value={frequency} onChange={(e) => setFrequency(e.target.value as "weekly" | "monthly")}>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </Field>
        <Field label="Start">
          <input className={inputClass} type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="End">
          <input className={inputClass} type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      <ActionButton primary onClick={run}>
        {loading ? "Loading price history…" : "Run the backtest"}
      </ActionButton>
      <ErrorBox message={error} />
      <p className="text-xs text-zinc-500">
        History comes from Coinbase Exchange&apos;s public market data, fetched by your browser at run time. Past prices describe the
        past — this is a calculator, not a forecast, and not financial advice.
      </p>
      {result && (
        <div className="space-y-4">
          <StatGrid
            stats={[
              { label: "Buys made", value: String(result.purchases.length) },
              { label: "Total invested", value: fmtUsd(result.totalInvested) },
              { label: `Units accumulated`, value: `${fmtUnits(result.totalUnits, 6)} ${symbol}` },
              { label: "Value at end", value: fmtUsd(result.endValue) },
              { label: "DCA gain", value: `${fmtUsd(result.gain)} (${result.gainPct.toFixed(1)}%)` },
              { label: "Same money, lump sum", value: `${fmtUsd(result.lumpSum.endValue)} (${fmtUsd(result.lumpSum.gain)})` },
            ]}
          />
          {chart && (
            <div className="rounded-lg border border-line bg-pane p-3">
              <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="w-full" role="img" aria-label="Invested versus portfolio value over time">
                <path d={chart.invested} fill="none" stroke="#a1a1aa" strokeWidth="2" />
                <path d={chart.value} fill="none" stroke="#f7931a" strokeWidth="2" />
              </svg>
              <p className="mt-2 text-xs text-zinc-400">
                <span className="text-zinc-300">—</span> money put in · <span className="text-[#f7931a]">—</span> what it was worth
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// POCKET WATCH — Portfolio Tracker (local-only)
// ----------------------------------------------------------------------

interface PriceState {
  price: number;
  source: "live" | "manual";
}

export function PortfolioTracker() {
  const [holdings, setHoldings] = useStoredState<Holding[]>("lousuper:crypto-portfolio-v1", EMPTY_HOLDINGS);
  const [prices, setPrices] = useState<Record<string, PriceState>>({});
  const [status, setStatus] = useState("");
  const [symbol, setSymbol] = useState("BTC");
  const [amount, setAmount] = useState("");
  const [basis, setBasis] = useState("");

  const valued = useMemo(
    () => valueHoldings(holdings, new Map(Object.entries(prices).map(([k, v]) => [k, v]))),
    [holdings, prices]
  );
  const totals = useMemo(() => {
    let value = 0;
    let cost = 0;
    let complete = holdings.length > 0;
    for (const v of valued) {
      if (v.value === null) complete = false;
      else value += v.value;
      if (v.holding.costBasis !== undefined) cost += v.holding.amount * v.holding.costBasis;
    }
    return { value, cost, complete };
  }, [valued, holdings.length]);

  async function refreshPrices() {
    const symbols = [...new Set(holdings.map((h) => h.symbol.toUpperCase()))];
    if (symbols.length === 0) return;
    setStatus("Fetching prices from Coinbase…");
    const next: Record<string, PriceState> = { ...prices };
    let ok = 0;
    for (const sym of symbols) {
      try {
        next[sym] = { price: await fetchSpotPriceUsd(sym), source: "live" };
        ok++;
      } catch {
        if (!next[sym]) setStatus(`No live price for ${sym} — type one in by hand below.`);
      }
    }
    setPrices(next);
    if (ok > 0) setStatus(`Live prices in for ${ok} of ${symbols.length} assets, straight from Coinbase's public API.`);
  }

  function addHolding() {
    const amt = Number(amount);
    if (!symbol.trim() || !Number.isFinite(amt) || amt <= 0) return;
    const b = basis.trim() === "" ? undefined : Number(basis);
    setHoldings([
      ...holdings,
      { id: `${Date.now()}-${holdings.length}`, symbol: symbol.trim().toUpperCase(), amount: amt, costBasis: b !== undefined && Number.isFinite(b) ? b : undefined },
    ]);
    setAmount("");
    setBasis("");
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-sm text-cyan-100">
        No account. No server. Your holdings live in this browser — a list we can&apos;t leak because we never have it.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Field label="Asset symbol">
          <input className={inputClass} value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="BTC" />
        </Field>
        <Field label="Amount you hold">
          <input className={inputClass} type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.25" />
        </Field>
        <Field label="Cost per unit (USD, optional)">
          <input className={inputClass} type="number" min="0" step="any" value={basis} onChange={(e) => setBasis(e.target.value)} placeholder="21000" />
        </Field>
        <div className="flex items-end">
          <ActionButton onClick={addHolding}>Add holding</ActionButton>
        </div>
      </div>
      {holdings.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <ActionButton primary onClick={refreshPrices}>
              Refresh live prices
            </ActionButton>
            {status && <span className="text-xs text-zinc-400">{status}</span>}
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Price (USD)</th>
                  <th className="px-3 py-2">Value</th>
                  <th className="px-3 py-2">Gain</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {valued.map(({ holding, price, priceSource, value, gain }) => (
                  <tr key={holding.id} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-2 font-mono text-zinc-100">{holding.symbol}</td>
                    <td className="px-3 py-2 font-mono">{fmtUnits(holding.amount)}</td>
                    <td className="px-3 py-2">
                      <input
                        className={inputClass + " w-32"}
                        type="number"
                        min="0"
                        step="any"
                        value={price ?? ""}
                        placeholder="manual"
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v > 0) setPrices({ ...prices, [holding.symbol]: { price: v, source: "manual" } });
                        }}
                      />
                      <span className="ml-2 text-[11px] uppercase tracking-widest text-zinc-500">{priceSource === "live" ? "live" : priceSource === "manual" ? "manual" : "no price"}</span>
                    </td>
                    <td className="px-3 py-2 font-mono">{value !== null ? fmtUsd(value) : "—"}</td>
                    <td className={`px-3 py-2 font-mono ${gain === null ? "" : gain >= 0 ? "text-emerald-300" : "text-red-300"}`}>{gain !== null ? fmtUsd(gain) : "—"}</td>
                    <td className="px-3 py-2">
                      <button type="button" className="text-xs text-zinc-400 underline" onClick={() => setHoldings(holdings.filter((h) => h.id !== holding.id))}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <StatGrid
            stats={[
              { label: "Total value", value: totals.complete ? fmtUsd(totals.value) : "—" },
              { label: "Total cost basis (where given)", value: fmtUsd(totals.cost) },
              { label: "Holdings", value: String(holdings.length) },
            ]}
          />
        </>
      )}
      <p className="text-xs text-zinc-500">
        Prices, when live, come from Coinbase&apos;s public API — your browser asks, and the answer names a price, never your
        holdings. If a price can&apos;t be fetched, type one in; the math is the same either way.
      </p>
    </div>
  );
}

// ----------------------------------------------------------------------
// SPELL CHECK — Address Validator
// ----------------------------------------------------------------------

const SAMPLE_ADDRESSES: { label: string; value: string }[] = [
  { label: "Satoshi's genesis address (valid)", value: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa" },
  { label: "SegWit example from BIP-173 (valid)", value: "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4" },
  { label: "Ethereum example from EIP-55 (valid)", value: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed" },
  { label: "Genesis address, one character harmed (invalid)", value: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb" },
];

export function AddressValidator() {
  const [input, setInput] = useState("");
  const [verdict, setVerdict] = useState<AddressVerdict | null>(null);
  const [checking, setChecking] = useState(false);

  async function check(value: string) {
    setChecking(true);
    setVerdict(null);
    try {
      setVerdict(await validateAddress(value));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-4">
      <SeedRuleNote />
      <Field label="Public address to check">
        <input
          className={inputClass + " font-mono"}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="1…, 3…, bc1…, tb1…, or 0x…"
          spellCheck={false}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={() => check(input)}>
          {checking ? "Checking…" : "Validate the checksum"}
        </ActionButton>
        {SAMPLE_ADDRESSES.map((s) => (
          <ActionButton
            key={s.label}
            onClick={() => {
              setInput(s.value);
              void check(s.value);
            }}
          >
            {s.label}
          </ActionButton>
        ))}
      </div>
      {verdict && (
        <div
          role="status"
          className={`rounded-lg border px-3 py-2 text-sm ${verdict.valid ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-red-500/40 bg-red-500/10 text-red-300"}`}
        >
          {verdict.valid ? (
            verdict.checksummed === false ? (
              <>
                <strong>Valid shape — but no typo protection.</strong> {verdict.kind}. Because it is typed all in one
                case, there is no checksum embedded in it, so a typo would still look exactly like this. For real
                typo protection, copy the mixed-case (checksummed) version from your wallet.
              </>
            ) : (
              <>
                <strong>Valid.</strong> {verdict.kind}. The checksum verifies — this address is spelled exactly as its owner&apos;s
                wallet wrote it.
              </>
            )
          ) : (
            <>
              <strong>Do not send to this.</strong> {verdict.error}
            </>
          )}
        </div>
      )}
      <p className="text-sm text-zinc-400">
        Check the address <em>before</em> you send — a typo in the middle breaks the checksum and this tool catches it. But know
        the limit: a checksum proves the address is well-formed, not that it&apos;s <em>yours</em>. Clipboard malware swaps in a
        different, perfectly valid address — so also compare the first and last characters against where you copied it from.
      </p>
    </div>
  );
}

// ----------------------------------------------------------------------
// SMALL CHANGE — Sats Converter
// ----------------------------------------------------------------------

export function SatsConverter() {
  const [price, setPrice] = useState("");
  const [priceNote, setPriceNote] = useState("Fetching the live BTC price from Coinbase…");
  const [btc, setBtc] = useState("0.005");
  const [sats, setSats] = useState("500000");
  const [usd, setUsd] = useState("");
  const lastEdit = useRef<"btc" | "sats" | "usd">("sats");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await fetchSpotPriceUsd("BTC");
        if (cancelled) return;
        setPrice(String(p));
        setPriceNote("Live BTC price from Coinbase's public API — edit it to run the math at any price you like.");
        setUsd(satsToUsd(500000, p).toFixed(2));
      } catch {
        if (!cancelled) setPriceNote("The live price didn't answer. Type any BTC price in by hand — the converter doesn't care where the number came from.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const priceNum = Number(price);

  function recompute(source: "btc" | "sats" | "usd", value: string) {
    lastEdit.current = source;
    if (source === "btc") setBtc(value);
    if (source === "sats") setSats(value);
    if (source === "usd") setUsd(value);
    const v = Number(value);
    if (!Number.isFinite(v)) return;
    if (source === "btc") {
      setSats(String(Math.round(btcToSats(v))));
      if (priceNum > 0) setUsd((v * priceNum).toFixed(2));
    } else if (source === "sats") {
      setBtc(String(satsToBtc(v)));
      if (priceNum > 0) setUsd(satsToUsd(v, priceNum).toFixed(2));
    } else if (priceNum > 0) {
      const s = usdToSats(v, priceNum);
      setSats(String(Math.round(s)));
      setBtc(String(satsToBtc(s)));
    }
  }

  return (
    <div className="space-y-4">
      <Field label="BTC price in USD (editable)">
        <input
          className={inputClass}
          type="number"
          min="0"
          step="any"
          value={price}
          onChange={(e) => {
            setPrice(e.target.value);
            const p = Number(e.target.value);
            if (p > 0 && lastEdit.current !== "usd") {
              const s = Number(sats);
              if (Number.isFinite(s)) setUsd(satsToUsd(s, p).toFixed(2));
            }
          }}
        />
      </Field>
      <p className="text-xs text-zinc-500">{priceNote}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Bitcoin (BTC)">
          <input className={inputClass + " font-mono"} type="number" min="0" step="any" value={btc} onChange={(e) => recompute("btc", e.target.value)} />
        </Field>
        <Field label="Satoshis (sats)">
          <input className={inputClass + " font-mono"} type="number" min="0" step="1" value={sats} onChange={(e) => recompute("sats", e.target.value)} />
        </Field>
        <Field label="US dollars">
          <input className={inputClass + " font-mono"} type="number" min="0" step="any" value={usd} onChange={(e) => recompute("usd", e.target.value)} />
        </Field>
      </div>
      <div className="rounded-lg border border-line bg-pane p-4 text-sm leading-relaxed text-zinc-300">
        <p>
          <strong className="text-zinc-100">A satoshi is to Bitcoin what a cent is to a dollar</strong> — the smallest unit there
          is, named for Bitcoin&apos;s pseudonymous creator. One bitcoin is exactly 100,000,000 sats. Nobody needs to buy a whole
          coin, and almost nobody does: at recent prices a dollar buys {priceNum > 0 ? `about ${formatSats(usdToSats(1, priceNum))} sats` : "thousands of sats"}.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>1 BTC = 100,000,000 sats</li>
          <li>1 mBTC (a millibitcoin) = 100,000 sats</li>
          <li>1 “bit” (a microbitcoin) = 100 sats</li>
          <li>On the Lightning network, amounts go one step smaller: 1 sat = 1,000 millisats</li>
        </ul>
        <p className="mt-2">
          Thinking in sats cures the strangest bias in crypto: a coin priced at $60,000 isn&apos;t “expensive” and a token priced
          at a fraction of a cent isn&apos;t “cheap” — supply decides that, not the sticker. (The first guide in this workshop, COIN
          SENSE, walks through why.)
        </p>
      </div>
    </div>
  );
}
