"use client";

import { useEffect, useMemo, useState } from "react";
import { ActionButton, ErrorBox, Field, inputClass } from "../ui";
import {
  US_STATES,
  buildCommentPeriodsUrl,
  daysLeftLabel,
  isoDay,
  toCommentPeriods,
  type CommentPeriod,
  type FrApiResponse,
} from "@/lib/tools/redtape";
import { COTTAGE_FOOD, type CottageFoodState } from "@/lib/tools/cottagefood";
import { LICENSE_TRADES, type LicenseCell, type LicenseStatus } from "@/lib/tools/licensing";

// ---------------------------------------------------------------- helpers

function SourceLine({ url, label, verified }: { url: string; label: string; verified: string }) {
  return (
    <p className="text-xs leading-relaxed text-zinc-500">
      Source:{" "}
      <a href={url} target="_blank" rel="noreferrer" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-200">
        {label}
      </a>{" "}
      · Data verified {verified}. Laws change — the source is the authority, and this summary is not legal advice.
    </p>
  );
}

function CheckYourState({ what }: { what: string }) {
  return (
    <span className="text-zinc-400">
      <span className="font-semibold text-amber-300">Check your state.</span> {what} couldn&apos;t be verified
      against an official state source when this data was compiled, so it isn&apos;t guessed here — follow the
      source link below to the state&apos;s own page.
    </span>
  );
}

// ------------------------------------------------------- Cottage Food

const PERMIT_META: Record<CottageFoodState["permit"] & string, { label: string; style: string }> = {
  none: { label: "No state permit required", style: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  required: { label: "Permit / registration required", style: "border-red-500/40 bg-red-500/10 text-red-300" },
  varies: { label: "Permit: it varies", style: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
};

function FactRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-display text-[11px] font-semibold uppercase tracking-widest text-zinc-500">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-zinc-200">{children}</dd>
    </div>
  );
}

export function CottageFoodChecker() {
  const [abbr, setAbbr] = useState("");
  const entry = useMemo(() => COTTAGE_FOOD.find((s) => s.abbr === abbr), [abbr]);
  const permitMeta = entry?.permit ? PERMIT_META[entry.permit] : null;

  return (
    <div className="space-y-5">
      <div className="max-w-sm">
        <Field label="Your state">
          <select className={inputClass} value={abbr} onChange={(e) => setAbbr(e.target.value)} aria-label="State">
            <option value="">Pick a state…</option>
            {US_STATES.map((s) => (
              <option key={s.abbr} value={s.abbr}>{s.name}</option>
            ))}
          </select>
        </Field>
      </div>

      {entry && (
        <div className="space-y-4 rounded-lg border border-line bg-pane px-4 py-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="font-display text-base font-semibold text-zinc-100">{entry.state}</h3>
            {permitMeta && (
              <span className={`rounded-full border px-2.5 py-0.5 font-display text-xs font-semibold ${permitMeta.style}`}>
                {permitMeta.label}
              </span>
            )}
          </div>
          {entry.law ? (
            <p className="text-sm text-zinc-400">
              <span className="font-semibold text-zinc-200">The law:</span> {entry.law}
            </p>
          ) : null}
          <dl className="grid gap-4 sm:grid-cols-2">
            <FactRow label="What's allowed">
              {entry.allowed ?? <CheckYourState what="The allowed-foods list" />}
            </FactRow>
            <FactRow label="What's not allowed">
              {entry.prohibited ?? <CheckYourState what="The prohibited-foods list" />}
            </FactRow>
            <FactRow label="Sales cap">
              {entry.salesCap ?? <CheckYourState what="The sales cap" />}
            </FactRow>
            <FactRow label="Permit">
              {entry.permitNote ?? <CheckYourState what="The permit requirement" />}
            </FactRow>
            <div className="sm:col-span-2">
              <FactRow label="Label requirements">
                {entry.labels ?? <CheckYourState what="The label requirements" />}
              </FactRow>
            </div>
          </dl>
          <SourceLine url={entry.sourceUrl} label={entry.sourceLabel} verified={entry.verified} />
        </div>
      )}

      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Every state now has some path for selling low-risk food from a home kitchen — but the paths are wildly
        different: some states ask nothing but a label, others want registration, a food-handler card, or a home
        inspection first. Counties and cities can add their own rules on top. This checker is a sourced summary,
        not legal advice: read your state&apos;s own page (linked on every card) before your first sale.
      </p>
    </div>
  );
}

// --------------------------------------------------------- Licensing

const STATUS_META: Record<LicenseStatus, { label: string; style: string }> = {
  required: { label: "State license required", style: "border-red-500/40 bg-red-500/10 text-red-300" },
  "not-required": { label: "No state license", style: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  local: { label: "Local rules only", style: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  varies: { label: "It varies", style: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  unknown: { label: "Check your state", style: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300" },
};

function LicenseVerdict({ cell }: { cell: LicenseCell }) {
  const meta = STATUS_META[cell.status];
  return (
    <div className="space-y-3 rounded-lg border border-line bg-pane px-4 py-4">
      <span className={`inline-block rounded-full border px-2.5 py-0.5 font-display text-xs font-semibold ${meta.style}`}>
        {meta.label}
      </span>
      {cell.status === "unknown" ? (
        <p className="text-sm leading-relaxed text-zinc-300">
          <span className="font-semibold text-amber-300">Check your state.</span> This state-and-trade
          combination couldn&apos;t be verified against an official source when the data was compiled, so it
          isn&apos;t guessed here — look it up on your state government&apos;s official licensing portal.
        </p>
      ) : (
        <>
          {cell.body && (
            <p className="text-sm leading-relaxed text-zinc-200">
              <span className="font-semibold">Issued / overseen by:</span> {cell.body}
            </p>
          )}
          {cell.note && <p className="text-sm leading-relaxed text-zinc-300">{cell.note}</p>}
        </>
      )}
      {cell.url && (
        <p className="text-sm">
          <a href={cell.url} target="_blank" rel="noreferrer" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 hover:text-cyan-200">
            Official source — {cell.body ?? "state licensing page"} ↗
          </a>
        </p>
      )}
    </div>
  );
}

export function LicenseChecker() {
  const [tradeId, setTradeId] = useState(LICENSE_TRADES[0]?.id ?? "");
  const [abbr, setAbbr] = useState("");
  const trade = useMemo(() => LICENSE_TRADES.find((t) => t.id === tradeId), [tradeId]);
  const cell = trade && abbr ? trade.byState[abbr] : undefined;
  const stateName = US_STATES.find((s) => s.abbr === abbr)?.name;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4">
        <div className="min-w-56 flex-1">
          <Field label="Trade">
            <select className={inputClass} value={tradeId} onChange={(e) => setTradeId(e.target.value)} aria-label="Trade">
              {LICENSE_TRADES.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="min-w-48 flex-1">
          <Field label="State">
            <select className={inputClass} value={abbr} onChange={(e) => setAbbr(e.target.value)} aria-label="State">
              <option value="">Pick a state…</option>
              {US_STATES.map((s) => (
                <option key={s.abbr} value={s.abbr}>{s.name}</option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      {trade?.blurb && <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">{trade.blurb}</p>}

      {cell && trade && (
        <div className="space-y-2">
          <h3 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">
            {trade.name} in {stateName}
          </h3>
          <LicenseVerdict cell={cell} />
          <p className="text-xs leading-relaxed text-zinc-500">
            Compiled from the issuing body&apos;s official page · Data verified {cell.verified}. Licensing rules
            change and local governments often add their own — confirm with the issuing body before relying on
            this. Not legal advice.
          </p>
        </div>
      )}

      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        America runs roughly a thousand licensed occupations, and the map is a patchwork: the same job can need
        1,500 hours of schooling in one state and a handshake in the next. This checker covers the trades people
        ask about most, answered from the boards&apos; own pages — where a combination couldn&apos;t be verified,
        it says so instead of guessing.
      </p>
    </div>
  );
}

// ------------------------------------------------------- Have Your Say

const PAGE_SIZE = 60;

function urgencyStyle(daysLeft: number): string {
  if (daysLeft <= 3) return "border-red-500/50 bg-red-500/10 text-red-300";
  if (daysLeft <= 14) return "border-amber-500/50 bg-amber-500/10 text-amber-300";
  return "border-line bg-pane2 text-zinc-300";
}

export function HaveYourSay() {
  const [periods, setPeriods] = useState<CommentPeriod[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(buildCommentPeriodsUrl(new Date()), { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as FrApiResponse;
        if (!cancelled) {
          setPeriods(toCommentPeriods(json, isoDay(new Date())));
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setPeriods(null);
          setError(
            "The Federal Register's API didn't answer, so the live list can't be shown right now. Nothing here is cached or faked — try again, or browse the official list directly."
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const filtered = useMemo(() => {
    if (!periods) return [];
    const q = filter.trim().toLowerCase();
    if (!q) return periods;
    return periods.filter(
      (p) => p.title.toLowerCase().includes(q) || p.agency.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q)
    );
  }, [periods, filter]);

  return (
    <div className="space-y-5">
      <div className="max-w-md">
        <Field label="Filter by keyword or agency">
          <input
            className={inputClass}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="e.g. fishing, FDA, pipeline"
          />
        </Field>
      </div>

      {periods === null && !error && (
        <p className="text-sm text-zinc-400">Loading open comment periods from the Federal Register…</p>
      )}

      <ErrorBox message={error} />
      {error && (
        <div className="flex flex-wrap gap-3">
          <ActionButton primary onClick={() => setAttempt((a) => a + 1)}>Try again</ActionButton>
          <a
            href="https://www.federalregister.gov/"
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
          >
            Browse the Federal Register ↗
          </a>
        </div>
      )}

      {periods !== null && (
        <>
          <p className="text-sm text-zinc-400">
            {filtered.length} open comment period{filtered.length === 1 ? "" : "s"}
            {filter.trim() ? " match your filter" : ""}, closing soonest first — live from the Federal Register.
          </p>
          <div className="space-y-3">
            {filtered.slice(0, visible).map((p) => (
              <article key={p.documentNumber || p.documentUrl} className="rounded-lg border border-line bg-pane px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 font-display text-xs font-semibold ${urgencyStyle(p.daysLeft)}`}>
                    {daysLeftLabel(p.daysLeft)}
                  </span>
                  {p.type && (
                    <span className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">{p.type}</span>
                  )}
                  <span className="text-xs text-zinc-500">Closes {p.closeDate}</span>
                </div>
                <h3 className="mt-2 font-display text-[15px] font-semibold leading-snug text-zinc-100">
                  <a href={p.documentUrl} target="_blank" rel="noreferrer" className="hover:text-cyan-200">
                    {p.title}
                  </a>
                </h3>
                <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-zinc-500">{p.agency}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">{p.summary}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <a
                    href={p.commentUrl ?? p.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
                  >
                    {p.commentUrl ? "Comment on Regulations.gov ↗" : "Open the document to comment ↗"}
                  </a>
                  {p.commentUrl && (
                    <a
                      href={p.documentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
                    >
                      Read the document
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          {filtered.length > visible && (
            <ActionButton onClick={() => setVisible((v) => v + PAGE_SIZE)}>
              Show more ({filtered.length - visible} remaining)
            </ActionButton>
          )}
          {filtered.length === 0 && (
            <p className="text-sm text-zinc-400">No open comment periods match that filter. Clear it to see the full list.</p>
          )}
        </>
      )}

      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Before a federal rule becomes final, the agency has to ask the public what it thinks — and it has to read
        and answer substantive comments in the final rule. This list is fetched live from the Federal
        Register&apos;s public API each time you open it. Commenting happens on regulations.gov, the
        government&apos;s own site; comments become public record, so don&apos;t paste anything private into one.
      </p>
    </div>
  );
}
