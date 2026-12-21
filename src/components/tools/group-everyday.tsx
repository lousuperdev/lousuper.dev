"use client";
import { useEffect, useRef, useState } from "react";
import { ActionButton, ErrorBox, Field, StatGrid, inputClass } from "@/components/ui";
import { mergePdfs, splitPdf, rotatePdf, imagesToPdf, pdfToImages, compressPdf, downloadBytes, pdfPageCount, friendlyPdfError } from "@/lib/tools/pdftools";
import { formatBytes, parsePageRanges, reactionStats } from "@/lib/tools/everyday";
import { toneWav, sweepWav } from "@/lib/tools/tones";

function dlBlob(b: Blob, name: string) { const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); }
function FileInput({ accept, multiple, onFiles }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void }) {
  return <input type="file" accept={accept} multiple={multiple} onChange={e => onFiles(Array.from(e.target.files || []))} className="block w-full text-sm text-zinc-300 file:mr-3 file:rounded-md file:border file:border-line file:bg-pane2 file:px-3 file:py-1.5 file:text-zinc-200" />;
}

export function MergePdf() {
  const [files, setFiles] = useState<File[]>([]); const [err, setErr] = useState(""); const [done, setDone] = useState("");
  return <div className="space-y-4"><FileInput accept="application/pdf" multiple onFiles={setFiles} /><p className="text-sm text-zinc-400">{files.length} file(s) selected. Pages merge in the order below — reorder before merging if the order is wrong.</p>
    {files.length > 1 && <ul className="space-y-1.5">{files.map((f, i) => <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-300"><span className="min-w-0 flex-1 truncate">{i + 1}. {f.name}</span><button type="button" aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => setFiles(fs => { const n = [...fs]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })} className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-pane2 disabled:opacity-40">↑</button><button type="button" aria-label={`Move ${f.name} down`} disabled={i === files.length - 1} onClick={() => setFiles(fs => { const n = [...fs]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })} className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-pane2 disabled:opacity-40">↓</button></li>)}</ul>}
    <ErrorBox message={err} />
    <ActionButton primary onClick={async () => { try { if (files.length < 2) throw new Error("Pick at least two PDFs."); const out = await mergePdfs(files); downloadBytes(out, "merged.pdf"); setDone(`Merged ${files.length} PDFs (${formatBytes(out.length)}).`); setErr(""); } catch (e) { setErr(friendlyPdfError(e)); } }}>Merge PDFs</ActionButton>{done && <p className="text-sm text-emerald-300">{done}</p>}</div>;
}
export function SplitPdf() {
  const [file, setFile] = useState<File | null>(null); const [ranges, setRanges] = useState("1"); const [count, setCount] = useState(0); const [err, setErr] = useState("");
  return <div className="space-y-4"><FileInput accept="application/pdf" onFiles={async f => { setFile(f[0] || null); setErr(""); setCount(0); if (f[0]) { try { setCount(await pdfPageCount(f[0])); } catch (e) { setErr(friendlyPdfError(e)); } } }} />
    {count > 0 && <p className="text-sm text-zinc-400">{count} pages total.</p>}
    <Field label="Pages to keep (e.g. 1-3, 5)"><input className={inputClass} value={ranges} onChange={e => setRanges(e.target.value)} /></Field><ErrorBox message={err} />
    <ActionButton primary onClick={async () => { try { if (!file) throw new Error("Pick a PDF first."); const idx = parsePageRanges(ranges, count); if (!idx.length) throw new Error("No valid pages."); downloadBytes(await splitPdf(file, idx), "split.pdf"); } catch (e) { setErr(friendlyPdfError(e)); } }}>Split PDF</ActionButton></div>;
}
export function RotatePdf() {
  const [file, setFile] = useState<File | null>(null); const [deg, setDeg] = useState(90); const [err, setErr] = useState("");
  return <div className="space-y-4"><FileInput accept="application/pdf" onFiles={f => setFile(f[0] || null)} />
    <Field label="Rotation"><select value={deg} onChange={e => setDeg(Number(e.target.value))} className={inputClass}><option value={90}>90° clockwise</option><option value={180}>180°</option><option value={270}>270° clockwise</option></select></Field><ErrorBox message={err} />
    <ActionButton primary onClick={async () => { try { if (!file) throw new Error("Pick a PDF first."); downloadBytes(await rotatePdf(file, deg), "rotated.pdf"); } catch (e) { setErr(friendlyPdfError(e)); } }}>Rotate all pages</ActionButton></div>;
}
export function ImagesToPdf() {
  const [files, setFiles] = useState<File[]>([]); const [err, setErr] = useState("");
  return <div className="space-y-4"><FileInput accept="image/png,image/jpeg" multiple onFiles={setFiles} /><p className="text-sm text-zinc-400">{files.length} image(s) — PNG or JPEG, one per page.</p><ErrorBox message={err} />
    <ActionButton primary onClick={async () => { try { if (!files.length) throw new Error("Pick at least one image."); downloadBytes(await imagesToPdf(files), "images.pdf"); } catch (e) { setErr(`One of those files couldn't be read as a PNG or JPEG image. (${e instanceof Error ? e.message : "unknown error"})`); } }}>Create PDF</ActionButton></div>;
}
export function PdfToImages() {
  const [file, setFile] = useState<File | null>(null); const [imgs, setImgs] = useState<string[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  return <div className="space-y-4"><FileInput accept="application/pdf" onFiles={f => setFile(f[0] || null)} /><ErrorBox message={err} />
    <ActionButton primary onClick={async () => { try { if (!file) throw new Error("Pick a PDF first."); setBusy(true); setImgs(await pdfToImages(file)); } catch (e) { setErr(e instanceof Error ? e.message : "Render failed."); } finally { setBusy(false); } }}>{busy ? "Rendering…" : "Render pages as PNG"}</ActionButton>
    <div className="grid gap-3 sm:grid-cols-2">{imgs.map((src, i) => <div key={i} className="space-y-2"><img src={src} alt={`Page ${i + 1}`} className="w-full rounded border border-line" /><a href={src} download={`page-${i + 1}.png`} className="text-sm text-cyan-300">Download page {i + 1}</a></div>)}</div></div>;
}
export function CompressPdf() {
  const [file, setFile] = useState<File | null>(null); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  return <div className="space-y-4"><p className="text-sm text-zinc-400">Honest note: browser recompression is limited. This re-saves the PDF structure with object streams — it helps some files and can make others slightly larger. We show you the real before/after and tell you if it grew.</p>
    <FileInput accept="application/pdf" onFiles={f => setFile(f[0] || null)} /><ErrorBox message={err} />
    <ActionButton primary onClick={async () => { try { if (!file) throw new Error("Pick a PDF first."); const r = await compressPdf(file); downloadBytes(r.data, "compressed.pdf"); setMsg(r.after < r.before ? `Shrank: ${formatBytes(r.before)} → ${formatBytes(r.after)}` : `No win here: ${formatBytes(r.before)} → ${formatBytes(r.after)} (it grew — your original was already tight). The re-saved file was still downloaded.`); } catch (e) { setErr(friendlyPdfError(e)); } }}>Re-save PDF</ActionButton>{msg && <p className="text-sm text-zinc-200">{msg}</p>}</div>;
}
export function ImageCompressor() {
  const [src, setSrc] = useState<HTMLImageElement | null>(null); const [orig, setOrig] = useState(0); const [quality, setQuality] = useState(0.8); const [maxDim, setMaxDim] = useState(1920); const [out, setOut] = useState(""); const [outSize, setOutSize] = useState(0); const [err, setErr] = useState("");
  function render(img: HTMLImageElement, q: number, md: number) { const scale = Math.min(1, md / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale); c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => { if (b) { setOut(URL.createObjectURL(b)); setOutSize(b.size); } }, "image/jpeg", q); }
  return <div className="space-y-4"><FileInput accept="image/*" onFiles={f => { const file = f[0]; if (!file) return; setErr(""); setOut(""); setOutSize(0); setOrig(file.size); const img = new Image(); img.onload = () => { setSrc(img); render(img, quality, maxDim); }; img.onerror = () => { setSrc(null); setOrig(0); setErr("That file couldn't be read as an image — it may be corrupt, or not an image at all. Nothing was compressed."); }; img.src = URL.createObjectURL(file); }} />
    <ErrorBox message={err || null} />
    <div className="flex flex-wrap gap-4"><Field label={`Quality ${Math.round(quality * 100)}%`}><input type="range" min={0.1} max={1} step={0.05} value={quality} onChange={e => { const v = Number(e.target.value); setQuality(v); if (src) render(src, v, maxDim); }} /></Field>
    <Field label="Max dimension (px)"><input type="number" className={inputClass + " w-32"} value={maxDim} onChange={e => { const v = Number(e.target.value); setMaxDim(v); if (src) render(src, quality, v); }} /></Field></div>
    {orig > 0 && outSize > 0 && <StatGrid stats={[{ label: "Before", value: formatBytes(orig) }, { label: "After (JPEG)", value: formatBytes(outSize) }, { label: "Saved", value: orig ? `${Math.max(0, Math.round((1 - outSize / orig) * 100))}%` : "—" }]} />}
    {out && <><img src={out} alt="Compressed preview" className="max-h-64 rounded border border-line" /><br /><ActionButton onClick={() => { const a = document.createElement("a"); a.href = out; a.download = "compressed.jpg"; a.click(); }}>Download compressed JPEG</ActionButton></>}</div>;
}
export function MemeMaker() {
  const canvasRef = useRef<HTMLCanvasElement>(null); const [top, setTop] = useState("TOP TEXT"); const [bottom, setBottom] = useState("BOTTOM TEXT"); const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => { const c = canvasRef.current; const ctx = c?.getContext("2d"); if (!c || !ctx) return; c.width = img?.width || 600; c.height = img?.height || 400; if (img) ctx.drawImage(img, 0, 0); else { ctx.fillStyle = "#222"; ctx.fillRect(0, 0, c.width, c.height); } ctx.fillStyle = "#fff"; ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(4, c.width / 80); ctx.textAlign = "center"; ctx.font = `bold ${Math.round(c.width / 10)}px Impact, sans-serif`; ctx.strokeText(top.toUpperCase(), c.width / 2, c.width / 9); ctx.fillText(top.toUpperCase(), c.width / 2, c.width / 9); ctx.strokeText(bottom.toUpperCase(), c.width / 2, c.height - 20); ctx.fillText(bottom.toUpperCase(), c.width / 2, c.height - 20); }, [top, bottom, img]);
  return <div className="space-y-4"><FileInput accept="image/*" onFiles={f => { const file = f[0]; if (!file) return; const i = new Image(); i.onload = () => setImg(i); i.src = URL.createObjectURL(file); }} />
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Top text"><input className={inputClass} value={top} onChange={e => setTop(e.target.value)} /></Field><Field label="Bottom text"><input className={inputClass} value={bottom} onChange={e => setBottom(e.target.value)} /></Field></div>
    <canvas ref={canvasRef} className="max-w-full rounded border border-line" /><ActionButton primary onClick={() => canvasRef.current?.toBlob(b => b && dlBlob(b, "meme.png"), "image/png")}>Download PNG</ActionButton></div>;
}
export function MicTest() {
  const [level, setLevel] = useState(0); const [err, setErr] = useState(""); const [url, setUrl] = useState(""); const streamRef = useRef<MediaStream | null>(null); const recRef = useRef<MediaRecorder | null>(null);
  async function start() { try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); streamRef.current = s; const ctx = new AudioContext(); const an = ctx.createAnalyser(); ctx.createMediaStreamSource(s).connect(an); const data = new Uint8Array(an.frequencyBinCount); const tick = () => { an.getByteFrequencyData(data); setLevel(Math.round(data.reduce((a, b) => a + b, 0) / data.length)); if (streamRef.current) requestAnimationFrame(tick); }; tick(); } catch { setErr("Microphone permission denied or unavailable. Allow mic access and try again."); } }
  function record() { if (!streamRef.current) return; const chunks: Blob[] = []; const r = new MediaRecorder(streamRef.current); recRef.current = r; r.ondataavailable = e => chunks.push(e.data); r.onstop = () => setUrl(URL.createObjectURL(new Blob(chunks, { type: r.mimeType }))); r.start(); setTimeout(() => r.state !== "inactive" && r.stop(), 3000); }
  return <div className="space-y-4"><ErrorBox message={err} /><div className="h-6 w-full rounded bg-zinc-800"><div className="h-6 rounded bg-emerald-400 transition-all" style={{ width: `${Math.min(100, level)}%` }} /></div><p className="text-sm text-zinc-400">Level: {level}</p>
    <div className="flex gap-2"><ActionButton primary onClick={start}>Start mic</ActionButton><ActionButton onClick={record}>Record 3 seconds</ActionButton><ActionButton onClick={() => { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; setLevel(0); }}>Stop</ActionButton></div>{url && <audio controls src={url} />}</div>;
}
export function WebcamTest() {
  const videoRef = useRef<HTMLVideoElement>(null); const [err, setErr] = useState(""); const [res, setRes] = useState(""); const [snap, setSnap] = useState("");
  async function start() { try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); if (videoRef.current) { videoRef.current.srcObject = s; const t = s.getVideoTracks()[0]; const st = t.getSettings(); setRes(`${st.width} × ${st.height}`); } } catch { setErr("Camera permission denied or unavailable."); } }
  return <div className="space-y-4"><ErrorBox message={err} /><video ref={videoRef} autoPlay playsInline className="w-full max-w-lg rounded border border-line bg-black" />{res && <p className="text-sm text-zinc-300">Resolution: {res}</p>}
    <div className="flex gap-2"><ActionButton primary onClick={start}>Start camera</ActionButton><ActionButton onClick={() => { const v = videoRef.current; if (!v) return; const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d")?.drawImage(v, 0, 0); setSnap(c.toDataURL("image/png")); }}>Snapshot</ActionButton></div>{snap && <a href={snap} download="snapshot.png" className="text-cyan-300 text-sm">Download snapshot</a>}</div>;
}
const KEYS = ["Esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "Backspace", "Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\", "CapsLock", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "Enter", "Shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "Control", "Alt", "Space", "ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"];
export function KeyboardTest() {
  const [pressed, setPressed] = useState<Set<string>>(new Set()); const [last, setLast] = useState("");
  useEffect(() => { const h = (e: KeyboardEvent) => { const k = e.key === " " ? "Space" : e.key === "Escape" ? "Esc" : e.key.length === 1 ? e.key.toUpperCase() : e.key; setLast(e.key); setPressed(p => new Set(p).add(k)); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  return <div className="space-y-4"><p className="text-sm text-zinc-400">Click here focus isn&apos;t needed — just type. Tested: {pressed.size} / {KEYS.length}. Last key: {last || "—"}</p><div className="flex flex-wrap gap-1.5">{KEYS.map(k => <span key={k} className={`rounded border px-3 py-2 font-mono text-sm ${pressed.has(k) ? "bg-emerald-500/30 border-emerald-400 text-white" : "border-line bg-pane text-zinc-300"}`}>{k}</span>)}</div><ActionButton onClick={() => setPressed(new Set())}>Reset</ActionButton></div>;
}
export function SpeakerTest() {
  // Tones are generated WAV files played through an <audio> element (the media
  // channel), not Web Audio — iOS mutes Web Audio with the Silent switch, but
  // it does not mute <audio> playback. Synthesis happens on tap, inside the
  // click gesture, so mobile autoplay rules are satisfied.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlsRef = useRef<Map<string, string>>(new Map());
  function play(key: string, make: () => Uint8Array) {
    let url = urlsRef.current.get(key);
    if (!url) { url = URL.createObjectURL(new Blob([make().buffer as ArrayBuffer], { type: "audio/wav" })); urlsRef.current.set(key, url); }
    const a = audioRef.current ?? new Audio(); audioRef.current = a;
    a.src = url; a.currentTime = 0; void a.play().catch(() => { /* interrupted — the next tap retries */ });
  }
  return <div className="space-y-4"><div className="flex flex-wrap gap-2"><ActionButton onClick={() => play("left", () => toneWav(440, -1))}>Left only</ActionButton><ActionButton onClick={() => play("right", () => toneWav(440, 1))}>Right only</ActionButton><ActionButton onClick={() => play("center", () => toneWav(440, 0))}>Center</ActionButton><ActionButton onClick={() => play("sweep", () => sweepWav())}>Sweep L → R</ActionButton></div>
    <div className="flex gap-2">{[220, 440, 880, 1760].map(f => <ActionButton key={f} onClick={() => play(`tone-${f}`, () => toneWav(f, 0))}>{f} Hz</ActionButton>)}</div>
    <p className="text-sm text-zinc-400">Use headphones for the left/right check.</p>
    <p className="text-sm text-zinc-400">On iPhone, if you hear nothing, check the Silent switch on the side of the phone and your volume.</p></div>;
}
export function DeadPixelTest() {
  const colors = ["#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#ffff00"]; const [idx, setIdx] = useState(-1);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") setIdx(-1); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  if (idx >= 0) return <div onClick={() => setIdx(i => (i + 1) % colors.length)} className="fixed inset-0 z-50 cursor-pointer" style={{ background: colors[idx] }}><p className="p-4 text-xs" style={{ color: idx === 0 ? "#666" : "#0008" }}>Click to advance color · Esc to exit</p></div>;
  return <div className="space-y-4"><p className="text-sm text-zinc-400">Cycles solid colors fullscreen so stuck or dead pixels stand out. Click to advance, Esc to exit.</p><ActionButton primary onClick={() => setIdx(0)}>Start fullscreen colors</ActionButton></div>;
}
export function ReactionTime() {
  const [state, setState] = useState<"idle" | "wait" | "go" | "early">("idle"); const [attempts, setAttempts] = useState<number[]>([]); const timer = useRef<ReturnType<typeof setTimeout> | null>(null); const startRef = useRef(0);
  const stats = reactionStats(attempts);
  function click() { if (state === "idle" || state === "early") { setState("wait"); timer.current = setTimeout(() => { startRef.current = performance.now(); setState("go"); }, 1000 + Math.random() * 3000); } else if (state === "wait") { if (timer.current) clearTimeout(timer.current); setState("early"); } else if (state === "go") { setAttempts(a => [...a, Math.round(performance.now() - startRef.current)]); setState("idle"); } }
  return <div className="space-y-4"><button type="button" onClick={click} className={`flex h-56 w-full items-center justify-center rounded-xl font-display text-2xl font-bold ${state === "go" ? "bg-emerald-500 text-white" : state === "wait" ? "bg-red-500 text-white" : "bg-pane2 text-zinc-200"}`}>{state === "go" ? "CLICK!" : state === "wait" ? "Wait for green…" : state === "early" ? "Too soon! Click to try again" : "Click to start, then click when it turns green"}</button>
    {attempts.length > 0 && <StatGrid stats={[{ label: "Last", value: `${attempts[attempts.length - 1]} ms` }, { label: "Best", value: `${Math.round(stats.best)} ms` }, { label: "Average", value: `${Math.round(stats.average)} ms` }, { label: "Attempts", value: String(stats.count) }]} />}</div>;
}
