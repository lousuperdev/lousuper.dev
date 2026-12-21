"use client";

import { useMemo, useState } from "react";
import {
  ActionButton, CopyButton, DownloadButton, ErrorBox, Field, StatGrid,
  inputClass,
} from "@/components/ui";

const selectClass = inputClass + " appearance-none";
import { money } from "@/lib/tools/marketplace";
import {
  DIM_DIVISORS, FREIGHT_SCALE, SHIPPING_VERIFIED, TRANSIT_ROWS, USPS_PRICES,
  USPS_PRICES_EFFECTIVE, USPS_PRICES_UNTIL, USPS_WEIGHT_ROWS, ZONE_BANDS,
  buildCustomsSummary, customsFormFor, dimWeight, freightClass, identifyCarrier,
  uspsBilledWeight, uspsPrice,
  type Confidence, type CustomsItem, type CustomsParty, type DimCarrier, type UspsService,
} from "@/lib/tools/shipping";

function NumField({ label, value, onChange, step = "0.1" }: {
  label: string; value: number; onChange: (n: number) => void; step?: string;
}) {
  return (
    <Field label={label}>
      <input type="number" min="0" step={step} value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)} className={inputClass} />
    </Field>
  );
}

// ======================================================================
// TRACKING DETECTIVE (TRAIL HOUND)
// ======================================================================

const CONF_LABEL: Record<Confidence, string> = {
  high: "Confident match",
  likely: "Likely match",
  possible: "Possible match — check the link",
};

export function TrackingDetective() {
  const [input, setInput] = useState("1Z999AA10123456784");
  const matches = useMemo(() => identifyCarrier(input), [input]);

  return (
    <div className="space-y-5">
      <Field label="Tracking number (paste or type it — it never leaves this tab)">
        <input className={inputClass + " font-mono"} value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. 1Z…, 9400…, JD…" />
      </Field>
      {input.trim() && matches.length === 0 && (
        <ErrorBox message="No carrier's published format matches that number. Double-check for typos — and if it's from a smaller regional carrier, their own site is the place to paste it." />
      )}
      <div className="space-y-3">
        {matches.map((m) => (
          <div key={m.carrier} className="rounded-lg border border-line bg-pane px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-base font-semibold text-zinc-100">{m.carrier}</p>
                <p className="text-sm text-zinc-400">{CONF_LABEL[m.confidence]} — {m.why}</p>
              </div>
              {m.url && (
                <a href={m.url} target="_blank" rel="noreferrer"
                  className="min-h-11 rounded-md bg-amber-300 px-4 py-2.5 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(252,211,77,0.8)] transition hover:bg-amber-200">
                  Track on the official site →
                </a>
              )}
            </div>
            {m.carrier === "OnTrac" && <p className="mt-2 text-xs text-zinc-500">OnTrac&apos;s page doesn&apos;t accept the number in the link — it opens their tracking page; paste the number there.</p>}
            {m.carrier === "Amazon Logistics" && <p className="mt-2 text-xs text-zinc-500">Amazon Logistics parcels only track inside your Amazon account — that&apos;s where the link goes.</p>}
          </div>
        ))}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        This is a format reader, nothing more: it pattern-matches the number against the carriers&apos;
        published formats (UPS&apos;s 1Z, the international S10 shape, FedEx&apos;s digit counts, and so
        on), then hands you the carrier&apos;s own tracking page. It queries nothing, stores nothing, and
        never sees your address — the aggregator sites that “track everything” fund themselves with the
        data around your shipments. This one doesn&apos;t need to.
      </p>
    </div>
  );
}

// ======================================================================
// USPS PRICE LOOKUP (RATE LEDGER)
// ======================================================================

export function UspsPriceLookup() {
  const [service, setService] = useState<UspsService>("ground-advantage");
  const [weight, setWeight] = useState(5);
  const [zone, setZone] = useState(5);
  const price = useMemo(() => uspsPrice(service, weight, zone), [service, weight, zone]);
  const billed = useMemo(() => uspsBilledWeight(weight), [weight]);
  const rows = USPS_PRICES[service];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Service">
          <select className={selectClass + " w-full"} value={service} onChange={(e) => setService(e.target.value as UspsService)}>
            <option value="ground-advantage">USPS Ground Advantage</option>
            <option value="priority-mail">Priority Mail</option>
          </select>
        </Field>
        <NumField label="Package weight (lb)" value={weight} onChange={setWeight} step="0.25" />
        <Field label="Zone">
          <select className={selectClass + " w-full"} value={zone} onChange={(e) => setZone(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((z) => <option key={z} value={z}>Zone {z}{z === 9 ? " (territories & Freely Associated States)" : ""}</option>)}
          </select>
        </Field>
      </div>
      {price === null ? (
        <ErrorBox message="USPS's published table doesn't give us a verified price for that exact weight and zone in the data we transcribed — rather than guess, we say so. The official price calculator at postcalc.usps.com has this one." />
      ) : (
        <StatGrid stats={[
          { label: "Retail price", value: money(price) },
          { label: "Billed weight", value: `${billed} lb` },
          { label: "Service", value: service === "ground-advantage" ? "Ground Advantage" : "Priority Mail" },
          { label: "Zone", value: String(zone) },
        ]} />
      )}
      <div className="rounded-lg border border-line bg-pane px-4 py-3 text-sm leading-relaxed text-zinc-400">
        <p className="font-display font-semibold text-zinc-200">Which zone is your package?</p>
        <p className="mt-1">
          USPS zones are measured from <em>your</em> ZIP code — there is no universal ZIP-to-zone chart, and
          any site that prints one is showing you theirs. Get yours in ten seconds: open the official{" "}
          <a className="underline decoration-dotted" href="https://postcalc.usps.com" target="_blank" rel="noreferrer">USPS price calculator</a>,
          enter the two ZIPs once, and note the zone. As a rough planning guide only:{" "}
          {ZONE_BANDS.map((b) => `zone ${b.zone} ≈ ${b.miles.toLowerCase()}`).join("; ")}.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="bg-pane2 text-left">
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest text-zinc-400">Weight up to</th>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((z) => <th key={z} className="px-3 py-2 text-right font-display text-xs uppercase tracking-widest text-zinc-400">Zone {z}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={USPS_WEIGHT_ROWS[i]} className="border-t border-line/60">
                <td className="px-3 py-1.5 font-mono text-zinc-300">{USPS_WEIGHT_ROWS[i]} lb</td>
                {row.map((p, j) => (
                  <td key={j} className="px-3 py-1.5 text-right font-mono text-zinc-100">{p === null ? "—" : money(p)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-zinc-500">
        Retail prices from USPS Notice 123 (Price List, Postal Explorer), verified {SHIPPING_VERIFIED}. These are the
        time-limited prices in force {USPS_PRICES_EFFECTIVE} through {USPS_PRICES_UNTIL} — USPS has already scheduled
        their replacement, and this page admits the schedule&apos;s age rather than pretending prices stand still.
        Commercial rates (through any postage provider) are lower; this table is the honest ceiling. Cells shown as —
        were not captured from the published table, and lookups there say so instead of estimating.
      </p>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Why no live rate-shopping here? Live rates need carrier accounts and your customers&apos; addresses
        flowing through a server. We don&apos;t want either — so this shelf works from published tables and
        your own numbers, in your browser.
      </p>
    </div>
  );
}

// ======================================================================
// DIM WEIGHT CALCULATOR (DIM WIT)
// ======================================================================

export function DimWeightCalculator() {
  const [l, setL] = useState(18);
  const [w, setW] = useState(14);
  const [h, setH] = useState(10);
  const [actual, setActual] = useState(6);
  const [carrier, setCarrier] = useState<DimCarrier>("usps");
  const result = useMemo(() => dimWeight(carrier, l, w, h, actual), [carrier, l, w, h, actual]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <NumField label="Length (in)" value={l} onChange={setL} step="0.5" />
        <NumField label="Width (in)" value={w} onChange={setW} step="0.5" />
        <NumField label="Height (in)" value={h} onChange={setH} step="0.5" />
        <NumField label="Actual weight (lb)" value={actual} onChange={setActual} step="0.25" />
      </div>
      <Field label="Carrier">
        <select className={selectClass} value={carrier} onChange={(e) => setCarrier(e.target.value as DimCarrier)}>
          <option value="usps">USPS</option>
          <option value="ups">UPS</option>
          <option value="fedex">FedEx</option>
          <option value="dhl">DHL Express</option>
        </select>
      </Field>
      <StatGrid stats={[
        { label: "Box volume", value: `${result.cubicInches.toLocaleString()} in³` },
        { label: "Dimensional weight", value: result.dimApplies ? `${result.dimWeightLb} lb` : "not applied" },
        { label: "Actual weight", value: `${actual} lb` },
        { label: "You are billed at", value: `${result.billableLb} lb` },
      ]} />
      <p className="text-sm leading-relaxed text-zinc-400">{DIM_DIVISORS[carrier].note}</p>
      {carrier === "usps" && !result.dimApplies && (
        <p className="text-sm text-amber-300">
          This box is {result.cubicInches.toLocaleString()} in³ — under the 1-cubic-foot line — so USPS bills the
          actual weight. UPS, FedEx, and DHL apply dim weight to every package.
        </p>
      )}
      {result.dimApplies && result.billableLb > actual && (
        <p className="text-sm text-zinc-400">
          The box bills {result.billableLb - actual} lb heavier than it is — you&apos;re paying to ship air.
          A smaller box (or cutting this one down) is the cheapest “discount” in shipping.
        </p>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The formula: length × width × height ÷ {result.divisor} for domestic packages, and you pay for
        whichever is greater — that or the scale. Divisors verified {SHIPPING_VERIFIED} against the
        carriers&apos; published dimensional-weight rules (USPS DMM 133/123; UPS and FedEx daily rate guides).
      </p>
    </div>
  );
}

// ======================================================================
// FREIGHT CLASS ESTIMATOR (CLASS ACT)
// ======================================================================

export function FreightClassEstimator() {
  const [l, setL] = useState(40);
  const [w, setW] = useState(48);
  const [h, setH] = useState(48);
  const [weight, setWeight] = useState(800);
  const result = useMemo(
    () => freightClass([{ length: l, width: w, height: h, weightLb: weight }]),
    [l, w, h, weight],
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <NumField label="Length (in)" value={l} onChange={setL} step="1" />
        <NumField label="Width (in)" value={w} onChange={setW} step="1" />
        <NumField label="Height (in)" value={h} onChange={setH} step="1" />
        <NumField label="Total weight (lb)" value={weight} onChange={setWeight} step="1" />
      </div>
      {result && (
        <StatGrid stats={[
          { label: "Volume", value: `${result.cubicFeet.toFixed(2)} ft³` },
          { label: "Density", value: `${result.density.toFixed(1)} lb/ft³` },
          { label: "Estimated freight class", value: String(result.freightClass) },
        ]} />
      )}
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="bg-pane2 text-left">
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest text-zinc-400">Density at least (lb/ft³)</th>
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest text-zinc-400">Class</th>
            </tr>
          </thead>
          <tbody>
            {FREIGHT_SCALE.map((row) => (
              <tr key={row.freightClass} className={`border-t border-line/60 ${result && result.freightClass === row.freightClass ? "bg-amber-300/10" : ""}`}>
                <td className="px-3 py-1.5 font-mono text-zinc-300">{row.minDensity === 0 ? "under 1" : row.minDensity}</td>
                <td className="px-3 py-1.5 font-mono text-zinc-100">{row.freightClass}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The scale above is the current NMFC density scale — the 13-step scale in force since July 19, 2025
        (NMFTA Docket 2025-1), replacing the old 18-class guideline table many websites still show. Two
        plain-English warnings. First: many commodities carry an <em>item-specific</em> class in the tariff
        that overrides density entirely — this estimator covers density-based freight. Second, the carrier
        reweighs rule: carriers re-weigh and re-measure pallets, and if their numbers differ from yours they
        reclassify the shipment and bill the difference. Measure the pallet as it ships — shrink wrap,
        pallet, and all — and photograph it on the scale.
      </p>
    </div>
  );
}

// ======================================================================
// CUSTOMS HELPER (DECLARED)
// ======================================================================

function PartyFields({ legend, party, onChange }: {
  legend: string; party: CustomsParty; onChange: (p: CustomsParty) => void;
}) {
  const set = (k: keyof CustomsParty) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...party, [k]: e.target.value });
  return (
    <fieldset className="space-y-3 rounded-lg border border-line bg-pane p-4">
      <legend className="px-1 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">{legend}</legend>
      <Field label="Name"><input className={inputClass} value={party.name} onChange={set("name")} /></Field>
      <Field label="Street address"><input className={inputClass} value={party.street} onChange={set("street")} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="City"><input className={inputClass} value={party.city} onChange={set("city")} /></Field>
        <Field label="Postal code"><input className={inputClass} value={party.postal} onChange={set("postal")} /></Field>
        <Field label="Country"><input className={inputClass} value={party.country} onChange={set("country")} /></Field>
      </div>
    </fieldset>
  );
}

export function CustomsHelper() {
  const [sender, setSender] = useState<CustomsParty>({ name: "Example Shop (sample — replace with yours)", street: "100 Sample Street", city: "Springfield", postal: "62701", country: "USA" });
  const [receiver, setReceiver] = useState<CustomsParty>({ name: "Jamie Example", street: "10 Rue Exemple", city: "Paris", postal: "75001", country: "FRANCE" });
  const [kind, setKind] = useState<"gift" | "commercial" | "documents" | "other">("commercial");
  const [items, setItems] = useState<CustomsItem[]>([
    { description: "Handmade ceramic mug", quantity: 1, weightKg: 0.4, valueUsd: 38, hsCode: "6912.00", origin: "US" },
  ]);

  const totalValue = items.reduce((s, i) => s + i.valueUsd * i.quantity, 0);
  const totalWeight = items.reduce((s, i) => s + i.weightKg * i.quantity, 0);
  const form = customsFormFor(totalValue, totalWeight);
  const summary = buildCustomsSummary(sender, receiver, items, kind);

  function setItem(i: number, patch: Partial<CustomsItem>) {
    setItems((prev) => prev.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-5">
      <div className={`rounded-lg border px-4 py-3 ${form.form === "CN22" ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"}`}>
        <p className="font-display text-base font-semibold text-zinc-100">You need form {form.form}</p>
        <p className="text-sm text-zinc-300">{form.why}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <PartyFields legend="From (sender)" party={sender} onChange={setSender} />
        <PartyFields legend="To (recipient)" party={receiver} onChange={setReceiver} />
      </div>
      <Field label="Category of item">
        <select className={selectClass} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="commercial">Commercial — goods that were sold</option>
          <option value="gift">Gift</option>
          <option value="documents">Documents</option>
          <option value="other">Other</option>
        </select>
      </Field>
      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_70px_90px_100px_110px_70px_40px]">
            <input className={inputClass} value={item.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Detailed description" aria-label="Description" />
            <input type="number" min="0" step="1" className={inputClass} value={item.quantity} onChange={(e) => setItem(i, { quantity: parseFloat(e.target.value) || 0 })} aria-label="Quantity" />
            <input type="number" min="0" step="0.01" className={inputClass} value={item.weightKg} onChange={(e) => setItem(i, { weightKg: parseFloat(e.target.value) || 0 })} aria-label="Weight in kg each" placeholder="kg" />
            <input type="number" min="0" step="0.01" className={inputClass} value={item.valueUsd} onChange={(e) => setItem(i, { valueUsd: parseFloat(e.target.value) || 0 })} aria-label="Value in USD each" placeholder="$" />
            <input className={inputClass} value={item.hsCode} onChange={(e) => setItem(i, { hsCode: e.target.value })} placeholder="HS code" aria-label="HS code" />
            <input className={inputClass} value={item.origin} onChange={(e) => setItem(i, { origin: e.target.value })} placeholder="Origin" aria-label="Country of origin" />
            <button type="button" aria-label="Remove item" onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
              className="min-h-11 rounded-md border border-line bg-pane2 px-2 text-zinc-300 hover:bg-pane3">✕</button>
          </div>
        ))}
        <ActionButton onClick={() => setItems((prev) => [...prev, { description: "", quantity: 1, weightKg: 0, valueUsd: 0, hsCode: "", origin: "US" }])}>Add an item</ActionButton>
      </div>
      <StatGrid stats={[
        { label: "Total declared value", value: money(totalValue) },
        { label: "Total weight", value: `${totalWeight.toFixed(2)} kg` },
        { label: "Form", value: form.form },
      ]} />
      <div className="space-y-3">
        <div id="print-doc" className="rounded-xl bg-white p-6 text-zinc-900">
          <h2 className="mb-3 font-display text-xl font-bold">Customs {form.form} — preparation summary</h2>
          <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed">{summary}</pre>
        </div>
        <div className="flex flex-wrap gap-3">
          <ActionButton primary onClick={() => window.print()}>Print / Save as PDF</ActionButton>
          <CopyButton text={summary} label="Copy the summary" />
          <DownloadButton text={summary} filename={`customs-${form.form.toLowerCase()}-summary.txt`} label="Download .txt" />
        </div>
        <style>{`@media print { body * { visibility: hidden; } #print-doc, #print-doc * { visibility: visible; } #print-doc { position: absolute; inset: 0; } }`}</style>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        This is a preparation aid, not a filing: it organizes what the official CN22/CN23 asks for so you
        can copy it onto the real form (or into your postage software) without typos at the counter. Write
        descriptions a customs officer can act on — “ceramic mug” clears, “gift” and “stuff” get opened.
        Thresholds per the Universal Postal Union conventions, verified {SHIPPING_VERIFIED}.
      </p>
    </div>
  );
}

// ======================================================================
// TRANSIT-TIME ESTIMATOR (PONY EXPRESS)
// ======================================================================

export function TransitTimeEstimator() {
  const [zone, setZone] = useState(5);
  const [rowIdx, setRowIdx] = useState(0);
  const row = TRANSIT_ROWS[rowIdx];
  const estimate = row.byZone[zone - 1] ?? row.byZone[7];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service">
          <select className={selectClass + " w-full"} value={rowIdx} onChange={(e) => setRowIdx(Number(e.target.value))}>
            {TRANSIT_ROWS.map((r, i) => <option key={`${r.carrier}-${r.service}`} value={i}>{r.carrier} {r.service}</option>)}
          </select>
        </Field>
        <Field label="Zone (from your ZIP)">
          <select className={selectClass + " w-full"} value={zone} onChange={(e) => setZone(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((z) => <option key={z} value={z}>Zone {z}</option>)}
          </select>
        </Field>
      </div>
      <StatGrid stats={[
        { label: "Typical transit (business days)", value: estimate },
        { label: "Service", value: `${row.carrier} ${row.service}` },
        { label: "Zone", value: String(zone) },
      ]} />
      <p className="text-sm leading-relaxed text-zinc-400">{row.note}</p>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-pane2 text-left">
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest text-zinc-400">Service</th>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((z) => <th key={z} className="px-3 py-2 font-display text-xs uppercase tracking-widest text-zinc-400">Z{z}</th>)}
            </tr>
          </thead>
          <tbody>
            {TRANSIT_ROWS.map((r) => (
              <tr key={`${r.carrier}-${r.service}`} className="border-t border-line/60">
                <td className="px-3 py-1.5 text-zinc-300">{r.carrier} {r.service}</td>
                {r.byZone.map((v, i) => (
                  <td key={i} className="px-3 py-1.5 font-mono text-zinc-100">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Planning estimates from the carriers&apos; published service standards and delivery maps, verified{" "}
        {SHIPPING_VERIFIED}. Business days, no weather, no holidays, no guarantee — Ground services
        don&apos;t carry one. For a date you put in front of a customer, the carrier&apos;s own map for your
        exact ZIP pair is the authority; quote the slow end of the range and let an early arrival be a
        pleasant surprise.
      </p>
    </div>
  );
}
