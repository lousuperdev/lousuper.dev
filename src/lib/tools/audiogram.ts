// Audiogram Maker helpers — pure math for waveform peaks and the FFmpeg
// argument list. The component decodes audio with WebAudio, draws the
// frame on a canvas, and hands both to the house FFmpeg engine.

export interface AspectPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const ASPECT_PRESETS: AspectPreset[] = [
  { id: "16:9", label: "16:9 — YouTube / landscape", width: 1280, height: 720 },
  { id: "1:1", label: "1:1 — Square feed", width: 1080, height: 1080 },
  { id: "9:16", label: "9:16 — Shorts / Reels / TikTok", width: 720, height: 1280 },
];

/** Peak amplitude (0..1) per bar over [startSample, endSample). */
export function computePeaks(
  channel: Float32Array,
  startSample: number,
  endSample: number,
  barCount: number
): number[] {
  const peaks: number[] = [];
  const start = Math.max(0, Math.min(channel.length, Math.floor(startSample)));
  const end = Math.max(start, Math.min(channel.length, Math.floor(endSample)));
  const span = Math.max(1, end - start);
  for (let i = 0; i < barCount; i++) {
    const a = start + Math.floor((i / barCount) * span);
    const b = start + Math.floor(((i + 1) / barCount) * span);
    let peak = 0;
    for (let j = a; j < Math.max(b, a + 1) && j < end; j++) {
      const v = Math.abs(channel[j]);
      if (v > peak) peak = v;
    }
    peaks.push(Math.min(1, peak));
  }
  return peaks;
}

/** Merge two channels to mono peaks by taking the louder channel per sample
    window — pass the max of both channels' data via this helper instead. */
export function mergePeaks(a: number[], b: number[]): number[] {
  return a.map((v, i) => Math.max(v, b[i] ?? 0));
}

export interface AudiogramArgsInput {
  startSec: number;
  durationSec: number;
  inputName: string;
  frameName: string;
  outputName: string;
}

/** FFmpeg args: the audio segment + a looped still frame -> MP4.
    Input-side -ss/-t apply to the audio (first input) only. */
export function audiogramArgs({ startSec, durationSec, inputName, frameName, outputName }: AudiogramArgsInput): string[] {
  return [
    "-ss", startSec.toFixed(3),
    "-t", durationSec.toFixed(3),
    "-i", inputName,
    "-loop", "1",
    "-i", frameName,
    "-map", "0:a:0",
    "-map", "1:v:0",
    "-c:a", "aac",
    "-b:a", "160k",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-r", "15",
    "-shortest",
    outputName,
  ];
}

/** Clamp a requested segment to the audio's real duration. */
export function clampSegment(
  startSec: number,
  durationSec: number,
  totalSec: number
): { startSec: number; durationSec: number } {
  const start = Math.max(0, Math.min(startSec, Math.max(0, totalSec - 0.1)));
  const duration = Math.max(0.1, Math.min(durationSec, totalSec - start));
  return { startSec: start, durationSec: duration };
}
