"use client";

import { useMemo, useState } from "react";
import {
  ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox, StatGrid,
  inputClass, textareaClass,
} from "@/components/ui";
import { fileInputClass } from "./group-studio";

const selectClass = inputClass + " appearance-none";
import {
  AMAZON_CATEGORIES, EBAY_CATEGORIES, PLATFORM_META, calculateFees, money,
  priceForMargin, priceForProfit, profitAt,
  type FeeBreakdown, type PlatformId,
} from "@/lib/tools/marketplace";
import {
  ETSY_LIMITS, TARGET_TEMPLATES, applyMapping, autoMapColumns, breakEven,
  buildPackingSlip, buildQuote, checkEtsyTags, checkEtsyTitle, composeReviewReply,
  quoteTotals,
  type PackingItem, type QuoteItem, type ReviewTone,
} from "@/lib/tools/sellers";
import { parseCsv } from "@/lib/tools/json";

const PLATFORMS: PlatformId[] = ["etsy", "ebay", "amazon", "poshmark", "mercari", "depop"];

function NumField({ label, value, onChange, step = "0.01", prefix }: {
  label: string; value: number; onChange: (n: number) => void; step?: string; prefix?: string;
}) {
  return (
    <Field label={label}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">{prefix}</span>}
        <input
          type="number" min="0" step={step} value={Number.isFinite(value) ? value : ""}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className={inputClass + (prefix ? " pl-7" : "")}
        />
      </div>
    </Field>
  );
}

function PlatformPicker({ value, onChange }: { value: PlatformId; onChange: (p: PlatformId) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Marketplace">
      {PLATFORMS.map((p) => (
        <button
          key={p} type="button" role="tab" aria-selected={value === p} onClick={() => onChange(p)}
          className={`min-h-11 rounded-md px-4 py-2 font-display text-sm font-semibold transition ${
            value === p
              ? "bg-amber-300 text-void shadow-[0_0_18px_-4px_rgba(252,211,77,0.8)]"
              : "border border-line bg-pane2 text-zinc-200 hover:bg-pane3"
          }`}
        >
          {PLATFORM_META[p].name}
        </button>
      ))}
    </div>
  );
}

function CategorySelect({ platform, value, onChange }: { platform: PlatformId; value: string; onChange: (v: string) => void }) {
  if (platform === "ebay") {
    return (
      <Field label="eBay category">
        <select className={selectClass + " w-full"} value={value} onChange={(e) => onChange(e.target.value)}>
          {EBAY_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </Field>
    );
  }
  if (platform === "amazon") {
    return (
      <Field label="Amazon fee category">
        <select className={selectClass + " w-full"} value={value} onChange={(e) => onChange(e.target.value)}>
          {AMAZON_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </Field>
    );
  }
  return null;
}

function FeeTable({ result }: { result: FeeBreakdown }) {
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full text-sm">
          <tbody>
            {result.lines.map((l) => (
              <tr key={l.label} className="border-b border-line/60 last:border-0">
                <td className="px-3 py-2 text-zinc-300">
                  {l.label}
                  {l.note && <span className="block text-xs text-zinc-500">{l.note}</span>}
                </td>
                <td className="px-3 py-2 text-right font-mono text-zinc-100">{money(l.amount)}</td>
              </tr>
            ))}
            <tr className="bg-pane2">
              <td className="px-3 py-2 font-semibold text-zinc-100">Total platform fees</td>
              <td className="px-3 py-2 text-right font-mono font-semibold text-zinc-100">{money(result.totalFees)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <StatGrid stats={[
        { label: "You keep (before your costs)", value: money(result.youKeep) },
        { label: "Fees take", value: `${result.effectivePct}% of the buyer total` },
      ]} />
      {result.notes.map((n) => <p key={n} className="text-sm leading-relaxed text-zinc-400">{n}</p>)}
      <p className="text-xs leading-relaxed text-zinc-500">
        Fees verified {result.verified} against {result.sourceName}
        {result.sourceUrl && <> — <a className="underline decoration-dotted" href={result.sourceUrl} target="_blank" rel="noreferrer">official source</a></>}.
        Fee schedules change; a schedule this dated admits its age, and the official page wins any argument.
      </p>
    </div>
  );
}

// ======================================================================
// MARKETPLACE FEE CALCULATOR (THE CUT)
// ======================================================================

export function MarketplaceFeeCalculator() {
  const [platform, setPlatform] = useState<PlatformId>("etsy");
  const [price, setPrice] = useState(50);
  const [shipping, setShipping] = useState(5);
  const [category, setCategory] = useState("most");
  const [etsyAds, setEtsyAds] = useState<"none" | "standard" | "high-volume">("none");
  const [amazonPlan, setAmazonPlan] = useState<"individual" | "professional">("professional");
  const [depopBoost, setDepopBoost] = useState(false);

  const result = useMemo(
    () => calculateFees(platform, { price, shipping, category, etsyAds, amazonPlan, depopBoost }),
    [platform, price, shipping, category, etsyAds, amazonPlan, depopBoost],
  );

  return (
    <div className="space-y-5">
      <PlatformPicker value={platform} onChange={(p) => { setPlatform(p); setCategory(p === "amazon" ? "everything-else" : "most"); }} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <NumField label="Item sale price" prefix="$" value={price} onChange={setPrice} />
        <NumField label="Shipping charged to buyer" prefix="$" value={shipping} onChange={setShipping} />
        <CategorySelect platform={platform} value={category} onChange={setCategory} />
        {platform === "etsy" && (
          <Field label="Offsite Ads">
            <select className={selectClass + " w-full"} value={etsyAds} onChange={(e) => setEtsyAds(e.target.value as typeof etsyAds)}>
              <option value="none">Sale did not come from an Offsite Ad</option>
              <option value="standard">Offsite Ad — 15% (shops under $10k/yr)</option>
              <option value="high-volume">Offsite Ad — 12% (shops over $10k/yr)</option>
            </select>
          </Field>
        )}
        {platform === "amazon" && (
          <Field label="Selling plan">
            <select className={selectClass + " w-full"} value={amazonPlan} onChange={(e) => setAmazonPlan(e.target.value as typeof amazonPlan)}>
              <option value="professional">Professional ($39.99/mo — no per-item fee)</option>
              <option value="individual">Individual ($0.99 per item)</option>
            </select>
          </Field>
        )}
        {platform === "depop" && (
          <Field label="Boosted listing?">
            <label className="flex min-h-11 items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" checked={depopBoost} onChange={(e) => setDepopBoost(e.target.checked)} className="h-5 w-5 accent-amber-300" />
              This sale came through a Boost (adds the 12% boosting fee)
            </label>
          </Field>
        )}
      </div>
      <FeeTable result={result} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The subscription fee calculators charge $10–20 a month to do this arithmetic, and the free ones are
        usually selling your visit to advertisers. This one is exact, dated, and your numbers never leave
        this tab — there is no account here to connect to your store, and there never will be.
      </p>
    </div>
  );
}

// ======================================================================
// TRUE PROFIT & PRICING (BOTTOM LINE)
// ======================================================================

export function ProfitPricingCalculator() {
  const [platform, setPlatform] = useState<PlatformId>("etsy");
  const [category, setCategory] = useState("most");
  const [price, setPrice] = useState(50);
  const [shipping, setShipping] = useState(5);
  const [shippingCost, setShippingCost] = useState(6.5);
  const [cogs, setCogs] = useState(12);
  const [packaging, setPackaging] = useState(1.25);
  const [mode, setMode] = useState<"at-price" | "target-profit" | "target-margin">("at-price");
  const [target, setTarget] = useState(15);

  const base = { platform, category, shipping, shippingCost, cogs, packaging };
  const atPrice = useMemo(() => profitAt({ ...base, price }), [platform, category, shipping, shippingCost, cogs, packaging, price]); // eslint-disable-line react-hooks/exhaustive-deps
  const solved = useMemo(() => {
    if (mode === "target-profit") return priceForProfit(base, target);
    if (mode === "target-margin") return priceForMargin(base, target);
    return null;
  }, [mode, target, platform, category, shipping, shippingCost, cogs, packaging]); // eslint-disable-line react-hooks/exhaustive-deps
  const solvedProfit = solved !== null ? profitAt({ ...base, price: solved }) : null;

  return (
    <div className="space-y-5">
      <PlatformPicker value={platform} onChange={(p) => { setPlatform(p); setCategory(p === "amazon" ? "everything-else" : "most"); }} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <CategorySelect platform={platform} value={category} onChange={setCategory} />
        <NumField label="Shipping charged to buyer" prefix="$" value={shipping} onChange={setShipping} />
        <NumField label="Your actual shipping cost" prefix="$" value={shippingCost} onChange={setShippingCost} />
        <NumField label="Cost of the item (COGS)" prefix="$" value={cogs} onChange={setCogs} />
        <NumField label="Packaging per order" prefix="$" value={packaging} onChange={setPackaging} />
      </div>
      <div className="flex flex-wrap gap-2">
        {([["at-price", "Profit at a price"], ["target-profit", "Price for a target profit"], ["target-margin", "Price for a target margin"]] as const).map(([m, label]) => (
          <button key={m} type="button" onClick={() => setMode(m)}
            className={`min-h-11 rounded-md px-4 py-2 font-display text-sm font-semibold transition ${mode === m ? "bg-amber-300 text-void" : "border border-line bg-pane2 text-zinc-200 hover:bg-pane3"}`}>
            {label}
          </button>
        ))}
      </div>
      {mode === "at-price" ? (
        <NumField label="List price" prefix="$" value={price} onChange={setPrice} />
      ) : (
        <NumField label={mode === "target-profit" ? "Target profit per sale" : "Target margin (% of price)"} prefix={mode === "target-profit" ? "$" : undefined} value={target} onChange={setTarget} />
      )}
      {mode === "at-price" && (
        <div className="space-y-3">
          <StatGrid stats={[
            { label: "Revenue (price + shipping charged)", value: money(atPrice.revenue) },
            { label: "Platform fees", value: money(atPrice.fees) },
            { label: "All your costs", value: money(atPrice.totalCosts) },
            { label: "True profit", value: money(atPrice.profit) },
            { label: "Margin on price", value: `${atPrice.marginPct}%` },
          ]} />
          {atPrice.profit < 0 && <ErrorBox message="At this price the sale loses money once fees, shipping, item cost, and packaging are all counted. Raise the price, cut a cost, or don't list it." />}
        </div>
      )}
      {mode !== "at-price" && (
        solved !== null && solvedProfit ? (
          <StatGrid stats={[
            { label: "List at", value: money(solved) },
            { label: "Profit at that price", value: money(solvedProfit.profit) },
            { label: "Margin on price", value: `${solvedProfit.marginPct}%` },
            { label: "Platform fees at that price", value: money(solvedProfit.fees) },
          ]} />
        ) : (
          <ErrorBox message="No reachable price hits that target with these costs and fees — the target is higher than the fee structure allows. Lower the target or a cost." />
        )
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Fees come from THE CUT&apos;s verified schedules (same page family, same dates). The pricing solver
        walks the real fee math — including the fixed per-order fees that punish low prices — instead of
        pretending fees are one flat percentage.
      </p>
    </div>
  );
}

// ======================================================================
// ETSY TITLE & TAG BUILDER (TAG TEAM)
// ======================================================================

export function EtsyTitleTagBuilder() {
  const [title, setTitle] = useState("Handmade Ceramic Coffee Mug Speckled Stoneware 12 oz Oatmeal Glaze Pottery Gift");
  const [tags, setTags] = useState<string[]>(["ceramic coffee mug", "stoneware mug", "pottery gift", "handmade mug", "speckled mug", "oatmeal glaze", "coffee lover gift", "tea mug handmade", "", "", "", "", ""]);
  const titleCheck = useMemo(() => checkEtsyTitle(title), [title]);
  const tagReport = useMemo(() => checkEtsyTags(tags), [tags]);

  function setTag(i: number, v: string) {
    setTags((prev) => prev.map((t, j) => (j === i ? v : t)));
  }

  return (
    <div className="space-y-5">
      <Field label={`Listing title — ${titleCheck.chars}/${ETSY_LIMITS.titleMax} characters, ${titleCheck.words} words`}>
        <textarea className={textareaClass} rows={3} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Say what the item is, first…" />
      </Field>
      <div className="space-y-1 text-sm">
        <p className={titleCheck.overLimit ? "text-red-300" : "text-zinc-400"}>
          {titleCheck.overLimit ? `Over the limit by ${titleCheck.chars - ETSY_LIMITS.titleMax} characters — Etsy will not accept this title.` : "Within the 140-character limit."}
        </p>
        <p className={titleCheck.overWordGuide ? "text-amber-300" : "text-zinc-400"}>
          {titleCheck.overWordGuide
            ? `Etsy's current guidance asks for fewer than ${ETSY_LIMITS.titleWordsGuide} words — the extra phrases do more work in your tags and attributes now.`
            : "Within Etsy's fewer-than-15-words guidance."}
        </p>
      </div>
      <div>
        <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">
          Tags — {tagReport.count}/{ETSY_LIMITS.tagCount} used, {ETSY_LIMITS.tagMax} characters each
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tags.map((tag, i) => {
            const check = tagReport.tags[i];
            const bad = check && (check.overLimit || check.invalidStart || check.invalidChars || check.duplicate);
            return (
              <div key={i}>
                <input value={tag} onChange={(e) => setTag(i, e.target.value)} placeholder={`Tag ${i + 1}`}
                  className={inputClass + (bad ? " border-red-500/60" : "")} aria-label={`Tag ${i + 1}`} />
                <p className={`mt-1 text-xs ${bad ? "text-red-300" : "text-zinc-500"}`}>
                  {tag.length}/{ETSY_LIMITS.tagMax}
                  {check?.overLimit && " — too long"}
                  {check?.duplicate && " — duplicate (wasted slot)"}
                  {check?.invalidStart && " — can't start with ' or -"}
                  {check?.invalidChars && " — letters, numbers, spaces, ' and - only"}
                </p>
              </div>
            );
          })}
        </div>
        {tagReport.overCount && <ErrorBox message="More than 13 tags — Etsy accepts 13 per listing." />}
        {tagReport.duplicates.length > 0 && (
          <p className="mt-2 text-sm text-amber-300">Repeated tags waste slots: {tagReport.duplicates.join(", ")}. Each tag is a separate chance to be found — spend all 13 on different phrases.</p>
        )}
      </div>
      <div className="flex gap-3">
        <CopyButton text={[...tags].filter((t) => t.trim()).join(", ")} label="Copy tags (comma-separated)" />
        <CopyButton text={title} label="Copy title" />
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Limits verified {ETSY_LIMITS.verified} against {ETSY_LIMITS.sourceName}. One correction worth
        knowing: the often-quoted “55 characters per tag” is wrong — 55 is the limit for your <em>shop
        title</em>. Tags are 20 characters each, and this builder enforces the real number.
      </p>
    </div>
  );
}

// ======================================================================
// LISTING CSV MAPPER (RELIST)
// ======================================================================

export function ListingCsvMapper() {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState("");
  const [templateId, setTemplateId] = useState("shopify");
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const template = TARGET_TEMPLATES.find((t) => t.id === templateId) ?? TARGET_TEMPLATES[0];

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ""));
      if (parsed.length < 2) throw new Error("That file has a header row but no data rows we can read.");
      setHeaders(parsed[0]);
      setRows(parsed.slice(1));
      setFileName(file.name);
      setMapping(autoMapColumns(parsed[0], template));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file as CSV.");
    }
  }

  function changeTemplate(id: string) {
    setTemplateId(id);
    const t = TARGET_TEMPLATES.find((x) => x.id === id) ?? TARGET_TEMPLATES[0];
    if (headers.length) setMapping(autoMapColumns(headers, t));
  }

  const result = useMemo(() => {
    if (!headers.length || !rows.length) return null;
    return applyMapping(headers, rows, template, mapping);
  }, [headers, rows, template, mapping]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your exported listings CSV (from any platform)">
          <input type="file" accept=".csv,text/csv" className={fileInputClass} onChange={(e) => onFile(e.target.files?.[0])} />
        </Field>
        <Field label="Shape it for">
          <select className={selectClass + " w-full"} value={templateId} onChange={(e) => changeTemplate(e.target.value)}>
            {TARGET_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
      </div>
      <ErrorBox message={error} />
      {fileName && <p className="text-sm text-zinc-400">{fileName}: {rows.length} data rows, {headers.length} columns. {template.note}</p>}
      {headers.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {template.fields.map((f) => (
            <Field key={f.key} label={`${f.label}${f.required ? " (required)" : ""} → ${f.header}`}>
              <select className={selectClass + " w-full"} value={mapping[f.key] ?? -1}
                onChange={(e) => setMapping((m) => ({ ...m, [f.key]: Number(e.target.value) }))}>
                <option value={-1}>— leave blank —</option>
                {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
              </select>
            </Field>
          ))}
        </div>
      )}
      {result && (
        <div className="space-y-3">
          {result.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
              <p className="font-semibold">Before you import:</p>
              <ul className="mt-1 list-disc pl-5">
                {result.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          )}
          <OutputBox value={result.csv} rows={10} />
          <div className="flex gap-3">
            <DownloadButton text={result.csv} filename={`listings-for-${template.id}.csv`} mime="text/csv" label="Download the mapped CSV" />
            <CopyButton text={result.csv} label="Copy CSV" />
          </div>
        </div>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Honest scope: this is a mapping aid, not a migration guarantee. It reshapes your columns into the
        target platform&apos;s import shape and flags what&apos;s missing — the platform still runs its own
        validation on categories, variations, and image hosting. Your file is read in this tab only; a
        listings export is your whole store in a spreadsheet, and it is never uploaded here.
      </p>
    </div>
  );
}

// ======================================================================
// BREAK-EVEN CALCULATOR (EVEN STEVEN)
// ======================================================================

export function BreakEvenCalculator() {
  const [fixed, setFixed] = useState(1200);
  const [price, setPrice] = useState(45);
  const [variable, setVariable] = useState(18);
  const result = useMemo(() => breakEven(fixed, price, variable), [fixed, price, variable]);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <NumField label="Fixed costs per month (rent, subscriptions, insurance…)" prefix="$" value={fixed} onChange={setFixed} />
        <NumField label="Price per unit" prefix="$" value={price} onChange={setPrice} />
        <NumField label="Variable cost per unit (materials, fees, shipping…)" prefix="$" value={variable} onChange={setVariable} />
      </div>
      {"error" in result ? (
        <ErrorBox message={result.error} />
      ) : (
        <div className="space-y-3">
          <StatGrid stats={[
            { label: "Each sale contributes", value: money(result.contributionPerUnit) },
            { label: "Units to break even", value: result.unitsNeeded.toLocaleString() },
            { label: "Revenue at break-even", value: money(result.revenueAtBreakEven) },
            { label: "Units per day (30-day month)", value: (result.unitsNeeded / 30).toFixed(1) },
          ]} />
          <p className="text-sm leading-relaxed text-zinc-400">
            The math, in the open: each sale keeps {money(result.contributionPerUnit)} after its own costs
            ({money(price)} price − {money(variable)} variable cost). Your fixed costs are {money(fixed)} a
            month, so {money(fixed)} ÷ {money(result.contributionPerUnit)} = {(fixed / result.contributionPerUnit).toFixed(1)} sales —
            rounded up to {result.unitsNeeded}, because the {result.unitsNeeded}th sale is the one that
            crosses the line. Everything after that is profit before taxes and your own pay.
          </p>
        </div>
      )}
    </div>
  );
}

// ======================================================================
// QUOTE & ESTIMATE BUILDER (BALLPARK) + PACKING SLIP (IN THE BOX)
// ======================================================================

function PrintableDoc({ title, text, filename }: { title: string; text: string; filename: string }) {
  return (
    <div className="space-y-3">
      <div id="print-doc" className="rounded-xl bg-white p-6 text-zinc-900">
        <h2 className="mb-3 font-display text-xl font-bold">{title}</h2>
        <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed">{text}</pre>
      </div>
      <div className="flex flex-wrap gap-3">
        <ActionButton primary onClick={() => window.print()}>Print / Save as PDF</ActionButton>
        <CopyButton text={text} label="Copy the document" />
        <DownloadButton text={text} filename={filename} label="Download .txt" />
      </div>
      <style>{`@media print { body * { visibility: hidden; } #print-doc, #print-doc * { visibility: visible; } #print-doc { position: absolute; inset: 0; } }`}</style>
    </div>
  );
}

export function QuoteEstimateBuilder() {
  const [businessName, setBusinessName] = useState("Example Studio (sample — replace with yours)");
  const [businessContact, setBusinessContact] = useState("hello@example.com");
  const [clientName, setClientName] = useState("Pat Example");
  const [quoteNumber, setQuoteNumber] = useState("Q-1042");
  const [date, setDate] = useState("2026-12-20");
  const [validUntil, setValidUntil] = useState("2027-01-19");
  const [items, setItems] = useState<QuoteItem[]>([
    { description: "Design and build — landing page", quantity: 1, rate: 900 },
    { description: "Product photography, per item", quantity: 12, rate: 25 },
  ]);
  const [taxPct, setTaxPct] = useState(0);
  const [depositPct, setDepositPct] = useState(50);
  const [notes, setNotes] = useState("Includes two revision rounds. Delivery two weeks from deposit.");

  const data = { businessName, businessContact, clientName, quoteNumber, date, validUntil, items, taxPct, depositPct, notes };
  const totals = quoteTotals(data);
  const doc = buildQuote(data);

  function setItem(i: number, patch: Partial<QuoteItem>) {
    setItems((prev) => prev.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Your business name"><input className={inputClass} value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></Field>
        <Field label="Your contact"><input className={inputClass} value={businessContact} onChange={(e) => setBusinessContact(e.target.value)} /></Field>
        <Field label="Client name"><input className={inputClass} value={clientName} onChange={(e) => setClientName(e.target.value)} /></Field>
        <Field label="Quote number"><input className={inputClass} value={quoteNumber} onChange={(e) => setQuoteNumber(e.target.value)} /></Field>
        <Field label="Date"><input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Valid until"><input type="date" className={inputClass} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></Field>
      </div>
      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_90px_110px_40px]">
            <input className={inputClass} value={item.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Line item description" aria-label="Description" />
            <input type="number" min="0" step="1" className={inputClass} value={item.quantity} onChange={(e) => setItem(i, { quantity: parseFloat(e.target.value) || 0 })} aria-label="Quantity" />
            <input type="number" min="0" step="0.01" className={inputClass} value={item.rate} onChange={(e) => setItem(i, { rate: parseFloat(e.target.value) || 0 })} aria-label="Rate" />
            <button type="button" aria-label="Remove line" onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
              className="min-h-11 rounded-md border border-line bg-pane2 px-2 text-zinc-300 hover:bg-pane3">✕</button>
          </div>
        ))}
        <ActionButton onClick={() => setItems((prev) => [...prev, { description: "", quantity: 1, rate: 0 }])}>Add a line</ActionButton>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <NumField label="Tax %" value={taxPct} onChange={setTaxPct} />
        <NumField label="Deposit to start %" value={depositPct} onChange={setDepositPct} />
        <Field label="Notes"><input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <StatGrid stats={[
        { label: "Subtotal", value: money(totals.subtotal) },
        { label: "Total", value: money(totals.total) },
        { label: "Deposit to start", value: money(totals.deposit) },
      ]} />
      <PrintableDoc title={`Quote ${quoteNumber}`} text={doc} filename={`quote-${quoteNumber || "draft"}.txt`} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        A sibling of the Invoice Generator in the Everyday wing — the invoice asks for money after the
        work; this one agrees the money before it. The sample data is fake on purpose: type over it.
      </p>
    </div>
  );
}

export function PackingSlipGenerator() {
  const [shopName, setShopName] = useState("Example Shop (sample — replace with yours)");
  const [orderNumber, setOrderNumber] = useState("#2481");
  const [date, setDate] = useState("2026-12-20");
  const [buyerName, setBuyerName] = useState("Jamie Example");
  const [buyerAddress, setBuyerAddress] = useState("123 Sample Street\nSpringfield, IL 62701");
  const [items, setItems] = useState<PackingItem[]>([
    { name: "Speckled Stoneware Mug — Oatmeal", sku: "MUG-OAT-12", quantity: 2 },
    { name: "Linen Tea Towel — Natural", sku: "TWL-NAT", quantity: 1 },
  ]);
  const [note, setNote] = useState("Thank you for shopping small! — the Example Shop team");

  const doc = buildPackingSlip({ shopName, orderNumber, date, buyerName, buyerAddress, items, note });

  function setItem(i: number, patch: Partial<PackingItem>) {
    setItems((prev) => prev.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Shop name"><input className={inputClass} value={shopName} onChange={(e) => setShopName(e.target.value)} /></Field>
        <Field label="Order number"><input className={inputClass} value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} /></Field>
        <Field label="Date"><input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Buyer name"><input className={inputClass} value={buyerName} onChange={(e) => setBuyerName(e.target.value)} /></Field>
        <Field label="Buyer address"><textarea className={textareaClass} rows={2} value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} /></Field>
        <Field label="Thank-you note"><input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_90px_40px]">
            <input className={inputClass} value={item.name} onChange={(e) => setItem(i, { name: e.target.value })} placeholder="Item name" aria-label="Item name" />
            <input className={inputClass} value={item.sku} onChange={(e) => setItem(i, { sku: e.target.value })} placeholder="SKU" aria-label="SKU" />
            <input type="number" min="0" step="1" className={inputClass} value={item.quantity} onChange={(e) => setItem(i, { quantity: parseFloat(e.target.value) || 0 })} aria-label="Quantity" />
            <button type="button" aria-label="Remove item" onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
              className="min-h-11 rounded-md border border-line bg-pane2 px-2 text-zinc-300 hover:bg-pane3">✕</button>
          </div>
        ))}
        <ActionButton onClick={() => setItems((prev) => [...prev, { name: "", sku: "", quantity: 1 }])}>Add an item</ActionButton>
      </div>
      <PrintableDoc title={`Packing slip ${orderNumber}`} text={doc} filename={`packing-slip-${orderNumber.replace(/[^a-z0-9]/gi, "") || "order"}.txt`} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        No prices on a packing slip — that&apos;s deliberate. Slips go in the box (where a gift recipient
        may see them); invoices go to the buyer&apos;s inbox. This tool keeps the two documents separate
        the way good shops do.
      </p>
    </div>
  );
}

// ======================================================================
// REVIEW RESPONSE COMPOSER (GRACIOUS HOST)
// ======================================================================

export function ReviewResponseComposer() {
  const [stars, setStars] = useState(2);
  const [tone, setTone] = useState<ReviewTone>("warm");
  const [variant, setVariant] = useState(0);
  const [name, setName] = useState("Alex");
  const [item, setItem] = useState("ceramic mug");
  const [shop, setShop] = useState("our shop");
  const [reviewText, setReviewText] = useState("");
  const reply = composeReviewReply(stars, tone, { name, item, shop }, variant);

  return (
    <div className="space-y-5">
      <Field label="The review (paste it — it stays in this tab, and reading it again is step one)">
        <textarea className={textareaClass} rows={4} value={reviewText} onChange={(e) => setReviewText(e.target.value)} placeholder="Paste the customer's review here…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Star rating">
          <select className={selectClass + " w-full"} value={stars} onChange={(e) => { setStars(Number(e.target.value)); setVariant(0); }}>
            {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} star{s === 1 ? "" : "s"}</option>)}
          </select>
        </Field>
        <Field label="Tone">
          <select className={selectClass + " w-full"} value={tone} onChange={(e) => { setTone(e.target.value as ReviewTone); setVariant(0); }}>
            <option value="warm">Warm</option>
            <option value="professional">Professional</option>
            <option value="brief">Brief</option>
          </select>
        </Field>
        <Field label="Reviewer's first name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="The item"><input className={inputClass} value={item} onChange={(e) => setItem(e.target.value)} /></Field>
      </div>
      <Field label="Your shop name (used in some drafts)"><input className={inputClass} value={shop} onChange={(e) => setShop(e.target.value)} /></Field>
      <OutputBox value={reply} rows={5} />
      <div className="flex flex-wrap gap-3">
        <CopyButton text={reply} label="Copy the reply" />
        <ActionButton onClick={() => setVariant((v) => v + 1)}>Show another draft</ActionButton>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        These are original templates written for this toolbox — not AI, and not a script you must send.
        Read the draft, make it sound like you, and never argue in public: a good reply to a bad review is
        written for the hundred future buyers who will read it, not the one who wrote it.
      </p>
    </div>
  );
}
