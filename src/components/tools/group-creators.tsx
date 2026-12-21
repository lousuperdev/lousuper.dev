"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  SAMPLE_MEDIA_KIT, PLATFORM_PRESETS, MAX_KIT_STATS, MAX_KIT_RATES,
  formatFollowersInput, addKitStat, removeKitStat, updateKitStat,
  addKitRate, removeKitRate, updateKitRate, mediaKitToText, wrapText,
  type MediaKitData,
  DEFAULT_BENCHMARKS, DEFAULT_RATE_INPUTS, PLATFORM_LABELS, CONTENT_LABELS,
  USAGE_OPTIONS, EXCLUSIVITY_OPTIONS, calculateRate, formatMoney,
  type RateBenchmarks, type RateInputs, type RatePlatform, type ContentType, type TierId,
} from "@/lib/tools/creators";
import { useStoredState } from "@/lib/useLocalTools";
import { ActionButton, CopyButton, Field, inputClass, textareaClass } from "@/components/ui";

const ACCENT = "#fbbf24";

function dl(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  URL.revokeObjectURL(u);
}

let uidCounter = 0;
function uid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}${Date.now().toString(36)}${uidCounter}`;
}

// ======================================================================
// 1. MEDIA KIT GENERATOR (PRESS KIT)
// ======================================================================

const KIT_W = 1200;
const KIT_H = 1560;

function fitText(x: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (x.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && x.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

function drawCover(x: CanvasRenderingContext2D, img: HTMLImageElement, bx: number, by: number, bw: number, bh: number) {
  const scale = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  x.save();
  x.beginPath();
  x.rect(bx, by, bw, bh);
  x.clip();
  x.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
  x.restore();
}

function sectionHeader(x: CanvasRenderingContext2D, text: string, px: number, py: number) {
  x.fillStyle = "#b45309";
  x.font = "700 23px Arial, Helvetica, sans-serif";
  x.fillText(text, px, py);
  x.fillStyle = ACCENT;
  x.fillRect(px, py + 10, 44, 4);
}

function drawKit(canvas: HTMLCanvasElement, data: MediaKitData, photo: HTMLImageElement | null) {
  canvas.width = KIT_W;
  canvas.height = KIT_H;
  const x = canvas.getContext("2d");
  if (!x) return;
  const M = 64;
  const measure = (s: string) => x.measureText(s).width;

  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, KIT_W, KIT_H);
  x.fillStyle = ACCENT;
  x.fillRect(0, 0, KIT_W, 14);

  // Header
  x.fillStyle = "#18181b";
  x.font = "700 58px Arial, Helvetica, sans-serif";
  x.fillText(fitText(x, data.name || "Your Name", KIT_W - M * 2), M, 108);
  x.font = "400 29px Arial, Helvetica, sans-serif";
  x.fillStyle = "#b45309";
  const handleLine = [data.handle, data.location].filter(Boolean).join("  ·  ");
  x.fillText(fitText(x, handleLine, KIT_W - M * 2), M, 152);
  x.font = "italic 400 25px Arial, Helvetica, sans-serif";
  x.fillStyle = "#52525b";
  const taglines = data.tagline ? wrapText(data.tagline, KIT_W - M * 2, measure).slice(0, 2) : [];
  taglines.forEach((line, i) => x.fillText(line, M, 192 + i * 32));
  x.strokeStyle = "#e4e4e7";
  x.beginPath();
  x.moveTo(M, 248);
  x.lineTo(KIT_W - M, 248);
  x.stroke();

  // Left column: photo + contact
  const photoY = 278;
  if (photo) {
    drawCover(x, photo, M, photoY, 400, 400);
  } else {
    x.fillStyle = "#f4f4f5";
    x.fillRect(M, photoY, 400, 400);
    x.strokeStyle = "#d4d4d8";
    x.strokeRect(M, photoY, 400, 400);
    x.fillStyle = "#a1a1aa";
    x.font = "700 110px Arial, Helvetica, sans-serif";
    x.textAlign = "center";
    const initials = (data.name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
    x.fillText(initials, M + 200, photoY + 235);
    x.font = "400 21px Arial, Helvetica, sans-serif";
    x.fillText("your photo here", M + 200, photoY + 285);
    x.textAlign = "left";
  }
  sectionHeader(x, "CONTACT", M, 742);
  x.fillStyle = "#27272a";
  x.font = "400 25px Arial, Helvetica, sans-serif";
  const contactLines = [data.email, data.website, data.location].filter(Boolean);
  contactLines.forEach((line, i) => x.fillText(fitText(x, line, 400), M, 790 + i * 38));
  if (!contactLines.length) {
    x.fillStyle = "#a1a1aa";
    x.fillText("you@example.com", M, 790);
  }

  // Right column: stats + rates
  const RX = 528;
  sectionHeader(x, "AUDIENCE", RX, 306);
  let ry = 356;
  if (!data.stats.length) {
    x.fillStyle = "#a1a1aa";
    x.font = "400 24px Arial, Helvetica, sans-serif";
    x.fillText("Add your platform stats →", RX, ry);
    ry += 40;
  }
  for (const s of data.stats) {
    x.fillStyle = "#18181b";
    x.font = "700 27px Arial, Helvetica, sans-serif";
    x.fillText(fitText(x, s.platform || "Platform", 300), RX, ry);
    const right = [formatFollowersInput(s.followers) && `${formatFollowersInput(s.followers)} followers`, s.engagement && `${s.engagement} eng.`].filter(Boolean).join("  ·  ");
    x.font = "400 24px Arial, Helvetica, sans-serif";
    x.fillStyle = "#3f3f46";
    x.textAlign = "right";
    x.fillText(right || "—", KIT_W - M, ry);
    x.textAlign = "left";
    ry += 56;
  }
  ry += 26;
  sectionHeader(x, "RATES", RX, ry);
  ry += 50;
  if (!data.rates.length) {
    x.fillStyle = "#a1a1aa";
    x.font = "400 24px Arial, Helvetica, sans-serif";
    x.fillText("Add your rates →", RX, ry);
    ry += 40;
  }
  for (const r of data.rates) {
    x.fillStyle = "#27272a";
    x.font = "400 25px Arial, Helvetica, sans-serif";
    x.fillText(fitText(x, r.deliverable || "Deliverable", 400), RX, ry);
    x.font = "700 25px Arial, Helvetica, sans-serif";
    x.textAlign = "right";
    x.fillText(r.price || "—", KIT_W - M, ry);
    x.textAlign = "left";
    x.strokeStyle = "#f4f4f5";
    x.beginPath();
    x.moveTo(RX, ry + 14);
    x.lineTo(KIT_W - M, ry + 14);
    x.stroke();
    ry += 50;
  }

  // Bottom: about + audience notes, full width
  let by = 1150;
  if (data.bio) {
    sectionHeader(x, "ABOUT", M, by);
    by += 46;
    x.fillStyle = "#3f3f46";
    x.font = "400 25px Arial, Helvetica, sans-serif";
    for (const line of wrapText(data.bio, KIT_W - M * 2, measure).slice(0, 4)) {
      x.fillText(line, M, by);
      by += 36;
    }
    by += 22;
  }
  if (data.audienceNotes) {
    sectionHeader(x, "AUDIENCE NOTES", M, by);
    by += 46;
    x.fillStyle = "#3f3f46";
    x.font = "400 25px Arial, Helvetica, sans-serif";
    for (const line of wrapText(data.audienceNotes, KIT_W - M * 2, measure).slice(0, 3)) {
      x.fillText(line, M, by);
      by += 36;
    }
  }

  if (data.showCredit) {
    x.fillStyle = "#a1a1aa";
    x.font = "400 22px Arial, Helvetica, sans-serif";
    x.textAlign = "center";
    x.fillText("Made with lousuper.dev", KIT_W / 2, KIT_H - 42);
    x.textAlign = "left";
  }
}

const EMPTY_KIT: MediaKitData = {
  name: "", handle: "", tagline: "", location: "", email: "", website: "",
  bio: "", audienceNotes: "", stats: [], rates: [], showCredit: true,
};

export function MediaKitGenerator() {
  const [kit, setKit] = useStoredState<MediaKitData>("lousuper:media-kit-v1", SAMPLE_MEDIA_KIT);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) drawKit(canvasRef.current, kit, photo);
  }, [kit, photo]);

  const set = (patch: Partial<MediaKitData>) => setKit({ ...kit, ...patch });

  function onPhoto(file: File) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setPhoto(img);
    img.src = url;
  }

  function printKit() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = window.open("", "_blank");
    if (!w) return;
    const url = canvas.toDataURL("image/png");
    w.document.write(`<html><head><title>${(kit.name || "media-kit").replace(/</g, "")} — Media Kit</title></head><body style="margin:0"><img src="${url}" style="width:100%" onload="setTimeout(function(){window.print()},100)"/></body></html>`);
    w.document.close();
    w.focus();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4 text-sm leading-relaxed text-zinc-300" style={{ borderColor: `${ACCENT}66`, background: "#171106" }}>
        <p className="font-display text-xs font-bold uppercase tracking-widest" style={{ color: ACCENT }}>How PRESS KIT works</p>
        <p className="mt-2">
          This is the one-pager you send a brand before the rate conversation starts. Type your real numbers over the
          sample kit, watch the sheet design itself, then export a PNG or print it to PDF. Your stats are{" "}
          <strong className="text-zinc-100">typed in by you</strong> — this tool never connects to your accounts,
          never scrapes a platform, and never uploads anything. Your photo is rendered on this device only and is{" "}
          <strong className="text-zinc-100">not saved</strong> — re-pick it next visit. The text fields autosave in
          this browser only.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name">
              <input className={inputClass} value={kit.name} onChange={(e) => set({ name: e.target.value })} placeholder="Alex Rivers" />
            </Field>
            <Field label="Main handle">
              <input className={inputClass} value={kit.handle} onChange={(e) => set({ handle: e.target.value })} placeholder="@yourhandle" />
            </Field>
            <Field label="Tagline">
              <input className={inputClass} value={kit.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="What you make, in one line" />
            </Field>
            <Field label="Location">
              <input className={inputClass} value={kit.location} onChange={(e) => set({ location: e.target.value })} placeholder="City, ST" />
            </Field>
            <Field label="Brand contact email">
              <input className={inputClass} value={kit.email} onChange={(e) => set({ email: e.target.value })} placeholder="brands@you.com" />
            </Field>
            <Field label="Website / link hub">
              <input className={inputClass} value={kit.website} onChange={(e) => set({ website: e.target.value })} placeholder="you.com/links" />
            </Field>
          </div>

          <Field label="Photo (stays on this device, never saved or uploaded)">
            <input
              type="file"
              accept="image/*"
              className={inputClass}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPhoto(f);
              }}
            />
          </Field>

          <Field label="Bio">
            <textarea className={textareaClass} rows={3} value={kit.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="What you post, how often, and what brands get out of it" />
          </Field>
          <Field label="Audience notes">
            <textarea className={textareaClass} rows={2} value={kit.audienceNotes} onChange={(e) => set({ audienceNotes: e.target.value })} placeholder="Age range, top cities, the series sponsors love" />
          </Field>

          <fieldset className="space-y-2">
            <legend className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Platform stats (type them in — no account connection)</legend>
            {kit.stats.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-2">
                <select className={inputClass + " w-36"} value={s.platform} onChange={(e) => setKit({ ...kit, stats: updateKitStat(kit.stats, s.id, { platform: e.target.value }) })}>
                  {PLATFORM_PRESETS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <input className={inputClass + " w-32"} value={s.followers} onChange={(e) => setKit({ ...kit, stats: updateKitStat(kit.stats, s.id, { followers: e.target.value }) })} placeholder="Followers" inputMode="numeric" />
                <input className={inputClass + " w-28"} value={s.engagement} onChange={(e) => setKit({ ...kit, stats: updateKitStat(kit.stats, s.id, { engagement: e.target.value }) })} placeholder="Eng. %" />
                <ActionButton onClick={() => setKit({ ...kit, stats: removeKitStat(kit.stats, s.id) })}>Remove</ActionButton>
              </div>
            ))}
            <ActionButton onClick={() => setKit({ ...kit, stats: addKitStat(kit.stats, uid("s")) })}>Add platform</ActionButton>
            <p className="font-mono text-xs text-zinc-500">Up to {MAX_KIT_STATS} platforms. Follower counts you type as plain numbers are compacted on the sheet (128000 → 128K).</p>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Rates</legend>
            {kit.rates.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-2">
                <input className={inputClass + " w-64"} value={r.deliverable} onChange={(e) => setKit({ ...kit, rates: updateKitRate(kit.rates, r.id, { deliverable: e.target.value }) })} placeholder="Deliverable — e.g. Sponsored post" />
                <input className={inputClass + " w-28"} value={r.price} onChange={(e) => setKit({ ...kit, rates: updateKitRate(kit.rates, r.id, { price: e.target.value }) })} placeholder="$1,500" />
                <ActionButton onClick={() => setKit({ ...kit, rates: removeKitRate(kit.rates, r.id) })}>Remove</ActionButton>
              </div>
            ))}
            <ActionButton onClick={() => setKit({ ...kit, rates: addKitRate(kit.rates, uid("r")) })}>Add rate</ActionButton>
            <p className="font-mono text-xs text-zinc-500">Up to {MAX_KIT_RATES} rows. Not sure what to charge? PRICE TAG, right below in this workshop, does the math with you.</p>
          </fieldset>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-pane p-3 text-sm text-zinc-300">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-amber-400"
              checked={kit.showCredit}
              onChange={(e) => set({ showCredit: e.target.checked })}
            />
            <span>
              Show <strong className="text-zinc-100">“Made with lousuper.dev”</strong> on my kit. It&apos;s how other
              creators find this tool — and it is always your call. Untick it and the line is gone, no hard feelings,
              nothing held hostage.
            </span>
          </label>

          <div className="flex flex-wrap gap-2">
            <ActionButton onClick={() => setKit(SAMPLE_MEDIA_KIT)}>Restore the sample kit</ActionButton>
            <ActionButton onClick={() => setKit({ ...EMPTY_KIT, showCredit: kit.showCredit })}>Start blank</ActionButton>
          </div>
        </div>

        <div className="space-y-3">
          <canvas ref={canvasRef} className="w-full rounded-lg border border-line bg-white" aria-label="Media kit preview" />
          <div className="flex flex-wrap gap-2">
            <ActionButton primary onClick={() => canvasRef.current?.toBlob((b) => b && dl(b, "media-kit.png"), "image/png")}>
              Download PNG
            </ActionButton>
            <ActionButton onClick={printKit}>Print / Save as PDF</ActionButton>
            <CopyButton text={mediaKitToText(kit)} label="Copy as text" />
          </div>
          <p className="font-mono text-xs text-zinc-500">
            The preview is the export: the PNG is this exact sheet at 1200 × 1560. Print opens the same sheet in a
            print window — choose “Save as PDF” there.
          </p>
        </div>
      </div>
    </div>
  );
}

// ======================================================================
// 2. INFLUENCER RATE CALCULATOR (PRICE TAG)
// ======================================================================

const TIER_LABELS: Record<TierId, string> = {
  nano: "Nano (under 10K)",
  micro: "Micro (10K–100K)",
  mid: "Mid-tier (100K–500K)",
  macro: "Macro (500K–1M)",
  mega: "Mega (1M+)",
};

function NumberField({
  label, value, onChange, step = 1, min = 0,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        className={inputClass}
        value={Number.isFinite(value) ? value : ""}
        min={min}
        step={step}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      />
    </Field>
  );
}

export function InfluencerRateCalculator() {
  const [inputs, setInputs] = useStoredState<RateInputs>("lousuper:rate-inputs-v1", DEFAULT_RATE_INPUTS);
  const [bench, setBench] = useStoredState<RateBenchmarks>("lousuper:rate-benchmarks-v1", DEFAULT_BENCHMARKS);
  const result = useMemo(() => calculateRate(inputs, bench), [inputs, bench]);

  const setIn = (patch: Partial<RateInputs>) => setInputs({ ...inputs, ...patch });

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4 text-sm leading-relaxed text-zinc-300" style={{ borderColor: `${ACCENT}66`, background: "#171106" }}>
        <p className="font-display text-xs font-bold uppercase tracking-widest" style={{ color: ACCENT }}>Starting points, not gospel</p>
        <p className="mt-2">
          Every benchmark in PRICE TAG is an <strong className="text-zinc-100">editable default</strong> — a
          reasonable place to start a negotiation, not a law of the market. Rates genuinely vary by niche: a
          finance creator with 40K followers can out-charge a comedy account with 400K, because the audience buys
          different things. Nothing here is scraped or pulled from any platform; the figures are the tool&apos;s
          built-in starting points, every one of them yours to change below. What the tool guarantees is not the
          number — it&apos;s that the <strong className="text-zinc-100">math is shown</strong>, so you can defend
          every dollar of your quote line by line.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Platform">
          <select className={inputClass} value={inputs.platform} onChange={(e) => setIn({ platform: e.target.value as RatePlatform })}>
            {(Object.keys(PLATFORM_LABELS) as RatePlatform[]).map((p) => (
              <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
            ))}
          </select>
        </Field>
        <NumberField label="Followers" value={inputs.followers} onChange={(v) => setIn({ followers: Math.round(v) })} />
        <NumberField label="Average engagement rate %" value={inputs.engagementRatePct} step={0.1} onChange={(v) => setIn({ engagementRatePct: v })} />
        <Field label="Content type">
          <select className={inputClass} value={inputs.contentType} onChange={(e) => setIn({ contentType: e.target.value as ContentType })}>
            {(Object.keys(CONTENT_LABELS) as ContentType[]).map((c) => (
              <option key={c} value={c}>{CONTENT_LABELS[c]}</option>
            ))}
          </select>
        </Field>
        <Field label="Usage rights">
          <select className={inputClass} value={inputs.usage} onChange={(e) => setIn({ usage: e.target.value })}>
            {USAGE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Exclusivity">
          <select className={inputClass} value={inputs.exclusivity} onChange={(e) => setIn({ exclusivity: e.target.value })}>
            {EXCLUSIVITY_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </Field>
      </div>

      <div className="rounded-xl border p-5" style={{ borderColor: `${ACCENT}88`, background: "#171106" }}>
        <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
          Suggested range — {result.tier.label} tier ({result.tier.rangeLabel})
        </p>
        <p className="mt-2 font-display text-4xl font-bold text-zinc-50">
          {formatMoney(result.low)} – {formatMoney(result.high)}
        </p>
        <p className="mt-1 font-mono text-sm text-zinc-400">
          Point estimate {formatMoney(result.estimate)} · quote the range, land where the negotiation lands
        </p>
        <div className="mt-4 space-y-2">
          {result.steps.map((s) => (
            <div key={s.label} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-2 text-sm">
              <div className="min-w-0">
                <span className="font-display font-semibold text-zinc-100">{s.label}. </span>
                <span className="text-zinc-400">{s.detail}</span>
              </div>
              <span className="font-mono text-zinc-100">{formatMoney(s.amount)}</span>
            </div>
          ))}
        </div>
      </div>

      <details className="rounded-lg border border-line bg-pane p-4">
        <summary className="cursor-pointer font-display text-sm font-semibold text-zinc-100">
          Edit the benchmarks (every figure above comes from these)
        </summary>
        <div className="mt-4 space-y-5">
          <div>
            <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Base rate — dollars per follower, by tier</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(Object.keys(TIER_LABELS) as TierId[]).map((t) => (
                <NumberField
                  key={t}
                  label={TIER_LABELS[t]}
                  value={bench.perFollower[t]}
                  step={0.005}
                  onChange={(v) => setBench({ ...bench, perFollower: { ...bench.perFollower, [t]: v } })}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Platform multipliers</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(Object.keys(PLATFORM_LABELS) as RatePlatform[]).map((p) => (
                <NumberField
                  key={p}
                  label={PLATFORM_LABELS[p]}
                  value={bench.platformMultiplier[p]}
                  step={0.05}
                  onChange={(v) => setBench({ ...bench, platformMultiplier: { ...bench.platformMultiplier, [p]: v } })}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Content type multipliers</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(Object.keys(CONTENT_LABELS) as ContentType[]).map((c) => (
                <NumberField
                  key={c}
                  label={CONTENT_LABELS[c]}
                  value={bench.contentMultiplier[c]}
                  step={0.05}
                  onChange={(v) => setBench({ ...bench, contentMultiplier: { ...bench.contentMultiplier, [c]: v } })}
                />
              ))}
            </div>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Usage rights multipliers</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {USAGE_OPTIONS.map((o) => (
                  <NumberField
                    key={o.id}
                    label={o.label}
                    value={bench.usageMultiplier[o.id] ?? 1}
                    step={0.05}
                    onChange={(v) => setBench({ ...bench, usageMultiplier: { ...bench.usageMultiplier, [o.id]: v } })}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Exclusivity multipliers</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {EXCLUSIVITY_OPTIONS.map((o) => (
                  <NumberField
                    key={o.id}
                    label={o.label}
                    value={bench.exclusivityMultiplier[o.id] ?? 1}
                    step={0.05}
                    onChange={(v) => setBench({ ...bench, exclusivityMultiplier: { ...bench.exclusivityMultiplier, [o.id]: v } })}
                  />
                ))}
              </div>
            </div>
          </div>
          <div>
            <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Engagement comparison &amp; range</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <NumberField label="Typical baseline %" value={bench.engagementBaselinePct} step={0.5} onChange={(v) => setBench({ ...bench, engagementBaselinePct: v })} />
              <NumberField label="Engagement floor ×" value={bench.engagementFloor} step={0.05} onChange={(v) => setBench({ ...bench, engagementFloor: v })} />
              <NumberField label="Engagement cap ×" value={bench.engagementCap} step={0.05} onChange={(v) => setBench({ ...bench, engagementCap: v })} />
              <NumberField label="Range low ×" value={bench.rangeLowFactor} step={0.05} onChange={(v) => setBench({ ...bench, rangeLowFactor: v })} />
              <NumberField label="Range high ×" value={bench.rangeHighFactor} step={0.05} onChange={(v) => setBench({ ...bench, rangeHighFactor: v })} />
            </div>
          </div>
          <ActionButton onClick={() => setBench(DEFAULT_BENCHMARKS)}>Restore the default benchmarks</ActionButton>
          <p className="font-mono text-xs text-zinc-500">
            Your inputs and benchmarks autosave in this browser only. Changed a benchmark and the quote moved?
            That&apos;s the point — the benchmarks are your negotiating position, written down.
          </p>
        </div>
      </details>
    </div>
  );
}
