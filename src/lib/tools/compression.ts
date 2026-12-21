// SQUEEZE PLAY Act 1 — Compression Lab: pure benchmark math and sample data.
//
// Everything in this file is deterministic and unit-testable: no clocks, no
// randomness, no browser APIs. The codec runners (fflate, brotli-wasm,
// zstd-codec) live in src/components/tools/group-compression.tsx, which times
// them and feeds the measurements into the pure functions below.

// ---------------------------------------------------------------- samples

export interface SampleText {
  id: string;
  label: string;
  text: string;
}

const SMALL_SAMPLE = [
  "2026-12-20T20:07:11Z INFO  lousuper.dev deploy started — build 457a53d, region ord",
  "The quick brown fox jumps over the lazy dog, and the dog, unbothered, rolls",
  "over and goes back to sleep. Pack my box with five dozen liquor jugs. How",
  "vexingly quick daft zebras jump! Sphinx of black quartz, judge my vow.",
  "2026-12-20T20:07:12Z INFO  cache warm: 1,204 entries, hit ratio 0.93",
  "Compression is the art of saying the same thing in fewer bytes. A log file",
  "says the same thing ten thousand times; a novel tries never to repeat",
  "itself; a JSON export does both at once, which is why it is the perfect",
  "sparring partner for a codec that thinks it is fast.",
  "2026-12-20T20:07:13Z WARN  queue depth 42 — consumer lagging by 3.2s",
  "2026-12-20T20:07:13Z INFO  request id=8f31c2 status=200 bytes=18,442 ms=96",
  "2026-12-20T20:07:14Z INFO  request id=8f31c3 status=200 bytes=18,442 ms=91",
  "2026-12-20T20:07:14Z INFO  request id=8f31c4 status=304 bytes=0 ms=4",
  "Waltz, bad nymph, for quick jigs vex. Jack amazed a few girls by dropping",
  "the antique snake vase. The five boxing wizards jump quickly.",
  "2026-12-20T20:07:15Z INFO  checkpoint written: 88,120 rows in 412 ms",
  "2026-12-20T20:07:15Z INFO  deploy finished — all health checks green",
].join("\n");

const LOG_SERVICES = ["api", "web", "worker", "cache", "billing", "search", "auth", "media"];
const LOG_ROUTES = ["/api/tools", "/api/search", "/tools/compression-lab", "/api/health", "/assets/app.js", "/api/catalog", "/tools/json-formatter", "/api/feed"];
const LOG_LEVELS = ["INFO", "INFO", "INFO", "INFO", "DEBUG", "WARN"];

/** Tiny deterministic PRNG (LCG) so samples are byte-identical on every run. */
function lcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/**
 * Build a deterministic, structured log-like text of (exactly) `targetBytes`
 * ASCII bytes. Lines repeat with small variations — service, route, status,
 * byte counts, timings — the way real logs do, which is exactly the kind of
 * redundancy compression codecs feast on.
 */
export function buildSample(targetBytes: number): string {
  const rand = lcg(0x5eed);
  const lines: string[] = [];
  let size = 0;
  let i = 0;
  while (size < targetBytes) {
    const service = LOG_SERVICES[Math.floor(rand() * LOG_SERVICES.length)];
    const route = LOG_ROUTES[Math.floor(rand() * LOG_ROUTES.length)];
    const level = LOG_LEVELS[Math.floor(rand() * LOG_LEVELS.length)];
    const status = rand() < 0.82 ? 200 : rand() < 0.6 ? 304 : rand() < 0.7 ? 404 : 500;
    const bytes = Math.floor(rand() * 24000);
    const ms = Math.floor(rand() * 900) + 1;
    const second = String(Math.floor(i / 60) % 60).padStart(2, "0");
    const minute = String(Math.floor(i / 3600) % 60).padStart(2, "0");
    const line = `2026-12-20T20:${minute}:${second}Z ${level.padEnd(5)} svc=${service} route=${route} status=${status} bytes=${bytes} ms=${ms} req=${(i * 7919).toString(16).padStart(6, "0")}`;
    lines.push(line);
    size += line.length + 1; // + "\n"
    i++;
  }
  return lines.join("\n").slice(0, targetBytes);
}

/** The three built-in sparring partners, ~1 KB / ~30 KB / ~200 KB. */
export function buildSamples(): SampleText[] {
  return [
    { id: "small", label: "Small — mixed log & prose (~1 KB)", text: SMALL_SAMPLE },
    { id: "medium", label: "Medium — server log (~30 KB)", text: buildSample(30 * 1024) },
    { id: "large", label: "Large — server log, long haul (~200 KB)", text: buildSample(200 * 1024) },
  ];
}

// ---------------------------------------------------------------- scoring

export interface BenchResult {
  /** Display name of the codec, e.g. "gzip (fflate)". */
  codec: string;
  /** Compression level/quality used, when the codec has one. */
  level?: number;
  originalBytes: number;
  compressedBytes: number;
  /** originalBytes / compressedBytes — 3.0 means the output is 3× smaller. */
  ratio: number;
  compressMs: number;
  decompressMs: number;
  /** House score — see houseScore(). Higher is better. */
  score: number;
  /** True only when decompress(compress(x)) came back byte-identical to x. */
  roundTripOk: boolean;
}

/** How many times smaller the compressed output is. < 1 means it grew. */
export function compressionRatio(originalBytes: number, compressedBytes: number): number {
  if (compressedBytes <= 0) return 0;
  return originalBytes / compressedBytes;
}

/** Percentage of bytes saved; negative when the "compressed" output grew. */
export function percentSaved(originalBytes: number, compressedBytes: number): number {
  if (originalBytes <= 0) return 0;
  return ((originalBytes - compressedBytes) / originalBytes) * 100;
}

/**
 * The house score — lousuper.dev's totally unofficial house metric:
 * ratio with a need for speed.
 *
 *   score = round( ratio × 1000 / (1 + log10(1 + millis)) × sizeFactor )
 *   sizeFactor = 1 + 0.1 × log10(sizeBytes / 1024)
 *
 * Why this shape:
 * - Ratio is the headline: squeezing 3× beats squeezing 2×, linearly.
 * - Time is penalised logarithmically (millis = total round-trip ms), so
 *   going from 1 ms to 10 ms costs about as much as 100 ms to 1 s — the
 *   differences you can actually feel — while a codec is never zeroed out
 *   just for being slow.
 * - sizeFactor adds +10% per 10× of input size (1 KB → ×1.0, 200 KB → ×1.23):
 *   ratios on tiny inputs are mostly framing overhead, so a win on a big
 *   file is worth a little more than the same win on a postcard.
 *
 * It is a house metric, not a standard: it exists to crown a winner in the
 * arena, and it is documented here so anyone can argue with it precisely.
 */
export function houseScore(ratio: number, millis: number, sizeBytes: number): number {
  if (ratio <= 0 || sizeBytes <= 0) return 0;
  const timePenalty = 1 + Math.log10(1 + Math.max(0, millis));
  const sizeFactor = 1 + 0.1 * Math.log10(Math.max(1, sizeBytes) / 1024);
  return Math.round(((ratio * 1000) / timePenalty) * sizeFactor);
}

/**
 * Rank results best-first by house score. A result whose round-trip failed
 * verification is ranked below every verified result regardless of score —
 * a codec that cannot give your bytes back has not compressed anything.
 * Ties break on ratio, then on compress time.
 */
export function rankResults(results: BenchResult[]): BenchResult[] {
  const key = (r: BenchResult) => (r.roundTripOk ? r.score : -1);
  return [...results].sort(
    (a, b) => key(b) - key(a) || b.ratio - a.ratio || a.compressMs - b.compressMs,
  );
}

/** Byte-exact comparison, used for round-trip verification. */
export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ---------------------------------------------------------------- formatting

/** Human-readable byte size: 512 B, 30.0 KB, 1.23 MB (1024-based). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** Human-readable duration for benchmark timings. */
export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 0.1) return "<0.1 ms";
  if (ms < 100) return `${ms.toFixed(1)} ms`;
  if (ms < 10000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}
