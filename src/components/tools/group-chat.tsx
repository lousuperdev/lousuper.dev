"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { chatCost, chatCostTiers, TIER_REFERENCE_USERS } from "@/lib/tools/chatcost";
import { Field, inputClass, labelClass } from "@/components/ui";

const DEVOPS_COLOR = "#fb923c"; // DevOps & SRE workshop color

function fmtUsd(n: number): string {
  return "$" + n.toLocaleString("en-US");
}

export function ChatCostCalculator() {
  const [users, setUsers] = useState(100);
  const [retentionDays, setRetentionDays] = useState(90);
  const [powerPct, setPowerPct] = useState(10);

  const opts = useMemo(
    () => ({ mediaRetentionDays: retentionDays, powerUserPct: powerPct }),
    [retentionDays, powerPct]
  );
  const estimate = useMemo(() => chatCost(users, opts), [users, opts]);
  const tiers = useMemo(() => chatCostTiers(opts), [opts]);

  const sliderClass = "w-full accent-orange-400";

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="chatcost-users-range" className={labelClass}>
              Users: {users.toLocaleString("en-US")}
            </label>
            <input
              id="chatcost-users-range"
              type="range"
              min={10}
              max={10000}
              step={10}
              value={Math.min(users, 10000)}
              onChange={(e) => setUsers(+e.target.value)}
              className={sliderClass}
            />
            <input
              type="number"
              min={1}
              max={1000000}
              value={users}
              onChange={(e) => setUsers(Math.max(1, Math.min(1000000, Math.floor(+e.target.value) || 1)))}
              className={inputClass + " mt-2 font-mono"}
              aria-label="Exact number of users"
            />
            <p className="mt-1 text-xs text-zinc-500">Slider tops out at 10,000 — type bigger numbers in the box.</p>
          </div>
          <div>
            <label htmlFor="chatcost-retention" className={labelClass}>
              Media retention: {retentionDays} days
            </label>
            <input
              id="chatcost-retention"
              type="range"
              min={7}
              max={730}
              step={1}
              value={retentionDays}
              onChange={(e) => setRetentionDays(+e.target.value)}
              className={sliderClass}
            />
            <p className="mt-1 text-xs text-zinc-500">
              How long uploaded photos and videos live before Synapse purges them. The biggest cost lever you control.
            </p>
          </div>
          <div>
            <label htmlFor="chatcost-power" className={labelClass}>
              Power users: {powerPct}%
            </label>
            <input
              id="chatcost-power"
              type="range"
              min={0}
              max={100}
              step={1}
              value={powerPct}
              onChange={(e) => setPowerPct(+e.target.value)}
              className={sliderClass}
            />
            <p className="mt-1 text-xs text-zinc-500">
              The share of users who post media heavily (~500 MB/mo vs ~50 MB for everyone else).
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Your estimate"
        className="rounded-xl border bg-pane/70 p-4 sm:p-5"
        style={{ borderColor: `${DEVOPS_COLOR}66`, boxShadow: `0 0 36px -16px ${DEVOPS_COLOR}` }}
      >
        <p className="font-display text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: DEVOPS_COLOR }}>
          Your estimate — {estimate.tierLabel}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-line bg-void/60 px-3 py-2.5">
            <p className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">Server</p>
            <p className="mt-0.5 text-sm text-zinc-100">{estimate.vpsLabel}</p>
          </div>
          <div className="rounded-lg border border-line bg-void/60 px-3 py-2.5">
            <p className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">Monthly cost</p>
            <p className="mt-0.5 font-mono text-xl font-bold text-zinc-50">≈ {fmtUsd(estimate.monthlyUsd)}/mo</p>
          </div>
          <div className="rounded-lg border border-line bg-void/60 px-3 py-2.5">
            <p className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">Disk needed</p>
            <p className="mt-0.5 font-mono text-xl font-bold text-zinc-50">≈ {estimate.storageGb.toLocaleString("en-US")} GB</p>
          </div>
        </div>
        <ul className="mt-4 space-y-1.5">
          {estimate.notes.map((n, i) => (
            <li key={i} className="flex gap-2 text-sm leading-relaxed text-zinc-400">
              <span aria-hidden style={{ color: DEVOPS_COLOR }}>▸</span>
              <span>{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="The three PARTY LINE tiers" className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">The three PARTY LINE tiers, with your settings</h3>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
              <tr>
                <th className="px-3 py-2">Tier</th>
                <th className="px-3 py-2">Priced at</th>
                <th className="px-3 py-2">Server</th>
                <th className="px-3 py-2">Monthly</th>
                <th className="px-3 py-2">Disk</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((t) => {
                const active = t.tier === estimate.tier;
                return (
                  <tr
                    key={t.tier}
                    className={active ? "bg-orange-400/10" : "odd:bg-field/60"}
                    style={active ? { boxShadow: `inset 3px 0 0 ${DEVOPS_COLOR}` } : undefined}
                  >
                    <td className="px-3 py-2 font-display text-zinc-100">
                      {t.tier === "small" ? "Small" : t.tier === "medium" ? "Medium" : "Large"}
                      {active && (
                        <span
                          className="ml-2 rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-wider"
                          style={{ color: DEVOPS_COLOR, backgroundColor: `${DEVOPS_COLOR}1f`, boxShadow: `inset 0 0 0 1px ${DEVOPS_COLOR}55` }}
                        >
                          You are here
                        </span>
                      )}
                      <span className="mt-0.5 block font-sans text-xs font-normal text-zinc-500">{t.tierLabel}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-zinc-300">
                      {TIER_REFERENCE_USERS[t.tier].toLocaleString("en-US")} users
                    </td>
                    <td className="px-3 py-2 text-zinc-300">{t.vpsLabel}</td>
                    <td className="px-3 py-2 font-mono text-zinc-100">≈ {fmtUsd(t.monthlyUsd)}/mo</td>
                    <td className="px-3 py-2 font-mono text-zinc-100">≈ {t.storageGb.toLocaleString("en-US")} GB</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm leading-relaxed text-zinc-400">
          Ready to run it?{" "}
          <Link href="/stacks/party-line" className="text-cyan-400 underline">
            PARTY LINE
          </Link>{" "}
          is the full blueprint — Synapse + Element Web + Postgres, one compose file, honest caveats included.
          Self-hosting means the server, the encryption keys, and the moderation are all yours.
        </p>
      </section>

      <Field label="Fine print">
        <p className="text-xs leading-relaxed text-zinc-500">
          Estimates, not quotes: real bills move with provider pricing, federation traffic, and how GIF-happy your
          community is. The model assumes ~50 MB of media per regular user per month and ~500 MB per power user,
          kept for your retention window, on a budget VPS from any provider (for example, a $6–12/mo VPS — we run
          ours on Vultr).
        </p>
      </Field>
    </div>
  );
}
