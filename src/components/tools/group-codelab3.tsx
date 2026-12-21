"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Editor, { loader } from "@monaco-editor/react";
import { ActionButton, CopyButton, ErrorBox, Field, inputClass, labelClass, textareaClass } from "@/components/ui";
import { encodeSnippet, snippetFromHash, SNIPPET_LANGUAGES } from "@/lib/tools/codelab3";

function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

// Monaco's runtime assets are self-hosted (copied to public/monaco/vs by the
// build setup) so the editor never phones home to a CDN.
if (typeof window !== "undefined") {
  loader.config({ paths: { vs: typeof window !== "undefined" ? `${window.location.origin}/monaco/vs` : "/monaco/vs" } });
}

type MonacoApi = Awaited<ReturnType<typeof loader.init>>;

/* ================================================================== */
/*  FRONT-END STUDIO (DRESS REHEARSAL)                                 */
/* ================================================================== */

type PaneId = "html" | "css" | "js";

interface FrontTemplate {
  id: string;
  name: string;
  html: string;
  css: string;
  js: string;
}

const UTILITY_CSS = `
/* --- lousuper utility starter: a tiny hand-written utility sheet --- */
.flex { display: flex; }
.items-center { align-items: center; }
.justify-center { justify-content: center; }
.gap-2 { gap: 0.5rem; } .gap-4 { gap: 1rem; }
.p-4 { padding: 1rem; } .p-8 { padding: 2rem; }
.mt-4 { margin-top: 1rem; } .mb-4 { margin-bottom: 1rem; }
.text-center { text-align: center; }
.font-bold { font-weight: 700; }
.text-xl { font-size: 1.25rem; } .text-3xl { font-size: 1.875rem; }
.rounded { border-radius: 0.5rem; }
.btn { display: inline-block; padding: 0.6rem 1.2rem; border: 0; border-radius: 999px;
  background: #22d3ee; color: #09090f; font-weight: 700; cursor: pointer; }
.btn:hover { background: #67e8f9; }
.card { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 1rem; padding: 1.5rem; }
`;

const FRONT_TEMPLATES: FrontTemplate[] = [
  {
    id: "hero",
    name: "Landing hero",
    html: `<main class="hero">
  <p class="kicker">lousuper.dev presents</p>
  <h1>Ship the thing.</h1>
  <p class="sub">A tiny hero section. Edit any pane — the preview refreshes itself.</p>
  <button class="btn" id="cta">Click me</button>
  <p id="out" class="out"></p>
</main>`,
    css: `body { margin: 0; font-family: system-ui, sans-serif; background: #0b0b14; color: #f4f4f5; }
.hero { min-height: 100vh; display: flex; flex-direction: column; align-items: center;
  justify-content: center; text-align: center; padding: 2rem; box-sizing: border-box; }
.kicker { color: #22d3ee; text-transform: uppercase; letter-spacing: 0.3em; font-size: 0.75rem; }
h1 { font-size: 3rem; margin: 0.5rem 0; }
.sub { color: #a1a1aa; max-width: 34rem; }
.btn { margin-top: 1rem; padding: 0.7rem 1.6rem; border: 0; border-radius: 999px;
  background: #22d3ee; color: #09090f; font-weight: 700; cursor: pointer; }
.out { color: #a3e635; min-height: 1.2em; }`,
    js: `document.getElementById("cta").addEventListener("click", () => {
  document.getElementById("out").textContent = "It works — and nothing was uploaded.";
});`,
  },
  {
    id: "animation",
    name: "CSS animation",
    html: `<div class="stage">
  <div class="orb"></div>
  <p>One div, pure CSS motion. Tweak the keyframes.</p>
</div>`,
    css: `body { margin: 0; font-family: system-ui, sans-serif; background: #0b0b14; color: #e4e4e7; }
.stage { min-height: 100vh; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 2rem; }
.orb { width: 96px; height: 96px; border-radius: 50%;
  background: radial-gradient(circle at 30% 30%, #f0abfc, #818cf8 60%, #312e81);
  box-shadow: 0 0 60px rgba(129, 140, 248, 0.8);
  animation: bounce 1.6s ease-in-out infinite, spinHue 6s linear infinite; }
@keyframes bounce {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-70px) scale(1.06); }
}
@keyframes spinHue { to { filter: hue-rotate(360deg); } }`,
    js: `// No JS needed for this one — it is all in the CSS pane.
// Try changing the animation durations and watch the orb.`,
  },
  {
    id: "game",
    name: "DOM game starter",
    html: `<main class="game">
  <h1>Click the square</h1>
  <p>Score: <span id="score">0</span> · Time left: <span id="time">15</span>s</p>
  <div id="arena"><div id="target"></div></div>
  <button class="btn" id="start">Start</button>
  <p id="msg"></p>
</main>`,
    css: `body { margin: 0; font-family: system-ui, sans-serif; background: #0b0b14; color: #f4f4f5;
  display: flex; justify-content: center; }
.game { text-align: center; padding: 1.5rem; }
#arena { position: relative; width: 320px; height: 240px; margin: 1rem auto;
  border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; background: rgba(255,255,255,0.03); }
#target { position: absolute; width: 40px; height: 40px; border-radius: 8px; cursor: pointer;
  background: #f472b6; box-shadow: 0 0 24px rgba(244,114,182,0.7); left: 20px; top: 20px; }
.btn { padding: 0.6rem 1.4rem; border: 0; border-radius: 999px; background: #22d3ee;
  color: #09090f; font-weight: 700; cursor: pointer; }`,
    js: `let score = 0, time = 15, timer = null;
const target = document.getElementById("target");
const arena = document.getElementById("arena");
function move() {
  target.style.left = Math.random() * (arena.clientWidth - 44) + "px";
  target.style.top = Math.random() * (arena.clientHeight - 44) + "px";
}
target.addEventListener("click", () => { if (timer) { score++; document.getElementById("score").textContent = score; move(); } });
document.getElementById("start").addEventListener("click", () => {
  score = 0; time = 15;
  document.getElementById("score").textContent = "0";
  document.getElementById("msg").textContent = "";
  clearInterval(timer);
  timer = setInterval(() => {
    time--;
    document.getElementById("time").textContent = time;
    if (time <= 0) { clearInterval(timer); timer = null;
      document.getElementById("msg").textContent = "Time! Final score: " + score; }
  }, 1000);
});`,
  },
];

function buildPreviewDoc(html: string, css: string, js: string): string {
  const safeCss = css.replace(/<\/style>/gi, "<\\/style>");
  const safeJs = js.replace(/<\/script>/gi, "<\\/script>");
  return [
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\">",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
    "<style>", safeCss, "</style></head><body>",
    html,
    "<script>", safeJs, "<\/script>",
    "</body></html>",
  ].join("\n");
}

const PANE_LANGUAGE: Record<PaneId, string> = { html: "html", css: "css", js: "javascript" };
const PANE_LABEL: Record<PaneId, string> = { html: "HTML", css: "CSS", js: "JavaScript" };

export function FrontEndStudio() {
  const first = FRONT_TEMPLATES[0];
  const [html, setHtml] = useState(first.html);
  const [css, setCss] = useState(first.css);
  const [js, setJs] = useState(first.js);
  const [activeTab, setActiveTab] = useState<PaneId>("html");
  const [srcDoc, setSrcDoc] = useState(() => buildPreviewDoc(first.html, first.css, first.js));

  // Debounced live refresh (~600ms after the last keystroke).
  useEffect(() => {
    const t = setTimeout(() => setSrcDoc(buildPreviewDoc(html, css, js)), 600);
    return () => clearTimeout(t);
  }, [html, css, js]);

  function runNow() {
    setSrcDoc(buildPreviewDoc(html, css, js));
  }

  function loadTemplate(t: FrontTemplate) {
    setHtml(t.html);
    setCss(t.css);
    setJs(t.js);
    setSrcDoc(buildPreviewDoc(t.html, t.css, t.js));
  }

  function insertUtilities() {
    setCss((prev) => (prev.includes("lousuper utility starter") ? prev : prev + UTILITY_CSS));
  }

  const paneValue: Record<PaneId, string> = { html, css, js };
  const paneSetter: Record<PaneId, (v: string) => void> = { html: setHtml, css: setCss, js: setJs };

  function renderPane(pane: PaneId) {
    return (
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="border-b border-line bg-pane px-3 py-1.5 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
          {PANE_LABEL[pane]}
        </div>
        <Editor
          height="280px"
          language={PANE_LANGUAGE[pane]}
          value={paneValue[pane]}
          theme="vs-dark"
          onChange={(v) => paneSetter[pane](v ?? "")}
          options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, automaticLayout: true, tabSize: 2 }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-400">
        A CodePen-style trio: HTML, CSS, and JavaScript in three panes, previewed live. The preview is a sandboxed
        frame — your JavaScript runs, but nothing is uploaded and the frame cannot reach this page or your data.
      </p>

      <div className="flex flex-wrap gap-2">
        {FRONT_TEMPLATES.map((t) => (
          <ActionButton key={t.id} onClick={() => loadTemplate(t)}>
            {t.name}
          </ActionButton>
        ))}
        <ActionButton onClick={insertUtilities}>Insert utility CSS starter</ActionButton>
        <ActionButton primary onClick={runNow}>
          Run preview
        </ActionButton>
      </div>

      {/* Small screens: one pane at a time behind tabs */}
      <div className="space-y-3 lg:hidden">
        <div className="flex gap-2" role="tablist" aria-label="Editor pane">
          {(Object.keys(PANE_LABEL) as PaneId[]).map((pane) => (
            <button
              key={pane}
              type="button"
              role="tab"
              aria-selected={activeTab === pane}
              onClick={() => setActiveTab(pane)}
              className={
                activeTab === pane
                  ? "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void transition"
                  : "rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
              }
            >
              {PANE_LABEL[pane]}
            </button>
          ))}
        </div>
        {renderPane(activeTab)}
      </div>

      {/* Wide screens: three columns */}
      <div className="hidden gap-3 lg:grid lg:grid-cols-3">
        {renderPane("html")}
        {renderPane("css")}
        {renderPane("js")}
      </div>

      <div>
        <span className={labelClass}>Live preview (sandboxed)</span>
        <iframe
          title="Front-end preview"
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className="h-[420px] w-full rounded-lg border border-line bg-white"
        />
      </div>
      <p className="text-xs leading-relaxed text-zinc-500">
        No utility-framework CDN here on purpose: frameworks loaded from a Play CDN are an external runtime service.
        The utility starter button drops a small hand-written utility stylesheet into your CSS pane instead — yours
        to edit, nothing fetched.
      </p>
    </div>
  );
}

/* ================================================================== */
/*  CODE SCREENSHOT (HEADSHOT)                                         */
/* ================================================================== */

const SHOT_LANGUAGES = ["javascript", "typescript", "python", "sql", "json", "css", "html"] as const;
type ShotLanguage = (typeof SHOT_LANGUAGES)[number];

interface GradientPreset {
  name: string;
  stops: string[];
}

const GRADIENTS: GradientPreset[] = [
  { name: "Neon Dusk", stops: ["#0f0c29", "#302b63", "#24243e"] },
  { name: "Arcade Magenta", stops: ["#ff00ff", "#7b2ff7", "#12c2e9"] },
  { name: "Cyber Lime", stops: ["#052e16", "#166534", "#a3e635"] },
  { name: "Sunset Cabinet", stops: ["#7c2d12", "#ea580c", "#f472b6"] },
  { name: "Deep Sea CRT", stops: ["#02141f", "#0e7490", "#22d3ee"] },
  { name: "Ultraviolet", stops: ["#1e1b4b", "#6d28d9", "#f0abfc"] },
];

const SHOT_SAMPLE = `function fizzBuzz(n) {
  // Multiples of 3 say Fizz, of 5 say Buzz.
  if (n % 15 === 0) return "FizzBuzz";
  if (n % 3 === 0) return "Fizz";
  if (n % 5 === 0) return "Buzz";
  return String(n);
}

for (let i = 1; i <= 20; i++) {
  console.log(fizzBuzz(i));
}`;

/** Map a Monaco token type (e.g. "keyword.js", "string.html") to a shot color. */
function tokenColor(type: string): string {
  const t = type.toLowerCase();
  if (t.includes("comment")) return "#6b7a90";
  if (t.includes("string")) return "#a5d6a7";
  if (t.includes("number")) return "#f78c6c";
  if (t.includes("keyword") || t.includes("operator")) return "#c792ea";
  if (t.includes("type")) return "#ffcb6b";
  if (t.includes("tag")) return "#7fdbca";
  if (t.includes("attribute")) return "#addb67";
  if (t.includes("delimiter")) return "#89ddff";
  if (t.includes("identifier") || t.includes("variable") || t.includes("key")) return "#d6deeb";
  return "#d6deeb";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function CodeScreenshot() {
  const [code, setCode] = useState(SHOT_SAMPLE);
  const [language, setLanguage] = useState<ShotLanguage>("javascript");
  const [filename, setFilename] = useState("fizzbuzz.js");
  const [gradientIdx, setGradientIdx] = useState(0);
  const [padding, setPadding] = useState(48);
  const [fontSize, setFontSize] = useState(14);
  const [lineNumbers, setLineNumbers] = useState(true);
  const [monacoReady, setMonacoReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const monacoRef = useRef<MonacoApi | null>(null);

  // Load the self-hosted Monaco instance once, purely for its tokenizer.
  useEffect(() => {
    let cancelled = false;
    loader
      .init()
      .then((monaco) => {
        if (cancelled) return;
        monacoRef.current = monaco;
        setMonacoReady(true);
      })
      .catch(() => {
        if (!cancelled) setError("The syntax highlighter failed to load — the shot will render in a single color.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Redraw the shot (WYSIWYG: the preview canvas IS the export).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const displayCode = code.replace(/\t/g, "    ");
    const lines = displayCode.split("\n");
    const lineHeight = fontSize * 1.55;
    const font = `${fontSize}px "JetBrains Mono", "Cascadia Code", Consolas, monospace`;

    // Measure with a scratch context first so the canvas can be sized exactly.
    const scratch = document.createElement("canvas").getContext("2d");
    if (!scratch) return;
    scratch.font = font;
    let maxCodeWidth = 0;
    for (const line of lines) maxCodeWidth = Math.max(maxCodeWidth, scratch.measureText(line).width);
    const gutterWidth = lineNumbers ? scratch.measureText(String(lines.length)).width + 18 : 0;
    const innerPadX = 18;
    const titleBar = 44;
    const windowW = Math.ceil(gutterWidth + maxCodeWidth + innerPadX * 2) + 8;
    const windowH = Math.ceil(titleBar + lines.length * lineHeight + 22);
    const W = windowW + padding * 2;
    const H = windowH + padding * 2;

    const SCALE = 2;
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(SCALE, SCALE);
    ctx.font = font;
    ctx.textBaseline = "top";

    // Gradient background.
    const preset = GRADIENTS[gradientIdx];
    const grad = ctx.createLinearGradient(0, 0, W, H);
    preset.stops.forEach((stop, i) => grad.addColorStop(i / (preset.stops.length - 1), stop));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Window.
    const wx = padding;
    const wy = padding;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    roundRect(ctx, wx, wy, windowW, windowH, 12);
    ctx.fillStyle = "#12121c";
    ctx.fill();
    ctx.restore();
    roundRect(ctx, wx, wy, windowW, windowH, 12);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.stroke();

    // Title bar.
    ctx.save();
    roundRect(ctx, wx, wy, windowW, titleBar, 12);
    ctx.clip();
    ctx.fillStyle = "#1a1a28";
    ctx.fillRect(wx, wy, windowW, titleBar);
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(wx, wy + titleBar, windowW, 1);

    // Traffic-light dots.
    const dotColors = ["#ff5f57", "#febc2e", "#28c840"];
    dotColors.forEach((color, i) => {
      ctx.beginPath();
      ctx.arc(wx + 20 + i * 20, wy + titleBar / 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });

    // Filename, centered in the title bar.
    ctx.font = `12px system-ui, sans-serif`;
    ctx.fillStyle = "#a1a1aa";
    ctx.textAlign = "center";
    ctx.fillText(filename || "untitled", wx + windowW / 2, wy + titleBar / 2 - 7);
    ctx.textAlign = "left";
    ctx.font = font;

    // Tokenize (best effort — plain color until Monaco's languages register).
    let tokenLines: { offset: number; type: string }[][] | null = null;
    const monaco = monacoRef.current;
    if (monaco) {
      try {
        tokenLines = monaco.editor.tokenize(displayCode, language);
      } catch {
        tokenLines = null;
      }
    }

    const codeX = wx + innerPadX + gutterWidth;
    const codeY = wy + titleBar + 12;
    lines.forEach((line, li) => {
      const y = codeY + li * lineHeight;
      if (lineNumbers) {
        ctx.fillStyle = "#52526e";
        const num = String(li + 1);
        const numW = ctx.measureText(num).width;
        ctx.fillText(num, wx + innerPadX + gutterWidth - 12 - numW, y);
      }
      const tokens = tokenLines?.[li];
      if (tokens && tokens.length > 0) {
        for (let ti = 0; ti < tokens.length; ti++) {
          const start = tokens[ti].offset;
          const end = ti + 1 < tokens.length ? tokens[ti + 1].offset : line.length;
          if (start >= line.length) break;
          const text = line.slice(start, end);
          if (!text) continue;
          ctx.fillStyle = tokenColor(tokens[ti].type);
          const x = codeX + ctx.measureText(line.slice(0, start)).width;
          ctx.fillText(text, x, y);
        }
      } else {
        ctx.fillStyle = "#d6deeb";
        ctx.fillText(line, codeX, y);
      }
    });
  }, [code, language, filename, gradientIdx, padding, fontSize, lineNumbers, monacoReady]);

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const base = (filename || "code").replace(/\.[a-z0-9]+$/i, "").replace(/[^\w-]+/g, "-") || "code";
      a.download = `${base}-shot.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-400">
        Paste code, pick a gradient, download a presentation-ready PNG. The preview below is a canvas painted token by
        token with Monaco&apos;s own tokenizer — what you see is exactly what downloads, rendered entirely in your
        browser.
      </p>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <Field label="Code">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={12}
            spellCheck={false}
            className={textareaClass}
            aria-label="Code to photograph"
          />
        </Field>
        <div className="space-y-4">
          <Field label="Language">
            <select value={language} onChange={(e) => setLanguage(e.target.value as ShotLanguage)} className={inputClass} aria-label="Language">
              {SHOT_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Filename shown in the window">
            <input value={filename} onChange={(e) => setFilename(e.target.value)} className={inputClass} aria-label="Filename" />
          </Field>
          <Field label="Background">
            <div className="flex flex-wrap gap-2">
              {GRADIENTS.map((g, i) => (
                <button
                  key={g.name}
                  type="button"
                  title={g.name}
                  aria-label={g.name}
                  aria-pressed={gradientIdx === i}
                  onClick={() => setGradientIdx(i)}
                  className={
                    "h-9 w-12 rounded-md border transition " + (gradientIdx === i ? "border-cyan-300 ring-1 ring-cyan-300" : "border-line")
                  }
                  style={{ background: `linear-gradient(135deg, ${g.stops.join(", ")})` }}
                />
              ))}
            </div>
          </Field>
          <Field label={`Padding — ${padding}px`}>
            <input type="range" min={16} max={96} step={4} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="w-full" aria-label="Padding" />
          </Field>
          <Field label={`Font size — ${fontSize}px`}>
            <input type="range" min={11} max={20} step={1} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full" aria-label="Font size" />
          </Field>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={lineNumbers} onChange={(e) => setLineNumbers(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
            Line numbers
          </label>
          <ActionButton primary onClick={downloadPng}>
            Download PNG
          </ActionButton>
        </div>
      </div>

      <ErrorBox message={error} />

      <div className="overflow-x-auto rounded-lg border border-line bg-pane p-3">
        <canvas ref={canvasRef} className="mx-auto h-auto max-w-full" aria-label="Code screenshot preview" />
      </div>
      <p className="text-xs leading-relaxed text-zinc-500">
        Exported at 2x resolution for crisp posts and READMEs. Gradient: {GRADIENTS[gradientIdx].name}.
      </p>
    </div>
  );
}

/* ================================================================== */
/*  BLOCKLY BUILDER (BLOCK PARTY)                                      */
/* ================================================================== */

import type * as BlocklyTypes from "blockly";
import type { JavascriptGenerator } from "blockly/javascript";
import type { PythonGenerator } from "blockly/python";

type BlocklyModule = typeof import("blockly");

const BLOCKLY_TOOLBOX = {
  kind: "categoryToolbox",
  contents: [
    {
      kind: "category",
      name: "Logic",
      colour: "#818cf8",
      contents: [
        { kind: "block", type: "controls_if" },
        { kind: "block", type: "logic_compare" },
        { kind: "block", type: "logic_operation" },
        { kind: "block", type: "logic_negate" },
        { kind: "block", type: "logic_boolean" },
        { kind: "block", type: "logic_null" },
        { kind: "block", type: "logic_ternary" },
      ],
    },
    {
      kind: "category",
      name: "Loops",
      colour: "#a3e635",
      contents: [
        { kind: "block", type: "controls_repeat_ext" },
        { kind: "block", type: "controls_whileUntil" },
        { kind: "block", type: "controls_for" },
        { kind: "block", type: "controls_forEach" },
        { kind: "block", type: "controls_flow_statements" },
      ],
    },
    {
      kind: "category",
      name: "Math",
      colour: "#22d3ee",
      contents: [
        { kind: "block", type: "math_number" },
        { kind: "block", type: "math_arithmetic" },
        { kind: "block", type: "math_single" },
        { kind: "block", type: "math_modulo" },
        { kind: "block", type: "math_random_int" },
        { kind: "block", type: "math_random_float" },
      ],
    },
    {
      kind: "category",
      name: "Text",
      colour: "#f472b6",
      contents: [
        { kind: "block", type: "text" },
        { kind: "block", type: "text_join" },
        { kind: "block", type: "text_append" },
        { kind: "block", type: "text_length" },
        { kind: "block", type: "text_print" },
        { kind: "block", type: "text_prompt_ext" },
      ],
    },
    { kind: "category", name: "Variables", colour: "#fb923c", custom: "VARIABLE" },
    {
      kind: "category",
      name: "Functions",
      colour: "#a78bfa",
      contents: [
        { kind: "block", type: "procedures_defnoreturn" },
        { kind: "block", type: "procedures_defreturn" },
        { kind: "block", type: "procedures_ifreturn" },
      ],
    },
  ],
};

/** Preloaded workspace: greet three times, then count a FizzBuzz-flavored loop. */
const BLOCKLY_STARTER: Record<string, unknown> = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: "controls_repeat_ext",
        x: 24,
        y: 24,
        inputs: {
          TIMES: { block: { type: "math_number", fields: { NUM: 3 } } },
          DO: {
            block: {
              type: "text_print",
              inputs: {
                TEXT: { block: { type: "text", fields: { TEXT: "Hello from Block Party!" } } },
              },
              next: {
                block: {
                  type: "text_print",
                  inputs: {
                    TEXT: {
                      block: {
                        type: "text_join",
                        extraState: { itemCount: 2 },
                        inputs: {
                          ADD0: { block: { type: "text", fields: { TEXT: "Blocks so far: " } } },
                          ADD1: { block: { type: "math_number", fields: { NUM: 3 } } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    ],
  },
};

function buildBlocklyRunner(jsCode: string): string {
  const prelude = [
    "var __fmt = function (v) {",
    '  if (typeof v === "string") return v;',
    "  if (v instanceof Error) return v.stack || v.message;",
    "  try { var s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }",
    "};",
    "var __send = function (level, args) {",
    '  parent.postMessage({ __blockly: true, level: level, text: args.map(__fmt).join(" ") }, "*");',
    "};",
    'console.log = function () { __send("log", Array.prototype.slice.call(arguments)); };',
    'console.info = function () { __send("info", Array.prototype.slice.call(arguments)); };',
    'console.warn = function () { __send("warn", Array.prototype.slice.call(arguments)); };',
    'console.error = function () { __send("error", Array.prototype.slice.call(arguments)); };',
    'window.addEventListener("error", function (e) { __send("error", [e.message || "Unknown error"]); });',
  ].join("\n");
  const safeCode = jsCode.replace(/<\/script>/gi, "<\\/script>");
  const body = [
    "try {",
    safeCode,
    "} catch (err) { console.error(err); }",
    'parent.postMessage({ __blockly: true, level: "__done", text: "" }, "*");',
  ].join("\n");
  return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body><script>\n" + prelude + "\n" + body + "\n</script></body></html>";
}

type BlockLineLevel = "log" | "info" | "warn" | "error" | "system";
interface BlockLine {
  level: BlockLineLevel;
  text: string;
}

const BLOCK_LEVEL_CLASS: Record<BlockLineLevel, string> = {
  log: "text-zinc-200",
  info: "text-cyan-300",
  warn: "text-amber-300",
  error: "text-red-400",
  system: "italic text-zinc-500",
};

export function BlocklyBuilder() {
  const [jsCode, setJsCode] = useState("");
  const [pyCode, setPyCode] = useState("");
  const [lines, setLines] = useState<BlockLine[]>([
    { level: "system", text: "Drag blocks together, then Run JS to see the generated JavaScript execute here." },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const blocklyRef = useRef<BlocklyModule | null>(null);
  const workspaceRef = useRef<BlocklyTypes.WorkspaceSvg | null>(null);
  const jsGenRef = useRef<JavascriptGenerator | null>(null);
  const pyGenRef = useRef<PythonGenerator | null>(null);
  const resizeRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        const [Blockly, jsGenMod, pyGenMod] = await Promise.all([
          import("blockly"),
          import("blockly/javascript"),
          import("blockly/python"),
        ]);
        if (disposed || !hostRef.current) return;
        blocklyRef.current = Blockly;
        jsGenRef.current = jsGenMod.javascriptGenerator;
        pyGenRef.current = pyGenMod.pythonGenerator;

        const theme = Blockly.Theme.defineTheme("lousuperNeonDark", {
          name: "lousuperNeonDark",
          blockStyles: {
            logic_blocks: { colourPrimary: "#6366f1", colourSecondary: "#818cf8", colourTertiary: "#4f46e5" },
            loop_blocks: { colourPrimary: "#65a30d", colourSecondary: "#a3e635", colourTertiary: "#4d7c0f" },
            math_blocks: { colourPrimary: "#0891b2", colourSecondary: "#22d3ee", colourTertiary: "#155e75" },
            text_blocks: { colourPrimary: "#db2777", colourSecondary: "#f472b6", colourTertiary: "#9d174d" },
            variable_blocks: { colourPrimary: "#ea580c", colourSecondary: "#fb923c", colourTertiary: "#9a3412" },
            procedure_blocks: { colourPrimary: "#7c3aed", colourSecondary: "#a78bfa", colourTertiary: "#5b21b6" },
          },
          categoryStyles: {
            logic_category: { colour: "#818cf8" },
            loop_category: { colour: "#a3e635" },
            math_category: { colour: "#22d3ee" },
            text_category: { colour: "#f472b6" },
            variable_category: { colour: "#fb923c" },
            procedure_category: { colour: "#a78bfa" },
          },
          componentStyles: {
            workspaceBackgroundColour: "#12121c",
            toolboxBackgroundColour: "#171724",
            toolboxForegroundColour: "#e4e4e7",
            flyoutBackgroundColour: "#1c1c2b",
            flyoutForegroundColour: "#e4e4e7",
            flyoutOpacity: 1,
            scrollbarColour: "#3f3f56",
            scrollbarOpacity: 0.7,
            insertionMarkerColour: "#22d3ee",
            insertionMarkerOpacity: 0.3,
            cursorColour: "#22d3ee",
          },
          fontStyle: { family: "system-ui, sans-serif", weight: "500", size: 12 },
        });

        const options = {
          toolbox: BLOCKLY_TOOLBOX,
          renderer: "zelos",
          theme,
          grid: { spacing: 20, length: 3, colour: "#2a2a3d", snap: true },
          zoom: { controls: true, wheel: true, startScale: 0.9, maxScale: 2, minScale: 0.4, scaleSpeed: 1.1 },
          trashcan: true,
          media: "/blockly-media/",
        };
        const workspace = Blockly.inject(
          hostRef.current,
          options as unknown as Parameters<BlocklyModule["inject"]>[1],
        );
        workspaceRef.current = workspace;

        const regenerate = () => {
          try {
            setJsCode(jsGenMod.javascriptGenerator.workspaceToCode(workspace));
            setPyCode(pyGenMod.pythonGenerator.workspaceToCode(workspace));
          } catch {
            // Mid-drag states can be transiently invalid; the next change regenerates.
          }
        };
        workspace.addChangeListener((event: BlocklyTypes.Events.Abstract) => {
          if ((event as { isUiEvent?: boolean }).isUiEvent) return;
          regenerate();
        });

        try {
          Blockly.serialization.workspaces.load(BLOCKLY_STARTER, workspace);
        } catch {
          // Starter is a convenience; an empty workspace is still fully usable.
        }
        regenerate();
        setReady(true);

        if (hostRef.current) {
          const ro = new ResizeObserver(() => {
            if (workspaceRef.current) Blockly.svgResize(workspaceRef.current);
          });
          ro.observe(hostRef.current);
          resizeRef.current = ro;
        }
      } catch {
        if (!disposed) setError("Blockly failed to load. Check your connection and reload the page.");
      }
    })();
    return () => {
      disposed = true;
      resizeRef.current?.disconnect();
      resizeRef.current = null;
      workspaceRef.current?.dispose();
      workspaceRef.current = null;
    };
  }, []);

  // Sandboxed-iframe console relay for Run JS.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { __blockly?: boolean; level?: string; text?: string } | null;
      if (!data || data.__blockly !== true) return;
      if (data.level === "__done") {
        setRunning(false);
        return;
      }
      const level: BlockLineLevel =
        data.level === "warn" || data.level === "error" || data.level === "info" ? data.level : "log";
      setLines((prev) => [...prev, { level, text: data.text ?? "" }].slice(-300));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function runJs() {
    if (!jsCode.trim()) {
      setLines([{ level: "system", text: "Nothing to run yet — add some blocks first." }]);
      return;
    }
    setLines([]);
    setRunning(true);
    const frame = iframeRef.current;
    if (frame) frame.srcdoc = buildBlocklyRunner(jsCode);
  }

  function resetStarter() {
    const Blockly = blocklyRef.current;
    const workspace = workspaceRef.current;
    if (!Blockly || !workspace) return;
    workspace.clear();
    try {
      Blockly.serialization.workspaces.load(BLOCKLY_STARTER, workspace);
    } catch {
      setError("The starter workspace could not be reloaded.");
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-400">
        Snap blocks together and watch real JavaScript and Python appear side by side — the same code, generated live
        from the same blocks. Run JS executes the JavaScript in a sandboxed frame with its console captured here.
      </p>

      <ErrorBox message={error} />
      {!ready && !error ? <p className="text-sm text-zinc-500">Loading the block workspace…</p> : null}

      <div ref={hostRef} className="h-[440px] w-full overflow-hidden rounded-lg border border-line" aria-label="Blockly workspace" />

      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={runJs}>
          {running ? "Running…" : "Run JS"}
        </ActionButton>
        <ActionButton onClick={resetStarter}>Reset starter blocks</ActionButton>
        <ActionButton
          onClick={() => {
            workspaceRef.current?.clear();
          }}
        >
          Clear workspace
        </ActionButton>
        <CopyButton text={jsCode} label="Copy JS" />
        <CopyButton text={pyCode} label="Copy Python" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Generated JavaScript">
          <textarea readOnly value={jsCode} rows={10} spellCheck={false} className={textareaClass + " bg-void"} aria-label="Generated JavaScript" />
        </Field>
        <Field label="Generated Python">
          <textarea readOnly value={pyCode} rows={10} spellCheck={false} className={textareaClass + " bg-void"} aria-label="Generated Python" />
        </Field>
      </div>

      <div>
        <span className={labelClass}>Console</span>
        <div className="h-44 overflow-y-auto rounded-lg border border-line bg-black p-3 font-mono text-xs leading-relaxed" aria-label="Blockly console output">
          {lines.length === 0 ? (
            <p className="italic text-zinc-600">Console is empty.</p>
          ) : (
            lines.map((line, i) => (
              <p key={i} className={"whitespace-pre-wrap break-words " + BLOCK_LEVEL_CLASS[line.level]}>
                {line.text}
              </p>
            ))
          )}
          {running ? <p className="italic text-zinc-500">…running</p> : null}
        </div>
      </div>

      <iframe ref={iframeRef} title="Blockly sandbox runner" sandbox="allow-scripts" aria-hidden="true" tabIndex={-1} className="hidden" />
    </div>
  );
}

/* ================================================================== */
/*  SNIPPET SHARER (PAPER PLANE)                                       */
/* ================================================================== */

const SNIPPET_DEFAULT = `// Paste a snippet, copy the share link, send it anywhere.
// The whole snippet lives in the link itself — compressed, in the fragment.

function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet("world"));`;

export function SnippetSharer() {
  // Everything link-derived is computed from the URL fragment through
  // useSyncExternalStore (server snapshot: no fragment, no origin), so the
  // server render and the client's first render always agree — no React
  // #418, and no set-state-in-effect. The editor content is DERIVED from
  // the fragment until the visitor actually edits, at which point their
  // edit wins.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const origin = useSyncExternalStore(subscribeHash, () => window.location.origin, () => "");
  const decoded = useMemo(() => snippetFromHash(hash), [hash]);
  const hasHashSnippet = /(?:^#|[&#])s=/.test(hash);
  const [edit, setEdit] = useState<{ code: string; language: string } | null>(null);
  const code = edit?.code ?? decoded?.code ?? SNIPPET_DEFAULT;
  const language = edit?.language ?? decoded?.language ?? "javascript";
  const setCode = (next: string) => setEdit({ code: next, language });
  const setLanguage = (next: string) => setEdit({ code, language: next });
  const [error, setError] = useState<string | null>(null);
  const [noticeState, setNotice] = useState<string | null>(null);
  const notice = noticeState ?? (decoded && !edit ? "Loaded the snippet carried by this link." : null);

  let encoded = "";
  let encodeError: string | null = null;
  try {
    encoded = encodeSnippet(code, language);
  } catch (e) {
    encodeError = e instanceof Error ? e.message : "Encoding failed.";
  }
  const shareUrl = encoded ? `${origin}/tools/snippet-sharer#s=${encoded}` : "";

  function loadFromLink() {
    const decodedNow = snippetFromHash(window.location.hash);
    if (!decodedNow) {
      setError("This link does not carry a readable snippet — the #s= part is missing or corrupted.");
      setNotice(null);
      return;
    }
    setEdit({ code: decodedNow.code, language: decodedNow.language });
    setError(null);
    setNotice("Loaded the snippet carried by this link.");
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-zinc-400">
        Share a code snippet as a single link. The snippet is compressed and packed into the link&apos;s fragment —
        the part after the # — which browsers never send to a server. There is no paste bin, no database, and no
        upload: whoever has the link has the snippet, and nobody else sees it in transit.
      </p>

      {hasHashSnippet ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2">
          <p className="text-sm text-cyan-200">This link carries a snippet.</p>
          <ActionButton onClick={loadFromLink}>Load snippet from this link</ActionButton>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Field label="Language">
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputClass} aria-label="Snippet language">
              {SNIPPET_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
              {!SNIPPET_LANGUAGES.includes(language as (typeof SNIPPET_LANGUAGES)[number]) ? (
                <option value={language}>{language}</option>
              ) : null}
            </select>
          </Field>
        </div>
        <p className="pb-2 font-mono text-xs text-zinc-400">
          Raw: {code.length} chars · Encoded: {encoded.length} chars · Link: {shareUrl.length} chars
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-line">
        <Editor
          height="320px"
          language={language === "plaintext" ? "plaintext" : language}
          value={code}
          theme="vs-dark"
          onChange={(v) => setCode(v ?? "")}
          options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, automaticLayout: true, tabSize: 2 }}
        />
      </div>

      <ErrorBox message={error ?? encodeError} />
      {notice ? (
        <div role="status" className="rounded-lg border border-lime-500/40 bg-lime-500/10 px-3 py-2 text-sm text-lime-300">
          {notice}
        </div>
      ) : null}

      <Field label="Share link (the snippet lives in the fragment, after the #)">
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly value={shareUrl} className={inputClass + " min-w-0 flex-1 font-mono text-xs"} aria-label="Share link" />
          <CopyButton text={shareUrl} label="Copy share link" />
        </div>
      </Field>
      <p className="text-xs leading-relaxed text-zinc-500">
        Fragments are never sent to a server — not ours, not anyone&apos;s — so the snippet travels only inside the
        link itself. Very long snippets make very long links; most chat and email apps handle a few thousand
        characters fine.
      </p>
    </div>
  );
}
