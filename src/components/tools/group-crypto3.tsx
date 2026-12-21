"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ActionButton, ErrorBox, Field, StatGrid, inputClass } from "@/components/ui";
import { validateEthereumAddress } from "@/lib/tools/crypto";
import {
  SIM_ACCOUNT,
  SIM_FRIEND,
  TEACHING_TOKEN_SOURCE,
  TESTNETS,
  analyzeTokenomics,
  assertTestnetChain,
  buildUnlockTimeline,
  bucketTokens,
  connectWallet,
  currentChainId,
  deployWithWallet,
  fromRawUnits,
  getInjectedProvider,
  getTestnet,
  readBalance,
  simulateDeploy,
  simulateTransfer,
  switchToTestnet,
  toRawUnits,
  transferWithWallet,
  unlockedFraction,
  unlockedTokens,
  type AllocationBucket,
  type SimToken,
  type TokenConfig,
} from "@/lib/tools/coinlab";
import { SeedRuleNote } from "./group-crypto";

// ----------------------------------------------------------------------
// MINT CONDITION — The Coin Lab (testnet-only token deployment, taught)
// ----------------------------------------------------------------------

interface Deployed {
  txHash: string;
  contractAddress: string;
  config: TokenConfig;
  simulated: boolean;
}

export function CoinLab() {
  const [mode, setMode] = useState<"wallet" | "sim">("sim");
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState<number | null>(null);
  const [targetChain, setTargetChain] = useState(11155111);
  const [name, setName] = useState("Tutorial Token");
  const [symbol, setSymbol] = useState("TUT");
  const [supply, setSupply] = useState("1000000");
  const [decimals, setDecimals] = useState(18);
  const [deployed, setDeployed] = useState<Deployed | null>(null);
  const [simToken, setSimToken] = useState<SimToken | null>(null);
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [balances, setBalances] = useState<{ mine: string; other: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeChain = mode === "wallet" ? chainId : targetChain;
  const testnet = activeChain !== null ? getTestnet(activeChain) : undefined;

  function config(): TokenConfig | null {
    if (!name.trim() || !symbol.trim()) {
      setError("Give the token a name and a symbol — even a pretend token needs both.");
      return null;
    }
    if (!/^\d+$/.test(supply.trim()) || BigInt(supply.trim() || "0") <= BigInt(0)) {
      setError("Supply must be a whole number above zero.");
      return null;
    }
    return { name: name.trim(), symbol: symbol.trim().toUpperCase(), supplyWhole: BigInt(supply.trim()), decimals };
  }

  async function connect() {
    setError(null);
    setNotice(null);
    const provider = getInjectedProvider();
    if (!provider) {
      setError("No browser wallet found on this device. That's fine — simulation mode teaches the identical steps with pretend transactions. Install a wallet (from THE SHORTLIST's world) and come back for the live testnet run.");
      setMode("sim");
      return;
    }
    try {
      const { account: acc, chainId: chain } = await connectWallet(provider);
      setAccount(acc);
      setChainId(chain);
      try {
        assertTestnetChain(chain);
        setNotice(`Connected on ${getTestnet(chain)?.name}. Your wallet holds the keys; this page can only ask it to sign.`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "That chain is refused.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The wallet declined the connection.");
    }
  }

  async function switchChain() {
    const provider = getInjectedProvider();
    if (!provider) return;
    setError(null);
    try {
      await switchToTestnet(provider, targetChain);
      const chain = await currentChainId(provider);
      setChainId(chain);
      setNotice(`Wallet is on ${getTestnet(chain)?.name ?? chain}. Testnet coins there are worthless by design — the perfect lab material.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The wallet declined the switch.");
    }
  }

  async function deploy() {
    const cfg = config();
    if (!cfg) return;
    setError(null);
    setNotice(null);
    if (mode === "sim") {
      const { token, txHash } = simulateDeploy(cfg, SIM_ACCOUNT);
      setSimToken(token);
      setDeployed({ txHash, contractAddress: token.contractAddress, config: cfg, simulated: true });
      setBalances({ mine: fromRawUnits(BigInt(token.balances[SIM_ACCOUNT]), cfg.decimals), other: "0" });
      setNotice("Simulated deployment complete — pretend hash, pretend address, real lesson: the entire supply was minted to the deployer in the constructor, and this contract has no mint function, so that number can never grow.");
      return;
    }
    const provider = getInjectedProvider();
    if (!provider || !account || chainId === null) {
      setError("Connect your wallet first (step 1).");
      return;
    }
    setBusy(true);
    try {
      const { txHash, contractAddress } = await deployWithWallet(provider, account, chainId, cfg);
      setDeployed({ txHash, contractAddress, config: cfg, simulated: false });
      setNotice("Deployment transaction sent. The address was computed locally from your account and nonce — open the explorer link and watch it land. The full supply now sits in your wallet, minted by the constructor.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The deployment didn't go through — the wallet will have its own wording for why.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshBalances() {
    if (!deployed) return;
    if (deployed.simulated && simToken) {
      setBalances({
        mine: fromRawUnits(BigInt(simToken.balances[SIM_ACCOUNT] ?? "0"), simToken.decimals),
        other: fromRawUnits(BigInt(simToken.balances[SIM_FRIEND] ?? "0"), simToken.decimals),
      });
      return;
    }
    const provider = getInjectedProvider();
    if (!provider || !account) return;
    try {
      const mine = await readBalance(provider, deployed.contractAddress, account);
      const otherAddr = transferTo.trim();
      const other = /^0x[0-9a-fA-F]{40}$/.test(otherAddr) ? await readBalance(provider, deployed.contractAddress, otherAddr) : null;
      setBalances({ mine: fromRawUnits(mine, deployed.config.decimals), other: other !== null ? fromRawUnits(other, deployed.config.decimals) : "—" });
    } catch {
      setError("Couldn't read balances yet — the deployment may still be mining. Give it a few seconds and refresh again.");
    }
  }

  async function transfer() {
    if (!deployed) return;
    setError(null);
    setNotice(null);
    let amountRaw: bigint;
    try {
      amountRaw = toRawUnits(transferAmount || "0", deployed.config.decimals);
    } catch {
      setError("That amount doesn't parse — use a plain number like 250 or 12.5.");
      return;
    }
    if (amountRaw <= BigInt(0)) {
      setError("Enter an amount above zero.");
      return;
    }
    if (deployed.simulated && simToken) {
      const result = simulateTransfer(simToken, SIM_ACCOUNT, SIM_FRIEND, amountRaw);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setSimToken(result.token);
      setBalances({
        mine: fromRawUnits(BigInt(result.token.balances[SIM_ACCOUNT]), simToken.decimals),
        other: fromRawUnits(BigInt(result.token.balances[SIM_FRIEND] ?? "0"), simToken.decimals),
      });
      setNotice(`Simulated transfer sent to ${SIM_FRIEND}. Hash ${result.txHash.slice(0, 18)}… — pretend, like everything in this mode.`);
      return;
    }
    const provider = getInjectedProvider();
    if (!provider || !account || chainId === null) return;
    const verdict = await validateEthereumAddress(transferTo);
    if (!verdict.valid) {
      setError(`That recipient address fails SPELL CHECK: ${verdict.error ?? "invalid"}. This is exactly the pause the validator exists for.`);
      return;
    }
    setBusy(true);
    try {
      const txHash = await transferWithWallet(provider, account, chainId, deployed.contractAddress, transferTo.trim(), amountRaw);
      setNotice(`Transfer sent: ${txHash}. Your wallet signed it — this page never saw a key. Refresh balances once it mines.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The transfer didn't go through.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <SeedRuleNote />
      <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
        <strong>Testnets only — enforced in code, not just promised.</strong> The Lab refuses mainnet chain IDs outright. Testnet
        coins are worthless by design, and that worthlessness is the safety feature: every mechanic here is real, and none of it
        can cost anyone a cent.
      </div>

      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-zinc-50">Step 1 — Pick your mode and connect</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode("wallet")} className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${mode === "wallet" ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-200"}`}>
            My browser wallet (live testnet)
          </button>
          <button type="button" onClick={() => setMode("sim")} className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${mode === "sim" ? "bg-cyan-400 text-void" : "border border-line bg-pane2 text-zinc-200"}`}>
            Simulation (no wallet needed)
          </button>
        </div>
        {mode === "wallet" ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton primary onClick={connect}>
                Connect wallet
              </ActionButton>
              {account && <span className="break-all font-mono text-xs text-zinc-300">{account}</span>}
              {chainId !== null && (
                <span className={`rounded-full border px-2 py-0.5 text-[11px] uppercase tracking-widest ${testnet ? "border-emerald-400/50 text-emerald-300" : "border-red-500/50 text-red-300"}`}>
                  chain {chainId} — {testnet ? testnet.name : "NOT A TEACHING TESTNET"}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-zinc-400" htmlFor="coinlab-chain">
                Teaching testnet
              </label>
              <select id="coinlab-chain" className={inputClass + " w-56"} value={targetChain} onChange={(e) => setTargetChain(Number(e.target.value))}>
                {TESTNETS.map((t) => (
                  <option key={t.chainId} value={t.chainId}>
                    {t.name} ({t.chainId})
                  </option>
                ))}
              </select>
              <ActionButton onClick={switchChain}>Ask wallet to switch</ActionButton>
              {testnet?.faucet && (
                <a className="text-xs text-cyan-300 underline" href={testnet.faucet} target="_blank" rel="noreferrer">
                  Get free testnet coins from a faucet ↗
                </a>
              )}
            </div>
            <p className="text-xs text-zinc-500">
              Connecting only ever shares your public address. Signing stays inside your wallet&apos;s own prompts — if anything on
              this page ever asked for a seed phrase, it wouldn&apos;t be this page anymore. Close it.
            </p>
          </div>
        ) : (
          <p className="text-sm text-zinc-300">
            Simulation mode: every step below runs with pretend transactions and says so. You&apos;ll design the same token, sign
            the same shapes of transaction, and read the same balances — the only fake thing is the money, which on a testnet was
            fake anyway.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-zinc-50">Step 2 — Design the token</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Name">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={48} />
          </Field>
          <Field label="Symbol">
            <input className={inputClass} value={symbol} onChange={(e) => setSymbol(e.target.value)} maxLength={11} />
          </Field>
          <Field label="Total supply (whole tokens)">
            <input className={inputClass} inputMode="numeric" value={supply} onChange={(e) => setSupply(e.target.value)} />
          </Field>
          <Field label="Decimals">
            <input className={inputClass} type="number" min={0} max={18} value={decimals} onChange={(e) => setDecimals(Math.max(0, Math.min(18, Number(e.target.value) || 0)))} />
          </Field>
        </div>
        <p className="text-sm text-zinc-400">
          Decimals are how divisible the token is: 18 (the standard) means the supply is stored as supply × 10<sup>18</sup> raw
          units, so fractions exist. Set 0 and your token only moves in whole units — some famous tokens do exactly that. The
          supply you pick is minted <em>once</em>, to you, at deployment: the teaching contract has no mint function and no owner,
          so nobody — including you — can ever print more. When a real token&apos;s page brags about its supply, this is the
          question to ask: <em>can the contract make more, and whose key says so?</em>
        </p>
        <details className="rounded-lg border border-line bg-pane p-3">
          <summary className="cursor-pointer font-display text-sm font-semibold text-zinc-100">Read the whole contract before you deploy it (61 lines — that&apos;s the point)</summary>
          <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-300">{TEACHING_TOKEN_SOURCE}</pre>
          <p className="mt-2 text-xs text-zinc-500">
            Original code, written for this Lab from the EIP-20 specification, MIT-licensed like the patterns it follows. The
            bytecode the Deploy button sends is exactly this source, compiled with solc 0.8.26 — recompile it yourself and compare.
          </p>
        </details>
      </section>

      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-zinc-50">Step 3 — Deploy it</h3>
        <ActionButton primary onClick={deploy}>
          {busy ? "Waiting for your wallet…" : deployed ? "Deploy again (a fresh token)" : mode === "sim" ? "Deploy (simulated)" : "Deploy — wallet will ask you to sign"}
        </ActionButton>
        {deployed && (
          <div className="space-y-2 rounded-lg border border-line bg-pane p-3 text-sm">
            <p>
              <span className="text-zinc-400">Contract:</span> <span className="break-all font-mono text-zinc-100">{deployed.contractAddress}</span>
              {deployed.simulated && <span className="ml-2 rounded-full border border-fuchsia-400/50 px-2 py-0.5 text-[11px] uppercase tracking-widest text-fuchsia-300">simulated</span>}
            </p>
            <p>
              <span className="text-zinc-400">Deploy tx:</span> <span className="break-all font-mono text-xs text-zinc-300">{deployed.txHash}</span>
            </p>
            {!deployed.simulated && testnet && (
              <p className="flex flex-wrap gap-3">
                <a className="text-cyan-300 underline" href={`${testnet.explorer}/address/${deployed.contractAddress}`} target="_blank" rel="noreferrer">
                  Watch the contract on {testnet.name}&apos;s explorer ↗
                </a>
                <a className="text-cyan-300 underline" href={`${testnet.explorer}/tx/${deployed.txHash}`} target="_blank" rel="noreferrer">
                  The deploy transaction ↗
                </a>
              </p>
            )}
            <p className="text-zinc-400">
              On the explorer, find the <strong>Transfer event from the zero address</strong> — that&apos;s the mint, the moment the
              supply came into existence — and the contract&apos;s read page, where anyone can query balances without asking
              anyone. Everything an explorer shows is public by design; that transparency is the technology.
            </p>
          </div>
        )}
      </section>

      {deployed && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-zinc-50">Step 4 — Move some tokens</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label={deployed.simulated ? "Recipient" : "Recipient address (a second account of yours, ideally)"}>
                {deployed.simulated ? (
                  <input className={inputClass} value={SIM_FRIEND} readOnly />
                ) : (
                  <input className={inputClass + " font-mono"} value={transferTo} onChange={(e) => setTransferTo(e.target.value)} placeholder="0x…" spellCheck={false} />
                )}
              </Field>
            </div>
            <Field label={`Amount (${deployed.config.symbol})`}>
              <input className={inputClass} value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} placeholder="250" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionButton primary onClick={transfer}>
              {busy ? "Waiting for your wallet…" : deployed.simulated ? "Transfer (simulated)" : "Transfer — wallet signs"}
            </ActionButton>
            <ActionButton onClick={refreshBalances}>Refresh balances</ActionButton>
          </div>
          {balances && (
            <StatGrid
              stats={[
                { label: deployed.simulated ? "Your balance (simulated)" : "Your balance", value: `${balances.mine} ${deployed.config.symbol}` },
                { label: "Recipient balance", value: `${balances.other} ${deployed.config.symbol}` },
                { label: "Total supply (fixed forever)", value: `${supply} ${deployed.config.symbol}` },
              ]}
            />
          )}
          <p className="text-sm text-zinc-400">
            Notice what just happened mechanically: no server of ours was involved, no account existed anywhere, and the
            “transfer” was your key signing an instruction to a contract that keeps the ledger. That is the whole technology,
            end to end — you&apos;ve now operated every layer of it. The Tokenomics Worksheet (THE SPLIT) in this workshop covers
            the other half of launching a token: deciding who gets what, and when they can sell it.
          </p>
        </section>
      )}
      <ErrorBox message={error} />
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
          {notice}
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// THE SPLIT — Tokenomics Worksheet (vesting calculator folded in)
// ----------------------------------------------------------------------

let bucketSeq = 100;

export function TokenomicsWorksheet() {
  const [supplyInput, setSupplyInput] = useState("1000000000");
  const [buckets, setBuckets] = useState<AllocationBucket[]>(() => [
    { id: "team", name: "Team", pct: 20, cliffMonths: 6, vestingMonths: 24 },
    { id: "investors", name: "Investors", pct: 15, cliffMonths: 3, vestingMonths: 18 },
    { id: "liquidity", name: "Liquidity", pct: 10, cliffMonths: 0, vestingMonths: 0 },
    { id: "community", name: "Community rewards", pct: 35, cliffMonths: 0, vestingMonths: 36 },
    { id: "treasury", name: "Treasury", pct: 20, cliffMonths: 0, vestingMonths: 48 },
  ]);
  const [probeMonth, setProbeMonth] = useState(12);

  const totalSupply = Number(supplyInput.replace(/[^0-9.]/g, "")) || 0;
  const horizon = Math.min(120, Math.max(24, ...buckets.map((b) => b.vestingMonths)));
  const timeline = useMemo(() => buildUnlockTimeline(buckets, totalSupply, horizon), [buckets, totalSupply, horizon]);
  const analysis = useMemo(() => analyzeTokenomics(buckets, totalSupply), [buckets, totalSupply]);

  const chart = useMemo(() => {
    const W = 640;
    const H = 200;
    const pts = timeline.map((p) => `${((p.month / horizon) * W).toFixed(1)},${(H - (p.unlockedPct / 100) * H).toFixed(1)}`).join(" ");
    return { pts, W, H };
  }, [timeline, horizon]);

  function updateBucket(id: string, patch: Partial<AllocationBucket>) {
    setBuckets(buckets.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  const fmtTokens = (n: number) => Math.round(n).toLocaleString("en-US");

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-zinc-300">
        Tokenomics is two decisions wearing a trench coat: <strong>who gets what</strong> (allocation) and{" "}
        <strong>when they can sell it</strong> (vesting). This worksheet does the math for both — including the vesting
        calculator, which lives right here as the per-bucket unlock table and the probe month below rather than as a separate
        tool saying the same numbers twice. Math only: no prices, no predictions, no advice.
      </p>
      <Field label="Total supply (tokens)">
        <input className={inputClass + " w-64"} value={supplyInput} onChange={(e) => setSupplyInput(e.target.value)} inputMode="numeric" />
      </Field>

      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
              <th className="px-3 py-2">Bucket</th>
              <th className="px-3 py-2">% of supply</th>
              <th className="px-3 py-2">Tokens</th>
              <th className="px-3 py-2">Cliff (months)</th>
              <th className="px-3 py-2">Vesting (months total)</th>
              <th className="px-3 py-2">Unlocked at month {probeMonth}</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.id} className="border-b border-line/60 last:border-0">
                <td className="px-3 py-2">
                  <input className={inputClass} value={b.name} onChange={(e) => updateBucket(b.id, { name: e.target.value })} aria-label="Bucket name" />
                </td>
                <td className="px-3 py-2">
                  <input className={inputClass + " w-20"} type="number" min={0} max={100} step="any" value={b.pct} onChange={(e) => updateBucket(b.id, { pct: Number(e.target.value) || 0 })} aria-label="Percent of supply" />
                </td>
                <td className="px-3 py-2 font-mono">{fmtTokens(bucketTokens(b, totalSupply))}</td>
                <td className="px-3 py-2">
                  <input className={inputClass + " w-20"} type="number" min={0} max={120} value={b.cliffMonths} onChange={(e) => updateBucket(b.id, { cliffMonths: Math.max(0, Number(e.target.value) || 0) })} aria-label="Cliff months" />
                </td>
                <td className="px-3 py-2">
                  <input className={inputClass + " w-20"} type="number" min={0} max={120} value={b.vestingMonths} onChange={(e) => updateBucket(b.id, { vestingMonths: Math.max(0, Number(e.target.value) || 0) })} aria-label="Vesting months" />
                </td>
                <td className="px-3 py-2 font-mono">
                  {fmtTokens(unlockedTokens(b, totalSupply, probeMonth))} ({(unlockedFraction(b, probeMonth) * 100).toFixed(0)}%)
                </td>
                <td className="px-3 py-2">
                  <button type="button" className="text-xs text-zinc-400 underline" onClick={() => setBuckets(buckets.filter((x) => x.id !== b.id))}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton
          onClick={() => setBuckets([...buckets, { id: `bucket-${bucketSeq++}`, name: "New bucket", pct: 0, cliffMonths: 0, vestingMonths: 12 }])}
        >
          Add a bucket
        </ActionButton>
        <span className={`text-sm ${analysis.pctOk ? "text-emerald-300" : "text-amber-300"}`}>
          Buckets add to {analysis.pctSum.toFixed(1)}%{analysis.pctOk ? " — exactly 100." : " — a real tokenomics page must add to 100."}
        </span>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          Probe month
          <input className={inputClass + " w-20"} type="number" min={0} max={120} value={probeMonth} onChange={(e) => setProbeMonth(Math.max(0, Math.min(120, Number(e.target.value) || 0)))} />
        </label>
      </div>

      <div className="rounded-lg border border-line bg-pane p-3">
        <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="w-full" role="img" aria-label="Cumulative unlocked percentage of supply over time">
          <polyline points={chart.pts} fill="none" stroke="#f7931a" strokeWidth="2" />
        </svg>
        <p className="mt-2 text-xs text-zinc-400">
          Cumulative unlocked share of total supply, month 0 to {horizon}. Steps up are cliffs; slopes are linear vesting. This
          curve — not the launch-day chart — is the token&apos;s real supply story.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-pane p-4">
        <h3 className="font-display text-sm font-semibold text-zinc-100">Who can dump when — the plain-English readout</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-zinc-300">
          {analysis.readouts.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">
          “Unlocked” means free to sell — it doesn&apos;t mean the holder will. But every famous token collapse has this chart
          underneath it, published in advance, unread. You now know how to read one. (Launched a token in the{" "}
          <Link className="text-cyan-300 underline" href="/tools/coin-lab">
            Coin Lab
          </Link>
          ? Its supply is fixed with no vesting at all — the simplest tokenomics there is, and this worksheet shows why most
          projects choose something more complicated.)
        </p>
      </div>
    </div>
  );
}
