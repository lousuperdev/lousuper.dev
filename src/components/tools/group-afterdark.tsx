"use client";

import { useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { detectExif, pricingProjection, buildDmcaLetter, calendarToCsv, calendarToIcs, logToCsv, sanitizeFileName, zipFileName, uniqueMarkText, type CalendarPost, type BuyerLogEntry } from "@/lib/tools/afterdark";
import { ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox, StatGrid, inputClass, textareaClass } from "@/components/ui";
import { createFFmpeg } from "@/lib/engines";

const ACCENT = "#ff2d55";
function dl(blob: Blob, name: string) { const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); }
function loadImg(file: File): Promise<HTMLImageElement> { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
async function imgToBlob(img: HTMLImageElement, type: string, q = 0.92): Promise<Blob | null> { const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d")?.drawImage(img, 0, 0); return new Promise((r) => c.toBlob(r, type, q)); }

// ---------- shared FFmpeg singleton ----------
type FFmpegT = import("@ffmpeg/ffmpeg").FFmpeg;
let ffPromise: Promise<FFmpegT> | null = null;
async function loadFFmpeg(onLog?: (m: string) => void): Promise<FFmpegT> {
  if (!ffPromise) {
    ffPromise = (async () => {
      const { toBlobURL } = await import("@ffmpeg/util");
      const ff = await createFFmpeg();
      if (onLog) ff.on("log", ({ message }) => onLog(message));
      await ff.load({
        coreURL: await toBlobURL(`${location.origin}/ffmpeg-core/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${location.origin}/ffmpeg-core/ffmpeg-core.wasm`, "application/wasm"),
      });
      return ff;
    })();
  }
  return ffPromise;
}

// ---------- 1. Metadata Scrubber ----------
export function MetadataScrubber() {
  const [items, setItems] = useState<{ file: File; report: ReturnType<typeof detectExif>; clean: Blob | null }[]>([]);
  const [err, setErr] = useState("");
  async function onFiles(files: FileList | null) {
    if (!files) return; setErr("");
    const out: typeof items = [];
    for (const f of Array.from(files)) {
      try { const report = detectExif(await f.arrayBuffer()); const img = await loadImg(f); const type = f.type === "image/png" ? "image/png" : f.type === "image/webp" ? "image/webp" : "image/jpeg"; out.push({ file: f, report, clean: await imgToBlob(img, type) }); }
      catch { setErr(`Could not process ${f.name}`); }
    }
    setItems((p) => [...p, ...out]);
  }
  return (<div className="space-y-4">
    <Field label="Images (batch welcome)"><input type="file" accept="image/*" multiple onChange={(e) => onFiles(e.target.files)} className="block w-full text-sm text-zinc-300 file:mr-3 file:rounded-md file:border file:border-line file:bg-pane2 file:px-3 file:py-1.5" /></Field>
    <ErrorBox message={err} />
    {items.map((it, i) => (<div key={i} className="rounded-lg border border-line bg-pane p-3 text-sm text-zinc-300">
      <p className="font-mono text-zinc-100">{it.file.name} — {(it.file.size / 1024).toFixed(1)} KB → {it.clean ? (it.clean.size / 1024).toFixed(1) + " KB" : "—"}</p>
      <p className="mt-1 text-zinc-400">{it.report.details.join(" · ")} {it.report.hasExif ? "— EXIF detected, re-encode strips it." : ""}</p>
      {it.clean && <ActionButton onClick={() => dl(it.clean!, `clean-${it.file.name}`)}>Download clean copy</ActionButton>}
    </div>))}
    <p className="text-sm text-zinc-400">Re-encoding through canvas drops EXIF, GPS, XMP and PNG text chunks. Your originals never leave this browser.</p>
  </div>);
}

// ---------- 2. Watermarker ----------
export function Watermarker() {
  const [text, setText] = useState("© yourhandle"); const [opacity, setOpacity] = useState(0.5); const [size, setSize] = useState(36);
  const [pos, setPos] = useState("bottom-right"); const [tile, setTile] = useState(false); const [files, setFiles] = useState<File[]>([]); const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  async function run() {
    for (const f of files) {
      const img = await loadImg(f); const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext("2d")!; x.drawImage(img, 0, 0);
      x.globalAlpha = opacity; x.fillStyle = "#fff"; x.font = `700 ${size}px sans-serif`;
      const draw = (px: number, py: number) => { if (logo) x.drawImage(logo, px, py, size * 4, size * 4 * (logo.naturalHeight / logo.naturalWidth)); else x.fillText(text, px, py); };
      if (tile) { for (let ty = size; ty < c.height; ty += size * 4) for (let tx = 10; tx < c.width; tx += size * 8) draw(tx, ty); }
      else { const m = 20; const px = pos.includes("right") ? c.width - size * 6 : m; const py = pos.includes("bottom") ? c.height - m : size + m; draw(px, py); }
      c.toBlob((b) => b && dl(b, `marked-${f.name}`), "image/png");
    }
  }
  return (<div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Watermark text"><input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <Field label="Or logo image"><input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setLogo(await loadImg(f)); }} className="block w-full text-sm text-zinc-300" /></Field>
      <Field label={`Opacity ${opacity}`}><input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(+e.target.value)} className="w-full" style={{ accentColor: ACCENT }} /></Field>
      <Field label={`Size ${size}px`}><input type="range" min={12} max={120} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full" style={{ accentColor: ACCENT }} /></Field>
      <Field label="Position"><select value={pos} onChange={(e) => setPos(e.target.value)} className={inputClass}><option>bottom-right</option><option>bottom-left</option><option>top-right</option><option>top-left</option></select></Field>
      <label className="flex items-center gap-2 pt-6 text-sm text-zinc-300"><input type="checkbox" checked={tile} onChange={(e) => setTile(e.target.checked)} /> Tile across image</label>
    </div>
    <Field label="Images"><input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="block w-full text-sm text-zinc-300" /></Field>
    <ActionButton primary onClick={run}>Watermark &amp; download all</ActionButton>
  </div>);
}

// ---------- 3. Blur / Redact ----------
interface Rect { x: number; y: number; w: number; h: number; mode: string }
export function BlurRedact() {
  const canvasRef = useRef<HTMLCanvasElement>(null); const imgRef = useRef<HTMLImageElement | null>(null);
  const [rects, setRects] = useState<Rect[]>([]); const [mode, setMode] = useState("blur"); const drag = useRef<{ x: number; y: number } | null>(null);
  function redraw(next: Rect[]) {
    const c = canvasRef.current, img = imgRef.current, x = c?.getContext("2d"); if (!c || !img || !x) return;
    x.drawImage(img, 0, 0);
    for (const r of next) {
      if (r.mode === "black") { x.fillStyle = "#000"; x.fillRect(r.x, r.y, r.w, r.h); }
      else if (r.mode === "pixelate") { const s = 12; x.imageSmoothingEnabled = false; x.drawImage(c, r.x, r.y, r.w, r.h, r.x, r.y, Math.max(1, r.w / s), Math.max(1, r.h / s)); x.drawImage(c, r.x, r.y, Math.max(1, r.w / s), Math.max(1, r.h / s), r.x, r.y, r.w, r.h); }
      else { x.save(); x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip(); x.filter = "blur(14px)"; x.drawImage(img, 0, 0); x.restore(); }
    }
  }
  const pt = (e: React.MouseEvent) => { const r = canvasRef.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) * (canvasRef.current!.width / r.width), y: (e.clientY - r.top) * (canvasRef.current!.height / r.height) }; };
  return (<div className="space-y-4">
    <div className="flex flex-wrap gap-3 items-end">
      <Field label="Image"><input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const img = await loadImg(f); imgRef.current = img; const c = canvasRef.current!; c.width = img.naturalWidth; c.height = img.naturalHeight; setRects([]); redraw([]); }} className="block text-sm text-zinc-300" /></Field>
      <Field label="Mode"><select value={mode} onChange={(e) => setMode(e.target.value)} className={inputClass}><option value="blur">Blur</option><option value="pixelate">Pixelate</option><option value="black">Blackout</option></select></Field>
      <ActionButton onClick={() => { const n = rects.slice(0, -1); setRects(n); redraw(n); }}>Undo</ActionButton>
      <ActionButton primary onClick={() => canvasRef.current?.toBlob((b) => b && dl(b, "redacted.png"), "image/png")}>Export PNG</ActionButton>
    </div>
    <canvas ref={canvasRef} className="max-w-full rounded-lg border border-line cursor-crosshair"
      onMouseDown={(e) => { drag.current = pt(e); }} onMouseUp={(e) => { if (!drag.current) return; const p = pt(e); const r: Rect = { x: Math.min(drag.current.x, p.x), y: Math.min(drag.current.y, p.y), w: Math.abs(p.x - drag.current.x), h: Math.abs(p.y - drag.current.y), mode }; drag.current = null; if (r.w > 4 && r.h > 4) { const n = [...rects, r]; setRects(n); redraw(n); } }} />
    <p className="text-sm text-zinc-400">Drag rectangles over faces, plates, or paperwork. Redactions are baked into the export — the original stays untouched.</p>
  </div>);
}

// ---------- 4. Creator Pricing ----------
export function CreatorPricing() {
  const [v, setV] = useState({ subs: 200, price: 15, churnPct: 8, platformCutPct: 20, hoursPerWeek: 15, newSubsPerMonth: 30 });
  const r = pricingProjection(v); const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: +e.target.value || 0 });
  const money = (n: number) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  return (<div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-3">
      {([["subs", "Current subscribers"], ["price", "Sub price ($)"], ["churnPct", "Monthly churn %"], ["platformCutPct", "Platform cut %"], ["hoursPerWeek", "Hours / week"], ["newSubsPerMonth", "New subs / month"]] as const).map(([k, l]) => (
        <Field key={k} label={l}><input type="number" className={inputClass} value={v[k]} onChange={set(k)} /></Field>))}
    </div>
    <StatGrid stats={[{ label: "Gross / mo", value: money(r.grossMonthly) }, { label: "Net / mo", value: money(r.netMonthly) }, { label: "Platform fee / mo", value: money(r.platformFeeMonthly) }, { label: "Net / year (flat)", value: money(r.netAnnual) }, { label: "Effective hourly", value: money(r.effectiveHourly) }, { label: "Subs in 12 mo", value: String(r.subsAfter12Months) }, { label: "12-mo projected gross", value: money(r.projectedAnnualGross) }]} />
  </div>);
}

// ---------- 5. Content Calendar ----------
const KEY = "lousuper:content-calendar";
export function ContentCalendar() {
  // Stored posts load AFTER first render (mount effect): reading
  // localStorage in the initializer makes the client's first render
  // differ from the server's — React error #418 on every return visit.
  const [posts, setPosts] = useState<CalendarPost[]>([]);
  const postsLoaded = useRef(false);
  useEffect(() => { try { setPosts(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* fresh start */ } postsLoaded.current = true; }, []);
  const [title, setTitle] = useState(""); const [platform, setPlatform] = useState("OnlyFans"); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  useEffect(() => { if (postsLoaded.current) localStorage.setItem(KEY, JSON.stringify(posts)); }, [posts]);
  const csv = calendarToCsv(posts);
  return (<div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-4">
      <Field label="Title"><input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Platform"><input className={inputClass} value={platform} onChange={(e) => setPlatform(e.target.value)} /></Field>
      <Field label="Date"><input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <div className="pt-6"><ActionButton primary onClick={() => title && setPosts([...posts, { id: crypto.randomUUID(), title, platform, date }])}>Add post</ActionButton></div>
    </div>
    <div className="space-y-2">{[...posts].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
      <div key={p.id} className="flex items-center justify-between rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-200"><span><span className="font-mono text-zinc-400">{p.date}</span> · {p.title} <span style={{ color: ACCENT }}>({p.platform})</span></span>
      <button type="button" className="text-zinc-500 hover:text-red-300" onClick={() => setPosts(posts.filter((x) => x.id !== p.id))}>✕</button></div>))}</div>
    <div className="flex gap-2"><DownloadButton text={csv} filename="content-calendar.csv" label="Export CSV" /><DownloadButton text={calendarToIcs(posts)} filename="content-calendar.ics" label="Export .ics" /></div>
  </div>);
}

// ---------- 6. DMCA Generator ----------
export function DmcaGenerator() {
  const [f, setF] = useState({ name: "", contact: "", workDescription: "", originalUrl: "", urls: "" });
  const letter = buildDmcaLetter({ name: f.name, contact: f.contact, workDescription: f.workDescription, originalUrl: f.originalUrl, infringingUrls: f.urls.split("\n"), date: new Date().toISOString().slice(0, 10) });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (<div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Your legal name"><input className={inputClass} value={f.name} onChange={set("name")} /></Field>
      <Field label="Contact email / address"><input className={inputClass} value={f.contact} onChange={set("contact")} /></Field>
      <Field label="Original work URL"><input className={inputClass} value={f.originalUrl} onChange={set("originalUrl")} /></Field>
      <Field label="Work description"><input className={inputClass} value={f.workDescription} onChange={set("workDescription")} placeholder="e.g. Photo set 'Velvet Hour', 24 images, published 2026-11-02" /></Field>
    </div>
    <Field label="Infringing URLs (one per line)"><textarea className={textareaClass} rows={4} value={f.urls} onChange={set("urls")} /></Field>
    <OutputBox value={letter} rows={14} />
    <div className="flex gap-2"><CopyButton text={letter} label="Copy letter" /><DownloadButton text={letter} filename="dmca-takedown.txt" label="Download .txt" /></div>
    <p className="text-sm text-zinc-400">A template, not legal advice. Send it to the host&apos;s designated copyright agent.</p>
  </div>);
}

// ---------- 7. Video Compressor ----------
export function VideoCompressor() {
  const [file, setFile] = useState<File | null>(null); const [crf, setCrf] = useState(28); const [scale, setScale] = useState("720"); const [prog, setProg] = useState(0); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function run() {
    if (!file) return; setBusy(true); setErr("");
    try {
      const { fetchFile } = await import("@ffmpeg/util"); const ff = await loadFFmpeg();
      ff.on("progress", ({ progress }) => setProg(Math.round(progress * 100)));
      await ff.writeFile("in.mp4", await fetchFile(file));
      const code = await ff.exec(["-i", "in.mp4", "-vf", `scale=-2:${scale}`, "-c:v", "libx264", "-crf", String(crf), "-preset", "veryfast", "-c:a", "aac", "out.mp4"]);
      if (code !== 0) throw new Error("Transcode failed — this core build may lack libx264.");
      const data = await ff.readFile("out.mp4"); dl(new Blob([data as BlobPart], { type: "video/mp4" }), "crushed.mp4");
    } catch (e) { setErr(e instanceof Error ? e.message : "Transcode failed."); } finally { setBusy(false); }
  }
  return (<div className="space-y-4">
    <Field label="Video"><input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-zinc-300" /></Field>
    <div className="flex flex-wrap gap-4 items-end">
      <Field label="Height"><select value={scale} onChange={(e) => setScale(e.target.value)} className={inputClass}><option>1080</option><option>720</option><option>480</option><option>360</option></select></Field>
      <Field label={`CRF ${crf} (higher = smaller)`}><input type="range" min={18} max={40} value={crf} onChange={(e) => setCrf(+e.target.value)} className="w-48" style={{ accentColor: ACCENT }} /></Field>
      <ActionButton primary onClick={run}>{busy ? `Working… ${prog}%` : "Compress"}</ActionButton>
    </div>
    <ErrorBox message={err} />
    <p className="text-sm text-zinc-400">Honest note: in-browser FFmpeg runs at a fraction of desktop speed — a few minutes of video can take a while. Large files may strain browser memory.</p>
  </div>);
}

// ---------- 8. GIF Maker ----------
export function GifMaker() {
  const [file, setFile] = useState<File | null>(null); const [start, setStart] = useState(0); const [dur, setDur] = useState(3); const [fps, setFps] = useState(12); const [width, setWidth] = useState(480); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function run() {
    if (!file) return; setBusy(true); setErr("");
    try {
      const { fetchFile } = await import("@ffmpeg/util"); const ff = await loadFFmpeg();
      await ff.writeFile("in.mp4", await fetchFile(file));
      const fc = `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;
      const code = await ff.exec(["-ss", String(start), "-t", String(dur), "-i", "in.mp4", "-filter_complex", fc, "out.gif"]);
      if (code !== 0) throw new Error("GIF conversion failed.");
      const data = await ff.readFile("out.gif"); dl(new Blob([data as BlobPart], { type: "image/gif" }), "encore.gif");
    } catch (e) { setErr(e instanceof Error ? e.message : "Conversion failed."); } finally { setBusy(false); }
  }
  return (<div className="space-y-4">
    <Field label="Video"><input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-zinc-300" /></Field>
    <div className="grid gap-4 sm:grid-cols-4">
      <Field label="Start (s)"><input type="number" className={inputClass} value={start} onChange={(e) => setStart(+e.target.value)} /></Field>
      <Field label="Duration (s)"><input type="number" className={inputClass} value={dur} onChange={(e) => setDur(+e.target.value)} /></Field>
      <Field label="FPS"><input type="number" className={inputClass} value={fps} onChange={(e) => setFps(+e.target.value)} /></Field>
      <Field label="Width (px)"><input type="number" className={inputClass} value={width} onChange={(e) => setWidth(+e.target.value)} /></Field>
    </div>
    <ErrorBox message={err} /><ActionButton primary onClick={run}>{busy ? "Working…" : "Make GIF"}</ActionButton>
  </div>);
}

// ---------- 9. Batch Image Resizer ----------
export function BatchImageResizer() {
  const [files, setFiles] = useState<File[]>([]); const [w, setW] = useState(1080); const [fmt, setFmt] = useState("image/jpeg"); const [q, setQ] = useState(0.85);
  async function run() {
    const data: Record<string, Uint8Array> = {};
    const usedNames = new Set<string>();
    for (const f of files) { const img = await loadImg(f); const c = document.createElement("canvas"); const scale = Math.min(1, w / img.naturalWidth); c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale); c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height); const b = await new Promise<Blob | null>((r) => c.toBlob(r, fmt, q)); if (b) { let name = `${sanitizeFileName(f.name.replace(/\.[^.]+$/, ""))}.${fmt.split("/")[1]}`; let n = 2; while (usedNames.has(name)) { name = `${sanitizeFileName(f.name.replace(/\.[^.]+$/, ""))}-${n++}.${fmt.split("/")[1]}`; } usedNames.add(name); data[name] = new Uint8Array(await b.arrayBuffer()); } }
    dl(new Blob([zipSync(data) as BlobPart], { type: "application/zip" }), "quick-change.zip");
  }
  return (<div className="space-y-4">
    <Field label="Images"><input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="block w-full text-sm text-zinc-300" /></Field>
    <div className="flex flex-wrap gap-4 items-end">
      <Field label="Target width"><input type="number" className={inputClass + " w-32"} value={w} onChange={(e) => setW(+e.target.value)} /></Field>
      <Field label="Format"><select value={fmt} onChange={(e) => setFmt(e.target.value)} className={inputClass}><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></Field>
      <Field label={`Quality ${q}`}><input type="range" min={0.3} max={1} step={0.05} value={q} onChange={(e) => setQ(+e.target.value)} style={{ accentColor: ACCENT }} /></Field>
      <ActionButton primary onClick={run}>Resize all &amp; download zip</ActionButton>
    </div>
    <p className="text-sm text-zinc-500">Images narrower than the target width keep their original size — this tool never upscales.</p>
  </div>);
}

// ---------- 10. Set Packager ----------
export function SetPackager() {
  const [files, setFiles] = useState<File[]>([]); const [title, setTitle] = useState("Velvet Hour — Set 01");
  async function run() {
    const data: Record<string, Uint8Array> = {};
    const c = document.createElement("canvas"); c.width = 1200; c.height = 800; const x = c.getContext("2d")!; x.fillStyle = "#160810"; x.fillRect(0, 0, 1200, 800); x.fillStyle = ACCENT; x.font = "700 52px sans-serif"; x.fillText(title, 48, 100); x.fillStyle = "#f4f4f5"; x.font = "400 24px sans-serif"; x.fillText(`${files.length} images · packaged at lousuper.dev`, 48, 150);
    const thumbs = files.slice(0, 8);
    for (let i = 0; i < thumbs.length; i++) { const img = await loadImg(thumbs[i]); x.drawImage(img, 48 + (i % 4) * 276, 200 + Math.floor(i / 4) * 276, 252, 252); }
    const cover = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9)); if (cover) data["00-cover.jpg"] = new Uint8Array(await cover.arrayBuffer());
    for (let i = 0; i < files.length; i++) data[`${String(i + 1).padStart(2, "0")}-${sanitizeFileName(files[i].name)}`] = new Uint8Array(await files[i].arrayBuffer());
    dl(new Blob([zipSync(data) as BlobPart], { type: "application/zip" }), zipFileName(title));
  }
  return (<div className="space-y-4">
    <Field label="Set title"><input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
    <Field label="Images"><input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="block w-full text-sm text-zinc-300" /></Field>
    <ActionButton primary onClick={run}>Package set (.zip with cover sheet)</ActionButton>
  </div>);
}

// ---------- 11. Buyer Watermarks ----------
const LOGKEY = "lousuper:buyer-log";
export function BuyerWatermarks() {
  const [file, setFile] = useState<File | null>(null); const [buyers, setBuyers] = useState("");
  // Same #418 guard as ContentCalendar: load after mount, save after load.
  const [log, setLog] = useState<BuyerLogEntry[]>([]);
  const logLoaded = useRef(false);
  useEffect(() => { try { setLog(JSON.parse(localStorage.getItem(LOGKEY) ?? "[]")); } catch { /* fresh start */ } logLoaded.current = true; }, []);
  useEffect(() => { if (logLoaded.current) localStorage.setItem(LOGKEY, JSON.stringify(log)); }, [log]);
  async function run() {
    if (!file) return; const img = await loadImg(file); const list = buyers.split("\n").map((s) => s.trim()).filter(Boolean); const data: Record<string, Uint8Array> = {}; const entries: BuyerLogEntry[] = [];
    for (let i = 0; i < list.length; i++) {
      const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext("2d")!; x.drawImage(img, 0, 0);
      x.globalAlpha = 0.55; x.fillStyle = "#fff"; x.font = `700 ${Math.max(20, c.width / 28)}px sans-serif`; const t = uniqueMarkText(list[i], i); x.fillText(t, c.width - x.measureText(t).width - 24, c.height - 24);
      const name = `${sanitizeFileName(list[i])}-copy.png`; const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png")); if (b) { data[name] = new Uint8Array(await b.arrayBuffer()); entries.push({ buyer: list[i], timestamp: new Date().toISOString(), filename: name }); }
    }
    setLog((p) => [...p, ...entries]); dl(new Blob([zipSync(data) as BlobPart], { type: "application/zip" }), "buyer-copies.zip");
  }
  return (<div className="space-y-4">
    <Field label="Master image"><input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-zinc-300" /></Field>
    <Field label="Buyer labels (one per line)"><textarea className={textareaClass} rows={4} value={buyers} onChange={(e) => setBuyers(e.target.value)} placeholder={"fan_mike\ncollector_j"} /></Field>
    <ActionButton primary onClick={run}>Generate unique copies (.zip)</ActionButton>
    <p className="text-sm text-zinc-400">Recipient log — stored only in this browser, never uploaded:</p>
    <div className="space-y-1">{log.map((e, i) => (<p key={i} className="font-mono text-xs text-zinc-400">{e.timestamp} · {e.buyer} · {e.filename}</p>))}</div>
    <div className="flex gap-2"><DownloadButton text={logToCsv(log)} filename="buyer-log.csv" label="Export log CSV" /><ActionButton onClick={() => setLog([])}>Clear log</ActionButton></div>
  </div>);
}
