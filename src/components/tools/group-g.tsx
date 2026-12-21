"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { hexToRgb } from "@/lib/tools/web";
import {
  contrastVerdict,
  generatePalette,
  randomBaseColor,
  paletteToCssVars,
  buildGradientCss,
  pngToIco,
  HARMONIES,
  type GradientStop,
  type Harmony,
} from "@/lib/tools/design";
import { ActionButton, CopyButton, DownloadButton, ErrorBox, Field, inputClass } from "@/components/ui";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// --------------------------------------------------------- Palette Generator

export function PaletteGenerator() {
  const [base, setBase] = useState("#22d3ee");
  const [harmony, setHarmony] = useState<Harmony>("analogous");
  const palette = useMemo(() => generatePalette(base, harmony), [base, harmony]);
  const css = useMemo(() => paletteToCssVars(palette), [palette]);
  const valid = hexToRgb(base) !== null;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <span className="mb-1.5 block font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Base color</span>
          <input type="color" value={valid ? base : "#000000"} onChange={(e) => setBase(e.target.value)} className="h-12 w-20 cursor-pointer rounded-lg border border-line bg-pane" aria-label="Base color picker" />
        </div>
        <Field label="HEX">
          <input className={inputClass + " w-36 font-mono"} value={base} onChange={(e) => setBase(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Harmony rule">
          <select value={harmony} onChange={(e) => setHarmony(e.target.value as Harmony)} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Harmony rule">
            {HARMONIES.map((h) => (
              <option key={h.id} value={h.id}>{h.label}</option>
            ))}
          </select>
        </Field>
        <ActionButton onClick={() => setBase(randomBaseColor(Date.now()))}>Surprise me</ActionButton>
      </div>
      {!valid && <ErrorBox message="Enter a valid hex color such as #22d3ee." />}
      {valid && (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="list" aria-label="Palette swatches">
            {palette.map((hex, i) => (
              <button
                key={i}
                type="button"
                role="listitem"
                onClick={() => navigator.clipboard.writeText(hex).catch(() => undefined)}
                className="group rounded-lg border border-line p-3 text-left transition hover:-translate-y-0.5"
                style={{ backgroundColor: hex }}
                title={`Copy ${hex}`}
              >
                <span className="block h-10" />
                <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono text-xs text-white">{hex}</span>
                <span className="mt-1 block font-display text-[10px] uppercase tracking-widest text-white/70">{i === 2 ? "base" : `color ${i + 1}`} — click to copy</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={css} label="Copy CSS variables" />
            <CopyButton text={palette.join(", ")} label="Copy hex list" />
            <DownloadButton text={css} filename="palette.css" label="Download .css" />
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
            The rule being applied: <strong className="text-zinc-200">{HARMONIES.find((h) => h.id === harmony)?.label}</strong> —
            {harmony === "analogous" && " neighbors on the color wheel. Calm, cohesive, hard to get wrong; vary lightness so elements stay distinguishable."}
            {harmony === "complementary" && " the base plus its exact opposite. Maximum contrast and energy — use the opposite as an accent, not a co-star."}
            {harmony === "triadic" && " three colors spaced 120° apart. Vibrant but balanced; let one dominate and use the other two as accents."}
            {harmony === "split" && " the base plus the two neighbors of its complement. Strong contrast with less tension than a direct complement."}
            {harmony === "mono" && " one hue, five lightness steps. The safest scheme there is — hierarchy comes from light and dark, not hue."}
            {harmony === "tetradic" && " two complementary pairs, 60° apart. Rich and busy; pick one hero color and keep the rest quiet."}
          </p>
        </>
      )}
    </div>
  );
}

// --------------------------------------------------------- Contrast Checker

function VerdictBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`rounded-full px-3 py-1 font-display text-xs font-bold ${ok ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
      {ok ? "✓ PASS" : "✗ FAIL"} · {label}
    </span>
  );
}

export function ContrastChecker() {
  const [fg, setFg] = useState("#f4f4f5");
  const [bg, setBg] = useState("#171233");
  const verdict = useMemo(() => contrastVerdict(fg, bg), [fg, bg]);
  const fgValid = hexToRgb(fg) !== null;
  const bgValid = hexToRgb(bg) !== null;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        {([
          { label: "Text color", value: fg, set: setFg, valid: fgValid },
          { label: "Background color", value: bg, set: setBg, valid: bgValid },
        ] as const).map((c) => (
          <div key={c.label} className="flex items-end gap-2">
            <div>
              <span className="mb-1.5 block font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">{c.label}</span>
              <input type="color" value={c.valid ? c.value : "#000000"} onChange={(e) => c.set(e.target.value)} className="h-12 w-16 cursor-pointer rounded-lg border border-line bg-pane" aria-label={`${c.label} picker`} />
            </div>
            <input className={inputClass + " w-32 font-mono"} value={c.value} onChange={(e) => c.set(e.target.value)} spellCheck={false} aria-label={`${c.label} hex`} />
          </div>
        ))}
        <ActionButton onClick={() => { setFg(bg); setBg(fg); }}>Swap</ActionButton>
      </div>
      {(!fgValid || !bgValid) && <ErrorBox message="Both colors must be valid hex values, e.g. #f4f4f5." />}
      {verdict && (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <p className="font-display text-5xl font-bold text-white">{verdict.ratio.toFixed(2)}<span className="text-xl text-zinc-400"> : 1</span></p>
            <div className="flex flex-wrap gap-2">
              <VerdictBadge ok={verdict.aaNormal} label="AA normal text" />
              <VerdictBadge ok={verdict.aaLarge} label="AA large text" />
              <VerdictBadge ok={verdict.aaaNormal} label="AAA normal text" />
              <VerdictBadge ok={verdict.aaaLarge} label="AAA large text" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line p-4" style={{ backgroundColor: bg, color: fg }}>
              <p className="text-base">Normal text — the quick brown fox jumps over the lazy dog. Body copy needs AA at 4.5:1.</p>
              <p className="mt-3 font-display text-2xl font-bold">Large text — headlines need 3:1 at AA.</p>
            </div>
            <div className="rounded-lg border border-line p-4" style={{ backgroundColor: fg, color: bg }}>
              <p className="text-base">Reversed — the same pair flipped. Contrast ratio is symmetric; hierarchy is not.</p>
              <p className="mt-3 font-display text-2xl font-bold">Same math, different feel.</p>
            </div>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
            The rule: WCAG contrast compares the <em>relative luminance</em> of the two colors — how bright each appears
            after the eye&apos;s non-linear response, not the raw RGB distance. AA is the legal/practical bar for body
            text (4.5:1); AAA (7:1) is the gold standard. Neon on near-black looks electric and still passes easily —
            it is mid-tone on mid-tone pairs that quietly fail.
          </p>
        </>
      )}
    </div>
  );
}

// ----------------------------------------------------------- Gradient Maker

export function GradientMaker() {
  const [stops, setStops] = useState<GradientStop[]>([
    { color: "#22d3ee", position: 0 },
    { color: "#e879f9", position: 55 },
    { color: "#8b5cf6", position: 100 },
  ]);
  const [angle, setAngle] = useState(120);
  const [type, setType] = useState<"linear" | "radial">("linear");
  const css = useMemo(() => buildGradientCss(stops, angle, type), [stops, angle, type]);

  const setStop = (i: number, patch: Partial<GradientStop>) =>
    setStops((ss) => ss.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <div className="space-y-5">
      <div className="h-44 rounded-xl border border-line" style={{ background: css }} aria-label="Gradient preview" />
      <div className="space-y-3">
        {stops.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-3">
            <input type="color" value={s.color} onChange={(e) => setStop(i, { color: e.target.value })} className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-pane" aria-label={`Stop ${i + 1} color`} />
            <input className={inputClass + " w-28 font-mono"} value={s.color} onChange={(e) => setStop(i, { color: e.target.value })} spellCheck={false} aria-label={`Stop ${i + 1} hex`} />
            <input
              type="range" min={0} max={100} value={s.position}
              onChange={(e) => setStop(i, { position: Number(e.target.value) })}
              className="w-44 accent-fuchsia-400" aria-label={`Stop ${i + 1} position`}
            />
            <span className="w-12 font-mono text-sm text-zinc-300">{Math.round(s.position)}%</span>
            {stops.length > 2 && (
              <button type="button" onClick={() => setStops((ss) => ss.filter((_, j) => j !== i))} className="text-zinc-500 transition hover:text-red-300" aria-label={`Remove stop ${i + 1}`}>✕</button>
            )}
          </div>
        ))}
        {stops.length < 5 && (
          <button type="button" onClick={() => setStops((ss) => [...ss, { color: "#fbbf24", position: 100 }])} className="font-display text-xs text-cyan-300 hover:text-cyan-200">
            + Add stop
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Gradient type">
          {(["linear", "radial"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold capitalize ${type === t ? "bg-pane3 text-white" : "text-zinc-400"}`} aria-pressed={type === t}>
              {t}
            </button>
          ))}
        </div>
        {type === "linear" && (
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            Angle
            <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-40 accent-fuchsia-400" aria-label="Gradient angle" />
            <span className="w-12 font-mono">{angle}°</span>
          </label>
        )}
      </div>
      <div className="flex items-center gap-2">
        <code className="flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-line bg-void px-3 py-2 font-mono text-sm text-cyan-200">background: {css};</code>
        <CopyButton text={`background: ${css};`} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Favicon Maker

const FAVICON_SIZES = [16, 32, 48, 180, 192, 512];

export function FaviconMaker() {
  const [mode, setMode] = useState<"letter" | "image">("letter");
  const [letter, setLetter] = useState("L");
  const [bgColor, setBgColor] = useState("#171233");
  const [fgColor, setFgColor] = useState("#22d3ee");
  const [transparent, setTransparent] = useState(false);
  const [radius, setRadius] = useState(18); // percent corner radius
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const small32Ref = useRef<HTMLCanvasElement>(null);
  const small16Ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const S = 256;
    ctx.clearRect(0, 0, S, S);
    const r = (radius / 100) * S;
    ctx.beginPath();
    ctx.roundRect(0, 0, S, S, r);
    ctx.save();
    ctx.clip();
    if (!transparent) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, S, S);
    }
    if (mode === "image" && image) {
      const scale = Math.max(S / image.width, S / image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      ctx.drawImage(image, (S - w) / 2, (S - h) / 2, w, h);
    } else {
      ctx.fillStyle = fgColor;
      ctx.font = `700 ${Math.round(S * 0.62)}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(letter.slice(0, 2) || "?", S / 2, S / 2 + S * 0.03);
    }
    ctx.restore();
    for (const [ref, size] of [[small32Ref, 32], [small16Ref, 16]] as const) {
      const small = ref.current;
      const sctx = small?.getContext("2d");
      if (small && sctx) {
        sctx.clearRect(0, 0, size, size);
        sctx.drawImage(canvas, 0, 0, size, size);
      }
    }
  }, [mode, letter, bgColor, fgColor, transparent, radius, image]);

  function pngAt(size: number): Promise<Blob | null> {
    return new Promise((resolve) => {
      const src = canvasRef.current;
      if (!src) return resolve(null);
      const out = document.createElement("canvas");
      out.width = size;
      out.height = size;
      out.getContext("2d")?.drawImage(src, 0, 0, size, size);
      out.toBlob(resolve, "image/png");
    });
  }

  async function downloadPng(size: number) {
    const blob = await pngAt(size);
    if (blob) downloadBlob(blob, `favicon-${size}x${size}.png`);
  }

  async function downloadIco() {
    const blob = await pngAt(256);
    if (!blob) return;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const ico = pngToIco(bytes, 256);
    if (ico) downloadBlob(new Blob([ico.buffer as ArrayBuffer], { type: "image/x-icon" }), "favicon.ico");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-6">
        <div className="space-y-3">
          <canvas ref={canvasRef} width={256} height={256} className="h-32 w-32 rounded-lg border border-line bg-[repeating-conic-gradient(#241d4d_0%_25%,#171233_0%_50%)] bg-[length:16px_16px]" aria-label="Favicon preview at 256 pixels" />
          <div className="flex items-end gap-4">
            <figure className="text-center">
              <canvas ref={small32Ref} width={32} height={32} className="mx-auto border border-line" aria-label="Favicon preview at 32 pixels" />
              <figcaption className="mt-1 font-display text-[10px] text-zinc-500">32px tab</figcaption>
            </figure>
            <figure className="text-center">
              <canvas ref={small16Ref} width={16} height={16} className="mx-auto border border-line" aria-label="Favicon preview at 16 pixels" />
              <figcaption className="mt-1 font-display text-[10px] text-zinc-500">16px tab</figcaption>
            </figure>
          </div>
        </div>
        <div className="min-w-64 flex-1 space-y-4">
          <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Favicon source">
            {(["letter", "image"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold capitalize ${mode === m ? "bg-pane3 text-white" : "text-zinc-400"}`} aria-pressed={mode === m}>
                {m === "letter" ? "Letter mark" : "Upload image"}
              </button>
            ))}
          </div>
          {mode === "letter" ? (
            <div className="flex flex-wrap gap-4">
              <Field label="Letter(s)">
                <input className={inputClass + " w-24 font-mono"} value={letter} maxLength={2} onChange={(e) => setLetter(e.target.value)} />
              </Field>
              <Field label="Letter color">
                <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-10 w-16 cursor-pointer rounded-lg border border-line bg-pane" aria-label="Letter color" />
              </Field>
            </div>
          ) : (
            <Field label="Image (drawn to fill, centered)">
              <input
                type="file"
                accept="image/*"
                className="block w-full text-sm text-zinc-300 file:mr-3 file:rounded-md file:border file:border-line file:bg-pane2 file:px-3 file:py-1.5 file:font-display file:text-xs file:text-zinc-200"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const img = new Image();
                  img.onload = () => setImage(img);
                  img.src = URL.createObjectURL(f);
                }}
              />
            </Field>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Field label="Background">
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} disabled={transparent} className="h-10 w-16 cursor-pointer rounded-lg border border-line bg-pane disabled:opacity-40" aria-label="Background color" />
            </Field>
            <label className="flex items-center gap-2 pt-5 text-sm text-zinc-300">
              <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
              Transparent
            </label>
            <label className="flex items-center gap-2 pt-5 text-sm text-zinc-300">
              Corners
              <input type="range" min={0} max={50} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-28 accent-fuchsia-400" aria-label="Corner radius" />
            </label>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {FAVICON_SIZES.map((s) => (
          <ActionButton key={s} onClick={() => downloadPng(s)}>PNG {s}×{s}</ActionButton>
        ))}
        <ActionButton primary onClick={downloadIco}>favicon.ico</ActionButton>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The rule: a favicon is read at 16 pixels, so it gets one idea — a letter, a glyph, a shape — in the highest
        contrast you can manage. Check the 16px preview before anything else; if it is not legible there, it is not a
        favicon yet. The .ico export wraps the 256px PNG, which every modern browser accepts.
      </p>
    </div>
  );
}

// --------------------------------------------------------- Social Card Maker

const CARD_GRADIENTS: { label: string; from: string; to: string }[] = [
  { label: "Midnight neon", from: "#0d0a26", to: "#2a2060" },
  { label: "Sunset arcade", from: "#3b0764", to: "#9d174d" },
  { label: "Deep sea", from: "#082f49", to: "#0e7490" },
  { label: "Forest terminal", from: "#052e16", to: "#166534" },
  { label: "Ember", from: "#431407", to: "#b45309" },
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function SocialCardMaker() {
  const [title, setTitle] = useState("Ship it: the Neon Arcade toolbox grows");
  const [subtitle, setSubtitle] = useState("Fourteen new tools, zero sign-ups, everything in your browser.");
  const [footer, setFooter] = useState("lousuper.dev");
  const [accent, setAccent] = useState("#22d3ee");
  const [gradient, setGradient] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const W = 1200;
    const H = 630;
    const g = CARD_GRADIENTS[gradient];
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, g.from);
    grad.addColorStop(1, g.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // faint grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // accent bar
    ctx.fillStyle = accent;
    ctx.fillRect(72, 84, 96, 10);
    // title
    ctx.fillStyle = "#ffffff";
    ctx.font = '700 64px "JetBrains Mono", monospace';
    const titleLines = wrapText(ctx, title || "Your headline here", W - 144).slice(0, 3);
    titleLines.forEach((line, i) => ctx.fillText(line, 72, 190 + i * 78));
    // subtitle
    ctx.fillStyle = "rgba(244,244,245,0.82)";
    ctx.font = '400 32px "Geist", sans-serif';
    const subLines = wrapText(ctx, subtitle, W - 144).slice(0, 2);
    subLines.forEach((line, i) => ctx.fillText(line, 72, 190 + titleLines.length * 78 + 44 + i * 44));
    // footer
    ctx.fillStyle = accent;
    ctx.font = '600 30px "JetBrains Mono", monospace';
    ctx.fillText(footer, 72, H - 56);
    ctx.fillStyle = "rgba(244,244,245,0.5)";
    ctx.font = '400 24px "JetBrains Mono", monospace';
    const right = "$ insert coin";
    ctx.fillText(right, W - 72 - ctx.measureText(right).width, H - 56);
  }, [title, subtitle, footer, accent, gradient]);

  return (
    <div className="space-y-5">
      <canvas ref={canvasRef} width={1200} height={630} className="w-full rounded-xl border border-line" aria-label="Social card preview, 1200 by 630" />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Headline">
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Footer / handle">
          <input className={inputClass + " font-mono"} value={footer} onChange={(e) => setFooter(e.target.value)} />
        </Field>
        <Field label="Sub-headline">
          <input className={inputClass} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Accent">
            <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-10 w-16 cursor-pointer rounded-lg border border-line bg-pane" aria-label="Accent color" />
          </Field>
          <Field label="Backdrop">
            <select value={gradient} onChange={(e) => setGradient(Number(e.target.value))} className="rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 outline-none focus:border-cyan-400" aria-label="Backdrop gradient">
              {CARD_GRADIENTS.map((g, i) => (
                <option key={g.label} value={i}>{g.label}</option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <ActionButton
        primary
        onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, "social-card.png"), "image/png")}
      >
        Download PNG (1200×630)
      </ActionButton>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        1200×630 is the Open Graph standard: it is the size link previews expect on chat apps, feeds, and social
        timelines. Keep the headline under three lines and the contrast high — the card is usually seen at a
        fraction of this size, in a hurry.
      </p>
    </div>
  );
}
