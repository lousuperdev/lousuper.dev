"use client";

import { useState } from "react";
import { strToU8 } from "fflate";
import { PDFDocument } from "pdf-lib";
import {
  srtToVtt,
  vttToSrt,
  parseSrt,
  parseVtt,
  atempoChain,
  parseHms,
  formatHms,
} from "@/lib/tools/studio";
import {
  ActionButton,
  CopyButton,
  ErrorBox,
  Field,
  OutputBox,
  StatGrid,
  inputClass,
  textareaClass,
} from "@/components/ui";
import {
  downloadBlob,
  downloadZip,
  fileInputClass,
  loadImageEl,
  selectClass,
} from "./group-studio";

// ------------------------------------------------------------ HEIC to JPG

export function HeicToJpg() {
  const [files, setFiles] = useState<File[]>([]);
  const [quality, setQuality] = useState(0.92);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function convert() {
    setError(null);
    setBusy(true);
    setStatus("");
    try {
      const heic2any = (await import("heic2any")).default;
      const out: Record<string, Uint8Array> = {};
      let done = 0;
      for (const file of files) {
        setStatus(`Converting ${done + 1} of ${files.length}: ${file.name}`);
        const result = await heic2any({ blob: file, toType: "image/jpeg", quality });
        const blob = Array.isArray(result) ? result[0] : result;
        out[file.name.replace(/\.[^.]+$/, "") + ".jpg"] = new Uint8Array(await blob.arrayBuffer());
        done++;
      }
      if (files.length === 1) {
        const [name, bytes] = Object.entries(out)[0];
        downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: "image/jpeg" }), name);
      } else {
        downloadZip(out, "heic-converted.zip");
      }
      setStatus(`Converted ${done} file${done === 1 ? "" : "s"}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Conversion failed — that file may not be a HEIC/HEIF image.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Field label="HEIC / HEIF photos (batch)">
        <input type="file" accept=".heic,.heif,image/heic,image/heif" multiple className={fileInputClass} onChange={(e) => setFiles([...(e.target.files ?? [])])} />
      </Field>
      <Field label={`JPEG quality — ${Math.round(quality * 100)}%`}>
        <input type="range" min={0.5} max={1} step={0.01} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-56 accent-cyan-400" aria-label="JPEG quality" />
      </Field>
      <ErrorBox message={error} />
      <div className="flex items-center gap-3">
        <ActionButton primary onClick={() => void convert()}>{busy ? "Converting…" : `Convert ${files.length || ""} file${files.length === 1 ? "" : "s"}`}</ActionButton>
        {status && <p className="text-sm text-zinc-300">{status}</p>}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        iPhones shoot HEIC because it halves file sizes — and half the world still cannot open it. This decodes
        HEIC entirely on your device (nothing is uploaded) and hands back ordinary JPEGs anyone can use.
        Multiple files arrive as one ZIP.
      </p>
    </div>
  );
}

// ------------------------------------------------------- Instagram Grid Splitter

const GRID_LAYOUTS = [
  { id: "3x1", label: "3 × 1 — banner row (3 tiles)", cols: 3, rows: 1 },
  { id: "3x2", label: "3 × 2 — two rows (6 tiles)", cols: 3, rows: 2 },
  { id: "3x3", label: "3 × 3 — full grid (9 tiles)", cols: 3, rows: 3 },
] as const;

export function GridSplitter() {
  const [layoutId, setLayoutId] = useState<string>("3x3");
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [name, setName] = useState("grid");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  async function handle(file: File) {
    setError(null);
    try {
      const url = URL.createObjectURL(file);
      setImage(await loadImageEl(url));
      setName(file.name.replace(/\.[^.]+$/, ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load that image.");
    }
  }

  async function split() {
    if (!image) return;
    const layout = GRID_LAYOUTS.find((l) => l.id === layoutId) ?? GRID_LAYOUTS[2];
    const { cols, rows } = layout;
    // Largest centered region with the grid's aspect ratio.
    const targetAspect = cols / rows;
    let sw = image.naturalWidth;
    let sh = sw / targetAspect;
    if (sh > image.naturalHeight) {
      sh = image.naturalHeight;
      sw = sh * targetAspect;
    }
    const sx = (image.naturalWidth - sw) / 2;
    const sy = (image.naturalHeight - sh) / 2;
    const tileW = Math.floor(sw / cols);
    const tileH = Math.floor(sh / rows);
    const files: Record<string, Uint8Array> = {};
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const n = r * cols + c + 1;
        const canvas = document.createElement("canvas");
        canvas.width = tileW;
        canvas.height = tileH;
        canvas.getContext("2d")?.drawImage(image, sx + c * tileW, sy + r * tileH, tileW, tileH, 0, 0, tileW, tileH);
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.95));
        if (blob) files[`${name}-tile-${String(n).padStart(2, "0")}.jpg`] = new Uint8Array(await blob.arrayBuffer());
      }
    }
    downloadZip(files, `${name}-grid.zip`);
    setStatus(`Split into ${cols * rows} tiles. Post them in reverse order (highest number first) so the grid assembles correctly on your profile.`);
  }

  return (
    <div className="space-y-5">
      <Field label="Image">
        <input type="file" accept="image/*" className={fileInputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f); }} />
      </Field>
      <Field label="Layout">
        <select className={selectClass} value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
          {GRID_LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
      </Field>
      <ErrorBox message={error} />
      <div className="flex items-center gap-3">
        <ActionButton primary onClick={() => void split()}>Split &amp; download ZIP</ActionButton>
        {status && <p className="text-sm text-zinc-300">{status}</p>}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        One big image, sliced into a profile grid. The center of your photo is cropped to the grid&apos;s shape,
        tiles are numbered in reading order, and the ZIP keeps them sorted. Remember: Instagram shows your
        newest post first, so upload from the highest tile number down to 01.
      </p>
    </div>
  );
}

// ------------------------------------------------------------- OCR Extractor

export function OcrExtractor() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!file) return;
    setError(null);
    setBusy(true);
    setProgress(0);
    setText("");
    type OcrWorker = {
      recognize: (f: File) => Promise<{ data: { text: string } }>;
      terminate: () => Promise<unknown>;
    };
    let worker: OcrWorker | null = null;
    try {
      const { createWorker, OEM } = await import("tesseract.js");
      const created: unknown = await createWorker("eng", OEM.DEFAULT, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract/lang",
        gzip: true,
        logger: (m: { status: string; progress: number }) => {
          setStatus(m.status);
          if (m.status === "recognizing text") setProgress(Math.round(m.progress * 100));
        },
      });
      worker = created as OcrWorker;
      const result = await worker.recognize(file);
      setText(result.data.text.trim());
      setProgress(100);
      setStatus("Done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "OCR failed on that image.");
    } finally {
      if (worker) await worker.terminate().catch(() => undefined);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Field label="Image with text (photo, scan, screenshot)">
        <input
          type="file"
          accept="image/*"
          className={fileInputClass}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            setPreview(f ? URL.createObjectURL(f) : "");
          }}
        />
      </Field>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Image to extract text from" className="max-h-64 rounded-lg border border-line object-contain" />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton primary onClick={() => void run()}>{busy ? "Reading…" : "Extract text"}</ActionButton>
        {busy && (
          <div className="flex items-center gap-2">
            <div className="h-2 w-48 overflow-hidden rounded bg-pane3">
              <div className="h-full bg-cyan-400 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="font-mono text-xs text-zinc-400">{status} {progress}%</span>
          </div>
        )}
        <CopyButton text={text} label="Copy text" />
      </div>
      <ErrorBox message={error} />
      <OutputBox value={text} rows={12} placeholder="Extracted text will appear here." />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Tesseract OCR running entirely in your browser — the image and its text never leave your device.
        Straight-on, high-contrast print reads best; handwriting and sideways phone photos will humble it.
      </p>
    </div>
  );
}

// ---------------------------------------------------- Image Format Converter

export function ImageFormatConverter() {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<"image/png" | "image/jpeg" | "image/webp">("image/jpeg");
  const [quality, setQuality] = useState(0.9);
  const [maxWidth, setMaxWidth] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ext = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";

  async function convert() {
    setError(null);
    setBusy(true);
    try {
      const out: Record<string, Uint8Array> = {};
      for (const file of files) {
        const url = URL.createObjectURL(file);
        const img = await loadImageEl(url);
        URL.revokeObjectURL(url);
        const scale = maxWidth > 0 && img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        if (format === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, format, quality));
        if (blob) out[file.name.replace(/\.[^.]+$/, "") + "." + ext] = new Uint8Array(await blob.arrayBuffer());
      }
      const entries = Object.entries(out);
      if (entries.length === 1) {
        downloadBlob(new Blob([entries[0][1].buffer as ArrayBuffer], { type: format }), entries[0][0]);
      } else if (entries.length > 1) {
        downloadZip(out, "converted-images.zip");
      }
      setStatus(`Converted ${entries.length} image${entries.length === 1 ? "" : "s"} to ${ext.toUpperCase()}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Conversion failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Field label="Images (batch)">
        <input type="file" accept="image/*" multiple className={fileInputClass} onChange={(e) => setFiles([...(e.target.files ?? [])])} />
      </Field>
      <div className="flex flex-wrap gap-4">
        <Field label="Output format">
          <select className={selectClass} value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
            <option value="image/jpeg">JPEG — smallest, no transparency</option>
            <option value="image/png">PNG — lossless, transparency</option>
            <option value="image/webp">WebP — small + transparency</option>
          </select>
        </Field>
        <Field label={`Quality — ${Math.round(quality * 100)}% (JPEG/WebP)`}>
          <input type="range" min={0.4} max={1} step={0.01} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-44 accent-cyan-400" aria-label="Quality" />
        </Field>
        <Field label="Max width px (0 = original)">
          <input type="number" min={0} className={inputClass + " w-32"} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} />
        </Field>
      </div>
      <ErrorBox message={error} />
      <div className="flex items-center gap-3">
        <ActionButton primary onClick={() => void convert()}>{busy ? "Converting…" : `Convert ${files.length || ""} image${files.length === 1 ? "" : "s"}`}</ActionButton>
        {status && <p className="text-sm text-emerald-300">{status}</p>}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The wardrobe change every image eventually needs: PNG screenshots to JPEG for email, JPEGs to WebP for
        a website, anything to PNG when transparency matters. JPEG exports flatten transparency onto white.
      </p>
    </div>
  );
}

// -------------------------------------------------------------- Poster Tiler

const PAGE_SIZES = {
  a4: { label: "A4 (210 × 297 mm)", wMm: 210, hMm: 297, pdfW: 595.28, pdfH: 841.89 },
  letter: { label: "Letter (8.5 × 11 in)", wMm: 215.9, hMm: 279.4, pdfW: 612, pdfH: 792 },
} as const;

export function PosterTiler() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [name, setName] = useState("poster");
  const [pageId, setPageId] = useState<keyof typeof PAGE_SIZES>("letter");
  const [posterWidthIn, setPosterWidthIn] = useState(24);
  const [overlapMm, setOverlapMm] = useState(10);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handle(file: File) {
    setError(null);
    try {
      setImage(await loadImageEl(URL.createObjectURL(file)));
      setName(file.name.replace(/\.[^.]+$/, ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load that image.");
    }
  }

  async function build() {
    if (!image) return;
    setBusy(true);
    setError(null);
    try {
      const page = PAGE_SIZES[pageId];
      const dpi = 150;
      const pageWpx = Math.round((page.wMm / 25.4) * dpi);
      const pageHpx = Math.round((page.hMm / 25.4) * dpi);
      const overlapPx = Math.round((overlapMm / 25.4) * dpi);
      const posterWpx = Math.round(posterWidthIn * dpi);
      const scale = posterWpx / image.naturalWidth;
      const posterHpx = Math.round(image.naturalHeight * scale);
      const stepX = pageWpx - overlapPx;
      const stepY = pageHpx - overlapPx;
      const cols = Math.max(1, Math.ceil((posterWpx - overlapPx) / stepX));
      const rows = Math.max(1, Math.ceil((posterHpx - overlapPx) / stepY));

      const pdf = await PDFDocument.create();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const canvas = document.createElement("canvas");
          canvas.width = pageWpx;
          canvas.height = pageHpx;
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, pageWpx, pageHpx);
          ctx.drawImage(
            image,
            (c * stepX) / scale, (r * stepY) / scale, pageWpx / scale, pageHpx / scale,
            0, 0, pageWpx, pageHpx
          );
          // Overlap guides: dashed lines where the next sheet overlaps.
          ctx.strokeStyle = "rgba(220,38,38,0.8)";
          ctx.setLineDash([10, 8]);
          ctx.lineWidth = 2;
          if (c < cols - 1) {
            ctx.beginPath();
            ctx.moveTo(pageWpx - overlapPx, 0);
            ctx.lineTo(pageWpx - overlapPx, pageHpx);
            ctx.stroke();
          }
          if (r < rows - 1) {
            ctx.beginPath();
            ctx.moveTo(0, pageHpx - overlapPx);
            ctx.lineTo(pageWpx, pageHpx - overlapPx);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(0,0,0,0.55)";
          ctx.font = '20px "Geist", sans-serif';
          ctx.fillText(`${name} — row ${r + 1}, col ${c + 1}`, 16, pageHpx - 14);
          const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
          if (!blob) continue;
          const png = await pdf.embedPng(new Uint8Array(await blob.arrayBuffer()));
          const pdfPage = pdf.addPage([page.pdfW, page.pdfH]);
          pdfPage.drawImage(png, { x: 0, y: 0, width: page.pdfW, height: page.pdfH });
        }
      }
      const bytes = await pdf.save();
      downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" }), `${name}-poster.pdf`);
      setStatus(`Built a ${cols} × ${rows} poster (${cols * rows} pages, about ${posterWidthIn} in wide). Print at 100% scale — do not fit to page.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not build the poster PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Field label="Image">
        <input type="file" accept="image/*" className={fileInputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f); }} />
      </Field>
      <div className="flex flex-wrap gap-4">
        <Field label="Paper">
          <select className={selectClass} value={pageId} onChange={(e) => setPageId(e.target.value as keyof typeof PAGE_SIZES)}>
            {Object.entries(PAGE_SIZES).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
          </select>
        </Field>
        <Field label="Poster width (inches)">
          <input type="number" min={8} max={120} className={inputClass + " w-32"} value={posterWidthIn} onChange={(e) => setPosterWidthIn(Number(e.target.value))} />
        </Field>
        <Field label="Overlap (mm)">
          <input type="number" min={0} max={30} className={inputClass + " w-28"} value={overlapMm} onChange={(e) => setOverlapMm(Number(e.target.value))} />
        </Field>
      </div>
      <ErrorBox message={error} />
      <div className="flex items-center gap-3">
        <ActionButton primary onClick={() => void build()}>{busy ? "Tiling…" : "Build poster PDF"}</ActionButton>
        {status && <p className="text-sm text-zinc-300">{status}</p>}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Print any image billboard-sized on a home printer: the image is scaled to your target width, sliced
        into paper-sized pages with a glue-friendly overlap, and the dashed red lines mark where each sheet
        tucks under the next. Print at 100% — “fit to page” quietly shrinks every tile and the seams will not
        line up.
      </p>
    </div>
  );
}

// --------------------------------------------------------- FFmpeg plumbing

import { fetchFile, toBlobURL } from "@ffmpeg/util";
import { createFFmpeg, type FFmpeg } from "@/lib/engines";

let ffmpegSingleton: Promise<FFmpeg> | null = null;

function loadFFmpeg(): Promise<FFmpeg> {
  if (!ffmpegSingleton) {
    ffmpegSingleton = (async () => {
      const ff = await createFFmpeg();
      const coreURL = await toBlobURL("/ffmpeg-core/ffmpeg-core.js", "text/javascript");
      const wasmURL = await toBlobURL("/ffmpeg-core/ffmpeg-core.wasm", "application/wasm");
      await ff.load({ coreURL, wasmURL });
      return ff;
    })().catch((e) => {
      ffmpegSingleton = null;
      throw e;
    });
  }
  return ffmpegSingleton;
}

const OUTPUT_MIME: Record<string, string> = {
  mp4: "video/mp4",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  png: "image/png",
};

function useFfmpeg() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function exec(args: string[], input: File | null, outputName: string): Promise<Blob | null> {
    setError(null);
    setBusy(true);
    setProgress(0);
    setNote("Loading the video engine (first run downloads the FFmpeg core from this site)…");
    try {
      const ff = await loadFFmpeg();
      const onProgress = ({ progress: p }: { progress: number }) =>
        setProgress(Math.max(0, Math.min(100, Math.round(p * 100))));
      ff.on("progress", onProgress);
      try {
        const inputName = input ? `input.${(input.name.split(".").pop() || "mp4").toLowerCase()}` : null;
        const finalArgs = args.map((a) => (a === "{IN}" ? (inputName ?? "") : a));
        if (input && inputName) await ff.writeFile(inputName, await fetchFile(input));
        setNote("Processing…");
        const code = await ff.exec(finalArgs);
        if (code !== 0) throw new Error(`FFmpeg exited with code ${code}. The file may use a codec this build cannot handle.`);
        const data = await ff.readFile(outputName);
        if (inputName) await ff.deleteFile(inputName).catch(() => undefined);
        await ff.deleteFile(outputName).catch(() => undefined);
        const bytes = typeof data === "string" ? strToU8(data) : data;
        const ext = outputName.split(".").pop() ?? "";
        return new Blob([bytes.buffer as ArrayBuffer], { type: OUTPUT_MIME[ext] ?? "application/octet-stream" });
      } finally {
        ff.off("progress", onProgress);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Video processing failed.");
      return null;
    } finally {
      setBusy(false);
      setNote("");
    }
  }

  return { busy, progress, error, setError, note, exec };
}

function FfmpegStatus({ busy, progress, note, error }: { busy: boolean; progress: number; note: string; error: string | null }) {
  return (
    <>
      <ErrorBox message={error} />
      {busy && (
        <div className="flex items-center gap-2">
          <div className="h-2 w-56 overflow-hidden rounded bg-pane3">
            <div className="h-full bg-cyan-400 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="font-mono text-xs text-zinc-400">{note || `${progress}%`}</span>
        </div>
      )}
    </>
  );
}

function VideoFileField({ onPick }: { onPick: (f: File | null) => void }) {
  return (
    <Field label="Video file">
      <input type="file" accept="video/*" className={fileInputClass} onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
    </Field>
  );
}

// ------------------------------------------------------------ Video Trimmer

export function VideoTrimmer() {
  const [file, setFile] = useState<File | null>(null);
  const [start, setStart] = useState("0:00");
  const [end, setEnd] = useState("0:30");
  const [mode, setMode] = useState<"reencode" | "copy">("reencode");
  const ff = useFfmpeg();

  async function run() {
    if (!file) return;
    const s = parseHms(start);
    const e = parseHms(end);
    if (s === null || e === null || e <= s) {
      ff.setError("Enter a valid start and end (end after start), e.g. 0:05 and 1:30.");
      return;
    }
    const args =
      mode === "copy"
        ? ["-ss", formatHms(s), "-i", "{IN}", "-t", formatHms(e - s), "-c", "copy", "trimmed.mp4"]
        : ["-i", "{IN}", "-ss", formatHms(s), "-to", formatHms(e), "-c:v", "libx264", "-c:a", "aac", "trimmed.mp4"];
    const blob = await ff.exec(args, file, "trimmed.mp4");
    if (blob) downloadBlob(blob, "trimmed.mp4");
  }

  return (
    <div className="space-y-5">
      <VideoFileField onPick={setFile} />
      <div className="flex flex-wrap gap-4">
        <Field label="Start (M:SS)"><input className={inputClass + " w-28 font-mono"} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="End (M:SS)"><input className={inputClass + " w-28 font-mono"} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <Field label="Mode">
          <select className={selectClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="reencode">Re-encode — frame-accurate cut</option>
            <option value="copy">Copy — instant, cuts on keyframes</option>
          </select>
        </Field>
      </div>
      <FfmpegStatus busy={ff.busy} progress={ff.progress} note={ff.note} error={ff.error} />
      <ActionButton primary onClick={() => void run()}>{ff.busy ? "Trimming…" : "Trim video"}</ActionButton>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Real FFmpeg running in your browser — the video never uploads anywhere. Copy mode is nearly instant
        but can only cut where keyframes already are, so the start may land a second or two early; re-encode
        mode cuts on the exact frame and takes as long as it takes.
      </p>
    </div>
  );
}

// ------------------------------------------------------------ Extract Audio

export function ExtractAudio() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<"mp3" | "m4a" | "wav">("mp3");
  const ff = useFfmpeg();

  async function run() {
    if (!file) return;
    const out = `audio.${format}`;
    const codec =
      format === "mp3" ? ["-c:a", "libmp3lame", "-q:a", "2"] : format === "m4a" ? ["-c:a", "aac", "-b:a", "192k"] : ["-c:a", "pcm_s16le"];
    const blob = await ff.exec(["-i", "{IN}", "-vn", ...codec, out], file, out);
    if (blob) downloadBlob(blob, out);
  }

  return (
    <div className="space-y-5">
      <VideoFileField onPick={setFile} />
      <Field label="Audio format">
        <select className={selectClass} value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
          <option value="mp3">MP3 — plays everywhere</option>
          <option value="m4a">AAC (.m4a) — smaller, modern</option>
          <option value="wav">WAV — uncompressed, for editing</option>
        </select>
      </Field>
      <FfmpegStatus busy={ff.busy} progress={ff.progress} note={ff.note} error={ff.error} />
      <ActionButton primary onClick={() => void run()}>{ff.busy ? "Extracting…" : "Extract audio"}</ActionButton>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Pulls the soundtrack out of a video and leaves the pictures behind — podcasts from talks, samples from
        clips, voice notes from screen recordings. WAV is the pick if the audio is headed into an editor.
      </p>
    </div>
  );
}

// ------------------------------------------------------------- Frame Grabber

export function FrameGrabber() {
  const [file, setFile] = useState<File | null>(null);
  const [timestamp, setTimestamp] = useState("0:05");
  const [strip, setStrip] = useState(false);
  const [frames, setFrames] = useState<{ label: string; url: string }[]>([]);
  const ff = useFfmpeg();

  async function run() {
    if (!file) return;
    const t = parseHms(timestamp);
    if (t === null) {
      ff.setError("Enter a timestamp like 0:05 or 1:23:45.");
      return;
    }
    setFrames([]);
    const times = strip ? [0, 1, 2, 3, 4].map((i) => t + i) : [t];
    const out: { label: string; url: string }[] = [];
    for (const at of times) {
      const name = `frame-${formatHms(at).replaceAll(":", "")}.png`;
      const blob = await ff.exec(["-ss", formatHms(at), "-i", "{IN}", "-frames:v", "1", name], file, name);
      if (blob) out.push({ label: formatHms(at), url: URL.createObjectURL(blob) });
    }
    setFrames(out);
  }

  return (
    <div className="space-y-5">
      <VideoFileField onPick={setFile} />
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Timestamp (M:SS)"><input className={inputClass + " w-28 font-mono"} value={timestamp} onChange={(e) => setTimestamp(e.target.value)} /></Field>
        <label className="flex items-center gap-2 pb-2 text-sm text-zinc-300">
          <input type="checkbox" checked={strip} onChange={(e) => setStrip(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
          Also grab a 5-frame strip (1 per second)
        </label>
      </div>
      <FfmpegStatus busy={ff.busy} progress={ff.progress} note={ff.note} error={ff.error} />
      <ActionButton primary onClick={() => void run()}>{ff.busy ? "Grabbing…" : "Grab frame"}</ActionButton>
      {frames.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {frames.map((f) => (
            <figure key={f.label} className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt={`Frame at ${f.label}`} className="max-h-44 rounded-lg border border-line" />
              <figcaption className="mt-1 flex items-center justify-center gap-2">
                <span className="font-mono text-xs text-zinc-400">{f.label}</span>
                <a href={f.url} download={`frame-${f.label.replaceAll(":", "")}.png`} className="font-display text-xs text-cyan-300 hover:text-cyan-200">Download</a>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The exact frame, as a full-resolution PNG — thumbnails, reaction stills, “pause it right there”
        evidence. The strip mode grabs five consecutive seconds so you can pick the least-blurry one.
      </p>
    </div>
  );
}

// -------------------------------------------------------- Video Speed Changer

export function VideoSpeedChanger() {
  const [file, setFile] = useState<File | null>(null);
  const [speed, setSpeed] = useState(2);
  const ff = useFfmpeg();

  async function run() {
    if (!file) return;
    const audio = atempoChain(speed).join(",");
    const args = [
      "-i", "{IN}",
      "-filter:v", `setpts=${Math.round((1 / speed) * 1000) / 1000}*PTS`,
      "-filter:a", audio,
      "speed.mp4",
    ];
    const blob = await ff.exec(args, file, "speed.mp4");
    if (blob) downloadBlob(blob, "speed.mp4");
  }

  return (
    <div className="space-y-5">
      <VideoFileField onPick={setFile} />
      <Field label={`Speed — ${speed}×`}>
        <input type="range" min={0.25} max={4} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-64 accent-cyan-400" aria-label="Playback speed" />
      </Field>
      <div className="flex flex-wrap gap-2">
        {[0.25, 0.5, 1.5, 2, 3, 4].map((s) => (
          <ActionButton key={s} onClick={() => setSpeed(s)}>{s}×</ActionButton>
        ))}
      </div>
      <FfmpegStatus busy={ff.busy} progress={ff.progress} note={ff.note} error={ff.error} />
      <ActionButton primary onClick={() => void run()}>{ff.busy ? "Processing…" : `Export at ${speed}×`}</ActionButton>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Video frames are re-timed and the audio is pitch-preserved with a chained atempo filter (one atempo
        only spans 0.5×–2×, so 4× chains two). Silent videos may fail on the audio step — that is the known
        trade-off of keeping voices at their natural pitch.
      </p>
    </div>
  );
}

// ----------------------------------------------------------- Platform Resizer

const PLATFORM_PRESETS = [
  { id: "vertical", label: "TikTok / Reels / Shorts — 1080 × 1920", w: 1080, h: 1920 },
  { id: "youtube", label: "YouTube — 1920 × 1080", w: 1920, h: 1080 },
  { id: "square", label: "Square feed — 1080 × 1080", w: 1080, h: 1080 },
] as const;

export function PlatformResizer() {
  const [file, setFile] = useState<File | null>(null);
  const [presetId, setPresetId] = useState<string>("vertical");
  const [mode, setMode] = useState<"blur" | "crop">("blur");
  const ff = useFfmpeg();

  async function run() {
    if (!file) return;
    const preset = PLATFORM_PRESETS.find((p) => p.id === presetId) ?? PLATFORM_PRESETS[0];
    const { w, h } = preset;
    const filter =
      mode === "crop"
        ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`
        : `[0:v]split[a][b];[a]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=20:5[bg];[b]scale=${w}:${h}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2`;
    const args =
      mode === "crop"
        ? ["-i", "{IN}", "-vf", filter, "-c:a", "copy", "resized.mp4"]
        : ["-i", "{IN}", "-filter_complex", filter, "-c:a", "copy", "resized.mp4"];
    const blob = await ff.exec(args, file, "resized.mp4");
    if (blob) downloadBlob(blob, `resized-${w}x${h}.mp4`);
  }

  return (
    <div className="space-y-5">
      <VideoFileField onPick={setFile} />
      <div className="flex flex-wrap gap-4">
        <Field label="Target platform">
          <select className={selectClass} value={presetId} onChange={(e) => setPresetId(e.target.value)}>
            {PLATFORM_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </Field>
        <Field label="Fit">
          <select className={selectClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="blur">Blur-fill — whole frame, blurred backdrop</option>
            <option value="crop">Fit-crop — fills frame, edges trimmed</option>
          </select>
        </Field>
      </div>
      <FfmpegStatus busy={ff.busy} progress={ff.progress} note={ff.note} error={ff.error} />
      <ActionButton primary onClick={() => void run()}>{ff.busy ? "Resizing…" : "Resize video"}</ActionButton>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Landscape into vertical without the black bars: blur-fill pads with a blurred, stretched copy of the
        video itself (what every platform&apos;s own editor does), while fit-crop zooms until the frame is
        full and trims the sides. Audio passes through untouched.
      </p>
    </div>
  );
}

// --------------------------------------------------------- Subtitle Converter

export function SubtitleConverter() {
  const [input, setInput] = useState("");
  const [direction, setDirection] = useState<"srt2vtt" | "vtt2srt">("srt2vtt");
  const [error, setError] = useState<string | null>(null);

  const output = (() => {
    if (!input.trim()) return "";
    try {
      return direction === "srt2vtt" ? srtToVtt(input) : vttToSrt(input);
    } catch {
      return "";
    }
  })();

  const cueCount = (() => {
    if (!input.trim()) return 0;
    return direction === "srt2vtt" ? parseSrt(input).length : parseVtt(input).length;
  })();

  function detectAndSet(text: string) {
    setInput(text);
    if (text.trimStart().startsWith("WEBVTT")) setDirection("vtt2srt");
    else if (/\d{2}:\d{2}:\d{2},\d{3}/.test(text)) setDirection("srt2vtt");
  }

  return (
    <div className="space-y-5">
      <Field label="Subtitle file (.srt or .vtt)">
        <input
          type="file"
          accept=".srt,.vtt,text/plain"
          className={fileInputClass}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) detectAndSet(await f.text());
          }}
        />
      </Field>
      <div className="flex rounded-lg border border-line p-0.5 self-start" role="group" aria-label="Conversion direction">
        {(["srt2vtt", "vtt2srt"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDirection(d)}
            className={`rounded-md px-3 py-1.5 font-display text-xs font-semibold ${direction === d ? "bg-pane3 text-white" : "text-zinc-400"}`}
            aria-pressed={direction === d}
          >
            {d === "srt2vtt" ? "SRT → WebVTT" : "WebVTT → SRT"}
          </button>
        ))}
      </div>
      <Field label="Input">
        <textarea className={textareaClass} rows={10} value={input} onChange={(e) => detectAndSet(e.target.value)} placeholder={"1\n00:00:01,000 --> 00:00:04,000\nPaste SRT or VTT here…"} spellCheck={false} />
      </Field>
      <ErrorBox message={error} />
      {input.trim() && cueCount === 0 && <ErrorBox message="No cues could be parsed from that input — check the timestamp format." />}
      <StatGrid stats={[
        { label: "Cues parsed", value: String(cueCount) },
        { label: "Output format", value: direction === "srt2vtt" ? "WebVTT (.vtt)" : "SubRip (.srt)" },
      ]} />
      <Field label="Output">
        <OutputBox value={output} rows={10} placeholder="Converted subtitles will appear here." />
      </Field>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={output} label="Copy output" />
        <ActionButton
          primary
          onClick={() => {
            if (!output) return;
            downloadBlob(
              new Blob([output], { type: "text/plain" }),
              direction === "srt2vtt" ? "subtitles.vtt" : "subtitles.srt"
            );
            setError(null);
          }}
        >
          Download .{direction === "srt2vtt" ? "vtt" : "srt"}
        </ActionButton>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        SRT and WebVTT carry the same cues — the differences are the comma vs. dot in timestamps, cue numbers
        in SRT, and the WEBVTT header. YouTube wants SRT, the web&apos;s &lt;track&gt; element wants VTT, and
        now neither can stop you. Cue settings after the end timestamp are dropped, since SRT has nowhere to
        put them.
      </p>
    </div>
  );
}
