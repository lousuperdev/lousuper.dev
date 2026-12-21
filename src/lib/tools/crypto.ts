// Crypto workshop logic — PAPER TRAIL (tax-lot helper), SLOW DRIP (DCA
// backtester), POCKET WATCH (local portfolio), SPELL CHECK (address
// validator), SMALL CHANGE (sats converter). Pure functions live here so
// the math is testable; the components are thin shells.
//
// THE HOUSE RULES FOR THIS SHELF, enforced in code, not just copy:
// - Nothing here ever asks for, accepts, or generates a seed phrase or a
//   private key. There is no field for one and no code path that wants one.
// - No transaction signing, no custody. Calculators show math, labeled as
//   math — never predictions, never financial advice.
//
// Price data: the Coinbase Exchange public API (api.exchange.coinbase.com),
// fetched directly by the visitor's browser. It needs no API key and sends
// `Access-Control-Allow-Origin: *`, so the browser can read it. Provenance
// is stated on every tool that uses it.

import { parseCsv } from "./json";

// ----------------------------------------------------------------------
// Shared helpers
// ----------------------------------------------------------------------

const num = (v: number, fallback = 0): number => (Number.isFinite(v) ? v : fallback);

export function fmtUsd(v: number, digits = 2): string {
  return v.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtUnits(v: number, digits = 8): string {
  return v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

/** Parse a spreadsheet-ish number: strips $, commas, spaces. "" -> NaN. */
export function parseLooseNumber(raw: string | undefined): number {
  if (raw === undefined) return NaN;
  const cleaned = raw.replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

// ----------------------------------------------------------------------
// Price data — Coinbase Exchange public API (browser-direct, CORS-open)
// ----------------------------------------------------------------------

export const COINBASE_API = "https://api.exchange.coinbase.com";

export interface SpotAsset {
  symbol: string;
  /** Coinbase Exchange product id, e.g. "BTC-USD". */
  product: string;
  name: string;
}

export const SPOT_ASSETS: SpotAsset[] = [
  { symbol: "BTC", product: "BTC-USD", name: "Bitcoin" },
  { symbol: "ETH", product: "ETH-USD", name: "Ethereum" },
  { symbol: "SOL", product: "SOL-USD", name: "Solana" },
  { symbol: "DOGE", product: "DOGE-USD", name: "Dogecoin" },
  { symbol: "LTC", product: "LTC-USD", name: "Litecoin" },
  { symbol: "XRP", product: "XRP-USD", name: "XRP" },
  { symbol: "ADA", product: "ADA-USD", name: "Cardano" },
];

export function spotAsset(symbol: string): SpotAsset {
  const sym = symbol.trim().toUpperCase();
  return SPOT_ASSETS.find((a) => a.symbol === sym) ?? { symbol: sym, product: `${sym}-USD`, name: sym };
}

/** Current USD price for a symbol, straight from Coinbase. Throws on any failure. */
export async function fetchSpotPriceUsd(symbol: string, fetchFn: typeof fetch = fetch): Promise<number> {
  const { product } = spotAsset(symbol);
  const res = await fetchFn(`${COINBASE_API}/products/${product}/ticker`);
  if (!res.ok) throw new Error(`Price lookup failed for ${product} (HTTP ${res.status})`);
  const data = (await res.json()) as { price?: string };
  const price = Number(data.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error(`No usable price for ${product}`);
  return price;
}

export interface PricePoint {
  /** UTC calendar day, yyyy-mm-dd. */
  date: string;
  close: number;
}

const DAY_MS = 86_400_000;

function toIsoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Daily closes for a product between two dates, from Coinbase candles.
 * Coinbase returns at most 300 daily candles per request, so the range is
 * paged in chunks. Rows arrive newest-first as
 * [time, low, high, open, close, volume]; we keep the close.
 */
export async function fetchDailyCloses(
  product: string,
  startIso: string,
  endIso: string,
  fetchFn: typeof fetch = fetch
): Promise<PricePoint[]> {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    throw new Error("Pick a start date on or before the end date.");
  }
  const byDay = new Map<string, number>();
  const CHUNK_MS = 290 * DAY_MS; // safely under the 300-candle cap
  for (let chunkStart = start; chunkStart <= end; chunkStart += CHUNK_MS) {
    const chunkEnd = Math.min(chunkStart + CHUNK_MS, end);
    const url =
      `${COINBASE_API}/products/${product}/candles?granularity=86400` +
      `&start=${new Date(chunkStart).toISOString()}&end=${new Date(chunkEnd).toISOString()}`;
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`History lookup failed for ${product} (HTTP ${res.status})`);
    const rows = (await res.json()) as number[][];
    for (const row of rows) {
      const [time, , , , close] = row;
      if (Number.isFinite(time) && Number.isFinite(close) && close > 0) {
        byDay.set(toIsoDay(new Date(time * 1000)), close);
      }
    }
  }
  return [...byDay.entries()]
    .map(([date, close]) => ({ date, close }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

// ----------------------------------------------------------------------
// PAPER TRAIL — tax-lot helper
// ----------------------------------------------------------------------

export interface Trade {
  date: string;
  asset: string;
  side: "buy" | "sell";
  /** Units of the asset (always positive; direction lives in `side`). */
  amount: number;
  /** USD price per unit. */
  price: number;
  /** USD fee for this trade. */
  fee: number;
}

export interface ParsedTrades {
  trades: Trade[];
  errors: string[];
}

const normHeader = (h: string): string => h.toLowerCase().replace(/[^a-z0-9]/g, "");

function findColumn(headers: string[], candidates: string[]): number {
  const normalized = headers.map(normHeader);
  for (const c of candidates) {
    const idx = normalized.indexOf(normHeader(c));
    if (idx >= 0) return idx;
  }
  return -1;
}

/** Split a market/pair cell ("BTC-USD", "ETH/USD", "btc") into its base asset. */
export function baseAsset(raw: string): string {
  const s = raw.trim().toUpperCase();
  const split = s.split(/[-/]/)[0];
  return split || s;
}

/**
 * Tolerant trade-history parser. Recognizes the column names the common
 * exchange exports use (Coinbase, Kraken, Binance, generic spreadsheets)
 * and maps them onto one Trade shape. Rows it cannot read are reported in
 * `errors`, never silently dropped.
 */
export function parseTradeCsv(text: string): ParsedTrades {
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ""));
  const errors: string[] = [];
  if (rows.length < 2) return { trades: [], errors: ["The file has a header row but no trades under it."] };

  const headers = rows[0];
  const dateCol = findColumn(headers, ["date", "time", "timestamp", "datetime", "trade date", "created at"]);
  const assetCol = findColumn(headers, ["asset", "symbol", "currency", "pair", "market", "coin"]);
  const sideCol = findColumn(headers, ["side", "type", "action", "transaction type"]);
  const amountCol = findColumn(headers, ["amount", "quantity", "qty", "volume", "base amount", "amount (base)"]);
  const priceCol = findColumn(headers, ["price", "unit price", "price (usd)", "price usd", "rate", "usd price"]);
  const totalCol = findColumn(headers, ["total", "subtotal", "total (usd)", "total usd", "value"]);
  const feeCol = findColumn(headers, ["fee", "fees", "fee amount", "commission", "fee (usd)"]);

  if (dateCol < 0 || assetCol < 0 || amountCol < 0 || (priceCol < 0 && totalCol < 0)) {
    return {
      trades: [],
      errors: [
        "Couldn't recognize this file's columns. The mapper needs a date, an asset (or pair), an amount, and a price (or a total) column — check the header row and try again.",
      ],
    };
  }

  const trades: Trade[] = [];
  rows.slice(1).forEach((row, i) => {
    const line = i + 2; // 1-based, counting the header
    const dateRaw = (row[dateCol] ?? "").trim();
    const when = Date.parse(dateRaw.replace(" ", "T").length === 10 ? `${dateRaw}T00:00:00Z` : dateRaw);
    const asset = baseAsset(row[assetCol] ?? "");
    const signedAmount = parseLooseNumber(row[amountCol]);
    const fee = feeCol >= 0 ? num(parseLooseNumber(row[feeCol])) : 0;
    let price = priceCol >= 0 ? parseLooseNumber(row[priceCol]) : NaN;
    if (!Number.isFinite(price) && totalCol >= 0 && Number.isFinite(signedAmount) && signedAmount !== 0) {
      price = Math.abs(parseLooseNumber(row[totalCol]) / signedAmount);
    }
    let side: "buy" | "sell" | null = null;
    let sideContradiction = false;
    if (sideCol >= 0) {
      const s = (row[sideCol] ?? "").trim().toLowerCase();
      if (/(buy|bought|purchase|deposit)/.test(s)) side = "buy";
      else if (/(sell|sold|sale|withdraw)/.test(s)) side = "sell";
      else if (s) {
        // The file HAS a side column and this row names something we don't
        // recognize ("hold", "transfer", …). Guessing buy from the amount's
        // sign would silently invent a trade — refuse the row instead.
        errors.push(`Line ${line}: unrecognized side "${row[sideCol]}" — row skipped. Use buy or sell.`);
        return;
      }
      // A negative amount on a "buy" row contradicts itself; absolutizing
      // it silently would fabricate the trade's direction.
      if (side === "buy" && Number.isFinite(signedAmount) && signedAmount < 0) sideContradiction = true;
    }
    if (!side && Number.isFinite(signedAmount)) side = signedAmount < 0 ? "sell" : "buy";

    if (!Number.isFinite(when)) errors.push(`Line ${line}: couldn't read the date "${dateRaw}" — row skipped.`);
    else if (!asset) errors.push(`Line ${line}: no asset — row skipped.`);
    else if (!Number.isFinite(signedAmount) || signedAmount === 0) errors.push(`Line ${line}: no usable amount — row skipped.`);
    else if (!Number.isFinite(price) || price < 0) errors.push(`Line ${line}: no usable price — row skipped.`);
    else if (!side) errors.push(`Line ${line}: couldn't tell buy from sell — row skipped.`);
    else if (sideContradiction) errors.push(`Line ${line}: negative amount on a buy row — row skipped. Give buys a positive amount (or mark the row a sell).`);
    else {
      trades.push({
        date: toIsoDay(new Date(when)),
        asset,
        side,
        amount: Math.abs(signedAmount),
        price,
        fee: Math.abs(fee),
      });
    }
  });

  trades.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { trades, errors };
}

export interface Lot {
  date: string;
  asset: string;
  remaining: number;
  /** USD cost per unit, buy fee folded in. */
  unitCost: number;
}

export interface SaleDetail {
  date: string;
  asset: string;
  amount: number;
  proceeds: number;
  costBasis: number;
  gain: number;
  /** Units sold beyond recorded holdings (basis unknown, counted as 0). */
  uncovered: number;
}

export interface AssetSummary {
  asset: string;
  bought: number;
  sold: number;
  realizedGain: number;
  remainingAmount: number;
  remainingBasis: number;
}

export interface GainsReport {
  method: "FIFO" | "LIFO";
  sales: SaleDetail[];
  summary: AssetSummary[];
  totalGain: number;
}

/**
 * Realized-gain engine. Buys open lots at (amount × price + fee); sells
 * close lots oldest-first (FIFO) or newest-first (LIFO), with the sale fee
 * taken out of proceeds. A sale bigger than the recorded holdings consumes
 * what exists and reports the rest as `uncovered` with zero basis — the
 * honest answer for an incomplete import, never an invented cost.
 */
export function computeGains(trades: Trade[], method: "FIFO" | "LIFO"): GainsReport {
  const lotsByAsset = new Map<string, Lot[]>();
  const sales: SaleDetail[] = [];
  const summaries = new Map<string, AssetSummary>();
  const summaryFor = (asset: string): AssetSummary => {
    let s = summaries.get(asset);
    if (!s) {
      s = { asset, bought: 0, sold: 0, realizedGain: 0, remainingAmount: 0, remainingBasis: 0 };
      summaries.set(asset, s);
    }
    return s;
  };

  const ordered = [...trades].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const t of ordered) {
    const s = summaryFor(t.asset);
    if (t.side === "buy") {
      s.bought += t.amount;
      const lots = lotsByAsset.get(t.asset) ?? [];
      lots.push({ date: t.date, asset: t.asset, remaining: t.amount, unitCost: (t.amount * t.price + t.fee) / t.amount });
      lotsByAsset.set(t.asset, lots);
      continue;
    }
    s.sold += t.amount;
    const proceeds = t.amount * t.price - t.fee;
    let toCover = t.amount;
    let costBasis = 0;
    const lots = lotsByAsset.get(t.asset) ?? [];
    while (toCover > 1e-12 && lots.length > 0) {
      const lot = method === "FIFO" ? lots[0] : lots[lots.length - 1];
      const take = Math.min(lot.remaining, toCover);
      costBasis += take * lot.unitCost;
      lot.remaining -= take;
      toCover -= take;
      if (lot.remaining <= 1e-12) {
        if (method === "FIFO") lots.shift();
        else lots.pop();
      }
    }
    const gain = proceeds - costBasis;
    s.realizedGain += gain;
    sales.push({ date: t.date, asset: t.asset, amount: t.amount, proceeds, costBasis, gain, uncovered: Math.max(0, toCover) });
  }

  for (const [asset, lots] of lotsByAsset) {
    const s = summaryFor(asset);
    s.remainingAmount = lots.reduce((acc, l) => acc + l.remaining, 0);
    s.remainingBasis = lots.reduce((acc, l) => acc + l.remaining * l.unitCost, 0);
  }

  const summary = [...summaries.values()].sort((a, b) => a.asset.localeCompare(b.asset));
  return { method, sales, summary, totalGain: summary.reduce((acc, s) => acc + s.realizedGain, 0) };
}

/** One report as a downloadable CSV (per-sale detail rows). */
export function gainsToCsv(report: GainsReport): string {
  const esc = (v: string | number): string => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    `Tax-Lot Helper export — ${report.method} — estimates for your own records, not tax advice`,
    "date,asset,amount_sold,proceeds_usd,cost_basis_usd,gain_usd,uncovered_units",
    ...report.sales.map((s) =>
      [s.date, s.asset, s.amount, s.proceeds.toFixed(2), s.costBasis.toFixed(2), s.gain.toFixed(2), s.uncovered || ""].map(esc).join(",")
    ),
    `TOTAL,,,,,${report.totalGain.toFixed(2)},`,
  ];
  return lines.join("\n");
}

/** Clearly-fake demo trades — one click loads the whole machine. */
export const SAMPLE_TRADE_CSV = [
  "Date,Asset,Side,Amount,Price,Fee",
  "2023-01-15,BTC,buy,0.5,21000,25",
  "2023-03-02,BTC,buy,0.25,24500,15",
  "2023-06-20,ETH,buy,4,1800,10",
  "2024-02-10,BTC,sell,0.6,47000,30",
  "2024-05-05,ETH,buy,2,3100,8",
  "2024-09-18,ETH,sell,3,2600,12",
  "2025-01-25,BTC,sell,0.1,102000,10",
].join("\n");

// ----------------------------------------------------------------------
// SLOW DRIP — DCA backtester
// ----------------------------------------------------------------------

export interface DcaOptions {
  amount: number;
  frequency: "weekly" | "monthly";
  /** yyyy-mm-dd, inclusive. */
  start: string;
  /** yyyy-mm-dd, inclusive. */
  end: string;
}

export interface DcaPurchase {
  date: string;
  price: number;
  units: number;
}

export interface DcaCurvePoint {
  date: string;
  invested: number;
  value: number;
}

export interface DcaResult {
  purchases: DcaPurchase[];
  totalInvested: number;
  totalUnits: number;
  endPrice: number;
  endValue: number;
  gain: number;
  gainPct: number;
  lumpSum: { units: number; endValue: number; gain: number };
  curve: DcaCurvePoint[];
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDay(d);
}

function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return toIsoDay(d);
}

/** First price point on or after `date`, or undefined if the series ends first. */
function priceOnOrAfter(series: PricePoint[], date: string): PricePoint | undefined {
  for (const p of series) if (p.date >= date) return p;
  return undefined;
}

/**
 * Dollar-cost-averaging math over a fixed price series. Each scheduled buy
 * lands on the first trading day on/after its date (weekends exist in
 * crypto, but data gaps don't care). The lump-sum comparison invests the
 * same total at the first purchase's price — the honest benchmark.
 */
export function runDca(series: PricePoint[], opts: DcaOptions): DcaResult {
  const sorted = [...series].sort((a, b) => (a.date < b.date ? -1 : 1));
  const purchases: DcaPurchase[] = [];
  let cursor = opts.start;
  while (cursor <= opts.end) {
    const point = priceOnOrAfter(sorted, cursor);
    if (!point || point.date > opts.end) break;
    purchases.push({ date: point.date, price: point.close, units: opts.amount / point.close });
    cursor = opts.frequency === "weekly" ? addDays(cursor, 7) : addMonths(cursor, 1);
  }
  if (purchases.length === 0) {
    return {
      purchases,
      totalInvested: 0,
      totalUnits: 0,
      endPrice: 0,
      endValue: 0,
      gain: 0,
      gainPct: 0,
      lumpSum: { units: 0, endValue: 0, gain: 0 },
      curve: [],
    };
  }
  const totalInvested = purchases.length * opts.amount;
  const totalUnits = purchases.reduce((acc, p) => acc + p.units, 0);
  const lastPoint = [...sorted].reverse().find((p) => p.date <= opts.end) ?? sorted[sorted.length - 1];
  const endPrice = lastPoint.close;
  const endValue = totalUnits * endPrice;

  const curve: DcaCurvePoint[] = [];
  let invested = 0;
  let units = 0;
  for (const p of purchases) {
    invested += opts.amount;
    units += p.units;
    curve.push({ date: p.date, invested, value: units * p.price });
  }
  curve.push({ date: lastPoint.date, invested, value: endValue });

  const lumpUnits = totalInvested / purchases[0].price;
  const lumpValue = lumpUnits * endPrice;
  return {
    purchases,
    totalInvested,
    totalUnits,
    endPrice,
    endValue,
    gain: endValue - totalInvested,
    gainPct: totalInvested > 0 ? ((endValue - totalInvested) / totalInvested) * 100 : 0,
    lumpSum: { units: lumpUnits, endValue: lumpValue, gain: lumpValue - totalInvested },
    curve,
  };
}

// ----------------------------------------------------------------------
// POCKET WATCH — local portfolio
// ----------------------------------------------------------------------

export interface Holding {
  id: string;
  symbol: string;
  amount: number;
  /** Optional USD cost per unit. */
  costBasis?: number;
}

export interface HoldingValue {
  holding: Holding;
  price: number | null;
  priceSource: "live" | "manual" | "none";
  value: number | null;
  gain: number | null;
}

export function valueHoldings(holdings: Holding[], prices: Map<string, { price: number; source: "live" | "manual" }>): HoldingValue[] {
  return holdings.map((holding) => {
    const hit = prices.get(holding.symbol.trim().toUpperCase());
    if (!hit || !(hit.price > 0)) return { holding, price: null, priceSource: "none" as const, value: null, gain: null };
    const value = holding.amount * hit.price;
    const gain = holding.costBasis !== undefined && holding.costBasis >= 0 ? value - holding.amount * holding.costBasis : null;
    return { holding, price: hit.price, priceSource: hit.source, value, gain };
  });
}

// ----------------------------------------------------------------------
// SPELL CHECK — address validation (public addresses only, ever)
// ----------------------------------------------------------------------

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

async function doubleSha256(bytes: Uint8Array): Promise<Uint8Array> {
  return sha256(await sha256(bytes));
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58Decode(input: string): Uint8Array | null {
  const bytes: number[] = [];
  for (const ch of input) {
    const value = BASE58_ALPHABET.indexOf(ch);
    if (value < 0) return null;
    let carry = value;
    for (let i = 0; i < bytes.length; i++) {
      const x = bytes[i] * 58 + carry;
      bytes[i] = x & 0xff;
      carry = x >> 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  // Leading "1"s are leading zero bytes.
  let leading = 0;
  while (leading < input.length && input[leading] === "1") leading++;
  const out = new Uint8Array(leading + bytes.length);
  for (let i = 0; i < bytes.length; i++) out[leading + bytes.length - 1 - i] = bytes[i];
  return out;
}

// --- Bech32 / Bech32m (BIP-173 / BIP-350) ---

const BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";

function bech32Polymod(values: number[]): number {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= GEN[i];
  }
  return chk;
}

function bech32HrpExpand(hrp: string): number[] {
  const out: number[] = [];
  for (const c of hrp) out.push(c.charCodeAt(0) >> 5);
  out.push(0);
  for (const c of hrp) out.push(c.charCodeAt(0) & 31);
  return out;
}

export interface Bech32Decoded {
  hrp: string;
  data: number[];
  spec: "bech32" | "bech32m";
}

export function bech32Decode(input: string): Bech32Decoded | null {
  const lowered = input.toLowerCase();
  if (input !== lowered && input !== input.toUpperCase()) return null; // mixed case is invalid
  const s = lowered;
  if (s.length < 8 || s.length > 90) return null;
  const split = s.lastIndexOf("1");
  if (split < 1 || split + 7 > s.length) return null;
  const hrp = s.slice(0, split);
  const data: number[] = [];
  for (const ch of s.slice(split + 1)) {
    const v = BECH32_CHARSET.indexOf(ch);
    if (v < 0) return null;
    data.push(v);
  }
  const polymod = bech32Polymod([...bech32HrpExpand(hrp), ...data]);
  if (polymod === 1) return { hrp, data: data.slice(0, -6), spec: "bech32" };
  if (polymod === 0x2bc830a3) return { hrp, data: data.slice(0, -6), spec: "bech32m" };
  return null;
}

function convertBits(data: number[], from: number, to: number, pad: boolean): number[] | null {
  let acc = 0;
  let bits = 0;
  const out: number[] = [];
  const maxv = (1 << to) - 1;
  for (const value of data) {
    if (value < 0 || value >> from !== 0) return null;
    acc = (acc << from) | value;
    bits += from;
    while (bits >= to) {
      bits -= to;
      out.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) out.push((acc << (to - bits)) & maxv);
  } else if (bits >= from || ((acc << (to - bits)) & maxv) !== 0) {
    return null;
  }
  return out;
}

export interface AddressVerdict {
  valid: boolean;
  chain: "bitcoin" | "ethereum";
  /** Human label for the address kind, when valid (or the closest read when not). */
  kind?: string;
  /** True when an EIP-55 checksum was present and verified. */
  checksummed?: boolean;
  error?: string;
}

export async function validateBitcoinAddress(raw: string): Promise<AddressVerdict> {
  const address = raw.trim();
  const fail = (error: string): AddressVerdict => ({ valid: false, chain: "bitcoin", error });
  if (!address) return fail("Paste an address first.");

  if (/^(bc1|tb1)/i.test(address)) {
    const decoded = bech32Decode(address);
    if (!decoded) return fail("The bech32 checksum doesn't verify — a character is wrong somewhere. Copy the address again from the source, exactly.");
    const testnet = decoded.hrp === "tb";
    if (decoded.hrp !== "bc" && !testnet) return fail(`This bech32 address is for "${decoded.hrp}", not Bitcoin.`);
    if (decoded.data.length === 0) return fail("The address is missing its witness program.");
    const version = decoded.data[0];
    if (version > 16) return fail("That witness version doesn't exist.");
    const program = convertBits(decoded.data.slice(1), 5, 8, false);
    if (!program) return fail("The witness program doesn't decode cleanly.");
    if (version === 0) {
      if (decoded.spec !== "bech32") return fail("SegWit v0 addresses must use bech32 encoding (not bech32m).");
      if (program.length !== 20 && program.length !== 32) return fail("A SegWit v0 program is 20 or 32 bytes — this one isn't.");
      return { valid: true, chain: "bitcoin", kind: `${testnet ? "Testnet " : ""}SegWit (bech32, bc1q…) — native SegWit` };
    }
    if (decoded.spec !== "bech32m") return fail("SegWit v1+ addresses must use bech32m encoding.");
    if (program.length < 2 || program.length > 40) return fail("That witness program length is out of range.");
    if (version === 1 && program.length !== 32) return fail("A Taproot program is exactly 32 bytes — this one isn't.");
    return {
      valid: true,
      chain: "bitcoin",
      kind: version === 1 ? `${testnet ? "Testnet " : ""}Taproot (bech32m, bc1p…)` : `${testnet ? "Testnet " : ""}SegWit v${version} (bech32m)`,
    };
  }

  const decoded = base58Decode(address);
  if (!decoded) return fail("That contains characters Base58 doesn't use (no 0, O, I, or l) — it isn't a legacy Bitcoin address.");
  if (decoded.length !== 25) return fail(`A legacy address decodes to 25 bytes — this one is ${decoded.length}. Something's missing or added.`);
  const body = decoded.slice(0, 21);
  const checksum = decoded.slice(21);
  const expected = (await doubleSha256(body)).slice(0, 4);
  if (!checksum.every((b, i) => b === expected[i])) {
    return fail("The Base58Check checksum doesn't verify — a character is wrong somewhere. Copy the address again from the source, exactly.");
  }
  const version = body[0];
  switch (version) {
    case 0x00:
      return { valid: true, chain: "bitcoin", kind: "Legacy P2PKH (starts with 1)" };
    case 0x05:
      return { valid: true, chain: "bitcoin", kind: "Legacy P2SH (starts with 3)" };
    case 0x6f:
      return { valid: true, chain: "bitcoin", kind: "Testnet P2PKH (starts with m or n)" };
    case 0xc4:
      return { valid: true, chain: "bitcoin", kind: "Testnet P2SH (starts with 2)" };
    default:
      return fail(`The version byte (0x${version.toString(16)}) isn't a Bitcoin address version.`);
  }
}

// --- Keccak-256 (Ethereum's hash — NOT FIPS SHA3-256; different padding) ---

const MASK64 = (BigInt(1) << BigInt(64)) - BigInt(1);
const KECCAK_RC: bigint[] = [
  BigInt("0x0000000000000001"), BigInt("0x0000000000008082"), BigInt("0x800000000000808a"), BigInt("0x8000000080008000"),
  BigInt("0x000000000000808b"), BigInt("0x0000000080000001"), BigInt("0x8000000080008081"), BigInt("0x8000000000008009"),
  BigInt("0x000000000000008a"), BigInt("0x0000000000000088"), BigInt("0x0000000080008009"), BigInt("0x000000008000000a"),
  BigInt("0x000000008000808b"), BigInt("0x800000000000008b"), BigInt("0x8000000000008089"), BigInt("0x8000000000008003"),
  BigInt("0x8000000000008002"), BigInt("0x8000000000000080"), BigInt("0x000000000000800a"), BigInt("0x800000008000000a"),
  BigInt("0x8000000080008081"), BigInt("0x8000000000008080"), BigInt("0x0000000080000001"), BigInt("0x8000000080008008"),
];
// Rho rotation offsets, indexed by lane (x + 5y).
const KECCAK_ROT: number[] = [
  0, 1, 62, 28, 27,
  36, 44, 6, 55, 20,
  3, 10, 43, 25, 39,
  41, 45, 15, 21, 8,
  18, 2, 61, 56, 14,
];

function rotl64(x: bigint, n: number): bigint {
  if (n === 0) return x & MASK64;
  const s = BigInt(n);
  return ((x << s) | (x >> (BigInt(64) - s))) & MASK64;
}

function keccakF1600(state: bigint[]): void {
  for (let round = 0; round < 24; round++) {
    // Theta
    const c: bigint[] = [];
    for (let x = 0; x < 5; x++) c[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    for (let x = 0; x < 5; x++) {
      const d = c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1);
      for (let y = 0; y < 5; y++) state[x + 5 * y] ^= d;
    }
    // Rho + Pi
    const b = new Array<bigint>(25).fill(BigInt(0));
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(state[x + 5 * y], KECCAK_ROT[x + 5 * y]);
      }
    }
    // Chi
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        state[x + 5 * y] = b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & b[((x + 2) % 5) + 5 * y]);
      }
    }
    // Iota
    state[0] ^= KECCAK_RC[round];
  }
}

/** Keccak-256 digest of a UTF-8 string or raw bytes, as lowercase hex. */
export function keccak256Hex(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const RATE = 136; // 1088-bit rate for a 256-bit digest
  const state = new Array<bigint>(25).fill(BigInt(0));
  const padded = new Uint8Array(bytes.length + (RATE - (bytes.length % RATE)));
  padded.set(bytes);
  padded[bytes.length] = 0x01; // Keccak's original pad10*1 domain byte (SHA3 uses 0x06)
  padded[padded.length - 1] |= 0x80;
  for (let offset = 0; offset < padded.length; offset += RATE) {
    for (let i = 0; i < RATE; i++) {
      const lane = Math.floor(i / 8);
      state[lane] ^= BigInt(padded[offset + i]) << BigInt(8 * (i % 8));
    }
    keccakF1600(state);
  }
  let hex = "";
  for (let i = 0; i < 32; i++) {
    const byte = Number((state[Math.floor(i / 8)] >> BigInt(8 * (i % 8))) & BigInt(0xff));
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

/** The EIP-55 checksummed spelling of a 40-hex-char address body. */
export function toChecksumAddress(body40: string): string {
  const lower = body40.toLowerCase();
  const hash = keccak256Hex(lower);
  let out = "0x";
  for (let i = 0; i < 40; i++) {
    out += parseInt(hash[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  }
  return out;
}

export function validateEthereumAddress(raw: string): AddressVerdict {
  const address = raw.trim();
  const fail = (error: string): AddressVerdict => ({ valid: false, chain: "ethereum", error });
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return fail("An Ethereum address is 0x followed by exactly 40 hex characters — this isn't that shape.");
  }
  const body = address.slice(2);
  const isLower = body === body.toLowerCase();
  const isUpper = body === body.toUpperCase();
  if (isLower || isUpper) {
    return {
      valid: true,
      chain: "ethereum",
      kind: "Ethereum (no checksum — typed all in one case)",
      checksummed: false,
    };
  }
  if (toChecksumAddress(body) === address) {
    return { valid: true, chain: "ethereum", kind: "Ethereum (EIP-55 checksum verified)", checksummed: true };
  }
  return fail("The mixed-case EIP-55 checksum doesn't verify — a character (or its case) is wrong somewhere. Copy the address again from the source, exactly.");
}

/** Route an address to the right validator by shape. */
export async function validateAddress(raw: string): Promise<AddressVerdict> {
  const address = raw.trim();
  if (/^0x/i.test(address)) return validateEthereumAddress(address);
  return validateBitcoinAddress(address);
}

// ----------------------------------------------------------------------
// SMALL CHANGE — sats converter
// ----------------------------------------------------------------------

export const SATS_PER_BTC = 100_000_000;

export const btcToSats = (btc: number): number => btc * SATS_PER_BTC;
export const satsToBtc = (sats: number): number => sats / SATS_PER_BTC;
export const satsToUsd = (sats: number, btcPriceUsd: number): number => satsToBtc(sats) * btcPriceUsd;
export const usdToSats = (usd: number, btcPriceUsd: number): number => (btcPriceUsd > 0 ? (usd / btcPriceUsd) * SATS_PER_BTC : NaN);

export function formatSats(sats: number): string {
  return Math.round(sats).toLocaleString("en-US");
}

// ----------------------------------------------------------------------
// Encoders + hash160 (needed by SPELL CHECK's cousins: X-RAY, JOHN HANCOCK)
// ----------------------------------------------------------------------

export function base58Encode(bytes: Uint8Array): string {
  const digits: number[] = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      const x = digits[i] * 256 + carry;
      digits[i] = x % 58;
      carry = Math.floor(x / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let out = "";
  for (const byte of bytes) {
    if (byte === 0) out += "1";
    else break;
  }
  return out + digits.reverse().map((d) => BASE58_ALPHABET[d]).join("");
}

export async function base58CheckEncode(version: number, payload: Uint8Array): Promise<string> {
  const body = new Uint8Array(1 + payload.length);
  body[0] = version;
  body.set(payload, 1);
  const checksum = (await doubleSha256(body)).slice(0, 4);
  const full = new Uint8Array(body.length + 4);
  full.set(body);
  full.set(checksum, body.length);
  return base58Encode(full);
}

export function bech32Encode(hrp: string, version: number, program: Uint8Array, spec: "bech32" | "bech32m"): string {
  const data = [version, ...convertBits([...program], 8, 5, true)!];
  const values = [...bech32HrpExpand(hrp), ...data];
  const const_ = spec === "bech32" ? 1 : 0x2bc830a3;
  const polymod = bech32Polymod([...values, 0, 0, 0, 0, 0, 0]) ^ const_;
  const checksum: number[] = [];
  for (let i = 0; i < 6; i++) checksum.push((polymod >> (5 * (5 - i))) & 31);
  return hrp + "1" + [...data, ...checksum].map((v) => BECH32_CHARSET[v]).join("");
}

// RIPEMD-160 — WebCrypto doesn't offer it, and Bitcoin's hash160 needs it.
// Straight implementation of the spec (two parallel lines, 80 rounds).
const RIPEMD_RL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8, 3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2, 4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13];
const RIPEMD_RR = [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2, 15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14, 12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11];
const RIPEMD_SL = [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12, 11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12, 9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6];
const RIPEMD_SR = [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11, 9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8, 8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11];
const RIPEMD_KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
const RIPEMD_KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];

function ripemdF(j: number, x: number, y: number, z: number): number {
  if (j < 16) return x ^ y ^ z;
  if (j < 32) return (x & y) | (~x & z);
  if (j < 48) return (x | ~y) ^ z;
  if (j < 64) return (x & z) | (y & ~z);
  return x ^ (y | ~z);
}

const rotl32 = (x: number, n: number): number => ((x << n) | (x >>> (32 - n))) >>> 0;

export function ripemd160(bytes: Uint8Array): Uint8Array {
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 2 ** 32), true);

  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const x = new Array<number>(16);
  for (let block = 0; block < paddedLen; block += 64) {
    for (let i = 0; i < 16; i++) x[i] = view.getUint32(block + i * 4, true);
    let al = h0, bl = h1, cl = h2, dl = h3, el = h4;
    let ar = h0, br = h1, cr = h2, dr = h3, er = h4;
    for (let j = 0; j < 80; j++) {
      const round = Math.floor(j / 16);
      let t = (rotl32((al + ripemdF(j, bl, cl, dl) + x[RIPEMD_RL[j]] + RIPEMD_KL[round]) >>> 0, RIPEMD_SL[j]) + el) >>> 0;
      al = el; el = dl; dl = rotl32(cl, 10); cl = bl; bl = t;
      t = (rotl32((ar + ripemdF(79 - j, br, cr, dr) + x[RIPEMD_RR[j]] + RIPEMD_KR[round]) >>> 0, RIPEMD_SR[j]) + er) >>> 0;
      ar = er; er = dr; dr = rotl32(cr, 10); cr = br; br = t;
    }
    const t = (h1 + cl + dr) >>> 0;
    h1 = (h2 + dl + er) >>> 0;
    h2 = (h3 + el + ar) >>> 0;
    h3 = (h4 + al + br) >>> 0;
    h4 = (h0 + bl + cr) >>> 0;
    h0 = t;
  }
  const out = new Uint8Array(20);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, h0, true);
  ov.setUint32(4, h1, true);
  ov.setUint32(8, h2, true);
  ov.setUint32(12, h3, true);
  ov.setUint32(16, h4, true);
  return out;
}

export async function hash160(bytes: Uint8Array): Promise<Uint8Array> {
  return ripemd160(await sha256(bytes));
}

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex: string): Uint8Array | null {
  const clean = hex.trim().replace(/^0x/, "").replace(/\s+/g, "");
  if (!clean || clean.length % 2 !== 0 || /[^0-9a-fA-F]/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// ----------------------------------------------------------------------
// X-RAY — raw transaction + PSBT inspector (read-only decoding)
// ----------------------------------------------------------------------

class ByteReader {
  pos = 0;
  constructor(private bytes: Uint8Array) {}
  get remaining(): number {
    return this.bytes.length - this.pos;
  }
  read(n: number): Uint8Array {
    if (n < 0 || this.pos + n > this.bytes.length) throw new Error("Transaction data ends mid-field — the hex is truncated or isn't a whole transaction.");
    const out = this.bytes.slice(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
  u8(): number {
    return this.read(1)[0];
  }
  u32le(): number {
    const b = this.read(4);
    return (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0;
  }
  u64le(): bigint {
    const b = this.read(8);
    let v = BigInt(0);
    for (let i = 7; i >= 0; i--) v = (v << BigInt(8)) | BigInt(b[i]);
    return v;
  }
  varint(): number {
    const first = this.u8();
    if (first < 0xfd) return first;
    if (first === 0xfd) {
      const b = this.read(2);
      return b[0] | (b[1] << 8);
    }
    if (first === 0xfe) return this.u32le();
    return Number(this.u64le());
  }
}

export interface TxInput {
  prevTxId: string;
  vout: number;
  scriptSigHex: string;
  sequence: number;
  witness: string[];
  coinbase: boolean;
}

export interface TxOutput {
  valueSats: number;
  scriptHex: string;
  type: string;
  address?: string;
  opReturnText?: string;
}

export interface DecodedTx {
  txid: string;
  version: number;
  locktime: number;
  segwit: boolean;
  coinbase: boolean;
  inputs: TxInput[];
  outputs: TxOutput[];
  totalOutSats: number;
  sizeBytes: number;
  vsize: number;
}

async function classifyScript(script: Uint8Array): Promise<Omit<TxOutput, "valueSats" | "scriptHex">> {
  const hex = bytesToHex(script);
  if (script.length === 25 && hex.startsWith("76a914") && hex.endsWith("88ac")) {
    return { type: "P2PKH — legacy pay-to-public-key-hash", address: await base58CheckEncode(0x00, script.slice(3, 23)) };
  }
  if (script.length === 23 && hex.startsWith("a914") && hex.endsWith("87")) {
    return { type: "P2SH — legacy pay-to-script-hash", address: await base58CheckEncode(0x05, script.slice(2, 22)) };
  }
  if (script.length === 22 && script[0] === 0x00 && script[1] === 0x14) {
    return { type: "P2WPKH — native SegWit", address: bech32Encode("bc", 0, script.slice(2), "bech32") };
  }
  if (script.length === 34 && script[0] === 0x00 && script[1] === 0x20) {
    return { type: "P2WSH — native SegWit script", address: bech32Encode("bc", 0, script.slice(2), "bech32") };
  }
  if (script.length === 34 && script[0] === 0x51 && script[1] === 0x20) {
    return { type: "P2TR — Taproot", address: bech32Encode("bc", 1, script.slice(2), "bech32m") };
  }
  if (script.length >= 2 && script[0] === 0x6a) {
    const data = script.slice(2);
    const text = [...data].every((b) => b >= 0x20 && b < 0x7f) ? new TextDecoder().decode(data) : undefined;
    return { type: "OP_RETURN — data burned into the chain, unspendable", opReturnText: text };
  }
  if ((script.length === 35 || script.length === 67) && script[script.length - 1] === 0xac) {
    return { type: "P2PK — pay-to-public-key (the ancient format, Satoshi-era)" };
  }
  if (script.length >= 4 && script[0] === 0x51 && script[script.length - 1] === 0xae) {
    return { type: "Bare multisig — several keys, several signatures" };
  }
  return { type: "Non-standard script" };
}

export async function decodeTransactionBytes(raw: Uint8Array): Promise<DecodedTx> {
  const r = new ByteReader(raw);
  const version = r.u32le();
  let segwit = false;
  if (r.remaining >= 2) {
    const peek = raw.subarray(r.pos, r.pos + 2);
    if (peek[0] === 0x00 && peek[1] !== 0x00) {
      segwit = true;
      r.read(2); // marker + flag
    }
  }
  const stripped: Uint8Array[] = [raw.slice(0, 4)];
  const inCountStart = r.pos;
  const inCount = r.varint();
  stripped.push(raw.slice(inCountStart, r.pos));
  if (inCount > 10000) throw new Error("That claims an implausible number of inputs — probably not a raw transaction.");
  const inputs: TxInput[] = [];
  for (let i = 0; i < inCount; i++) {
    const start = r.pos;
    const prev = r.read(32);
    const vout = r.u32le();
    const scriptLen = r.varint();
    const scriptSig = r.read(scriptLen);
    const sequence = r.u32le();
    stripped.push(raw.slice(start, r.pos));
    const prevTxId = bytesToHex(Uint8Array.from([...prev].reverse()));
    inputs.push({
      prevTxId,
      vout,
      scriptSigHex: bytesToHex(scriptSig),
      sequence,
      witness: [],
      coinbase: prev.every((b) => b === 0) && vout === 0xffffffff,
    });
  }
  const outCountStart = r.pos;
  const outCount = r.varint();
  stripped.push(raw.slice(outCountStart, r.pos));
  if (outCount > 10000) throw new Error("That claims an implausible number of outputs — probably not a raw transaction.");
  const outputs: TxOutput[] = [];
  for (let i = 0; i < outCount; i++) {
    const start = r.pos;
    const value = r.u64le();
    const scriptLen = r.varint();
    const script = r.read(scriptLen);
    stripped.push(raw.slice(start, r.pos));
    const classified = await classifyScript(script);
    outputs.push({ valueSats: Number(value), scriptHex: bytesToHex(script), ...classified });
  }
  if (segwit) {
    for (const input of inputs) {
      const n = r.varint();
      for (let i = 0; i < n; i++) {
        const len = r.varint();
        input.witness.push(bytesToHex(r.read(len)));
      }
    }
  }
  const locktime = r.u32le();
  stripped.push(raw.slice(raw.length - 4));
  const strippedBytes = new Uint8Array(stripped.reduce((a, p) => a + p.length, 0));
  let off = 0;
  for (const p of stripped) {
    strippedBytes.set(p, off);
    off += p.length;
  }
  const txid = bytesToHex(Uint8Array.from([...(await doubleSha256(strippedBytes))].reverse()));
  const weight = strippedBytes.length * 3 + raw.length;
  return {
    txid,
    version,
    locktime,
    segwit,
    coinbase: inputs.length === 1 && inputs[0].coinbase,
    inputs,
    outputs,
    totalOutSats: outputs.reduce((a, o) => a + o.valueSats, 0),
    sizeBytes: raw.length,
    vsize: Math.ceil(weight / 4),
  };
}

export async function decodeTransactionHex(hex: string): Promise<DecodedTx> {
  const bytes = hexToBytes(hex);
  if (!bytes) throw new Error("That isn't clean hex — a raw transaction is an even number of 0–9/a–f characters.");
  return decodeTransactionBytes(bytes);
}

/** Fee math when the reader supplies each input's value (the raw tx doesn't carry them). */
export function feeFromInputValues(tx: DecodedTx, inputValuesSats: (number | null)[]): { feeSats: number; feeRateSatVb: number } | null {
  if (inputValuesSats.length !== tx.inputs.length || inputValuesSats.some((v) => v === null || !(v! >= 0))) return null;
  const totalIn = inputValuesSats.reduce<number>((a, v) => a + (v ?? 0), 0);
  const feeSats = totalIn - tx.totalOutSats;
  if (feeSats < 0) return null;
  return { feeSats, feeRateSatVb: feeSats / tx.vsize };
}

export interface ChangeGuess {
  index: number;
  guess: "payment" | "change" | "unknown";
  reason: string;
}

/**
 * Change detection is genuinely a guess without more context — so the
 * guesses arrive labeled, with their reasons showing.
 */
export function guessChange(tx: DecodedTx): ChangeGuess[] {
  return tx.outputs.map((o, index) => {
    if (o.type.startsWith("OP_RETURN")) return { index, guess: "unknown" as const, reason: "Data output — not a payment at all." };
    if (tx.outputs.length < 2) return { index, guess: "unknown" as const, reason: "Only one spendable output — change can't be told apart here." };
    if (o.valueSats % 1000 !== 0) {
      return { index, guess: "change" as const, reason: "Odd, unrounded amount — change is whatever was left over, so it rarely lands on a round number." };
    }
    return { index, guess: "payment" as const, reason: "Round amount — people usually pay round numbers and receive ragged change." };
  });
}

export interface DecodedPsbt {
  tx: DecodedTx;
  globalKeyCount: number;
  inputKeyCounts: number[];
  outputKeyCounts: number[];
}

function readPsbtMap(r: ByteReader): Map<number, Uint8Array> {
  const map = new Map<number, Uint8Array>();
  for (;;) {
    const keyLen = r.varint();
    if (keyLen === 0) break;
    const key = r.read(keyLen);
    const valueLen = r.varint();
    const value = r.read(valueLen);
    map.set(key[0], value);
  }
  return map;
}

/** Minimal PSBT (BIP-174) reader: pulls the unsigned transaction and counts the metadata maps. */
export async function decodePsbt(base64: string): Promise<DecodedPsbt> {
  let bytes: Uint8Array;
  try {
    const bin = atob(base64.trim().replace(/\s+/g, ""));
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } catch {
    throw new Error("That isn't valid base64 — a PSBT usually travels as one long base64 string.");
  }
  if (bytes.length < 5 || bytesToHex(bytes.slice(0, 4)) !== "70736274" || bytes[4] !== 0xff) {
    throw new Error("Missing the PSBT magic bytes — this isn't a PSBT file.");
  }
  const r = new ByteReader(bytes);
  r.pos = 5;
  const global = readPsbtMap(r);
  const unsignedRaw = global.get(0x00);
  if (!unsignedRaw) throw new Error("The PSBT has no unsigned transaction in its global map.");
  const tx = await decodeTransactionBytes(unsignedRaw);
  const inputKeyCounts: number[] = [];
  for (let i = 0; i < tx.inputs.length; i++) inputKeyCounts.push(readPsbtMap(r).size);
  const outputKeyCounts: number[] = [];
  for (let i = 0; i < tx.outputs.length; i++) outputKeyCounts.push(readPsbtMap(r).size);
  return { tx, globalKeyCount: global.size, inputKeyCounts, outputKeyCounts };
}

// ----------------------------------------------------------------------
// JOHN HANCOCK — signed-message verification (public data only)
// secp256k1 in BigInt: field math, point ops, ECDSA public-key recovery.
// ----------------------------------------------------------------------

const SEC_P = BigInt(2) ** BigInt(256) - BigInt(2) ** BigInt(32) - BigInt(977);
const SEC_N = BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141");
const SEC_G = {
  x: BigInt("0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"),
  y: BigInt("0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8"),
};

interface EcPoint {
  x: bigint;
  y: bigint;
}

const modP = (a: bigint): bigint => ((a % SEC_P) + SEC_P) % SEC_P;
const modN = (a: bigint): bigint => ((a % SEC_N) + SEC_N) % SEC_N;

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = BigInt(1);
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > BigInt(0)) {
    if (e & BigInt(1)) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= BigInt(1);
  }
  return result;
}

const modInvP = (a: bigint): bigint => modPow(a, SEC_P - BigInt(2), SEC_P);
const modInvN = (a: bigint): bigint => modPow(a, SEC_N - BigInt(2), SEC_N);

function pointAdd(p: EcPoint | null, q: EcPoint | null): EcPoint | null {
  if (!p) return q;
  if (!q) return p;
  if (p.x === q.x && p.y !== q.y) return null;
  let slope: bigint;
  if (p.x === q.x && p.y === q.y) {
    if (p.y === BigInt(0)) return null;
    slope = modP(BigInt(3) * p.x * p.x * modInvP(BigInt(2) * p.y));
  } else {
    slope = modP((q.y - p.y) * modInvP(q.x - p.x));
  }
  const x = modP(slope * slope - p.x - q.x);
  const y = modP(slope * (p.x - x) - p.y);
  return { x, y };
}

function pointMul(k: bigint, point: EcPoint): EcPoint | null {
  let result: EcPoint | null = null;
  let addend: EcPoint | null = point;
  let scalar = ((k % SEC_N) + SEC_N) % SEC_N;
  while (scalar > BigInt(0)) {
    if (scalar & BigInt(1)) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    scalar >>= BigInt(1);
  }
  return result;
}

/** ECDSA public-key recovery: the Q = r⁻¹(sR − eG) construction. */
function recoverPubKey(e: bigint, r: bigint, s: bigint, recId: number): EcPoint | null {
  if (r <= BigInt(0) || r >= SEC_N || s <= BigInt(0) || s >= SEC_N) return null;
  const x = r + BigInt(recId >> 1) * SEC_N;
  if (x >= SEC_P) return null;
  const alpha = modP(x * x * x + BigInt(7));
  const beta = modPow(alpha, (SEC_P + BigInt(1)) / BigInt(4), SEC_P); // p ≡ 3 (mod 4)
  const y = Number(beta & BigInt(1)) === (recId & 1) ? beta : SEC_P - beta;
  const rPoint: EcPoint = { x, y };
  if (pointMul(SEC_N, rPoint) !== null) return null; // R must have order n
  const rInv = modInvN(r);
  const sR = pointMul(s, rPoint);
  const eG = pointMul(modN(e), SEC_G);
  const negEG: EcPoint | null = eG ? { x: eG.x, y: modP(-eG.y) } : null;
  const diff = pointAdd(sR, negEG);
  if (!diff) return null;
  return pointMul(rInv, diff);
}

function bigIntToBytes32(v: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let x = v;
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(x & BigInt(0xff));
    x >>= BigInt(8);
  }
  return out;
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let v = BigInt(0);
  for (const b of bytes) v = (v << BigInt(8)) | BigInt(b);
  return v;
}

function serializePubKey(point: EcPoint, compressed: boolean): Uint8Array {
  if (compressed) {
    const out = new Uint8Array(33);
    out[0] = point.y & BigInt(1) ? 0x03 : 0x02;
    out.set(bigIntToBytes32(point.x), 1);
    return out;
  }
  const out = new Uint8Array(65);
  out[0] = 0x04;
  out.set(bigIntToBytes32(point.x), 1);
  out.set(bigIntToBytes32(point.y), 33);
  return out;
}

function varintBytes(n: number): Uint8Array {
  if (n < 0xfd) return new Uint8Array([n]);
  if (n <= 0xffff) return new Uint8Array([0xfd, n & 0xff, (n >> 8) & 0xff]);
  return new Uint8Array([0xfe, n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff]);
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export interface SignatureVerdict {
  valid: boolean;
  chain: "bitcoin" | "ethereum";
  /** The address recovered from the signature, when recovery worked. */
  recoveredAddress?: string;
  error?: string;
}

/** Bitcoin's classic signed-message format (the one Electrum/Sparrow produce for legacy addresses). */
export async function verifyBitcoinMessage(address: string, message: string, signatureBase64: string): Promise<SignatureVerdict> {
  const fail = (error: string): SignatureVerdict => ({ valid: false, chain: "bitcoin", error });
  const target = address.trim();
  if (/^(bc1|tb1)/i.test(target)) {
    return fail("This verifier covers the classic message format for legacy (1…) addresses. SegWit addresses sign messages under BIP-322, a different and much larger standard — verify those in the wallet that made the signature.");
  }
  let sig: Uint8Array;
  try {
    const bin = atob(signatureBase64.trim().replace(/\s+/g, ""));
    sig = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) sig[i] = bin.charCodeAt(i);
  } catch {
    return fail("The signature isn't valid base64 — Bitcoin message signatures are 65 bytes, base64-encoded.");
  }
  if (sig.length !== 65) return fail(`A Bitcoin message signature is 65 bytes — this one decodes to ${sig.length}.`);
  const header = sig[0];
  if (header < 27 || header > 42) return fail("The signature's header byte is out of range — this doesn't look like a Bitcoin message signature.");
  const recId = (header - 27) & 3;
  const compressed = ((header - 27) & 4) !== 0;
  const r = bytesToBigInt(sig.slice(1, 33));
  const s = bytesToBigInt(sig.slice(33, 65));
  const magic = new TextEncoder().encode("Bitcoin Signed Message:\n");
  const msgBytes = new TextEncoder().encode(message);
  const payload = concatBytes(varintBytes(magic.length), magic, varintBytes(msgBytes.length), msgBytes);
  const hash = await doubleSha256(payload);
  const point = recoverPubKey(bytesToBigInt(hash), r, s, recId);
  if (!point) return fail("The signature doesn't recover a public key — the signature, message, or address doesn't line up.");
  const recovered = await base58CheckEncode(0x00, await hash160(serializePubKey(point, compressed)));
  return { valid: recovered === target, chain: "bitcoin", recoveredAddress: recovered, error: recovered === target ? undefined : "The signature is well-formed, but it recovers a different address than the one you gave." };
}

/** Ethereum personal_sign (the "Sign Message" button in every wallet). */
export function verifyEthereumMessage(address: string, message: string, signatureHex: string): SignatureVerdict {
  const fail = (error: string): SignatureVerdict => ({ valid: false, chain: "ethereum", error });
  const sig = hexToBytes(signatureHex);
  if (!sig || sig.length !== 65) return fail("An Ethereum message signature is 65 bytes of hex (often starting 0x) — check what you pasted.");
  const r = bytesToBigInt(sig.slice(0, 32));
  const s = bytesToBigInt(sig.slice(32, 64));
  let v = sig[64];
  if (v >= 27) v -= 27;
  if (v !== 0 && v !== 1) return fail("The signature's recovery byte (v) is unusual — this may not be a personal_sign signature.");
  const msgBytes = new TextEncoder().encode(message);
  const prefix = new TextEncoder().encode(`\x19Ethereum Signed Message:\n${msgBytes.length}`);
  const hash = hexToBytes(keccak256Hex(concatBytes(prefix, msgBytes)))!;
  const point = recoverPubKey(bytesToBigInt(hash), r, s, v);
  if (!point) return fail("The signature doesn't recover a public key — the signature, message, or address doesn't line up.");
  const pubBytes = concatBytes(bigIntToBytes32(point.x), bigIntToBytes32(point.y));
  const addrBytes = hexToBytes(keccak256Hex(pubBytes))!.slice(12);
  const recovered = toChecksumAddress(bytesToHex(addrBytes));
  const valid = recovered.toLowerCase() === address.trim().toLowerCase();
  return { valid, chain: "ethereum", recoveredAddress: recovered, error: valid ? undefined : "The signature is well-formed, but it recovers a different address than the one you gave." };
}

export function verifySignedMessage(address: string, message: string, signature: string): Promise<SignatureVerdict> {
  if (/^0x/i.test(address.trim())) return Promise.resolve(verifyEthereumMessage(address, message, signature));
  return verifyBitcoinMessage(address, message, signature);
}

// ----------------------------------------------------------------------
// PLAY MONEY — practice wallet simulator (testnet shapes, zero real keys)
// State transitions live here so the "wallet" is testable. The receive
// address is the testnet encoding of the BIP-173 spec's famous example
// witness program — it belongs to
// nobody, which is exactly right for practice.
// ----------------------------------------------------------------------

export const PRACTICE_RECEIVE_ADDRESS = "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx";
export const PRACTICE_START_SATS = 50_000_000; // 0.5 tBTC of play money
export const PRACTICE_FAUCET_SATS = 10_000_000; // 0.1 tBTC per simulated drip
export const PRACTICE_VBYTES = 141; // a typical one-input, two-output SegWit spend
export const PRACTICE_RATES = { slow: 5, normal: 15, fast: 40 } as const;
export type PracticeRateKey = keyof typeof PRACTICE_RATES;

export interface PracticeTx {
  id: string;
  kind: "receive" | "send";
  amountSats: number;
  feeSats: number;
  address: string;
  confirmations: number;
  note: string;
}

export interface PracticeState {
  balanceSats: number;
  txs: PracticeTx[];
}

export const PRACTICE_GENESIS: PracticeState = {
  balanceSats: PRACTICE_START_SATS,
  txs: [
    {
      id: "faucet-0",
      kind: "receive",
      amountSats: PRACTICE_START_SATS,
      feeSats: 0,
      address: "the testnet faucet",
      confirmations: 6,
      note: "Your starting play money — a simulated faucet drip.",
    },
  ],
};

export function estimatePracticeFeeSats(rate: PracticeRateKey): number {
  return PRACTICE_VBYTES * PRACTICE_RATES[rate];
}

export function isTestnetAddressShape(address: string): boolean {
  const a = address.trim();
  return /^(tb1|m|n|2)/i.test(a);
}

export function practiceSend(
  state: PracticeState,
  opts: { to: string; amountSats: number; rate: PracticeRateKey; id: string }
): { state: PracticeState; tx: PracticeTx } | { error: string } {
  const feeSats = estimatePracticeFeeSats(opts.rate);
  if (!Number.isFinite(opts.amountSats) || opts.amountSats <= 0) return { error: "Enter an amount above zero." };
  if (opts.amountSats + feeSats > state.balanceSats) {
    return { error: `That send plus its ${formatSats(feeSats)}-sat fee is more than your practice balance. Lower the amount or pick a slower fee.` };
  }
  const tx: PracticeTx = {
    id: opts.id,
    kind: "send",
    amountSats: opts.amountSats,
    feeSats,
    address: opts.to.trim(),
    confirmations: 0,
    note: "Waiting for a block — press “Mine a block” to watch it confirm.",
  };
  return { state: { balanceSats: state.balanceSats - opts.amountSats - feeSats, txs: [tx, ...state.txs] }, tx };
}

export function practiceFaucet(state: PracticeState, id: string): PracticeState {
  const tx: PracticeTx = {
    id,
    kind: "receive",
    amountSats: PRACTICE_FAUCET_SATS,
    feeSats: 0,
    address: "the testnet faucet",
    confirmations: 0,
    note: "A fresh faucet drip, still unconfirmed.",
  };
  return { balanceSats: state.balanceSats + PRACTICE_FAUCET_SATS, txs: [tx, ...state.txs] };
}

/** One simulated block: every transaction gains a confirmation. */
export function minePracticeBlock(state: PracticeState): PracticeState {
  return { ...state, txs: state.txs.map((t) => ({ ...t, confirmations: t.confirmations + 1 })) };
}

// ----------------------------------------------------------------------
// THE SHORTLIST — wallet directory (curated data, no affiliate links;
// every openness claim names the project's own repo/docs as its source)
// ----------------------------------------------------------------------

export interface WalletEntry {
  name: string;
  kind: "hardware" | "software";
  platforms: string;
  /** The honest openness statement — license where verified from the repo. */
  openness: string;
  bestFor: string;
  watchOut: string;
  /** How it pairs with a node of your own. */
  ownNode: string;
  url: string;
  /** Where the claims above come from. */
  sourceNote: string;
}

export const WALLET_DIRECTORY: WalletEntry[] = [
  {
    name: "Trezor Safe 3 / Model T",
    kind: "hardware",
    platforms: "USB device + desktop app (Windows, macOS, Linux)",
    openness: "Firmware source is public in Trezor's GitHub organization; the Safe line adds a secure element whose internals remain vendor IP.",
    bestFor: "A first hardware wallet with a screen, from the company that invented the category.",
    watchOut: "Buy only from Trezor or an authorized reseller — a marketplace device can arrive pre-compromised. The Model T has no secure element.",
    ownNode: "Trezor Suite can be pointed at your own Electrum server or full node.",
    url: "https://trezor.io",
    sourceNote: "Trezor's site and the trezor/trezor-firmware repo.",
  },
  {
    name: "Ledger Nano S Plus / X",
    kind: "hardware",
    platforms: "USB/Bluetooth device + desktop & mobile apps",
    openness: "Partially closed: the device apps are open source, but the secure element's firmware is not — you trust Ledger's chip on faith.",
    bestFor: "The widest coin and app support of any hardware wallet.",
    watchOut: "Its optional Recover service shards your seed to third parties for a fee. That is a real feature some people want and a bright red line for others — read about it before you ever touch it.",
    ownNode: "Ledger Live can connect to your own Bitcoin node.",
    url: "https://www.ledger.com",
    sourceNote: "Ledger's site and developer docs.",
  },
  {
    name: "Coldcard Mk4 / Q",
    kind: "hardware",
    platforms: "Standalone device (microSD / QR air-gap), pairs with desktop coordinators",
    openness: "Source-available, NOT open source: the code is public to read, under a license that restricts competing use. The distinction is the lesson.",
    bestFor: "Air-gapped, Bitcoin-only signing for people who take the ritual seriously.",
    watchOut: "Bitcoin only, deliberately. If 'open source' is your buying reason, this one fails that test on purpose.",
    ownNode: "Built to pair with your own node through Sparrow or Specter.",
    url: "https://coldcard.com",
    sourceNote: "Coinkite's site and the Coldcard firmware license.",
  },
  {
    name: "Blockstream Jade",
    kind: "hardware",
    platforms: "USB/Bluetooth/QR device + companion apps",
    openness: "Fully open: firmware and hardware designs are public in Blockstream's repositories.",
    bestFor: "Full openness at the lowest hardware price in this list.",
    watchOut: "Smaller ecosystem and a camera-based air-gap flow that takes one sitting to learn.",
    ownNode: "Designed to work with your own node via Blockstream Green or Sparrow.",
    url: "https://blockstream.com/jade",
    sourceNote: "Blockstream's site and the Blockstream Jade repos.",
  },
  {
    name: "Electrum",
    kind: "software",
    platforms: "Windows, macOS, Linux, Android",
    openness: "Open source, MIT (verified in the spesmilo/electrum repo).",
    bestFor: "A fast, light desktop wallet that has been audited by a decade of use — and the natural client for a node of your own.",
    watchOut: "Its default public servers can see which addresses you ask about. Point it at your own server (THE VAULT stack) and that leak closes.",
    ownNode: "First-class: it is the client the Electrum-server stacks are built for.",
    url: "https://electrum.org",
    sourceNote: "electrum.org and the project repo.",
  },
  {
    name: "Sparrow Wallet",
    kind: "software",
    platforms: "Windows, macOS, Linux",
    openness: "Open source, Apache-2.0 (verified in the craigraw/sparrow repo).",
    bestFor: "Hardware-wallet and multisig power users; the best transaction inspector among wallets (compare it with X-RAY here).",
    watchOut: "A dense, honest interface that shows you everything — beginners should learn the mechanics in PLAY MONEY first.",
    ownNode: "First-class: connects to Bitcoin Core or your Electrum server directly.",
    url: "https://sparrowwallet.com",
    sourceNote: "sparrowwallet.com and the project repo.",
  },
  {
    name: "Specter Desktop",
    kind: "software",
    platforms: "Windows, macOS, Linux (also a hardware signer, Specter DIY)",
    openness: "Open source, MIT (verified in the cryptoadvance/specter-desktop repo).",
    bestFor: "Coordinating multisig across several hardware wallets without trusting any one vendor's app.",
    watchOut: "It is a coordinator, not a phone wallet — it pairs with hardware signers rather than replacing them.",
    ownNode: "First-class: it expects your own Bitcoin Core node.",
    url: "https://specter.solutions",
    sourceNote: "specter.solutions and the project repo.",
  },
  {
    name: "BlueWallet",
    kind: "software",
    platforms: "iOS, Android",
    openness: "Open source, MIT (verified in the BlueWallet/BlueWallet repo).",
    bestFor: "Phone-first on-chain wallets and watch-only setups (paste a public address or xpub and just watch — SPELL CHECK's philosophy, as a wallet).",
    watchOut: "It offers several wallet types; make sure the one you create is the self-custodial kind, and back up its seed on paper, offline.",
    ownNode: "Can connect to your own Electrum server and your own LNDHub.",
    url: "https://bluewallet.io",
    sourceNote: "bluewallet.io and the project repo.",
  },
  {
    name: "Muun",
    kind: "software",
    platforms: "iOS, Android",
    openness: "Open source — its core library is MIT (verified in the muun/libwallet repo).",
    bestFor: "One simple balance that spans on-chain and Lightning without making a beginner learn either.",
    watchOut: "Its recovery model is 2-of-2 multisig: Muun holds one key, you hold the other, and an Emergency Kit holds your half of the paperwork. A different trust shape — understand it before funding it.",
    ownNode: "No — Muun runs on Muun's infrastructure by design.",
    url: "https://muun.com",
    sourceNote: "muun.com, its docs, and the project repos.",
  },
  {
    name: "Wasabi Wallet",
    kind: "software",
    platforms: "Windows, macOS, Linux",
    openness: "Open source, MIT (verified in the zkSNACKs/WalletWasabi repo).",
    bestFor: "Privacy: built-in coinjoin coordination to break the address-linking that chain analysis feeds on.",
    watchOut: "Coinjoin's coordinator model has real critics, and the default coordinator arrangement has changed over time — read its current docs before relying on it.",
    ownNode: "Can run against your own node and ships with one bundled for verification.",
    url: "https://wasabiwallet.io",
    sourceNote: "wasabiwallet.io, its docs, and the project repo.",
  },
];

/** The selection criteria the directory teaches, in the order to apply them. */
export const WALLET_CRITERIA: { title: string; body: string }[] = [
  {
    title: "Can you read the code — and does the license let anyone fork it?",
    body: "Open source means the code is public AND the license allows inspection, modification, and forks. 'Source-available' (Coldcard) is public reading without the fork rights. Both beat closed — they are not the same thing.",
  },
  {
    title: "Does it talk to your node, or someone else's?",
    body: "A wallet that asks a stranger's server about your addresses tells that stranger your balance and history. Wallets that connect to your own node (THE VAULT stack) keep the question at home.",
  },
  {
    title: "What exactly backs it up?",
    body: "Every honest wallet's backup is a seed phrase on paper or steel, offline. If a wallet's backup lives in a cloud account or with the company, you have a landlord again — sometimes an acceptable trade, never an invisible one.",
  },
  {
    title: "Can it show you what you're signing?",
    body: "A screen on the device, transaction details you can verify, coin control, and address checks (SPELL CHECK) are the difference between signing and hoping.",
  },
  {
    title: "What happens if the company dies?",
    body: "Standard seeds (BIP-39) and standard derivation mean any other wallet can resurrect your funds. A wallet whose backup only its own app can read is a hostage arrangement.",
  },
];

