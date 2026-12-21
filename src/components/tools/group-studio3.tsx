"use client";

import { useRef, useState } from "react";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import { createFFmpeg, type FFmpeg } from "@/lib/engines";
import {
  ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox,
  inputClass, textareaClass,
} from "@/components/ui";
import { fileInputClass, selectClass } from "./group-studio";
import { ASPECT_PRESETS, audiogramArgs, clampSegment, computePeaks, mergePeaks } from "@/lib/tools/audiogram";
import {
  cueWarnings, cuesToFormat, detectSubtitleFormat, findReplaceCues,
  formatSrtTimestamp, parseCueTimeField, parseSubtitles, shiftCues,
  type SubtitleCue, type SubtitleFormat,
} from "@/lib/tools/subtitles";

// ======================================================================
// AUDIOGRAM MAKER (SOUNDBITE) — Studio
// Audio segment + a drawn waveform frame -> MP4, via the house FFmpeg.
// ======================================================================

let ffSingleton: Promise<FFmpeg> | null = null;
let ffInstance: FFmpeg | null = null;

function loadFFmpeg(): Promise<FFmpeg> {
  if (!ffSingleton) {
    ffSingleton = (async () => {
      const ff = await createFFmpeg();
      const coreURL = await toBlobURL("/ffmpeg-core/ffmpeg-core.js", "text/javascript");
      const wasmURL = await toBlobURL("/ffmpeg-core/ffmpeg-core.wasm", "application/wasm");
      await ff.load({ coreURL, wasmURL });
      ffInstance = ff;
      return ff;
    })().catch((e) => {
      ffSingleton = null;
      throw e;
    });
  }
  return ffSingleton;
}

const ACCENTS = ["#5eead4", "#f472b6", "#fbbf24", "#818cf8", "#a3e635"];

export function AudiogramMaker() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [length, setLength] = useState(30);
  const [aspectId, setAspectId] = useState("1:1");
  const [title, setTitle] = useState("");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);

  const aspect = ASPECT_PRESETS.find((a) => a.id === aspectId) ?? ASPECT_PRESETS[1];

  async function onPick(f: File | null) {
    setFile(f);
    setError(null);
    setResultUrl(null);
    bufferRef.current = null;
    setDuration(0);
    if (!f) return;
    try {
      const raw = await f.arrayBuffer();
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(raw);
      await ctx.close();
      bufferRef.current = buf;
      setDuration(buf.duration);
      setLength(Math.min(30, Math.max(1, Math.floor(buf.duration))));
    } catch {
      setError("This browser couldn't decode that audio file. MP3, WAV, M4A, and OGG work best.");
    }
  }

  function drawFrame(canvas: HTMLCanvasElement) {
    const buf = bufferRef.current;
    if (!buf) return;
    const { width: W, height: H } = aspect;
    canvas.width = W;
    canvas.height = H;
    const x = canvas.getContext("2d");
    if (!x) return;
    x.fillStyle = "#0b0620";
    x.fillRect(0, 0, W, H);

    const seg = clampSegment(start, length, buf.duration);
    const barCount = Math.floor(W / 14);
    const left = buf.getChannelData(0);
    const s0 = Math.floor(seg.startSec * buf.sampleRate);
    const s1 = Math.floor((seg.startSec + seg.durationSec) * buf.sampleRate);
    let peaks = computePeaks(left, s0, s1, barCount);
    if (buf.numberOfChannels > 1) {
      peaks = mergePeaks(peaks, computePeaks(buf.getChannelData(1), s0, s1, barCount));
    }

    const waveH = H * 0.42;
    const waveY = H * 0.52;
    const barW = (W * 0.84) / barCount;
    const x0 = W * 0.08;
    x.fillStyle = accent;
    peaks.forEach((p, i) => {
      const h = Math.max(3, p * waveH);
      x.fillRect(x0 + i * barW, waveY - h / 2, Math.max(1, barW * 0.62), h);
    });

    x.fillStyle = "#f4f4f5";
    x.textAlign = "center";
    const titleText = title.trim() || file?.name.replace(/\.[^.]+$/, "") || "Audiogram";
    x.font = `bold ${Math.round(H * 0.055)}px system-ui, sans-serif`;
    const words = titleText.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const trial = line ? `${line} ${w}` : w;
      if (x.measureText(trial).width > W * 0.86 && line) { lines.push(line); line = w; }
      else line = trial;
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => x.fillText(l, W / 2, H * 0.16 + i * H * 0.07));

    x.fillStyle = "#a1a1aa";
    x.font = `${Math.round(H * 0.028)}px system-ui, sans-serif`;
    x.fillText(`${seg.durationSec.toFixed(0)}s clip · made with lousuper.dev`, W / 2, H * 0.9);
  }

  async function render() {
    if (!file || !bufferRef.current) return;
    setError(null);
    setResultUrl(null);
    setBusy(true);
    setProgress(0);
    setNote("Loading the video engine (first run downloads the FFmpeg core from this site)…");
    try {
      const canvas = document.createElement("canvas");
      drawFrame(canvas);
      const frameBlob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      if (!frameBlob) throw new Error("Couldn't draw the waveform frame.");
      const ff = await loadFFmpeg();
      const onProgress = ({ progress: p }: { progress: number }) =>
        setProgress(Math.max(0, Math.min(100, Math.round(p * 100))));
      ff.on("progress", onProgress);
      try {
        const inputName = `input.${(file.name.split(".").pop() || "mp3").toLowerCase()}`;
        const seg = clampSegment(start, length, bufferRef.current.duration);
        await ff.writeFile(inputName, await fetchFile(file));
        await ff.writeFile("frame.png", new Uint8Array(await frameBlob.arrayBuffer()));
        setNote("Rendering the MP4…");
        const code = await ff.exec(audiogramArgs({
          startSec: seg.startSec, durationSec: seg.durationSec,
          inputName, frameName: "frame.png", outputName: "audiogram.mp4",
        }));
        if (code !== 0) throw new Error(`FFmpeg exited with code ${code}. The audio codec may not be supported by this build.`);
        const data = await ff.readFile("audiogram.mp4");
        const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "video/mp4" });
        setResultUrl(URL.createObjectURL(blob));
        await ff.deleteFile(inputName).catch(() => undefined);
        await ff.deleteFile("frame.png").catch(() => undefined);
        await ff.deleteFile("audiogram.mp4").catch(() => undefined);
      } finally {
        ff.off("progress", onProgress);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rendering failed.");
    } finally {
      setBusy(false);
      setNote("");
    }
  }

  function cancel() {
    try {
      ffInstance?.terminate();
    } catch { /* already gone */ }
    ffInstance = null;
    ffSingleton = null;
    setBusy(false);
    setNote("");
    setError("Render cancelled — the engine was stopped and will reload fresh next time.");
  }

  return (
    <div className="space-y-5">
      <Field label="Audio file (podcast clip, song demo, voice note…)">
        <input type="file" accept="audio/*" className={fileInputClass} onChange={(e) => void onPick(e.target.files?.[0] ?? null)} />
      </Field>
      {duration > 0 && (
        <div className="flex flex-wrap gap-4">
          <Field label="Clip starts at (seconds)">
            <input type="number" min={0} step={1} className={inputClass + " w-32"} value={start} onChange={(e) => setStart(Number(e.target.value))} />
          </Field>
          <Field label="Clip length (seconds)">
            <input type="number" min={1} step={1} className={inputClass + " w-32"} value={length} onChange={(e) => setLength(Number(e.target.value))} />
          </Field>
          <Field label="Shape">
            <select className={selectClass} value={aspectId} onChange={(e) => setAspectId(e.target.value)}>
              {ASPECT_PRESETS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </Field>
          <Field label="Waveform color">
            <div className="flex gap-2 pt-1">
              {ACCENTS.map((c) => (
                <button key={c} type="button" aria-label={`Accent ${c}`} onClick={() => setAccent(c)}
                  className={`h-7 w-7 rounded-full ${accent === c ? "ring-2 ring-white" : ""}`} style={{ background: c }} />
              ))}
            </div>
          </Field>
          <div className="min-w-56 flex-1">
            <Field label="Title on the video (blank = file name)">
              <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ep. 12 — The Part Everyone Quotes" />
            </Field>
          </div>
        </div>
      )}
      {duration > 0 && (
        <p className="text-sm text-zinc-400">
          Audio is {duration.toFixed(1)}s long. Your clip: {clampSegment(start, length, duration).startSec.toFixed(1)}s →{" "}
          {(clampSegment(start, length, duration).startSec + clampSegment(start, length, duration).durationSec).toFixed(1)}s.
        </p>
      )}
      <ErrorBox message={error} />
      {busy && (
        <div className="flex items-center gap-2">
          <div className="h-2 w-56 overflow-hidden rounded bg-pane3">
            <div className="h-full bg-teal-300 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="font-mono text-xs text-zinc-400">{note || `${progress}%`}</span>
        </div>
      )}
      <div className="flex gap-3">
        <ActionButton primary onClick={() => void render()}>{busy ? "Rendering…" : "Render audiogram MP4"}</ActionButton>
        {busy && <ActionButton onClick={cancel}>Cancel render</ActionButton>}
      </div>
      {resultUrl && (
        <div className="space-y-3">
          <video src={resultUrl} controls className="max-h-[480px] rounded-xl border border-line bg-black" />
          <div>
            <a href={resultUrl} download="audiogram.mp4" className="rounded-md bg-teal-300 px-4 py-2 font-display text-sm font-semibold text-zinc-950 transition hover:bg-teal-200">
              Download audiogram.mp4
            </a>
          </div>
        </div>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The audiogram recipe every podcast tool charges for: your audio, a waveform that dances to the loud
        parts, your title on top. It renders with real FFmpeg in your browser — the audio never uploads
        anywhere. Keep clips under a couple of minutes; browser FFmpeg is patient, not fast.
      </p>
    </div>
  );
}

// ======================================================================
// SUBTITLE STUDIO (SUB STATION) — Studio
// A real cue editor: table editing, global shift, find/replace,
// overlap warnings, and SRT <-> VTT export from the edited cues.
// ======================================================================

const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:03,500
Welcome back to the show.

2
00:00:03,800 --> 00:00:06,200
Today we fix the captions properly.

3
00:00:06,400 --> 00:00:09,000
Edit us, shift us, convert us.
`;

export function SubtitleStudio() {
  const [source, setSource] = useState(SAMPLE_SRT);
  const [sourceFormat, setSourceFormat] = useState<SubtitleFormat>("srt");
  const [cues, setCues] = useState<SubtitleCue[] | null>(null);
  const [outFormat, setOutFormat] = useState<SubtitleFormat>("vtt");
  const [shiftMs, setShiftMs] = useState(500);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const warnings = cues ? cueWarnings(cues) : [];
  const output = cues ? cuesToFormat(cues, outFormat) : "";

  function load(text: string) {
    const fmt = detectSubtitleFormat(text);
    const parsed = parseSubtitles(text, fmt);
    setSourceFormat(fmt);
    if (!parsed.length) {
      setError("No cues could be read from that. Check the timing lines look like 00:00:01,000 --> 00:00:03,500.");
      setCues(null);
      return;
    }
    setError(null);
    setCues(parsed);
    setOutFormat(fmt === "srt" ? "vtt" : "srt");
    setMessage(`Loaded ${parsed.length} cues (${fmt.toUpperCase()}).`);
  }

  function updateCue(i: number, patch: Partial<SubtitleCue>) {
    setCues((prev) => (prev ? prev.map((c, j) => (j === i ? { ...c, ...patch } : c)) : prev));
  }

  function commitTime(i: number, field: "startMs" | "endMs", raw: string) {
    const ms = parseCueTimeField(raw);
    if (ms === null) {
      setMessage(`"${raw}" isn't a readable time — use 00:00:01,500 style. Cue left unchanged.`);
      return;
    }
    updateCue(i, { [field]: ms } as Partial<SubtitleCue>);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Subtitle file (.srt or .vtt)">
          <input
            type="file" accept=".srt,.vtt,text/plain"
            className={fileInputClass}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void f.text().then((t) => { setSource(t); load(t); });
            }}
          />
        </Field>
        <ActionButton onClick={() => load(source)}>Load / reload from the text below</ActionButton>
      </div>
      <Field label="Source subtitles (paste, or edit then reload)">
        <textarea className={textareaClass} rows={8} value={source} onChange={(e) => setSource(e.target.value)} spellCheck={false} />
      </Field>

      <ErrorBox message={error} />
      {message && <p className="text-sm text-teal-300">{message}</p>}

      {cues && (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Shift all cues by (ms, negative = earlier)">
              <input type="number" step={100} className={inputClass + " w-36"} value={shiftMs} onChange={(e) => setShiftMs(Number(e.target.value))} />
            </Field>
            <ActionButton onClick={() => { setCues((c) => (c ? shiftCues(c, shiftMs) : c)); setMessage(`Shifted every cue by ${shiftMs} ms.`); }}>
              Shift all
            </ActionButton>
            <Field label="Find in cue text">
              <input className={inputClass + " w-44"} value={find} onChange={(e) => setFind(e.target.value)} />
            </Field>
            <Field label="Replace with">
              <input className={inputClass + " w-44"} value={replace} onChange={(e) => setReplace(e.target.value)} />
            </Field>
            <ActionButton onClick={() => {
              const r = findReplaceCues(cues, find, replace);
              setCues(r.cues);
              setMessage(r.changed ? `Replaced in ${r.changed} cue${r.changed === 1 ? "" : "s"}.` : "No cue contains that text.");
            }}>
              Replace all
            </ActionButton>
            <ActionButton onClick={() => setCues((c) => [...(c ?? []), { startMs: (c?.[c.length - 1]?.endMs ?? 0) + 500, endMs: (c?.[c.length - 1]?.endMs ?? 0) + 2500, text: "" }])}>
              + Add cue
            </ActionButton>
          </div>

          {warnings.length > 0 && (
            <div role="alert" className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
              {warnings.slice(0, 8).map((w, i) => <p key={i}>⚠ {w.message}</p>)}
              {warnings.length > 8 && <p>…and {warnings.length - 8} more.</p>}
            </div>
          )}

          <div className="max-h-[420px] overflow-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-pane2 font-display text-xs uppercase tracking-widest text-zinc-400">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Start</th>
                  <th className="px-3 py-2">End</th>
                  <th className="px-3 py-2">Text</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {cues.map((cue, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className="px-3 py-2 font-mono text-zinc-500">{i + 1}</td>
                    <td className="px-3 py-2">
                      <input
                        key={`s${cue.startMs}`}
                        defaultValue={formatSrtTimestamp(cue.startMs)}
                        onBlur={(e) => commitTime(i, "startMs", e.target.value)}
                        className={inputClass + " w-32 font-mono"}
                        aria-label={`Cue ${i + 1} start`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        key={`e${cue.endMs}`}
                        defaultValue={formatSrtTimestamp(cue.endMs)}
                        onBlur={(e) => commitTime(i, "endMs", e.target.value)}
                        className={inputClass + " w-32 font-mono"}
                        aria-label={`Cue ${i + 1} end`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <textarea
                        value={cue.text}
                        rows={Math.max(1, cue.text.split("\n").length)}
                        onChange={(e) => updateCue(i, { text: e.target.value })}
                        className={textareaClass}
                        aria-label={`Cue ${i + 1} text`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <button type="button" aria-label={`Delete cue ${i + 1}`}
                        onClick={() => setCues((c) => (c ? c.filter((_, j) => j !== i) : c))}
                        className="rounded-md border border-line bg-pane2 px-2 py-1 text-xs text-zinc-300 transition hover:bg-pane3">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <Field label="Export as">
              <select className={selectClass} value={outFormat} onChange={(e) => setOutFormat(e.target.value as SubtitleFormat)}>
                <option value="srt">SRT (SubRip — YouTube, most editors)</option>
                <option value="vtt">WebVTT (for the web&apos;s track element)</option>
              </select>
            </Field>
            <CopyButton text={output} label="Copy result" />
            <DownloadButton text={output} filename={outFormat === "vtt" ? "subtitles.vtt" : "subtitles.srt"} label="Download result" />
            <span className="pb-2 text-sm text-zinc-500">Source was {sourceFormat.toUpperCase()} · {cues.length} cues</span>
          </div>
          <OutputBox value={output} rows={10} placeholder="Your edited subtitles appear here" />
        </>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The converter&apos;s big sibling: a real editor for the file, not just a format swap. Everything is
        parsed and rebuilt in your browser — your captions never upload. One honest loss, same as the
        converter: VTT cue settings (position, alignment) have no home in SRT, so they don&apos;t survive
        the trip; text and timing always do.
      </p>
    </div>
  );
}
