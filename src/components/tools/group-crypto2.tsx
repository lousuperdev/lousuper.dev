"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ActionButton, ErrorBox, Field, StatGrid, inputClass, textareaClass } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";
import {
  PRACTICE_FAUCET_SATS,
  PRACTICE_GENESIS,
  PRACTICE_RATES,
  PRACTICE_RECEIVE_ADDRESS,
  WALLET_CRITERIA,
  WALLET_DIRECTORY,
  decodePsbt,
  decodeTransactionHex,
  estimatePracticeFeeSats,
  feeFromInputValues,
  formatSats,
  guessChange,
  isTestnetAddressShape,
  minePracticeBlock,
  practiceFaucet,
  practiceSend,
  satsToBtc,
  validateBitcoinAddress,
  verifySignedMessage,
  type DecodedTx,
  type PracticeRateKey,
  type PracticeState,
  type SignatureVerdict,
} from "@/lib/tools/crypto";
import { SeedRuleNote } from "./group-crypto";

const PRACTICE_KEY = "lousuper:practice-wallet-v1";

// ----------------------------------------------------------------------
// PLAY MONEY — Practice Wallet (testnet simulator; no real keys exist here)
// ----------------------------------------------------------------------

export function PracticeWallet() {
  const [state, setState] = useStoredState<PracticeState>(PRACTICE_KEY, PRACTICE_GENESIS);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<PracticeRateKey>("normal");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const feeSats = estimatePracticeFeeSats(rate);

  async function send() {
    setError(null);
    setNotice(null);
    const target = to.trim();
    if (!isTestnetAddressShape(target)) {
      setError("That doesn't look like a testnet address (they start with tb1, m, n, or 2). This practice wallet can only send to test addresses — mainnet addresses are refused on purpose.");
      return;
    }
    const verdict = await validateBitcoinAddress(target);
    if (!verdict.valid) {
      setError(`That testnet address fails its checksum: ${verdict.error}`);
      return;
    }
    const amountSats = Math.round(Number(amount) * 100_000_000);
    const result = practiceSend(state, { to: target, amountSats, rate, id: `send-${Date.now()}` });
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setState(result.state);
    setAmount("");
    setNotice("Sent — in the simulator. Watch it sit at 0 confirmations, then mine a block and see what changes.");
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-fuchsia-400/50 bg-fuchsia-400/10 px-3 py-2 text-sm text-fuchsia-100">
        <strong>TESTNET — play money only.</strong> This is a simulator: no real keys exist here, nothing you do can touch a
        real coin, and that is exactly the point. Real testnet coins are worth nothing by design; real learning about fees,
        addresses, and confirmations is the whole harvest.
      </div>
      <StatGrid
        stats={[
          { label: "Practice balance", value: `${formatSats(state.balanceSats)} sats (${satsToBtc(state.balanceSats)} tBTC)` },
          { label: "Transactions", value: String(state.txs.length) },
          { label: "Network", value: "Bitcoin testnet (simulated)" },
        ]}
      />
      <div className="rounded-lg border border-line bg-pane p-3">
        <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Your practice receive address</p>
        <p className="mt-1 break-all font-mono text-sm text-zinc-100">{PRACTICE_RECEIVE_ADDRESS}</p>
        <p className="mt-1 text-xs text-zinc-500">
          This is the testnet encoding of the witness program from the BIP-173 specification&apos;s famous example — it belongs
          to nobody, which makes it perfect for rehearsal. Real testnet wallets generate their own; the shape is what
          you&apos;re learning.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <ActionButton
            onClick={() => {
              setState(practiceFaucet(state, `faucet-${Date.now()}`));
              setNotice(`Faucet drip requested: ${formatSats(PRACTICE_FAUCET_SATS)} play sats are on their way, unconfirmed. On the real testnet you'd paste your address into a faucet site — same ritual, slower water.`);
              setError(null);
            }}
          >
            Request a faucet drip (+0.1 tBTC, simulated)
          </ActionButton>
          <ActionButton
            onClick={() => {
              setState(minePracticeBlock(state));
              setNotice("Block mined. Every transaction just gained a confirmation — on the real network this happens about every ten minutes, and six is the traditional 'settled' line for large amounts.");
              setError(null);
            }}
          >
            ⛏ Mine a block (simulate)
          </ActionButton>
          <ActionButton
            onClick={() => {
              setState(PRACTICE_GENESIS);
              setNotice("Fresh wallet: balance and history reset to the starting drip.");
              setError(null);
            }}
          >
            Reset the wallet
          </ActionButton>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Real testnet coins come from public faucets — the{" "}
          <a className="text-cyan-300 underline" href="https://en.bitcoin.it/wiki/Testnet" target="_blank" rel="noreferrer">
            Bitcoin Wiki&apos;s testnet page
          </a>{" "}
          keeps the list, and{" "}
          <a className="text-cyan-300 underline" href="https://mempool.space/testnet" target="_blank" rel="noreferrer">
            mempool.space/testnet
          </a>{" "}
          is where you&apos;d watch a real one confirm.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-pane p-3">
        <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Send play money</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field label="To (testnet address)">
              <input className={inputClass + " font-mono"} value={to} onChange={(e) => setTo(e.target.value)} placeholder="tb1… / m… / n… / 2…" spellCheck={false} />
            </Field>
          </div>
          <Field label="Amount (tBTC)">
            <input className={inputClass} type="number" min="0" step="0.001" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.05" />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-400">Fee speed:</span>
          {(Object.keys(PRACTICE_RATES) as PracticeRateKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setRate(k)}
              className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${rate === k ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-200"}`}
            >
              {k} — {PRACTICE_RATES[k]} sat/vB ≈ {formatSats(estimatePracticeFeeSats(k))} sats
            </button>
          ))}
          <span className="text-xs text-zinc-500">Estimated fee for a typical 141-vbyte SegWit spend: {formatSats(feeSats)} sats. Fees buy block space, not distance — a send to next door costs the same as a send to the moon.</span>
        </div>
        <div className="mt-3">
          <ActionButton primary onClick={send}>
            Send (simulated)
          </ActionButton>
        </div>
      </div>
      <ErrorBox message={error} />
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
          {notice}
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
              <th className="px-3 py-2">Direction</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Fee</th>
              <th className="px-3 py-2">With</th>
              <th className="px-3 py-2">Confirmations</th>
              <th className="px-3 py-2">Note</th>
            </tr>
          </thead>
          <tbody>
            {state.txs.map((t) => (
              <tr key={t.id} className="border-b border-line/60 last:border-0">
                <td className="px-3 py-2">{t.kind === "receive" ? "↓ in" : "↑ out"}</td>
                <td className="px-3 py-2 font-mono">{formatSats(t.amountSats)} sats</td>
                <td className="px-3 py-2 font-mono">{t.feeSats ? `${formatSats(t.feeSats)} sats` : "—"}</td>
                <td className="px-3 py-2 font-mono text-xs">{t.address.length > 24 ? `${t.address.slice(0, 12)}…${t.address.slice(-8)}` : t.address}</td>
                <td className="px-3 py-2 font-mono">{t.confirmations === 0 ? "0 — in the mempool" : t.confirmations}</td>
                <td className="px-3 py-2 text-zinc-400">{t.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------
// X-RAY — Transaction Inspector
// ----------------------------------------------------------------------

export function TransactionInspector() {
  const [mode, setMode] = useState<"tx" | "psbt">("tx");
  const [input, setInput] = useState("");
  const [tx, setTx] = useState<DecodedTx | null>(null);
  const [psbtNote, setPsbtNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [inputValues, setInputValues] = useState<string[]>([]);

  async function decode() {
    setError(null);
    setTx(null);
    setPsbtNote("");
    try {
      if (mode === "psbt") {
        const decoded = await decodePsbt(input);
        setTx(decoded.tx);
        setInputValues(decoded.tx.inputs.map(() => ""));
        setPsbtNote(
          `This PSBT wraps the unsigned transaction below. It carries ${decoded.globalKeyCount} global fields, and per-input metadata maps of ${decoded.inputKeyCounts.join(", ") || "0"} fields — that metadata (which wallets have signed, what the inputs are worth) is the whole point of the format: a transaction you can pass around to be reviewed and signed in stages.`
        );
      } else {
        const decoded = await decodeTransactionHex(input);
        setTx(decoded);
        setInputValues(decoded.inputs.map(() => ""));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't decode that.");
    }
  }

  const fee = useMemo(() => {
    if (!tx) return null;
    const values = inputValues.map((v) => (v.trim() === "" ? null : Number(v)));
    return feeFromInputValues(tx, values);
  }, [tx, inputValues]);

  const changes = useMemo(() => (tx ? guessChange(tx) : []), [tx]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["tx", "psbt"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${mode === m ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-200"}`}
          >
            {m === "tx" ? "Raw transaction (hex)" : "PSBT (base64)"}
          </button>
        ))}
      </div>
      <Field label={mode === "tx" ? "Raw transaction hex" : "PSBT, base64"}>
        <textarea className={textareaClass} rows={5} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} placeholder={mode === "tx" ? "0100000001…" : "cHNidP8…"} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={decode}>
          Decode it
        </ActionButton>
        {mode === "tx" && (
          <ActionButton
            onClick={() => {
              setInput(
                "01000000010000000000000000000000000000000000000000000000000000000000000000ffffffff4d04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73ffffffff0100f2052a01000000434104678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5fac00000000"
              );
            }}
          >
            Load the genesis block&apos;s coinbase transaction
          </ActionButton>
        )}
      </div>
      <ErrorBox message={error} />
      {psbtNote && <p className="rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-300">{psbtNote}</p>}
      {tx && (
        <div className="space-y-4">
          <StatGrid
            stats={[
              { label: "Transaction ID", value: tx.txid },
              { label: "Total out", value: `${formatSats(tx.totalOutSats)} sats (${satsToBtc(tx.totalOutSats)} BTC)` },
              { label: "Size", value: `${tx.sizeBytes} bytes · ${tx.vsize} vbytes` },
              { label: "Shape", value: `${tx.inputs.length} in / ${tx.outputs.length} out${tx.segwit ? " · SegWit" : ""}${tx.coinbase ? " · coinbase" : ""}` },
            ]}
          />
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">Inputs — where the money comes from</h3>
            <div className="space-y-2">
              {tx.inputs.map((i, idx) => (
                <div key={idx} className="rounded-lg border border-line bg-pane px-3 py-2 text-sm">
                  {i.coinbase ? (
                    <p>
                      <strong>Coinbase input.</strong> No previous transaction — this is brand-new money minted by a miner as the
                      block reward (plus fees). The “script” is free-form data; in the genesis block it carries a newspaper headline
                      Satoshi chose as a timestamp.
                    </p>
                  ) : (
                    <>
                      <p className="break-all font-mono text-xs text-zinc-300">
                        {i.prevTxId} · output #{i.vout}
                      </p>
                      <p className="mt-1 text-zinc-400">
                        {i.witness.length > 0 ? `SegWit spend — the signature lives in the witness (${i.witness.length} items).` : i.scriptSigHex ? "Legacy spend — the signature rides in the scriptSig." : "No signature data — this transaction hasn't been signed (yet)."}
                      </p>
                      <label className="mt-2 block text-xs text-zinc-500">
                        This input&apos;s value in sats (the raw transaction doesn&apos;t carry it — explorers look it up; so must we)
                        <input
                          className={inputClass + " mt-1 w-48"}
                          type="number"
                          min="0"
                          value={inputValues[idx] ?? ""}
                          onChange={(e) => {
                            const next = [...inputValues];
                            next[idx] = e.target.value;
                            setInputValues(next);
                          }}
                          placeholder="e.g. 150000"
                        />
                      </label>
                    </>
                  )}
                </div>
              ))}
            </div>
            {fee && (
              <p className="mt-2 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
                Fee: {formatSats(fee.feeSats)} sats — {fee.feeRateSatVb.toFixed(1)} sat/vbyte. Fees are simply inputs minus outputs;
                the difference is the miner&apos;s tip for block space.
              </p>
            )}
          </div>
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-zinc-100">Outputs — where the money goes</h3>
            <div className="space-y-2">
              {tx.outputs.map((o, idx) => (
                <div key={idx} className="rounded-lg border border-line bg-pane px-3 py-2 text-sm">
                  <p className="font-mono text-zinc-100">
                    {formatSats(o.valueSats)} sats ({satsToBtc(o.valueSats)} BTC)
                  </p>
                  <p className="text-zinc-300">{o.type}</p>
                  {o.address && <p className="break-all font-mono text-xs text-zinc-400">{o.address}</p>}
                  {o.opReturnText && <p className="font-mono text-xs text-zinc-400">Data: “{o.opReturnText}”</p>}
                  <p className="mt-1 text-xs text-zinc-500">
                    Change guess: <strong className="text-zinc-300">{changes[idx]?.guess}</strong> — {changes[idx]?.reason}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              Change detection is labeled a guess because it is one: wallets deliberately make change hard to spot, and this tool
              won&apos;t pretend otherwise. Locktime: {tx.locktime === 0 ? "0 — spendable immediately" : tx.locktime}.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// JOHN HANCOCK — Signature Verifier
// ----------------------------------------------------------------------

export function SignatureVerifier() {
  const [address, setAddress] = useState("");
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");
  const [verdict, setVerdict] = useState<SignatureVerdict | null>(null);
  const [busy, setBusy] = useState(false);

  async function verify() {
    setBusy(true);
    setVerdict(null);
    try {
      setVerdict(await verifySignedMessage(address, message, signature));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <SeedRuleNote />
      <Field label="Address the signature claims to come from (public)">
        <input className={inputClass + " font-mono"} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="1… (Bitcoin) or 0x… (Ethereum)" spellCheck={false} />
      </Field>
      <Field label="The exact message that was signed">
        <textarea className={textareaClass} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Character for character — signatures are literal-minded." spellCheck={false} />
      </Field>
      <Field label="The signature (public — safe to share, that's its job)">
        <textarea className={textareaClass} rows={3} value={signature} onChange={(e) => setSignature(e.target.value)} placeholder="Base64 for Bitcoin, 0x-hex for Ethereum" spellCheck={false} />
      </Field>
      <ActionButton primary onClick={verify}>
        {busy ? "Recovering the signer…" : "Verify the signature"}
      </ActionButton>
      {verdict && (
        <div role="status" className={`rounded-lg border px-3 py-2 text-sm ${verdict.valid ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-red-500/40 bg-red-500/10 text-red-300"}`}>
          {verdict.valid ? (
            <>
              <strong>Verified.</strong> Whoever holds the keys to {verdict.recoveredAddress} signed that exact message. That
              proves key control — not identity, not honesty, not that you should send anyone anything.
            </>
          ) : (
            <>
              <strong>Not verified.</strong> {verdict.error}
              {verdict.recoveredAddress && <> It recovers: <span className="break-all font-mono text-xs">{verdict.recoveredAddress}</span></>}
            </>
          )}
        </div>
      )}
      <p className="text-sm text-zinc-400">
        There is deliberately <strong>no field here for a private key</strong> — verification needs only public things: the
        address, the message, and the signature. A signature is a mathematical receipt: from it, the signer&apos;s public key can
        be <em>recovered</em> and compared with the claimed address. Bitcoin here means the classic format for legacy (1…)
        addresses; SegWit message signing (BIP-322) is a different standard and this tool says so rather than faking it.
      </p>
    </div>
  );
}

// ----------------------------------------------------------------------
// THE SHORTLIST — Wallet Directory
// ----------------------------------------------------------------------

export function WalletDirectory() {
  const [kind, setKind] = useState<"all" | "hardware" | "software">("all");
  const entries = WALLET_DIRECTORY.filter((w) => kind === "all" || w.kind === kind);
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-300">
        Curated, opinionated, and free of affiliate links — nobody paid to be here, and the links earn us nothing. Every
        openness claim names its source; verify us the way you&apos;d verify an address. Pair this page with the wallet guide
        (KEY POINTS) in this workshop before choosing.
      </p>
      <div className="flex gap-2">
        {(["all", "hardware", "software"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold capitalize ${kind === k ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-200"}`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {entries.map((w) => (
          <article key={w.name} className="rounded-lg border border-line bg-pane p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-zinc-50">{w.name}</h3>
              <span className="rounded-full border border-line px-2 py-0.5 text-[11px] uppercase tracking-widest text-zinc-400">{w.kind}</span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">{w.platforms}</p>
            <dl className="mt-3 space-y-2 text-sm leading-relaxed">
              <div>
                <dt className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Openness</dt>
                <dd className="text-zinc-200">{w.openness}</dd>
              </div>
              <div>
                <dt className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Best for</dt>
                <dd className="text-zinc-300">{w.bestFor}</dd>
              </div>
              <div>
                <dt className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Watch out</dt>
                <dd className="text-zinc-300">{w.watchOut}</dd>
              </div>
              <div>
                <dt className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Your own node?</dt>
                <dd className="text-zinc-300">{w.ownNode}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-zinc-500">
              Source: {w.sourceNote}{" "}
              <a className="text-cyan-300 underline" href={w.url} target="_blank" rel="noreferrer">
                Official site ↗
              </a>{" "}
              — type that address yourself rather than trusting any link, including ours.
            </p>
          </article>
        ))}
      </div>
      <div className="rounded-lg border border-line bg-pane p-4">
        <h3 className="font-display text-sm font-semibold text-zinc-100">The five questions, in order</h3>
        <ol className="mt-2 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-zinc-300">
          {WALLET_CRITERIA.map((c) => (
            <li key={c.title}>
              <strong className="text-zinc-100">{c.title}</strong>
              <br />
              {c.body}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-zinc-400">
          Running your own node for these wallets to talk to is its own stack — see THE VAULT in{" "}
          <Link className="text-cyan-300 underline" href="/stacks">
            Stacks
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
