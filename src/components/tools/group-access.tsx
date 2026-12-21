"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CVD_LABELS, CVD_MATRICES, applyMatrixToImageData, hexToRgb, readabilityStats, rgbToHex, simulateRgb,
  type CvdType,
} from "@/lib/tools/access";
import { ActionButton, Field, StatGrid, inputClass, labelClass, textareaClass } from "@/components/ui";
import "./atkinson.css";

const selectClass = inputClass + " appearance-none";
function downloadCanvas(canvas: HTMLCanvasElement | null, name: string) {
  if (!canvas) return;
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = name;
  a.click();
}

// ------------------------------------------------------------ Color Vision Simulator
export function ColorVisionSimulator() {
  const [cvd, setCvd] = useState<CvdType>("deuteranopia");
  const [palette, setPalette] = useState<string[]>(["#e53935", "#43a047", "#1e88e5", "#fdd835", "#8e24aa"]);
  const origRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const renderSim = useCallback(() => {
    const orig = origRef.current, sim = simRef.current, img = imgRef.current;
    if (!orig || !sim || !img) return;
    const maxW = 640;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    for (const c of [orig, sim]) { c.width = w; c.height = h; }
    const octx = orig.getContext("2d"), sctx = sim.getContext("2d");
    if (!octx || !sctx) return;
    octx.drawImage(img, 0, 0, w, h);
    sctx.drawImage(img, 0, 0, w, h);
    const data = sctx.getImageData(0, 0, w, h);
    applyMatrixToImageData(data.data, CVD_MATRICES[cvd]);
    sctx.putImageData(data, 0, 0);
  }, [cvd]);

  useEffect(() => { renderSim(); }, [renderSim]);

  function loadDemo() {
    const c = document.createElement("canvas");
    c.width = 640; c.height = 360;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 640, 0);
    ["#ff0000", "#ff7f00", "#ffff00", "#00c853", "#0091ea", "#6200ea", "#ff00ff"].forEach((col, i, a) => grad.addColorStop(i / (a.length - 1), col));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 640, 200);
    ctx.fillStyle = "#b71c1c"; ctx.beginPath(); ctx.arc(110, 280, 55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2e7d32"; ctx.fillRect(230, 225, 110, 110);
    ctx.fillStyle = "#1565c0"; ctx.beginPath(); ctx.moveTo(480, 225); ctx.lineTo(590, 335); ctx.lineTo(370, 335); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 28px sans-serif"; ctx.fillText("Stop  Go  Info  Warn", 30, 30);
    const img = new Image();
    img.onload = () => { imgRef.current = img; renderSim(); };
    img.src = c.toDataURL();
  }
  useEffect(() => { loadDemo(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Image">
          <input type="file" accept="image/*" className={inputClass} onChange={(e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const img = new Image();
            img.onload = () => { imgRef.current = img; renderSim(); };
            img.src = URL.createObjectURL(f);
          }} />
        </Field>
        <Field label="Vision type">
          <select value={cvd} onChange={(e) => setCvd(e.target.value as CvdType)} className={selectClass} aria-label="Vision type">
            {(Object.keys(CVD_MATRICES) as CvdType[]).map((t) => <option key={t} value={t}>{CVD_LABELS[t]}</option>)}
          </select>
        </Field>
        <ActionButton onClick={loadDemo}>Load demo image</ActionButton>
        <ActionButton primary onClick={() => downloadCanvas(simRef.current, `simulated-${cvd}.png`)}>Download simulated PNG</ActionButton>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><p className={labelClass}>Original</p><canvas ref={origRef} className="w-full rounded-lg border border-line" /></div>
        <div><p className={labelClass}>Simulated — {CVD_LABELS[cvd]}</p><canvas ref={simRef} className="w-full rounded-lg border border-line" /></div>
      </div>
      <div>
        <p className={labelClass}>Palette checker — your colors, simulated</p>
        <div className="flex flex-wrap gap-3">
          {palette.map((hex, i) => {
            const rgb = hexToRgb(hex);
            const sim = rgb ? simulateRgb(rgb[0], rgb[1], rgb[2], CVD_MATRICES[cvd]) : null;
            return (
              <div key={i} className="space-y-1.5">
                <input type="color" value={hex} aria-label={`Palette color ${i + 1}`} onChange={(e) => setPalette(palette.map((p, j) => (j === i ? e.target.value : p)))} className="h-10 w-16 cursor-pointer rounded border border-line bg-field" />
                <div className="h-10 w-16 rounded border border-line" style={{ background: sim ? rgbToHex(sim[0], sim[1], sim[2]) : hex }} title={sim ? rgbToHex(sim[0], sim[1], sim[2]) : hex} />
                <p className="font-mono text-[11px] text-zinc-400">{sim ? rgbToHex(sim[0], sim[1], sim[2]) : hex}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Readability Reader
const SAMPLE = "Reading should not be hard work. Short sentences help. Clear words help even more. This reader gives every line room to breathe, so your eyes can move at their own pace. Paste anything — an article, an email, a contract — and read it here, in a typeface designed to make every letter easy to tell apart.";
type ReaderTheme = "paper" | "sepia" | "dark";
const THEMES: Record<ReaderTheme, { bg: string; fg: string }> = {
  paper: { bg: "#ffffff", fg: "#1a1a1a" },
  sepia: { bg: "#f4ecd8", fg: "#433422" },
  dark: { bg: "#14161a", fg: "#e8e6df" },
};

export function ReadabilityReader() {
  const [text, setText] = useState(SAMPLE);
  const [fontSize, setFontSize] = useState(20);
  const [lineHeight, setLineHeight] = useState(1.9);
  const [letterSpacing, setLetterSpacing] = useState(0.02);
  const [measure, setMeasure] = useState(65);
  const [theme, setTheme] = useState<ReaderTheme>("paper");
  const stats = readabilityStats(text);
  const t = THEMES[theme];
  return (
    <div className="space-y-5">
      <Field label="Paste text to read">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className={textareaClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={`Font size — ${fontSize}px`}><input type="range" min={14} max={36} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full accent-cyan-400" aria-label="Font size" /></Field>
        <Field label={`Line height — ${lineHeight.toFixed(1)}`}><input type="range" min={1.4} max={2.6} step={0.1} value={lineHeight} onChange={(e) => setLineHeight(Number(e.target.value))} className="w-full accent-cyan-400" aria-label="Line height" /></Field>
        <Field label={`Letter spacing — ${letterSpacing.toFixed(2)}em`}><input type="range" min={0} max={0.12} step={0.01} value={letterSpacing} onChange={(e) => setLetterSpacing(Number(e.target.value))} className="w-full accent-cyan-400" aria-label="Letter spacing" /></Field>
        <Field label={`Line length — ${measure}ch`}><input type="range" min={35} max={90} value={measure} onChange={(e) => setMeasure(Number(e.target.value))} className="w-full accent-cyan-400" aria-label="Line length" /></Field>
        <Field label="Theme">
          <select value={theme} onChange={(e) => setTheme(e.target.value as ReaderTheme)} className={selectClass} aria-label="Reader theme">
            <option value="paper">Paper</option><option value="sepia">Sepia</option><option value="dark">Dark</option>
          </select>
        </Field>
      </div>
      <div className="atkinson rounded-lg p-6 sm:p-8" style={{ background: t.bg, color: t.fg, fontSize, lineHeight, letterSpacing: `${letterSpacing}em`, maxWidth: `${measure}ch`, marginInline: "auto", width: "100%" }}>
        {text.trim() ? text.split(/\n\s*\n/).map((p, i) => <p key={i} className="mb-4 last:mb-0">{p}</p>) : <p>Paste some text above to read it here.</p>}
      </div>
      <StatGrid stats={[
        { label: "Flesch Reading Ease", value: String(stats.fleschReadingEase) },
        { label: "Grade level (F-K)", value: String(stats.gradeLevel) },
        { label: "Words / sentence", value: String(stats.avgWordsPerSentence) },
        { label: "Long words", value: `${stats.longWordPct}%` },
        { label: "Words", value: String(stats.wordCount) },
        { label: "Sentences", value: String(stats.sentenceCount) },
      ]} />
      <p className="text-xs text-zinc-500">Set in Atkinson Hyperlegible (Braille Institute, OFL 1.1), self-hosted — no font is fetched from Google when you read here.</p>
    </div>
  );
}

// ------------------------------------------------------------ Focus Timer
const BREAK_SECONDS = 5 * 60;
export function FocusTimer() {
  const [minutes, setMinutes] = useState(25);
  const [custom, setCustom] = useState("");
  const [task, setTask] = useState("");
  const [phase, setPhase] = useState<"focus" | "break" | "done">("focus");
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [cycles, setCycles] = useState(0);
  useEffect(() => { try { setCycles(Number(localStorage.getItem("focus-timer-cycles") ?? 0) || 0); } catch { /* no storage — start at 0 */ } }, []);
  const total = phase === "break" ? BREAK_SECONDS : minutes * 60;

  // The tick reads the latest phase/cycles/remaining through a ref so the
  // phase transition can happen inside the interval instead of an effect.
  const tickRef = useRef({ remaining, phase, cycles });
  useEffect(() => { tickRef.current = { remaining, phase, cycles }; });
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const s = tickRef.current;
      if (s.remaining > 1) { setRemaining(s.remaining - 1); return; }
      setRunning(false);
      if (s.phase === "focus") {
        const next = s.cycles + 1;
        setCycles(next);
        try { localStorage.setItem("focus-timer-cycles", String(next)); } catch { /* ignore */ }
        setPhase("break"); setRemaining(BREAK_SECONDS);
        try { if ("Notification" in window && Notification.permission === "granted") new Notification("Focus session done", { body: "Time for a 5-minute break." }); } catch { /* ignore */ }
      } else { setPhase("done"); setRemaining(0); }
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  function applyMinutes(m: number) { setMinutes(m); setPhase("focus"); setRunning(false); setRemaining(m * 60); }
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const frac = total > 0 ? remaining / total : 0;
  const R = 84, CIRC = 2 * Math.PI * R;
  const done = phase === "done";

  return (
    <div className="space-y-5">
      <style>{`@media (prefers-reduced-motion: no-preference){.focus-done{animation:focusPulse 1.6s ease-in-out infinite}}@keyframes focusPulse{0%,100%{opacity:1}50%{opacity:.45}}`}</style>
      <Field label="Your one thing">
        <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="The single task for this session…" className={inputClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        {[15, 25, 50].map((m) => <ActionButton key={m} onClick={() => applyMinutes(m)}>{m} min</ActionButton>)}
        <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="numeric" placeholder="Custom min" aria-label="Custom minutes" className={inputClass + " w-32"} />
        <ActionButton onClick={() => { const m = Number(custom); if (m >= 1 && m <= 480) applyMinutes(Math.round(m)); }}>Set custom</ActionButton>
      </div>
      <div className="flex flex-col items-center gap-4 py-2">
        <div className="relative h-52 w-52">
          <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" role="img" aria-label={`${mm} minutes ${ss} seconds remaining`}>
            <circle cx="100" cy="100" r={R} fill="none" strokeWidth="10" className="stroke-zinc-800" />
            <circle cx="100" cy="100" r={R} fill="none" strokeWidth="10" strokeLinecap="round" className={phase === "break" ? "stroke-emerald-400" : "stroke-cyan-400"} strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - frac)} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`font-mono text-5xl font-bold text-zinc-50 ${done ? "focus-done" : ""}`}>{done ? "Done" : `${mm}:${ss}`}</span>
            <span className="mt-1 font-display text-xs uppercase tracking-widest text-zinc-400">{phase === "break" ? "Break — step away" : phase === "done" ? "Break over" : "Focus"}</span>
          </div>
        </div>
        {task.trim() && <p className="max-w-md text-center text-lg text-zinc-100">{task}</p>}
        <div className="flex gap-3">
          {!running ? <ActionButton primary onClick={() => { if (done) { setPhase("focus"); setRemaining(minutes * 60); } setRunning(true); }}>{done ? "Start again" : remaining < total ? "Resume" : "Start"}</ActionButton>
            : <ActionButton onClick={() => setRunning(false)}>Pause</ActionButton>}
          <ActionButton onClick={() => { setRunning(false); setPhase("focus"); setRemaining(minutes * 60); }}>Reset</ActionButton>
          <ActionButton onClick={() => { try { void Notification.requestPermission(); } catch { /* unsupported */ } }}>Enable notifications</ActionButton>
        </div>
        <p className="text-sm text-zinc-400">Completed focus sessions on this device: <span className="font-mono text-zinc-100">{cycles}</span></p>
      </div>
    </div>
  );
}
