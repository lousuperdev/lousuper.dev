// Speaker-test tones, synthesized as real stereo WAV files.
//
// They are played through an <audio> element (the media channel) instead of
// the Web Audio API on purpose: iOS routes Web Audio through the channel the
// hardware Silent switch mutes, while <audio> playback is not muted by it —
// the same reason video sites still make sound on a silenced iPhone.

export const TONE_SAMPLE_RATE = 44100;

const PEAK = 0.4; // fixed, safe volume by design
const FADE_SEC = 0.008; // short edge fade so tones don't click

function clamp16(v: number): number {
  const s = Math.max(-1, Math.min(1, v));
  return Math.round(s * 32767);
}

function encodeWavStereo(left: Float32Array, right: Float32Array, sampleRate: number): Uint8Array {
  const frames = left.length;
  const dataBytes = frames * 2 * 2; // stereo × 16-bit
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 2, true); // stereo
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true); // byte rate
  view.setUint16(32, 4, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);
  let off = 44;
  for (let i = 0; i < frames; i++) {
    view.setInt16(off, clamp16(left[i]), true);
    view.setInt16(off + 2, clamp16(right[i]), true);
    off += 4;
  }
  return new Uint8Array(buffer);
}

function envelope(i: number, frames: number, sampleRate: number): number {
  const fade = Math.max(1, Math.floor(FADE_SEC * sampleRate));
  if (i < fade) return i / fade;
  if (i > frames - fade) return Math.max(0, (frames - i) / fade);
  return 1;
}

// Constant-power stereo pan: pan -1 is left only, 0 is center, 1 is right only.
function panGains(pan: number): { l: number; r: number } {
  const a = ((pan + 1) * Math.PI) / 4;
  return { l: Math.cos(a), r: Math.sin(a) };
}

/** A single sine tone at `freq`, panned (-1 left … 0 center … 1 right), as WAV bytes. */
export function toneWav(freq: number, pan: number, durationSec = 0.8, sampleRate = TONE_SAMPLE_RATE): Uint8Array {
  const frames = Math.round(durationSec * sampleRate);
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const { l, r } = panGains(pan);
  for (let i = 0; i < frames; i++) {
    const s = Math.sin((2 * Math.PI * freq * i) / sampleRate) * PEAK * envelope(i, frames, sampleRate);
    left[i] = s * l;
    right[i] = s * r;
  }
  return encodeWavStereo(left, right, sampleRate);
}

/** A tone that glides 220 Hz → 880 Hz while its pan sweeps left → right, as WAV bytes. */
export function sweepWav(durationSec = 1.6, fromFreq = 220, toFreq = 880, sampleRate = TONE_SAMPLE_RATE): Uint8Array {
  const frames = Math.round(durationSec * sampleRate);
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  let phase = 0;
  for (let i = 0; i < frames; i++) {
    const t = frames > 1 ? i / (frames - 1) : 0;
    const freq = fromFreq * Math.pow(toFreq / fromFreq, t);
    phase += (2 * Math.PI * freq) / sampleRate;
    const { l, r } = panGains(-1 + 2 * t);
    const s = Math.sin(phase) * PEAK * envelope(i, frames, sampleRate);
    left[i] = s * l;
    right[i] = s * r;
  }
  return encodeWavStereo(left, right, sampleRate);
}
