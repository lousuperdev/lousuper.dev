"use client";

import { useMemo, useRef, useState } from "react";
import { deflateSync, gunzipSync, gzipSync, inflateSync } from "fflate";
import type { BrotliModule } from "brotli-wasm";
import type { ZstdModule } from "zstd-codec";
import {
  buildSamples,
  bytesEqual,
  compressionRatio,
  formatBytes,
  formatMs,
  houseScore,
  percentSaved,
  rankResults,
  type BenchResult,
} from "@/lib/tools/compression";
import { ActionButton, ErrorBox, Field, StatGrid, inputClass, labelClass } from "@/components/ui";

// Codec runners live here (not in the pure lib) because they need browser
// WASM modules. Timings are measured with performance.now() around each
// sync call; the UI yields between codecs so progress stays visible.

type CodecId = "gzip" | "deflate" | "brotli" | "zstd";

const MAX_BYTES = 5 * 1024 * 1024; // keep the arena responsive

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// brotli-wasm's default export is a promise for the initialised module.
let brotliReady: Promise<BrotliModule> | null = null;
function loadBrotli(): Promise<BrotliModule> {
  brotliReady ??= import("brotli-wasm").then((m) => m.default);
  return brotliReady;
}

// zstd-codec is callback-style: ZstdCodec.run fires once the runtime is ready.
let zstdReady: Promise<ZstdModule> | null = null;
function loadZstd(): Promise<ZstdModule> {
  zstdReady ??= (async () => {
    const { ZstdCodec } = await import("zstd-codec");
    return new Promise<ZstdModule>((resolve) => {
      ZstdCodec.run((zstd) => resolve(zstd));
    });
  })();
  return zstdReady;
}

const CODEC_META: { id: CodecId; name: string; blurb: string; levels: number[]; defaultLevel: number }[] = [
  { id: "gzip", name: "gzip (fflate)", blurb: "The 1992 workhorse — DEFLATE in a gzip wrapper.", levels: [1, 3, 6, 9], defaultLevel: 6 },
  { id: "deflate", name: "deflate (fflate)", blurb: "Raw DEFLATE, no wrapper — what lives inside gzip and zip.", levels: [1, 3, 6, 9], defaultLevel: 6 },
  { id: "brotli", name: "brotli (WASM)", blurb: "Google's web-era codec — the one serving most HTTPS pages.", levels: [1, 3, 5, 8, 11], defaultLevel: 5 },
  { id: "zstd", name: "zstd (WASM)", blurb: "Meta's speed merchant — near-brotli ratios at a gallop.", levels: [1, 3, 7, 12, 19], defaultLevel: 3 },
];

const selectClass =
  "min-h-11 rounded-lg border border-line bg-field px-3 py-2 text-base text-zinc-100 outline-none focus:border-cyan-400";

type SourceMode = "sample" | "paste" | "file";

export function CompressionLab() {
  const samples = useMemo(() => buildSamples(), []);
  const encoder = useMemo(() => new TextEncoder(), []);

  const [mode, setMode] = useState<SourceMode>("sample");
  const [sampleId, setSampleId] = useState(samples[1].id);
  const [pasteText, setPasteText] = useState("");
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [enabled, setEnabled] = useState<Record<CodecId, boolean>>({ gzip: true, deflate: true, brotli: true, zstd: true });
  const [levels, setLevels] = useState<Record<CodecId, number>>({ gzip: 6, deflate: 6, brotli: 5, zstd: 3 });

  const [running, setRunning] = useState(false);
  const [currentCodec, setCurrentCodec] = useState("");
  const [results, setResults] = useState<BenchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const data = useMemo<Uint8Array | null>(() => {
    if (mode === "file") return fileBytes;
    if (mode === "paste") return pasteText ? encoder.encode(pasteText) : null;
    const sample = samples.find((s) => s.id === sampleId) ?? samples[0];
    return encoder.encode(sample.text);
  }, [mode, fileBytes, pasteText, sampleId, samples, encoder]);

  const ranked = useMemo(() => (results ? rankResults(results) : []), [results]);
  const winner = ranked.find((r) => r.roundTripOk);

  async function acceptFile(file: File) {
    if (file.size > MAX_BYTES) {
      setError(`That file is ${formatBytes(file.size)} — the arena caps inputs at ${formatBytes(MAX_BYTES)} so timings stay honest and the tab stays alive.`);
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    setFileBytes(bytes);
    setFileName(file.name);
    setMode("file");
    setError(null);
    setResults(null);
  }

  async function runBenchmarks() {
    if (!data || data.length === 0) {
      setError("There is nothing to compress yet — pick a sample, paste some text, or drop a file.");
      return;
    }
    if (data.length > MAX_BYTES) {
      setError(`Input is ${formatBytes(data.length)} — the arena caps inputs at ${formatBytes(MAX_BYTES)}.`);
      return;
    }
    const chosen = CODEC_META.filter((c) => enabled[c.id]);
    if (chosen.length === 0) {
      setError("Pick at least one codec to enter the arena.");
      return;
    }
    setRunning(true);
    setError(null);
    setResults(null);
    const collected: BenchResult[] = [];
    const failures: string[] = [];
    for (const meta of chosen) {
      setCurrentCodec(meta.name);
      await yieldToUi(); // let the "now running" label paint before the sync work
      try {
        const level = levels[meta.id];
        const split = await timeCodec(meta.id, data, level);
        const ratio = compressionRatio(data.length, split.compressed.length);
        collected.push({
          codec: meta.name,
          level,
          originalBytes: data.length,
          compressedBytes: split.compressed.length,
          ratio,
          compressMs: split.compressMs,
          decompressMs: split.decompressMs,
          score: houseScore(ratio, split.compressMs + split.decompressMs, data.length),
          roundTripOk: split.restored !== null && bytesEqual(split.restored, data),
        });
      } catch (err) {
        failures.push(`${meta.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
      setResults([...collected]);
      await yieldToUi();
    }
    if (failures.length > 0) {
      setError(`Some codecs could not run — ${failures.join(" · ")}`);
    }
    setCurrentCodec("");
    setRunning(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Input source">
        {(
          [
            { id: "sample", label: "Built-in sample" },
            { id: "paste", label: "Paste text" },
            { id: "file", label: "Drop a file" },
          ] as { id: SourceMode; label: string }[]
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`min-h-11 flex-1 rounded-md px-3 py-2.5 font-display text-sm font-semibold ${mode === m.id ? "bg-pane3 text-white" : "text-zinc-400"}`}
            aria-pressed={mode === m.id}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === "sample" && (
        <Field label="Sample">
          <select value={sampleId} onChange={(e) => { setSampleId(e.target.value); setResults(null); }} className={selectClass} aria-label="Built-in sample">
            {samples.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </Field>
      )}

      {mode === "paste" && (
        <Field label="Your text">
          <textarea
            value={pasteText}
            onChange={(e) => { setPasteText(e.target.value); setResults(null); }}
            rows={6}
            spellCheck={false}
            placeholder="Paste logs, JSON, prose — anything with a pattern in it…"
            className={inputClass + " p-3 font-mono"}
            aria-label="Text to compress"
          />
        </Field>
      )}

      {mode === "file" && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Drop a file to compress, or activate to browse"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void acceptFile(f);
          }}
          className={`cursor-pointer rounded-xl border border-dashed px-4 py-8 text-center transition ${dragOver ? "border-cyan-400 bg-cyan-400/5" : "border-line bg-pane"}`}
        >
          <p className="font-display text-sm font-semibold text-zinc-200">
            {fileBytes ? `${fileName} — ${formatBytes(fileBytes.length)}` : "Drop a file here, or click to browse"}
          </p>
          <p className="mt-1 text-sm text-zinc-400">Read as raw bytes, compressed in this tab, never uploaded. Max {formatBytes(MAX_BYTES)}.</p>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void acceptFile(f);
              e.target.value = "";
            }}
          />
        </div>
      )}

      {data && data.length > 0 && (
        <StatGrid
          stats={[
            { label: "Input size", value: formatBytes(data.length) },
            { label: "Input bytes", value: data.length.toLocaleString() },
            { label: "Codecs entered", value: String(CODEC_META.filter((c) => enabled[c.id]).length) },
          ]}
        />
      )}

      <fieldset className="space-y-3">
        <legend className={labelClass}>The contenders</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {CODEC_META.map((meta) => (
            <div key={meta.id} className={`rounded-lg border p-3 ${enabled[meta.id] ? "border-line bg-pane" : "border-line bg-pane opacity-50"}`}>
              <div className="flex items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 font-display text-sm font-semibold text-zinc-100">
                  <input
                    type="checkbox"
                    checked={enabled[meta.id]}
                    onChange={(e) => setEnabled((s) => ({ ...s, [meta.id]: e.target.checked }))}
                    className="h-5 w-5 accent-cyan-400"
                  />
                  {meta.name}
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-400">
                  Level
                  <select
                    value={levels[meta.id]}
                    disabled={!enabled[meta.id]}
                    onChange={(e) => setLevels((s) => ({ ...s, [meta.id]: Number(e.target.value) }))}
                    className={selectClass}
                    aria-label={`${meta.name} level`}
                  >
                    {meta.levels.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="mt-1.5 text-sm text-zinc-400">{meta.blurb}</p>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <ActionButton primary onClick={() => void runBenchmarks()}>
          {running ? "Running…" : "Run the arena"}
        </ActionButton>
        {running && currentCodec && <p className="text-sm text-zinc-400" role="status">Now compressing with {currentCodec}…</p>}
      </div>

      <ErrorBox message={error} />

      {/* The story sits below the controls (tool-first rule): the arena is
          usable the moment the pane opens; the SQUEEZE PLAY framing reads
          after the first run, where it belongs. */}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        This is <strong className="text-zinc-200">Act 1 of SQUEEZE PLAY</strong>: the arena where the great
        compression codecs compete head-to-head on your machine, with your data. In Act 2 (later), lousuper.dev
        enters its own horse — a home-grown compressor that has to beat these champions in this same arena, in
        public, or go home. Everything runs locally in your browser; your bytes never leave the tab. (The
        browser&apos;s built-in CompressionStream covers gzip/deflate too — the arena uses fflate and WASM
        builds so every timing is measured the same way.)
      </p>

      {ranked.length > 0 && (
        <div className="space-y-3">
          {winner && (
            <p className="font-display text-lg font-bold text-white">
              Winner: <span className="text-cyan-300">{winner.codec}</span>
              <span className="ml-2 rounded-full bg-cyan-400/15 px-3 py-1 align-middle font-display text-xs font-bold text-cyan-300">
                HOUSE SCORE {winner.score.toLocaleString()}
              </span>
            </p>
          )}
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="bg-pane font-display text-[11px] uppercase tracking-widest text-zinc-500">
                  <th className="px-3 py-2 font-medium">Codec</th>
                  <th className="px-3 py-2 font-medium">Level</th>
                  <th className="px-3 py-2 font-medium">Compressed</th>
                  <th className="px-3 py-2 font-medium">Saved</th>
                  <th className="px-3 py-2 font-medium">Ratio</th>
                  <th className="px-3 py-2 font-medium">Compress</th>
                  <th className="px-3 py-2 font-medium">Decompress</th>
                  <th className="px-3 py-2 font-medium">House score</th>
                  <th className="px-3 py-2 font-medium">Round-trip</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((r) => {
                  const isWinner = winner !== undefined && r === winner;
                  return (
                    <tr key={r.codec} className={`border-t border-line ${isWinner ? "bg-cyan-400/10" : ""}`}>
                      <td className="px-3 py-2 font-display font-semibold text-zinc-100">
                        {r.codec}
                        {isWinner && <span className="ml-2 rounded bg-cyan-400 px-1.5 py-0.5 font-display text-[10px] font-bold text-void">WINNER</span>}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-300">{r.level ?? "—"}</td>
                      <td className="px-3 py-2 font-mono text-zinc-300">{formatBytes(r.compressedBytes)}</td>
                      <td className="px-3 py-2 font-mono text-zinc-300">{percentSaved(r.originalBytes, r.compressedBytes).toFixed(1)}%</td>
                      <td className="px-3 py-2 font-mono text-zinc-300">{r.ratio.toFixed(2)}×</td>
                      <td className="px-3 py-2 font-mono text-zinc-300">{formatMs(r.compressMs)}</td>
                      <td className="px-3 py-2 font-mono text-zinc-300">{formatMs(r.decompressMs)}</td>
                      <td className="px-3 py-2 font-mono font-bold text-zinc-100">{r.score.toLocaleString()}</td>
                      <td className={`px-3 py-2 font-display text-xs font-bold ${r.roundTripOk ? "text-emerald-300" : "text-red-300"}`}>
                        {r.roundTripOk ? "✓ VERIFIED" : "✗ FAILED"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The <strong className="text-zinc-200">house score</strong> is our totally unofficial house metric — ratio
        with a need for speed. It pays out linearly for every extra × of squeeze, taxes time logarithmically
        (the jump from 1 ms to 10 ms costs about what 100 ms to 1 s costs, because that is how waiting actually
        feels), and adds a small bonus for doing it on a big file, where framing overhead can&apos;t fake a win.
        Every result is verified by decompressing and comparing byte-for-byte with the original — a codec that
        can&apos;t give your bytes back is ranked dead last, whatever its score says. Timings are single runs on
        your machine, so treat close finishes as photo-finishes, not gospel.
      </p>
    </div>
  );
}

// The codec runner: compress and decompress are timed in separate
// performance.now() windows so the table can report each half honestly.
async function timeCodec(
  id: CodecId,
  data: Uint8Array,
  level: number,
): Promise<{ compressed: Uint8Array; restored: Uint8Array | null; compressMs: number; decompressMs: number }> {
  switch (id) {
    case "gzip": {
      const lv = level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      let t = performance.now();
      const compressed = gzipSync(data, { level: lv });
      const compressMs = performance.now() - t;
      t = performance.now();
      const restored = gunzipSync(compressed);
      const decompressMs = performance.now() - t;
      return { compressed, restored, compressMs, decompressMs };
    }
    case "deflate": {
      const lv = level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      let t = performance.now();
      const compressed = deflateSync(data, { level: lv });
      const compressMs = performance.now() - t;
      t = performance.now();
      const restored = inflateSync(compressed);
      const decompressMs = performance.now() - t;
      return { compressed, restored, compressMs, decompressMs };
    }
    case "brotli": {
      const brotli = await loadBrotli();
      let t = performance.now();
      const compressed = brotli.compress(data, { quality: level });
      const compressMs = performance.now() - t;
      t = performance.now();
      const restored = brotli.decompress(compressed);
      const decompressMs = performance.now() - t;
      return { compressed, restored, compressMs, decompressMs };
    }
    case "zstd": {
      const zstd = await loadZstd();
      const simple = new zstd.Simple();
      let t = performance.now();
      const compressed = simple.compress(data, level);
      const compressMs = performance.now() - t;
      if (!compressed) throw new Error("zstd compression failed");
      t = performance.now();
      const restored = simple.decompress(compressed);
      const decompressMs = performance.now() - t;
      return { compressed, restored, compressMs, decompressMs };
    }
  }
}
