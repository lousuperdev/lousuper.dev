// Studio workshop utilities: photography calculators, solar math,
// SRT <-> WebVTT subtitle conversion, and EXIF formatting helpers.
// Pure logic only — no DOM, no browser APIs — so everything here is
// unit-testable in Node.

// ------------------------------------------------------------ print sizing

/** Print width/height in inches for a pixel dimension at a given DPI. */
export function printSize(pixels: number, dpi: number): number {
  if (!Number.isFinite(pixels) || !Number.isFinite(dpi) || dpi <= 0) return 0;
  return pixels / dpi;
}

/** Pixel dimension needed to print `inches` at `dpi` (rounded to whole pixels). */
export function pixelsForPrint(inches: number, dpi: number): number {
  if (!Number.isFinite(inches) || !Number.isFinite(dpi) || dpi <= 0) return 0;
  return Math.round(inches * dpi);
}

export interface PrintSize2D {
  widthIn: number;
  heightIn: number;
  widthCm: number;
  heightCm: number;
  megapixels: number;
}

/** Full print-size breakdown for an image of widthPx x heightPx at dpi. */
export function printSize2D(widthPx: number, heightPx: number, dpi: number): PrintSize2D {
  const widthIn = printSize(widthPx, dpi);
  const heightIn = printSize(heightPx, dpi);
  return {
    widthIn,
    heightIn,
    widthCm: widthIn * 2.54,
    heightCm: heightIn * 2.54,
    megapixels: (widthPx * heightPx) / 1_000_000,
  };
}

// --------------------------------------------------------- depth of field

export interface DepthOfFieldResult {
  /** Near limit of acceptable sharpness, meters (from the camera). */
  nearM: number;
  /** Far limit of acceptable sharpness, meters; Infinity when it runs to the horizon. */
  farM: number;
  /** Total depth of field, meters; Infinity when farM is Infinity. */
  totalM: number;
  /** Hyperfocal distance, meters. */
  hyperfocalM: number;
}

/** Circle-of-confusion presets (mm) by sensor format. */
export const SENSOR_COC: { id: string; label: string; cocMm: number }[] = [
  { id: "ff", label: "Full frame (0.029 mm)", cocMm: 0.029 },
  { id: "apsc", label: "APS-C (0.019 mm)", cocMm: 0.019 },
  { id: "mft", label: "Micro Four Thirds (0.015 mm)", cocMm: 0.015 },
];

/**
 * Classic thin-lens depth of field.
 * focalMm: focal length in mm; fNumber: aperture f-stop;
 * distanceM: focus distance in meters; cocMm: circle of confusion in mm.
 */
export function depthOfField(
  focalMm: number,
  fNumber: number,
  distanceM: number,
  cocMm: number
): DepthOfFieldResult {
  const f = focalMm;
  const s = distanceM * 1000; // focus distance in mm
  // Hyperfocal distance (mm), including the focal-length term.
  const hyperfocalMm = f + (f * f) / (fNumber * cocMm);
  const nearMm = (s * (hyperfocalMm - f)) / (hyperfocalMm + s - 2 * f);
  const farMm =
    s >= hyperfocalMm ? Infinity : (s * (hyperfocalMm - f)) / (hyperfocalMm - s);
  return {
    nearM: nearMm / 1000,
    farM: farMm === Infinity ? Infinity : farMm / 1000,
    totalM: farMm === Infinity ? Infinity : (farMm - nearMm) / 1000,
    hyperfocalM: hyperfocalMm / 1000,
  };
}

// -------------------------------------------------------------- ND filter

/** Format a shutter time in seconds the way a camera displays it. */
export function formatShutter(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  if (seconds < 1) {
    const denom = Math.round(1 / seconds);
    return `1/${denom}s`;
  }
  if (seconds < 60) {
    const rounded = Math.round(seconds * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}s`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds - mins * 60);
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export interface NdFilterResult {
  seconds: number;
  formatted: string;
}

/** Shutter time after adding an ND filter of `stops` stops to a base exposure. */
export function ndFilter(baseShutterSec: number, stops: number): NdFilterResult {
  const seconds = baseShutterSec * Math.pow(2, stops);
  return { seconds, formatted: formatShutter(seconds) };
}

// --------------------------------------------------------------- rule 500

/**
 * Rule of 500: longest shutter time (seconds) before stars start to trail
 * for a given focal length and sensor crop factor. A simplification of the
 * NPF rule — it ignores declination, pixel pitch, and aperture.
 */
export function rule500(focalMm: number, cropFactor: number): number {
  if (!Number.isFinite(focalMm) || !Number.isFinite(cropFactor) || focalMm <= 0 || cropFactor <= 0) return 0;
  return 500 / (focalMm * cropFactor);
}

// ------------------------------------------------------------- solar math
// Standard NOAA sunrise/sunset approximation (the classic Almanac for
// Computers algorithm). Accuracy is typically within a couple of minutes.

const ZENITH_OFFICIAL = 90.833; // sunrise / sunset
const ZENITH_GOLDEN_END = 84; // sun +6 degrees: end of morning golden hour
const ZENITH_BLUE_END = 96; // sun -6 degrees: nautical-ish edge of blue hour
const ZENITH_BLUE_INNER = 94; // sun -4 degrees

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}
function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}
function norm360(v: number): number {
  return ((v % 360) + 360) % 360;
}
function norm24(v: number): number {
  return ((v % 24) + 24) % 24;
}

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const cur = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor((cur - start) / 86_400_000);
}

/** UTC Date for a sun event, or null when the sun never crosses that zenith that day. */
function sunEvent(date: Date, lat: number, lon: number, zenith: number, rising: boolean): Date | null {
  const n = dayOfYear(date);
  const lngHour = lon / 15;
  const t = n + ((rising ? 6 : 18) - lngHour) / 24;
  const meanAnomaly = 0.9856 * t - 3.289;
  let trueLong = meanAnomaly + 1.916 * Math.sin(degToRad(meanAnomaly)) + 0.02 * Math.sin(degToRad(2 * meanAnomaly)) + 282.634;
  trueLong = norm360(trueLong);
  let rightAsc = radToDeg(Math.atan(0.91764 * Math.tan(degToRad(trueLong))));
  rightAsc = norm360(rightAsc);
  rightAsc += Math.floor(trueLong / 90) * 90 - Math.floor(rightAsc / 90) * 90;
  rightAsc /= 15;
  const sinDec = 0.39782 * Math.sin(degToRad(trueLong));
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH =
    (Math.cos(degToRad(zenith)) - sinDec * Math.sin(degToRad(lat))) /
    (cosDec * Math.cos(degToRad(lat)));
  if (cosH > 1 || cosH < -1) return null; // sun never rises / never sets to this zenith
  let hourAngle = radToDeg(Math.acos(cosH));
  if (rising) hourAngle = 360 - hourAngle;
  hourAngle /= 15;
  const localMeanTime = hourAngle + rightAsc - 0.06571 * t - 6.622;
  const ut = norm24(localMeanTime - lngHour);
  const hours = Math.floor(ut);
  const minutes = Math.floor((ut - hours) * 60);
  const seconds = Math.floor(((ut - hours) * 60 - minutes) * 60);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hours, minutes, seconds));
}

export interface SunWindow {
  start: Date | null;
  end: Date | null;
}

export interface SunTimes {
  sunrise: Date | null;
  sunset: Date | null;
  solarNoon: Date | null;
  /** Morning golden hour: sunrise until the sun climbs past +6 degrees. */
  goldenHourMorning: SunWindow;
  /** Evening golden hour: sun drops below +6 degrees until sunset. */
  goldenHourEvening: SunWindow;
  /** Morning blue hour (approx): sun between -6 and -4 degrees, before sunrise. */
  blueHourMorning: SunWindow;
  /** Evening blue hour (approx): sun between -4 and -6 degrees, after sunset. */
  blueHourEvening: SunWindow;
}

/** Sunrise, sunset, golden hours, and blue hours for a date and location. */
export function sunTimes(date: Date, lat: number, lon: number): SunTimes {
  const sunrise = sunEvent(date, lat, lon, ZENITH_OFFICIAL, true);
  let sunset = sunEvent(date, lat, lon, ZENITH_OFFICIAL, false);
  const goldenEnd = sunEvent(date, lat, lon, ZENITH_GOLDEN_END, true);
  let goldenStart = sunEvent(date, lat, lon, ZENITH_GOLDEN_END, false);
  const blueMorningStart = sunEvent(date, lat, lon, ZENITH_BLUE_END, true);
  const blueMorningEnd = sunEvent(date, lat, lon, ZENITH_BLUE_INNER, true);
  let blueEveningStart = sunEvent(date, lat, lon, ZENITH_BLUE_INNER, false);
  let blueEveningEnd = sunEvent(date, lat, lon, ZENITH_BLUE_END, false);
  // The NOAA formula returns a UTC clock time on the given date. At western
  // longitudes an evening event's UTC instant belongs to the *next* UTC day
  // (e.g. a 20:29 CDT sunset is 01:29 UTC tomorrow). Shift evening events a
  // day forward when they would otherwise precede sunrise, so ordering and
  // solar noon come out right; the local clock time is unchanged.
  if (sunrise && sunset && sunset.getTime() <= sunrise.getTime()) {
    const DAY = 86_400_000;
    const nextDay = (d: Date | null) => (d ? new Date(d.getTime() + DAY) : null);
    sunset = nextDay(sunset);
    goldenStart = nextDay(goldenStart);
    blueEveningStart = nextDay(blueEveningStart);
    blueEveningEnd = nextDay(blueEveningEnd);
  }
  const solarNoon =
    sunrise && sunset ? new Date((sunrise.getTime() + sunset.getTime()) / 2) : null;
  return {
    sunrise,
    sunset,
    solarNoon,
    goldenHourMorning: { start: sunrise, end: goldenEnd },
    goldenHourEvening: { start: goldenStart, end: sunset },
    blueHourMorning: { start: blueMorningStart, end: blueMorningEnd },
    blueHourEvening: { start: blueEveningStart, end: blueEveningEnd },
  };
}

// ---------------------------------------------------- subtitle conversion

export interface SubtitleCue {
  index?: number;
  startMs: number;
  endMs: number;
  text: string;
}

/** "HH:MM:SS,mmm" / "HH:MM:SS.mmm" / "MM:SS.mmm" -> milliseconds, or null. */
export function parseTimestamp(ts: string): number | null {
  const m = ts.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
  if (!m) return null;
  const hours = m[1] ? parseInt(m[1], 10) : 0;
  const minutes = parseInt(m[2], 10);
  const seconds = parseInt(m[3], 10);
  const millis = parseInt(m[4].padEnd(3, "0"), 10);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, "0");
}

/** Milliseconds -> SRT timestamp "HH:MM:SS,mmm". */
export function formatSrtTimestamp(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const h = Math.floor(total / 3_600_000);
  const min = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const mmm = total % 1000;
  return `${pad(h, 2)}:${pad(min, 2)}:${pad(s, 2)},${pad(mmm, 3)}`;
}

/** Milliseconds -> WebVTT timestamp "HH:MM:SS.mmm". */
export function formatVttTimestamp(ms: number): string {
  return formatSrtTimestamp(ms).replace(",", ".");
}

const TIMING_LINE = /^(.+?)\s+-->\s+(.+?)(?:\s+.*)?$/;

/** Parse SRT text into cues. Tolerant of \r\n and missing blank lines. */
export function parseSrt(srt: string): SubtitleCue[] {
  const blocks = srt.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const nonEmpty = block.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
    let i = 0;
    let index: number | undefined;
    if (nonEmpty.length && /^\d+$/.test(nonEmpty[0].trim())) {
      index = parseInt(nonEmpty[0].trim(), 10);
      i = 1;
    }
    if (i >= nonEmpty.length) continue;
    const timing = nonEmpty[i].match(TIMING_LINE);
    if (!timing) continue;
    const startMs = parseTimestamp(timing[1]);
    const endMs = parseTimestamp(timing[2]);
    if (startMs === null || endMs === null) continue;
    const text = nonEmpty.slice(i + 1).join("\n").trim();
    cues.push({ index, startMs, endMs, text });
  }
  return cues;
}

/** Parse WebVTT text into cues (skips the WEBVTT header and NOTE blocks). */
export function parseVtt(vtt: string): SubtitleCue[] {
  const body = vtt.replace(/\r\n/g, "\n").replace(/^WEBVTT[^\n]*\n/, "");
  const blocks = body.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n");
    if (!lines.length) continue;
    if (/^(NOTE|STYLE|REGION)/.test(lines[0].trim())) continue;
    let i = 0;
    if (!lines[0].includes("-->") && lines.length > 1 && lines[1].includes("-->")) i = 1;
    if (i >= lines.length) continue;
    const timing = lines[i].match(TIMING_LINE);
    if (!timing) continue;
    const startMs = parseTimestamp(timing[1]);
    const endMs = parseTimestamp(timing[2]);
    if (startMs === null || endMs === null) continue;
    const text = lines.slice(i + 1).join("\n").trim();
    cues.push({ startMs, endMs, text });
  }
  return cues;
}

/** Convert an SRT document to WebVTT. */
export function srtToVtt(srt: string): string {
  const cues = parseSrt(srt);
  const out = cues.map(
    (c) => `${formatVttTimestamp(c.startMs)} --> ${formatVttTimestamp(c.endMs)}\n${c.text}`
  );
  return `WEBVTT\n\n${out.join("\n\n")}${out.length ? "\n" : ""}`;
}

/** Convert a WebVTT document to SRT (with sequential cue numbers). */
export function vttToSrt(vtt: string): string {
  const cues = parseVtt(vtt);
  const out = cues.map(
    (c, i) => `${i + 1}\n${formatSrtTimestamp(c.startMs)} --> ${formatSrtTimestamp(c.endMs)}\n${c.text}`
  );
  return `${out.join("\n\n")}${out.length ? "\n" : ""}`;
}

// ------------------------------------------------------------ EXIF helpers

/** Format one EXIF tag value (rationals, arrays, bytes) as a readable string. */
export function formatExifValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.replace(/\0+$/g, "").trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    // A rational pair [numerator, denominator]
    if (
      value.length === 2 &&
      typeof value[0] === "number" &&
      typeof value[1] === "number"
    ) {
      if (value[1] === 0) return String(value[0]);
      const decimal = value[0] / value[1];
      // Keep integers and simple fractions exact-looking.
      if (Number.isInteger(decimal)) return String(decimal);
      return `${value[0]}/${value[1]} (${Math.round(decimal * 1000) / 1000})`;
    }
    return value.map((v) => formatExifValue(v)).join(", ");
  }
  return String(value);
}

/** Convert a GPS coordinate (array of 3 rationals) + hemisphere ref to signed decimal degrees. */
export function gpsToDecimal(coord: unknown, ref: unknown): number | null {
  if (!Array.isArray(coord) || coord.length < 3) return null;
  const parts = coord.map((part) => {
    if (Array.isArray(part) && part.length === 2 && part[1]) return part[0] / part[1];
    return typeof part === "number" ? part : NaN;
  });
  if (parts.some((p) => !Number.isFinite(p))) return null;
  let decimal = parts[0] + parts[1] / 60 + parts[2] / 3600;
  const r = typeof ref === "string" ? ref.toUpperCase() : "";
  if (r === "S" || r === "W") decimal = -decimal;
  return Math.round(decimal * 1_000_000) / 1_000_000;
}

/** Parse an EXIF date string "YYYY:MM:DD HH:MM:SS" into a Date, or null. */
export function parseExifDate(raw: unknown): Date | null {
  if (typeof raw !== "string") return null;
  const m = raw.trim().match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(
    Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4]), Number(m[5]), Number(m[6])
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface RenameParts {
  date: string; // YYYYMMDD
  time: string; // HHMMSS
  index: string; // zero-padded sequence
  name: string; // original base name, no extension
}

/**
 * Apply a batch-rename pattern with tokens {date} {time} {index} {name}.
 * Returns the new base name (no extension).
 */
export function applyRenamePattern(pattern: string, parts: RenameParts): string {
  return pattern
    .replaceAll("{date}", parts.date)
    .replaceAll("{time}", parts.time)
    .replaceAll("{index}", parts.index)
    .replaceAll("{name}", parts.name)
    .replace(/[\\/:*?"<>|]+/g, "-")
    .trim();
}

/** Build RenameParts from an EXIF date (or fallback date), a 1-based index, and a filename. */
export function renameParts(date: Date, index: number, filename: string, indexWidth = 3): RenameParts {
  const base = filename.replace(/\.[^.]+$/, "");
  const ymd = `${date.getFullYear()}${pad(date.getMonth() + 1, 2)}${pad(date.getDate(), 2)}`;
  const hms = `${pad(date.getHours(), 2)}${pad(date.getMinutes(), 2)}${pad(date.getSeconds(), 2)}`;
  return { date: ymd, time: hms, index: pad(index, indexWidth), name: base };
}

// --------------------------------------------------------- video helpers

/**
 * Build the atempo filter chain for a playback speed. FFmpeg's atempo only
 * accepts 0.5-2.0 per instance, so out-of-range speeds chain several.
 */
export function atempoChain(speed: number): string[] {
  const chain: string[] = [];
  let remaining = speed;
  if (!Number.isFinite(remaining) || remaining <= 0) return ["atempo=1.0"];
  while (remaining > 2) {
    chain.push("atempo=2.0");
    remaining /= 2;
  }
  while (remaining < 0.5) {
    chain.push("atempo=0.5");
    remaining /= 0.5;
  }
  chain.push(`atempo=${Math.round(remaining * 1000) / 1000}`);
  return chain;
}

/** Format seconds as HH:MM:SS for FFmpeg -ss / -to arguments. */
export function formatHms(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h, 2)}:${pad(min, 2)}:${pad(s, 2)}`;
}

/** Parse "SS", "MM:SS", or "HH:MM:SS" into seconds, or null. */
export function parseHms(input: string): number | null {
  const parts = input.trim().split(":").map((p) => Number(p));
  if (parts.some((p) => !Number.isFinite(p) || p < 0) || parts.length === 0 || parts.length > 3) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}
