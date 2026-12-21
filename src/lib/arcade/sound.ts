// Arcade sound effects: tiny synthesized WAVs, zero audio assets.
// Each effect is a few sine bursts rendered to PCM in code, cached as a blob
// URL, and played through an <audio> element — the media channel — on
// purpose: iOS routes Web Audio through the channel the hardware Silent
// switch mutes, while media playback still sounds (the house lesson from
// the Speaker Test fix). Nothing here is a recording of anything.

export type SfxKind = "click" | "move" | "flip" | "deal" | "pop" | "win" | "lose" | "match";

const SAMPLE_RATE = 22050;
const PEAK = 0.32;

interface Note {
  freq: number;
  at: number; // seconds from effect start
  dur: number;
}

const RECIPES: Record<SfxKind, Note[]> = {
  click: [{ freq: 660, at: 0, dur: 0.05 }],
  move: [{ freq: 440, at: 0, dur: 0.06 }],
  flip: [
    { freq: 520, at: 0, dur: 0.04 },
    { freq: 780, at: 0.045, dur: 0.05 },
  ],
  deal: [
    { freq: 340, at: 0, dur: 0.04 },
    { freq: 460, at: 0.05, dur: 0.04 },
  ],
  pop: [{ freq: 920, at: 0, dur: 0.07 }],
  match: [
    { freq: 587, at: 0, dur: 0.07 },
    { freq: 880, at: 0.07, dur: 0.09 },
  ],
  win: [
    { freq: 523, at: 0, dur: 0.1 },
    { freq: 659, at: 0.1, dur: 0.1 },
    { freq: 784, at: 0.2, dur: 0.1 },
    { freq: 1047, at: 0.3, dur: 0.22 },
  ],
  lose: [
    { freq: 392, at: 0, dur: 0.12 },
    { freq: 330, at: 0.12, dur: 0.12 },
    { freq: 262, at: 0.24, dur: 0.24 },
  ],
};

export function renderWav(notes: Note[]): Uint8Array {
  const totalSec = notes.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
  const frames = Math.max(1, Math.ceil(totalSec * SAMPLE_RATE));
  const pcm = new Float32Array(frames);
  for (const note of notes) {
    const start = Math.floor(note.at * SAMPLE_RATE);
    const count = Math.floor(note.dur * SAMPLE_RATE);
    for (let i = 0; i < count && start + i < frames; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, i / (0.008 * SAMPLE_RATE), (count - i) / (0.02 * SAMPLE_RATE));
      pcm[start + i] += Math.sin(2 * Math.PI * note.freq * t) * PEAK * Math.max(0, env);
    }
  }
  const dataBytes = frames * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < frames; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }
  return new Uint8Array(buffer);
}

const urlCache = new Map<SfxKind, string>();
let muted = false;
let sharedAudio: HTMLAudioElement | null = null;

export function setSfxMuted(value: boolean): void {
  muted = value;
}

export function isSfxMuted(): boolean {
  return muted;
}

/** Play one effect. Safe to call anywhere client-side; a no-op when muted
    or when audio is unavailable. */
export function sfx(kind: SfxKind): void {
  if (muted || typeof window === "undefined") return;
  try {
    let url = urlCache.get(kind);
    if (!url) {
      const blob = new Blob([renderWav(RECIPES[kind]) as BlobPart], { type: "audio/wav" });
      url = URL.createObjectURL(blob);
      urlCache.set(kind, url);
    }
    if (!sharedAudio) sharedAudio = new Audio();
    sharedAudio.src = url;
    sharedAudio.currentTime = 0;
    void sharedAudio.play().catch(() => {
      // Autoplay policies can refuse before the first user gesture — fine.
    });
  } catch {
    // Sound is a garnish, never a reason to break a game.
  }
}
