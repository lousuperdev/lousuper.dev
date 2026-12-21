// Design Lab utilities: WCAG contrast math, palette harmonies,
// gradient CSS generation, and a minimal PNG-in-ICO writer.

import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, type Rgb } from "./web";

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG 2.x relative luminance of an sRGB color, 0 (black) to 1 (white). */
export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG contrast ratio between two colors, from 1 (identical) to 21 (black on white). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ContrastVerdict {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
}

export function contrastVerdict(fgHex: string, bgHex: string): ContrastVerdict | null {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return null;
  const ratio = contrastRatio(fg, bg);
  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}

// ---------------------------------------------------------------- palettes

export type Harmony = "analogous" | "complementary" | "triadic" | "split" | "mono" | "tetradic";

export const HARMONIES: { id: Harmony; label: string }[] = [
  { id: "analogous", label: "Analogous" },
  { id: "complementary", label: "Complementary" },
  { id: "triadic", label: "Triadic" },
  { id: "split", label: "Split complementary" },
  { id: "mono", label: "Monochromatic" },
  { id: "tetradic", label: "Tetradic" },
];

function wrapHue(h: number): number {
  return ((h % 360) + 360) % 360;
}

/** Build a 5-swatch palette from a base color using a classic harmony rule. */
export function generatePalette(baseHex: string, harmony: Harmony): string[] {
  const rgb = hexToRgb(baseHex);
  if (!rgb) return [];
  const { h, s, l } = rgbToHsl(rgb);
  const at = (dh: number, ds = 0, dl = 0) =>
    rgbToHex(
      hslToRgb(
        wrapHue(h + dh),
        Math.min(96, Math.max(8, s + ds)),
        Math.min(92, Math.max(10, l + dl))
      )
    );
  switch (harmony) {
    case "analogous":
      return [at(-48, 0, 6), at(-24, 4, 3), at(0), at(24, 4, -3), at(48, 0, -8)];
    case "complementary":
      return [at(0, 0, 14), at(0), at(0, -18, -14), at(180, 0, 10), at(180)];
    case "triadic":
      return [at(0), at(0, -14, 16), at(120), at(240), at(240, -10, -12)];
    case "split":
      return [at(0), at(0, 0, 16), at(150), at(210), at(180, -16, -10)];
    case "tetradic":
      return [at(0), at(60), at(180), at(240), at(0, -12, 18)];
    case "mono":
      return [at(0, 6, -26), at(0, 3, -13), at(0), at(0, -2, 14), at(0, -4, 27)];
  }
}

/** A pleasant random base color (seeded so callers can reproduce a palette). */
export function randomBaseColor(seed: number): string {
  let x = seed >>> 0 || 1;
  const next = () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
  const h = Math.floor(next() * 360);
  const s = 62 + Math.floor(next() * 30);
  const l = 48 + Math.floor(next() * 14);
  return rgbToHex(hslToRgb(h, s, l));
}

export function paletteToCssVars(palette: string[]): string {
  return palette.map((hex, i) => `--color-${i + 1}: ${hex};`).join("\n");
}

// ---------------------------------------------------------------- gradients

export interface GradientStop {
  color: string;
  position: number; // 0–100
}

export function buildGradientCss(stops: GradientStop[], angle: number, type: "linear" | "radial"): string {
  const parts = [...stops]
    .sort((a, b) => a.position - b.position)
    .map((s) => `${s.color} ${Math.round(s.position)}%`)
    .join(", ");
  return type === "linear"
    ? `linear-gradient(${Math.round(angle)}deg, ${parts})`
    : `radial-gradient(circle, ${parts})`;
}

// --------------------------------------------------------------------- ico

/**
 * Wrap a PNG in a minimal ICO container (Vista+ style: PNG-compressed
 * image inside a .ico). Returns the file bytes, or null for bad input.
 */
export function pngToIco(png: Uint8Array, size: number): Uint8Array | null {
  if (png.length < 8 || png[0] !== 0x89 || png[1] !== 0x50) return null;
  if (size < 1 || size > 256) return null;
  const headerSize = 6;
  const entrySize = 16;
  const out = new Uint8Array(headerSize + entrySize + png.length);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, 1, true); // image count
  out[6] = size >= 256 ? 0 : size; // width (0 means 256)
  out[7] = size >= 256 ? 0 : size; // height
  out[8] = 0; // palette colors
  out[9] = 0; // reserved
  view.setUint16(10, 1, true); // color planes
  view.setUint16(12, 32, true); // bits per pixel
  view.setUint32(14, png.length, true); // image size
  view.setUint32(18, headerSize + entrySize, true); // image offset
  out.set(png, headerSize + entrySize);
  return out;
}
