import { describe, it, expect } from "vitest";
import {
  PRACTICE_FAUCET_SATS,
  PRACTICE_GENESIS,
  PRACTICE_RECEIVE_ADDRESS,
  SAMPLE_TRADE_CSV,
  WALLET_CRITERIA,
  WALLET_DIRECTORY,
  btcToSats,
  computeGains,
  decodePsbt,
  decodeTransactionHex,
  estimatePracticeFeeSats,
  feeFromInputValues,
  gainsToCsv,
  guessChange,
  hexToBytes,
  isTestnetAddressShape,
  keccak256Hex,
  minePracticeBlock,
  parseTradeCsv,
  practiceFaucet,
  practiceSend,
  ripemd160,
  runDca,
  satsToBtc,
  satsToUsd,
  usdToSats,
  validateAddress,
  validateBitcoinAddress,
  validateEthereumAddress,
  verifySignedMessage,
  valueHoldings,
  type PricePoint,
} from "@/lib/tools/crypto";
import { CRYPTO_GUIDES, getGuide } from "@/lib/tools/crypto-guides";
import { TOOLS } from "@/lib/registry";

// ----------------------------------------------------------------------
// PAPER TRAIL — hand-computed FIFO/LIFO fixtures
// ----------------------------------------------------------------------

const SIMPLE_CSV = `Date,Asset,Side,Amount,Price,Fee
2023-01-01,BTC,buy,1.0,10000,0
2023-02-01,BTC,buy,1.0,20000,0
2023-03-01,BTC,sell,1.5,30000,0`;

describe("tax-lot helper", () => {
  it("computes FIFO with partial-lot consumption", () => {
    const { trades, errors } = parseTradeCsv(SIMPLE_CSV);
    expect(errors).toEqual([]);
    const report = computeGains(trades, "FIFO");
    // FIFO consumes 1.0 @10000 then 0.5 @20000 → basis 20000, proceeds 45000.
    expect(report.totalGain).toBeCloseTo(25000, 6);
    expect(report.sales).toHaveLength(1);
    expect(report.sales[0].costBasis).toBeCloseTo(20000, 6);
    expect(report.summary[0].remainingAmount).toBeCloseTo(0.5, 9);
    expect(report.summary[0].remainingBasis).toBeCloseTo(10000, 6);
  });

  it("computes LIFO against the same trades", () => {
    const { trades } = parseTradeCsv(SIMPLE_CSV);
    const report = computeGains(trades, "LIFO");
    // LIFO consumes 1.0 @20000 then 0.5 @10000 → basis 25000;
    // the lot left standing is the oldest: 0.5 @10000.
    expect(report.totalGain).toBeCloseTo(20000, 6);
    expect(report.summary[0].remainingBasis).toBeCloseTo(5000, 6);
  });

  it("folds buy fees into basis and sale fees out of proceeds", () => {
    const csv = `Date,Asset,Side,Amount,Price,Fee
2023-01-01,BTC,buy,1,10000,100
2023-02-01,BTC,sell,1,12000,50`;
    const { trades } = parseTradeCsv(csv);
    const report = computeGains(trades, "FIFO");
    // basis 10100, proceeds 11950 → gain 1850.
    expect(report.totalGain).toBeCloseTo(1850, 6);
  });

  it("tolerates pair columns and derives price from totals", () => {
    const csv = `Date,Pair,Side,Amount,Total
2023-01-01,BTC/USD,buy,0.5,5000
2023-02-01,BTC/USD,sell,0.5,7500`;
    const { trades, errors } = parseTradeCsv(csv);
    expect(errors).toEqual([]);
    expect(trades[0].asset).toBe("BTC");
    expect(trades[0].price).toBeCloseTo(10000, 6);
    expect(computeGains(trades, "FIFO").totalGain).toBeCloseTo(2500, 6);
  });

  it("flags sales beyond recorded buys instead of hiding them", () => {
    const csv = `Date,Asset,Side,Amount,Price,Fee
2023-01-01,BTC,buy,1,10000,0
2023-02-01,BTC,sell,2,15000,0`;
    const { trades } = parseTradeCsv(csv);
    const report = computeGains(trades, "FIFO");
    expect(report.sales[0].uncovered).toBeCloseTo(1, 9);
    expect(report.totalGain).toBeCloseTo(20000, 6); // 30000 proceeds − 10000 known basis
  });

  it("reports bad rows and parses the bundled sample", () => {
    const bad = parseTradeCsv(`Date,Asset,Side,Amount,Price\nnot-a-date,BTC,buy,1,100`);
    expect(bad.trades).toHaveLength(0);
    expect(bad.errors.length).toBeGreaterThan(0);
    const sample = parseTradeCsv(SAMPLE_TRADE_CSV);
    expect(sample.errors).toEqual([]);
    expect(sample.trades.length).toBeGreaterThanOrEqual(6);
    const csvOut = gainsToCsv(computeGains(sample.trades, "FIFO"));
    expect(csvOut).toContain("date,asset,amount_sold");
  });
});

// ----------------------------------------------------------------------
// SLOW DRIP — accumulation math on fixed series
// ----------------------------------------------------------------------

function constantSeries(price: number, from: string, days: number): PricePoint[] {
  const out: PricePoint[] = [];
  const start = new Date(`${from}T00:00:00Z`);
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    out.push({ date: d.toISOString().slice(0, 10), close: price });
  }
  return out;
}

describe("dca backtester", () => {
  it("accumulates exactly on a flat series", () => {
    const series = constantSeries(100, "2024-01-01", 31);
    const r = runDca(series, { amount: 50, frequency: "weekly", start: "2024-01-01", end: "2024-01-31" });
    expect(r.purchases).toHaveLength(5); // Jan 1, 8, 15, 22, 29
    expect(r.totalInvested).toBe(250);
    expect(r.totalUnits).toBeCloseTo(2.5, 9);
    expect(r.endValue).toBeCloseTo(250, 6);
    expect(r.gain).toBeCloseTo(0, 6);
    expect(r.lumpSum.units).toBeCloseTo(2.5, 9);
  });

  it("matches hand-computed units on a rising geometric series", () => {
    const series: PricePoint[] = [
      { date: "2024-01-01", close: 100 },
      { date: "2024-01-08", close: 110 },
      { date: "2024-01-15", close: 121 },
      { date: "2024-01-22", close: 133.1 },
      { date: "2024-01-29", close: 146.41 },
    ];
    const r = runDca(series, { amount: 100, frequency: "weekly", start: "2024-01-01", end: "2024-01-29" });
    // 100/100 + 100/110 + 100/121 + 100/133.1 + 100/146.41 ≈ 4.1699
    expect(r.totalUnits).toBeCloseTo(4.1699, 3);
    expect(r.endValue).toBeCloseTo(610.5, 0);
    // Lump sum: 500 at 100 → 5 units → 5 × 146.41.
    expect(r.lumpSum.endValue).toBeCloseTo(732.05, 2);
  });

  it("steps monthly from the start date", () => {
    const series = constantSeries(200, "2024-01-01", 90);
    const r = runDca(series, { amount: 200, frequency: "monthly", start: "2024-01-15", end: "2024-03-20" });
    expect(r.purchases.map((p) => p.date)).toEqual(["2024-01-15", "2024-02-15", "2024-03-15"]);
    expect(r.totalUnits).toBeCloseTo(3, 9);
  });
});

// ----------------------------------------------------------------------
// POCKET WATCH + SMALL CHANGE
// ----------------------------------------------------------------------

describe("portfolio + sats math", () => {
  it("values holdings and computes gains; missing prices stay null", () => {
    const valued = valueHoldings(
      [
        { id: "1", symbol: "BTC", amount: 0.5, costBasis: 20000 },
        { id: "2", symbol: "DOGE", amount: 1000 },
      ],
      new Map([["BTC", { price: 30000, source: "live" as const }]])
    );
    expect(valued[0].value).toBe(15000);
    expect(valued[0].gain).toBe(5000);
    expect(valued[1].value).toBeNull();
  });

  it("converts denominations exactly", () => {
    expect(btcToSats(1)).toBe(100_000_000);
    expect(satsToBtc(100_000_000)).toBe(1);
    expect(satsToUsd(500_000, 60_000)).toBe(300);
    expect(usdToSats(300, 60_000)).toBe(500_000);
  });
});

// ----------------------------------------------------------------------
// SPELL CHECK — spec vectors
// ----------------------------------------------------------------------

describe("address validator", () => {
  it("accepts the famous valid addresses", async () => {
    const genesis = await validateBitcoinAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
    expect(genesis.valid).toBe(true);
    expect(genesis.kind).toContain("P2PKH");
    expect((await validateBitcoinAddress("3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy")).valid).toBe(true);
    const segwit = await validateBitcoinAddress("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4");
    expect(segwit.valid).toBe(true);
    expect(segwit.kind).toContain("SegWit");
    const taproot = await validateBitcoinAddress("bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297");
    expect(taproot.valid).toBe(true);
    expect(taproot.kind).toContain("Taproot");
    expect((await validateBitcoinAddress(PRACTICE_RECEIVE_ADDRESS)).kind).toContain("Testnet");
  });

  it("rejects one-character corruptions", async () => {
    expect((await validateBitcoinAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb")).valid).toBe(false);
    expect((await validateBitcoinAddress("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5")).valid).toBe(false);
  });

  it("runs the EIP-55 spec vectors", () => {
    for (const a of [
      "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
      "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
      "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB",
      "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb",
    ]) {
      const v = validateEthereumAddress(a);
      expect(v.valid, a).toBe(true);
      expect(v.checksummed).toBe(true);
    }
    expect(validateEthereumAddress("0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed").valid).toBe(true);
    expect(validateEthereumAddress("0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed").valid).toBe(false);
    expect(validateEthereumAddress("0x123").valid).toBe(false);
  });

  it("dispatches by shape and rejects garbage", async () => {
    expect((await validateAddress("")).valid).toBe(false);
    expect((await validateAddress("hello world")).valid).toBe(false);
    expect((await validateAddress("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed")).chain).toBe("ethereum");
  });

  it("matches the published Keccak-256 and RIPEMD-160 empty-string vectors", () => {
    expect(keccak256Hex(new Uint8Array(0))).toBe("c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
    const enc = new TextEncoder();
    expect([...ripemd160(new Uint8Array(0))].map((b) => b.toString(16).padStart(2, "0")).join("")).toBe("9c1185a5c5e9fc54612808977ee8f548b2258d31");
    expect([...ripemd160(enc.encode("abc"))].map((b) => b.toString(16).padStart(2, "0")).join("")).toBe("8eb208f7e05d987a9b044a8e98c6b087f15a0bfc");
    expect([...ripemd160(enc.encode("The quick brown fox jumps over the lazy dog"))].map((b) => b.toString(16).padStart(2, "0")).join("")).toBe("37f332f68db77bd9d7edd4969571ad671cf9dd3b");
  });
});

// ----------------------------------------------------------------------
// PLAY MONEY — simulator state machine
// ----------------------------------------------------------------------

describe("practice wallet", () => {
  it("prices fees as vbytes × rate", () => {
    expect(estimatePracticeFeeSats("normal")).toBe(141 * 15);
    expect(estimatePracticeFeeSats("slow")).toBe(141 * 5);
  });

  it("sends, charges the fee, and refuses overspend", () => {
    const ok = practiceSend(PRACTICE_GENESIS, { to: PRACTICE_RECEIVE_ADDRESS, amountSats: 1_000_000, rate: "normal", id: "t1" });
    if ("error" in ok) throw new Error(ok.error);
    expect(ok.state.balanceSats).toBe(50_000_000 - 1_000_000 - 2115);
    expect(ok.tx.confirmations).toBe(0);
    const broke = practiceSend(PRACTICE_GENESIS, { to: PRACTICE_RECEIVE_ADDRESS, amountSats: 50_000_000, rate: "normal", id: "t2" });
    expect("error" in broke).toBe(true);
  });

  it("mines blocks and drips the faucet", () => {
    const dripped = practiceFaucet(PRACTICE_GENESIS, "f1");
    expect(dripped.balanceSats).toBe(PRACTICE_GENESIS.balanceSats + PRACTICE_FAUCET_SATS);
    const mined = minePracticeBlock(dripped);
    expect(mined.txs[0].confirmations).toBe(1);
    expect(mined.txs[1].confirmations).toBe(7);
  });

  it("recognizes testnet shapes and refuses mainnet ones", () => {
    expect(isTestnetAddressShape(PRACTICE_RECEIVE_ADDRESS)).toBe(true);
    expect(isTestnetAddressShape("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa")).toBe(false);
    expect(isTestnetAddressShape("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4")).toBe(false);
  });
});

// ----------------------------------------------------------------------
// X-RAY — transaction + PSBT decoding
// ----------------------------------------------------------------------

const GENESIS_TX_HEX =
  "01000000010000000000000000000000000000000000000000000000000000000000000000ffffffff4d04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73ffffffff0100f2052a01000000434104678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5fac00000000";

function buildUnsignedTx(): Uint8Array {
  const bytes: number[] = [];
  bytes.push(2, 0, 0, 0); // version
  bytes.push(1); // one input
  for (let i = 0; i < 32; i++) bytes.push(0x11); // prev txid
  bytes.push(0, 0, 0, 0); // vout 0
  bytes.push(0); // empty scriptSig
  bytes.push(0xff, 0xff, 0xff, 0xff); // sequence
  bytes.push(1); // one output
  bytes.push(0x90, 0x5f, 0x01, 0, 0, 0, 0, 0); // 90,000 sats LE
  bytes.push(22); // script length
  bytes.push(0x00, 0x14);
  for (let i = 0; i < 20; i++) bytes.push(0x22); // witness program
  bytes.push(0, 0, 0, 0); // locktime
  return new Uint8Array(bytes);
}

describe("transaction inspector", () => {
  it("decodes the genesis coinbase transaction to its famous txid", async () => {
    const tx = await decodeTransactionHex(GENESIS_TX_HEX);
    expect(tx.txid).toBe("4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b");
    expect(tx.coinbase).toBe(true);
    expect(tx.inputs).toHaveLength(1);
    expect(tx.outputs).toHaveLength(1);
    expect(tx.outputs[0].valueSats).toBe(5_000_000_000);
    expect(tx.outputs[0].type).toContain("P2PK");
  });

  it("derives SegWit addresses and computes fees from supplied input values", async () => {
    const raw = buildUnsignedTx();
    const tx = await decodeTransactionHex(Buffer.from(raw).toString("hex"));
    expect(tx.totalOutSats).toBe(90_000);
    expect(tx.outputs[0].type).toContain("P2WPKH");
    expect(tx.outputs[0].address).toMatch(/^bc1q/);
    const fee = feeFromInputValues(tx, [100_000]);
    expect(fee?.feeSats).toBe(10_000);
    expect(fee?.feeRateSatVb).toBeCloseTo(10_000 / tx.vsize, 6);
    expect(feeFromInputValues(tx, [null])).toBeNull();
    expect(feeFromInputValues(tx, [80_000])).toBeNull(); // negative fee is nonsense
  });

  it("labels change guesses with their reasoning", async () => {
    const tx = await decodeTransactionHex(Buffer.from(buildUnsignedTx()).toString("hex"));
    expect(guessChange(tx)[0].guess).toBe("unknown"); // single output
  });

  it("round-trips a minimal PSBT", async () => {
    const unsigned = buildUnsignedTx();
    const bytes: number[] = [0x70, 0x73, 0x62, 0x74, 0xff]; // "psbt" + separator
    bytes.push(1, 0x00, unsigned.length, ...unsigned, 0x00); // global map: unsigned tx
    bytes.push(0x00); // input map: empty
    bytes.push(0x00); // output map: empty
    const psbt = await decodePsbt(Buffer.from(new Uint8Array(bytes)).toString("base64"));
    expect(psbt.tx.totalOutSats).toBe(90_000);
    expect(psbt.globalKeyCount).toBe(1);
    expect(psbt.inputKeyCounts).toEqual([0]);
    await expect(decodePsbt("not base64 at all!!!")).rejects.toThrow();
  });

  it("rejects garbage hex with a plain-English error", async () => {
    await expect(decodeTransactionHex("zzzz")).rejects.toThrow(/hex/);
    expect(hexToBytes("abc")).toBeNull();
  });
});

// ----------------------------------------------------------------------
// JOHN HANCOCK — vectors anchored to private key 1's famous addresses.
// (Private key 1 is a public test constant that guards nothing; the
// signatures were produced offline for these tests and the signing code
// is not part of the shipped library.)
// ----------------------------------------------------------------------

const VECTOR_MESSAGE = "lousuper.dev test vector — nobody's keys, nobody's coins";

describe("signature verifier", () => {
  it("verifies a Bitcoin signed message for 1BgGZ9… (private key 1)", async () => {
    const v = await verifySignedMessage(
      "1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH",
      VECTOR_MESSAGE,
      "INkM1iXuh904ZW3ZXPefZfYPcnO2fTCW5ovYHk9TQmkfJ+gMnKtBqxhnN481r5M3U/PVGPg+4Cy2QU1lcmVKYcg="
    );
    expect(v.valid).toBe(true);
    expect(v.recoveredAddress).toBe("1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH");
  });

  it("fails the same signature against a tampered message", async () => {
    const v = await verifySignedMessage(
      "1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH",
      VECTOR_MESSAGE + "!",
      "INkM1iXuh904ZW3ZXPefZfYPcnO2fTCW5ovYHk9TQmkfJ+gMnKtBqxhnN481r5M3U/PVGPg+4Cy2QU1lcmVKYcg="
    );
    expect(v.valid).toBe(false);
  });

  it("answers BIP-322 honestly for SegWit addresses", async () => {
    const v = await verifySignedMessage("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", VECTOR_MESSAGE, "AAAA");
    expect(v.valid).toBe(false);
    expect(v.error).toContain("BIP-322");
  });

  it("verifies an Ethereum personal_sign for 0x7E5F… (private key 1)", async () => {
    const v = await verifySignedMessage(
      "0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf",
      VECTOR_MESSAGE,
      "0x76379164d76028c3a2e7f3078feb6c23975e57e2495bbe60d5c33571b55896702f59476258fe8603df46b81a44e0358c06dffd87464fe7934025aadfca13e2a71b"
    );
    expect(v.valid).toBe(true);
    expect(v.recoveredAddress?.toLowerCase()).toBe("0x7e5f4552091a69125d5dfcb7b8c2659029395bdf");
  });

  it("recovers a different address when the claim is wrong", async () => {
    const v = await verifySignedMessage(
      "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
      VECTOR_MESSAGE,
      "0x76379164d76028c3a2e7f3078feb6c23975e57e2495bbe60d5c33571b55896702f59476258fe8603df46b81a44e0358c06dffd87464fe7934025aadfca13e2a71b"
    );
    expect(v.valid).toBe(false);
    expect(v.recoveredAddress?.toLowerCase()).toBe("0x7e5f4552091a69125d5dfcb7b8c2659029395bdf");
  });
});

// ----------------------------------------------------------------------
// THE SHORTLIST + guides — data integrity
// ----------------------------------------------------------------------

describe("wallet directory + guides", () => {
  it("every directory entry is sourced and linked", () => {
    expect(WALLET_DIRECTORY).toHaveLength(10);
    for (const w of WALLET_DIRECTORY) {
      expect(w.url).toMatch(/^https:\/\//);
      expect(w.sourceNote.length).toBeGreaterThan(10);
      expect(w.openness.length).toBeGreaterThan(10);
      expect(w.watchOut.length).toBeGreaterThan(10);
    }
    expect(WALLET_CRITERIA).toHaveLength(5);
  });

  it("the Ten Scams guide carries exactly ten told scams", () => {
    const guide = getGuide("the-ten-scams");
    expect(guide).toBeTruthy();
    const scams = guide!.sections.filter((s) => s.tell && s.habit);
    expect(scams).toHaveLength(10);
  });

  it("all four guides exist and end at real shelf tools", () => {
    expect(CRYPTO_GUIDES).toHaveLength(4);
    const slugs = new Set(TOOLS.map((t) => t.slug));
    for (const g of CRYPTO_GUIDES) {
      expect(slugs.has(g.slug)).toBe(true);
      expect(g.endLinks.length).toBeGreaterThanOrEqual(2);
      for (const link of g.endLinks) expect(slugs.has(link.slug), `${g.slug} → ${link.slug}`).toBe(true);
      expect(g.sections.length).toBeGreaterThanOrEqual(4);
    }
  });
});
