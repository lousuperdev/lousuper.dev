// Access Shelf logic: color-vision simulation + readability metrics. Pure, node-testable.

export type CvdType =
  | "protanopia" | "deuteranopia" | "tritanopia"
  | "protanomaly" | "deuteranomaly" | "tritanomaly"
  | "achromatopsia";

export const CVD_LABELS: Record<CvdType, string> = {
  protanopia: "Protanopia (no red)",
  deuteranopia: "Deuteranopia (no green)",
  tritanopia: "Tritanopia (no blue)",
  protanomaly: "Protanomaly (weak red)",
  deuteranomaly: "Deuteranomaly (weak green)",
  tritanomaly: "Tritanomaly (weak blue)",
  achromatopsia: "Achromatopsia (no color)",
};

/**
 * Simulation matrices (row-major 3×3, applied to [R,G,B]).
 * The -opia matrices are the widely published Machado, Oliveira & Fernandes (2009)
 * severity-1.0 matrices. Achromatopsia uses ITU-R BT.601 luminance.
 * The -omaly (partial) types are derived by blending identity ↔ the matching
 * -opia matrix 50/50 — a standard approximation for a moderate anomalous
 * trichromacy, documented here rather than presented as measured data.
 */
function blendIdentity(m: number[], t: number): number[] {
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  return m.map((v, i) => I[i] * (1 - t) + v * t);
}
const PROTANOPIA = [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758];
const DEUTERANOPIA = [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7];
const TRITANOPIA = [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525];
const LUM = 0.299, LUG = 0.587, LUB = 0.114;

export const CVD_MATRICES: Record<CvdType, number[]> = {
  protanopia: PROTANOPIA,
  deuteranopia: DEUTERANOPIA,
  tritanopia: TRITANOPIA,
  protanomaly: blendIdentity(PROTANOPIA, 0.5),
  deuteranomaly: blendIdentity(DEUTERANOPIA, 0.5),
  tritanomaly: blendIdentity(TRITANOPIA, 0.5),
  achromatopsia: [LUM, LUG, LUB, LUM, LUG, LUB, LUM, LUG, LUB],
};

/** Mutates RGBA pixel data in place, applying the 3×3 matrix to each pixel's RGB. */
export function applyMatrixToImageData(data: Uint8ClampedArray, m: number[]): void {
  for (let i = 0; i + 3 < data.length + 1 && i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    data[i] = m[0] * r + m[1] * g + m[2] * b;
    data[i + 1] = m[3] * r + m[4] * g + m[5] * b;
    data[i + 2] = m[6] * r + m[7] * g + m[8] * b;
  }
}

export function simulateRgb(r: number, g: number, b: number, m: number[]): [number, number, number] {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return [c(m[0] * r + m[1] * g + m[2] * b), c(m[3] * r + m[4] * g + m[5] * b), c(m[6] * r + m[7] * g + m[8] * b)];
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const h = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------ readability

export interface ReadabilityStats {
  fleschReadingEase: number;
  gradeLevel: number;
  avgWordsPerSentence: number;
  longWordPct: number;
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
}

export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]e|ed|es)$/, "").replace(/^y/, "");
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function readabilityStats(text: string): ReadabilityStats {
  const words = text.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter((s) => /[A-Za-z0-9]/.test(s));
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  if (wordCount === 0) return { fleschReadingEase: 0, gradeLevel: 0, avgWordsPerSentence: 0, longWordPct: 0, wordCount: 0, sentenceCount: 0, syllableCount: 0 };
  const syllableCount = words.reduce((n, w) => n + countSyllables(w), 0);
  const longWords = words.filter((w) => countSyllables(w) >= 3).length;
  const wps = wordCount / sentenceCount;
  const spw = syllableCount / wordCount;
  return {
    fleschReadingEase: Math.round((206.835 - 1.015 * wps - 84.6 * spw) * 10) / 10,
    gradeLevel: Math.round((0.39 * wps + 11.8 * spw - 15.59) * 10) / 10,
    avgWordsPerSentence: Math.round(wps * 10) / 10,
    longWordPct: Math.round((longWords / wordCount) * 1000) / 10,
    wordCount, sentenceCount, syllableCount,
  };
}
