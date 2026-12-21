import { describe, it, expect } from "vitest";
import { toneWav, sweepWav, TONE_SAMPLE_RATE } from "@/lib/tools/tones";

// Minimal WAV reader for the canonical 44-byte-header files tones.ts writes.
function parseWav(wav: Uint8Array) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const str = (off: number, n: number) => String.fromCharCode(...wav.subarray(off, off + n));
  const frames = (wav.length - 44) / 4; // stereo × 16-bit
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    left[i] = view.getInt16(44 + i * 4, true) / 32768;
    right[i] = view.getInt16(46 + i * 4, true) / 32768;
  }
  return {
    riff: str(0, 4),
    wave: str(8, 4),
    audioFormat: view.getUint16(20, true),
    channels: view.getUint16(22, true),
    sampleRate: view.getUint32(24, true),
    bitsPerSample: view.getUint16(34, true),
    frames,
    left,
    right,
  };
}

const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(1, a.length));
const energy = (a: Float32Array) => a.reduce((s, v) => s + v * v, 0);
// Stereo centroid of a slice: -1 = all left, 0 = balanced, 1 = all right.
function centroid(left: Float32Array, right: Float32Array) {
  const el = energy(left);
  const er = energy(right);
  return el + er === 0 ? 0 : (er - el) / (er + el);
}

describe("tones", () => {
  it("writes a valid stereo 16-bit PCM WAV header", () => {
    const w = parseWav(toneWav(440, 0));
    expect(w.riff).toBe("RIFF");
    expect(w.wave).toBe("WAVE");
    expect(w.audioFormat).toBe(1);
    expect(w.channels).toBe(2);
    expect(w.bitsPerSample).toBe(16);
    expect(w.sampleRate).toBe(TONE_SAMPLE_RATE);
    expect(w.frames).toBe(Math.round(0.8 * TONE_SAMPLE_RATE));
  });

  it("left-only tone has ~zero right-channel energy, and vice versa", () => {
    const l = parseWav(toneWav(440, -1));
    expect(rms(l.left)).toBeGreaterThan(0.1);
    expect(rms(l.right)).toBeLessThan(1e-9);
    const r = parseWav(toneWav(440, 1));
    expect(rms(r.right)).toBeGreaterThan(0.1);
    expect(rms(r.left)).toBeLessThan(1e-9);
  });

  it("center tone is balanced across channels", () => {
    const c = parseWav(toneWav(440, 0));
    expect(rms(c.left)).toBeGreaterThan(0.1);
    expect(Math.abs(rms(c.left) - rms(c.right)) / rms(c.left)).toBeLessThan(0.01);
  });

  it("every frequency button produces audible, non-clipping samples", () => {
    for (const f of [220, 440, 880, 1760]) {
      const w = parseWav(toneWav(f, 0));
      expect(rms(w.left)).toBeGreaterThan(0.1);
      const peak = Math.max(...w.left.map(Math.abs));
      expect(peak).toBeLessThanOrEqual(1);
    }
  });

  it("sweep energy centroid moves left → right", () => {
    const w = parseWav(sweepWav());
    const third = Math.floor(w.frames / 3);
    const c1 = centroid(w.left.subarray(0, third), w.right.subarray(0, third));
    const c2 = centroid(w.left.subarray(third, third * 2), w.right.subarray(third, third * 2));
    const c3 = centroid(w.left.subarray(third * 2), w.right.subarray(third * 2));
    expect(c1).toBeLessThan(-0.4);
    expect(c3).toBeGreaterThan(0.4);
    expect(c1).toBeLessThan(c2);
    expect(c2).toBeLessThan(c3);
  });
});
