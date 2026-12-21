// Subtitle Studio logic — cue-array editing on top of the parsers in
// studio.ts (parseSrt / parseVtt live there and are shared with the
// Subtitle Converter). Everything here is pure: cues in, cues out.

import {
  parseSrt,
  parseVtt,
  formatSrtTimestamp,
  formatVttTimestamp,
  type SubtitleCue,
} from "./studio";

export type { SubtitleCue };

export type SubtitleFormat = "srt" | "vtt";

/** Detect SRT vs WebVTT from the document head. Defaults to SRT. */
export function detectSubtitleFormat(text: string): SubtitleFormat {
  const head = text.replace(/^\uFEFF/, "").trimStart();
  if (/^WEBVTT/.test(head)) return "vtt";
  // A first timing line with .mmm separators and no cue numbers reads as VTT.
  if (/^\d{1,2}:\d{2}:\d{2}\.\d{3}\s+-->/.test(head)) return "vtt";
  return "srt";
}

/** Parse a document of either format into the cue array. */
export function parseSubtitles(text: string, format: SubtitleFormat): SubtitleCue[] {
  return format === "vtt" ? parseVtt(text) : parseSrt(text);
}

/** Serialize cues as a numbered SRT document. */
export function cuesToSrt(cues: SubtitleCue[]): string {
  const out = cues.map(
    (c, i) =>
      `${i + 1}\n${formatSrtTimestamp(c.startMs)} --> ${formatSrtTimestamp(c.endMs)}\n${c.text}`
  );
  return `${out.join("\n\n")}${out.length ? "\n" : ""}`;
}

/** Serialize cues as a WebVTT document (with the WEBVTT header). */
export function cuesToVtt(cues: SubtitleCue[]): string {
  const out = cues.map(
    (c) => `${formatVttTimestamp(c.startMs)} --> ${formatVttTimestamp(c.endMs)}\n${c.text}`
  );
  return `WEBVTT\n\n${out.join("\n\n")}${out.length ? "\n" : ""}`;
}

/** Serialize cues in the requested format. */
export function cuesToFormat(cues: SubtitleCue[], format: SubtitleFormat): string {
  return format === "vtt" ? cuesToVtt(cues) : cuesToSrt(cues);
}

/** Shift every cue by deltaMs (may be negative; starts clamp at 0 and a cue
    never ends before it starts). Returns a new array, sorted by start. */
export function shiftCues(cues: SubtitleCue[], deltaMs: number): SubtitleCue[] {
  return cues
    .map((c) => {
      const startMs = Math.max(0, c.startMs + deltaMs);
      const endMs = Math.max(startMs, c.endMs + deltaMs);
      return { ...c, startMs, endMs };
    })
    .sort((a, b) => a.startMs - b.startMs);
}

export interface CueWarning {
  cueIndex: number;
  kind: "overlap" | "nonpositive-duration" | "empty-text";
  message: string;
}

/** Validation pass: overlapping cues, zero/negative durations, empty text. */
export function cueWarnings(cues: SubtitleCue[]): CueWarning[] {
  const warnings: CueWarning[] = [];
  const sorted = [...cues].sort((a, b) => a.startMs - b.startMs);
  sorted.forEach((cue, i) => {
    const display = i + 1;
    if (cue.endMs <= cue.startMs) {
      warnings.push({
        cueIndex: i,
        kind: "nonpositive-duration",
        message: `Cue ${display} ends at or before it starts — most players will skip it.`,
      });
    }
    if (!cue.text.trim()) {
      warnings.push({
        cueIndex: i,
        kind: "empty-text",
        message: `Cue ${display} has no text.`,
      });
    }
    const next = sorted[i + 1];
    if (next && next.startMs < cue.endMs) {
      warnings.push({
        cueIndex: i,
        kind: "overlap",
        message: `Cue ${display} overlaps cue ${display + 1} by ${cue.endMs - next.startMs} ms — players handle overlaps inconsistently.`,
      });
    }
  });
  return warnings;
}

/** Case-sensitive find & replace across cue text. Returns the new cues and
    the number of cues that changed. */
export function findReplaceCues(
  cues: SubtitleCue[],
  find: string,
  replace: string
): { cues: SubtitleCue[]; changed: number } {
  if (!find) return { cues, changed: 0 };
  let changed = 0;
  const next = cues.map((c) => {
    if (!c.text.includes(find)) return c;
    changed += 1;
    return { ...c, text: c.text.split(find).join(replace) };
  });
  return { cues: next, changed };
}

/** Parse an editable "HH:MM:SS,mmm"-style field back to ms (either separator). */
export function parseCueTimeField(value: string): number | null {
  const m = value.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
  if (!m) return null;
  const hours = m[1] ? parseInt(m[1], 10) : 0;
  const minutes = parseInt(m[2], 10);
  const seconds = parseInt(m[3], 10);
  const millis = parseInt(m[4].padEnd(3, "0"), 10);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

export { formatSrtTimestamp, formatVttTimestamp };
