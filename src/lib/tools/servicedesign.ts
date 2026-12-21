// Service Design shelf — pure data models, SVG sheet geometry, and export
// helpers for the Journey Map, Service Blueprint, Persona, Empathy Map, and
// Stakeholder Map tools. Everything here is pure (except the three DOM export
// helpers at the bottom, which are only called from click handlers) so the
// geometry is unit-testable and the components stay thin shells. The on-screen
// SVG *is* the export — what you see is exactly what downloads.

// ---------------------------------------------------------------------------
// Data models
// ---------------------------------------------------------------------------

export interface JourneyStage {
  name: string;
  actions: string;
  thoughts: string;
  /** -2 (very negative) .. +2 (very positive). */
  emotion: number;
  painPoints: string;
  opportunities: string;
}

export interface BlueprintLane {
  id: string;
  label: string;
  hint: string;
}

export const BLUEPRINT_LANES: BlueprintLane[] = [
  { id: "physical-evidence", label: "Physical evidence", hint: "What the customer sees, touches, or receives at this stage." },
  { id: "customer-actions", label: "Customer actions", hint: "What the customer does — steps, choices, and interactions." },
  { id: "frontstage-actions", label: "Frontstage actions", hint: "Visible staff / system actions the customer experiences directly." },
  { id: "backstage-actions", label: "Backstage actions", hint: "Invisible work that happens behind the scenes to make it happen." },
  { id: "support-processes", label: "Support processes", hint: "Systems, partners, and internal processes that support delivery." },
];

/** Lane index after which the line of interaction is drawn (Customer actions). */
export const INTERACTION_LINE_AFTER = 1;
/** Lane index after which the line of visibility is drawn (Frontstage actions). */
export const VISIBILITY_LINE_AFTER = 2;

export interface BlueprintData {
  stages: string[];
  /** laneId -> one cell per stage. */
  rows: Record<string, string[]>;
}

export interface PersonaTrait {
  label: string;
  /** 0..100 */
  value: number;
}

export interface PersonaData {
  name: string;
  age: string;
  role: string;
  location: string;
  quote: string;
  bio: string;
  goals: string[];
  frustrations: string[];
  traits: PersonaTrait[];
}

export interface EmpathyData {
  name: string;
  goal: string;
  says: string;
  thinks: string;
  does: string;
  feels: string;
}

export interface Stakeholder {
  id: string;
  name: string;
  /** 0..100 — influence over the project. */
  power: number;
  /** 0..100 — how much the project affects / interests them. */
  interest: number;
}

export type StakeholderQuadrant = "manage-closely" | "keep-satisfied" | "keep-informed" | "monitor";

export const QUADRANT_LABELS: Record<StakeholderQuadrant, string> = {
  "manage-closely": "Manage closely",
  "keep-satisfied": "Keep satisfied",
  "keep-informed": "Keep informed",
  monitor: "Monitor",
};

export const QUADRANT_ADVICE: Record<StakeholderQuadrant, string> = {
  "manage-closely": "Partner with them: involve them in decisions early and often.",
  "keep-satisfied": "Keep them satisfied: brief them on progress, don't overload them with detail.",
  "keep-informed": "Keep them informed: regular updates and chances to give input.",
  monitor: "Monitor: light-touch awareness, no heavy engagement effort.",
};

/** Power/interest grid split at 50 on both axes. */
export function stakeholderQuadrant(s: Pick<Stakeholder, "power" | "interest">): StakeholderQuadrant {
  const hiPower = clamp(s.power, 0, 100) >= 50;
  const hiInterest = clamp(s.interest, 0, 100) >= 50;
  if (hiPower && hiInterest) return "manage-closely";
  if (hiPower) return "keep-satisfied";
  if (hiInterest) return "keep-informed";
  return "monitor";
}

// ---------------------------------------------------------------------------
// Small pure helpers
// ---------------------------------------------------------------------------

export function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function initials(name: string): string {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

/**
 * Greedy word wrap by character count, with ellipsis truncation.
 * - Empty / whitespace-only text returns [].
 * - Words longer than maxChars are hard-split.
 * - When maxLines is given and the text needs more lines, the last kept line
 *   is shortened and ends with "…".
 */
export function wrapText(text: string, maxChars: number, maxLines?: number): string[] {
  const per = Math.max(1, Math.floor(maxChars) || 1);
  const out: string[] = [];
  for (const paragraph of String(text ?? "").split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = "";
    const pushWord = (word: string) => {
      // Hard-split words that can never fit on a line of their own.
      let rest = word;
      while (rest.length > per) {
        if (line) {
          out.push(line);
          line = "";
        }
        out.push(rest.slice(0, per));
        rest = rest.slice(per);
      }
      const candidate = line ? `${line} ${rest}` : rest;
      if (candidate.length <= per) {
        line = candidate;
      } else {
        if (line) out.push(line);
        line = rest;
      }
    };
    for (const w of words) pushWord(w);
    if (line) out.push(line);
  }
  if (maxLines !== undefined && out.length > maxLines) {
    const kept = out.slice(0, Math.max(1, maxLines));
    let last = kept[kept.length - 1];
    while (last.length > 0 && `${last}…`.length > per) last = last.slice(0, -1);
    kept[kept.length - 1] = `${last.trimEnd()}…`;
    return kept;
  }
  return out;
}

/** Rough character count that fits in `width` px at `fontSize` (sheet text is
 *  set in a Helvetica/Arial stack; ~0.52em average glyph advance). */
export function charsForWidth(width: number, fontSize: number): number {
  return Math.max(4, Math.floor(width / (fontSize * 0.52)));
}

// ---------------------------------------------------------------------------
// Emotion curve (Catmull-Rom -> cubic Bézier)
// ---------------------------------------------------------------------------

export interface Pt {
  x: number;
  y: number;
}

/** Map emotion values (-2..2) to points inside a width×height box with pad.
 *  Higher emotion sits higher on the sheet (smaller y). */
export function emotionPoints(emotions: number[], width: number, height: number, pad: number): Pt[] {
  const n = emotions.length;
  if (!n) return [];
  const innerW = Math.max(0, width - pad * 2);
  const innerH = Math.max(0, height - pad * 2);
  return emotions.map((e, i) => {
    const x = n === 1 ? width / 2 : pad + (innerW * i) / (n - 1);
    const t = (clamp(e, -2, 2) + 2) / 4; // 0 bottom .. 1 top
    return { x, y: pad + (1 - t) * innerH };
  });
}

export function emotionCurvePath(emotions: number[], width: number, height: number, pad: number): string {
  const pts = emotionPoints(emotions, width, height, pad);
  if (!pts.length) return "";
  if (pts.length === 1) return `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  let d = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${fmt(c1x)} ${fmt(c1y)}, ${fmt(c2x)} ${fmt(c2y)}, ${fmt(p2.x)} ${fmt(p2.y)}`;
  }
  return d;
}

function fmt(n: number): string {
  return String(Number.isFinite(n) ? Math.round(n * 100) / 100 : 0);
}

// ---------------------------------------------------------------------------
// Shared sheet geometry types
// ---------------------------------------------------------------------------

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FONT = 12.5;
const LINE_H = 17;
const CELL_PAD = 10;

/** Height a text cell needs: wrapped lines at the column's char width. */
function textRowHeight(texts: string[], colW: number, min: number, maxLines = 8): number {
  const chars = charsForWidth(colW - CELL_PAD * 2, FONT);
  let lines = 1;
  for (const t of texts) lines = Math.max(lines, Math.min(maxLines, wrapText(t || "", chars).length || 1));
  return Math.max(min, lines * LINE_H + CELL_PAD * 2);
}

// ---------------------------------------------------------------------------
// Journey map layout
// ---------------------------------------------------------------------------

export type JourneyRowId = "actions" | "thoughts" | "emotion" | "painPoints" | "opportunities";

export const JOURNEY_ROWS: { id: JourneyRowId; label: string }[] = [
  { id: "actions", label: "Actions" },
  { id: "thoughts", label: "Thoughts & feelings" },
  { id: "emotion", label: "Emotion" },
  { id: "painPoints", label: "Pain points" },
  { id: "opportunities", label: "Opportunities" },
];

export interface JourneyLayout {
  width: number;
  height: number;
  margin: number;
  labelW: number;
  colW: number;
  header: Rect;
  stageHeaders: Rect[];
  rows: { id: JourneyRowId; label: string; rect: Rect; cells: Rect[] }[];
  emotionBand: Rect;
  emotionPts: Pt[];
  emotionPath: string;
  footerY: number;
}

export function journeyLayout(stages: JourneyStage[]): JourneyLayout {
  const list = stages.length ? stages : [{ name: "", actions: "", thoughts: "", emotion: 0, painPoints: "", opportunities: "" }];
  const width = 1120;
  const margin = 40;
  const labelW = 132;
  const n = list.length;
  const colW = (width - margin * 2 - labelW) / n;
  const headerH = 46;
  let y = margin;
  const header: Rect = { x: margin, y, w: width - margin * 2, h: headerH };
  const stageHeaders = list.map((_, i) => ({ x: margin + labelW + i * colW, y, w: colW, h: headerH }));
  y += headerH;

  const heights: Record<JourneyRowId, number> = {
    actions: textRowHeight(list.map((s) => s.actions), colW, 64),
    thoughts: textRowHeight(list.map((s) => s.thoughts), colW, 64),
    emotion: 118,
    painPoints: textRowHeight(list.map((s) => s.painPoints), colW, 64),
    opportunities: textRowHeight(list.map((s) => s.opportunities), colW, 64),
  };

  const rows = JOURNEY_ROWS.map((r) => {
    const rect: Rect = { x: margin, y, w: width - margin * 2, h: heights[r.id] };
    const cells = list.map((_, i) => ({ x: margin + labelW + i * colW, y, w: colW, h: heights[r.id] }));
    y += heights[r.id];
    return { id: r.id, label: r.label, rect, cells };
  });

  const emotionRow = rows.find((r) => r.id === "emotion")!;
  const emotionBand: Rect = { ...emotionRow.rect };
  const plotX = margin + labelW;
  const plotW = colW * n;
  const local = emotionPoints(list.map((s) => s.emotion), plotW, emotionBand.h, 22);
  const emotionPts = local.map((p) => ({ x: plotX + p.x - 0, y: emotionBand.y + p.y }));
  // Recompute path directly in sheet coordinates for exactness.
  const relPath = emotionCurvePath(list.map((s) => s.emotion), plotW, emotionBand.h, 22);
  const emotionPath = relPath
    ? relPath.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, xs: string, ys: string) =>
        `${fmt(parseFloat(xs) + plotX)} ${fmt(parseFloat(ys) + emotionBand.y)}`)
    : "";

  const footerY = y + 30;
  return { width, height: footerY + 14, margin, labelW, colW, header, stageHeaders, rows, emotionBand, emotionPts, emotionPath, footerY };
}

// ---------------------------------------------------------------------------
// Service blueprint layout
// ---------------------------------------------------------------------------

export interface BlueprintLayout {
  width: number;
  height: number;
  margin: number;
  labelW: number;
  colW: number;
  header: Rect;
  stageHeaders: Rect[];
  lanes: { id: string; label: string; hint: string; rect: Rect; labelRect: Rect; cells: Rect[] }[];
  /** y of each boundary rule, keyed by the lane index it follows. */
  lines: {
    interaction: { y: number; afterLaneIndex: number; label: string };
    visibility: { y: number; afterLaneIndex: number; label: string };
  };
  footerY: number;
}

export function blueprintLayout(data: BlueprintData): BlueprintLayout {
  const stages = data.stages.length ? data.stages : [""];
  const width = 1120;
  const margin = 40;
  const labelW = 150;
  const n = stages.length;
  const colW = (width - margin * 2 - labelW) / n;
  const headerH = 44;
  let y = margin;
  const header: Rect = { x: margin, y, w: width - margin * 2, h: headerH };
  const stageHeaders = stages.map((_, i) => ({ x: margin + labelW + i * colW, y, w: colW, h: headerH }));
  y += headerH;

  const lanes = BLUEPRINT_LANES.map((lane) => {
    const cellsText = stages.map((_, i) => (data.rows[lane.id] ?? [])[i] ?? "");
    const h = textRowHeight(cellsText, colW, 62);
    const rect: Rect = { x: margin, y, w: width - margin * 2, h };
    const labelRect: Rect = { x: margin, y, w: labelW, h };
    const cells = stages.map((_, i) => ({ x: margin + labelW + i * colW, y, w: colW, h }));
    y += h;
    return { id: lane.id, label: lane.label, hint: lane.hint, rect, labelRect, cells };
  });

  const afterY = (idx: number) => lanes[idx].rect.y + lanes[idx].rect.h;
  const lines = {
    interaction: { y: afterY(INTERACTION_LINE_AFTER), afterLaneIndex: INTERACTION_LINE_AFTER, label: "LINE OF INTERACTION" },
    visibility: { y: afterY(VISIBILITY_LINE_AFTER), afterLaneIndex: VISIBILITY_LINE_AFTER, label: "LINE OF VISIBILITY" },
  };
  const footerY = y + 30;
  return { width, height: footerY + 14, margin, labelW, colW, header, stageHeaders, lanes, lines, footerY };
}

// ---------------------------------------------------------------------------
// Persona layout
// ---------------------------------------------------------------------------

export interface PersonaLayout {
  width: number;
  height: number;
  margin: number;
  avatar: { cx: number; cy: number; r: number };
  headerRect: Rect;
  quoteLines: string[];
  quoteRect: Rect;
  bioLines: string[];
  bioRect: Rect;
  goalsRect: Rect;
  goalsLines: string[];
  frustrationsRect: Rect;
  frustrationsLines: string[];
  traitBars: { label: string; value: number; rect: Rect; fillW: number }[];
  footerY: number;
}

export function personaLayout(p: PersonaData): PersonaLayout {
  const width = 960;
  const margin = 48;
  const contentW = width - margin * 2;
  let y = margin;

  const avatar = { cx: margin + 56, cy: y + 56, r: 56 };
  const headerRect: Rect = { x: margin + 136, y, w: contentW - 136, h: 112 };
  y += 132;

  const quoteChars = charsForWidth(contentW - 24, 21);
  const quoteLines = wrapText(p.quote || "", quoteChars, 3);
  const quoteRect: Rect = { x: margin, y, w: contentW, h: Math.max(44, quoteLines.length * 30 + 16) };
  y += quoteRect.h + 14;

  const bioChars = charsForWidth(contentW, FONT + 1);
  const bioLines = wrapText(p.bio || "", bioChars, 6);
  const bioRect: Rect = { x: margin, y, w: contentW, h: Math.max(34, bioLines.length * LINE_H + 12) };
  y += bioRect.h + 20;

  const colW = (contentW - 24) / 2;
  const listLines = (items: string[]) =>
    items.flatMap((g) => wrapText(g || "", charsForWidth(colW - 28, FONT), 4).map((l, i) => (i === 0 ? `• ${l}` : `  ${l}`)));
  const goalsLines = listLines(p.goals.length ? p.goals : [""]);
  const frustrationsLines = listLines(p.frustrations.length ? p.frustrations : [""]);
  const listH = Math.max(54, Math.max(goalsLines.length, frustrationsLines.length) * LINE_H + 34);
  const goalsRect: Rect = { x: margin, y, w: colW, h: listH };
  const frustrationsRect: Rect = { x: margin + colW + 24, y, w: colW, h: listH };
  y += listH + 22;

  const traits = p.traits.length ? p.traits : [{ label: "", value: 0 }];
  const traitBars = traits.map((t, i) => {
    const rect: Rect = { x: margin + 170, y: y + i * 30, w: contentW - 170, h: 12 };
    return { label: t.label, value: clamp(t.value, 0, 100), rect, fillW: (rect.w * clamp(t.value, 0, 100)) / 100 };
  });
  y += traits.length * 30 + 8;

  const footerY = y + 22;
  return { width, height: footerY + 14, margin, avatar, headerRect, quoteLines, quoteRect, bioLines, bioRect, goalsRect, goalsLines, frustrationsRect, frustrationsLines, traitBars, footerY };
}

// ---------------------------------------------------------------------------
// Empathy map layout
// ---------------------------------------------------------------------------

export interface EmpathyLayout {
  width: number;
  height: number;
  margin: number;
  headerRect: Rect;
  goalLines: string[];
  quadrants: { id: "says" | "thinks" | "does" | "feels"; label: string; rect: Rect; lines: string[] }[];
  center: { cx: number; cy: number; r: number };
  footerY: number;
}

export function empathyLayout(e: EmpathyData): EmpathyLayout {
  const width = 1000;
  const margin = 40;
  const contentW = width - margin * 2;
  let y = margin;
  const headerRect: Rect = { x: margin, y, w: contentW, h: 52 };
  y += 60;
  const goalLines = wrapText(e.goal || "", charsForWidth(contentW, FONT + 1), 2);
  y += Math.max(24, goalLines.length * LINE_H) + 14;

  const gridY = y;
  const cellW = contentW / 2;
  const cellH = 252;
  const mk = (id: EmpathyLayout["quadrants"][number]["id"], label: string, text: string, col: number, row: number) => {
    const rect: Rect = { x: margin + col * cellW, y: gridY + row * cellH, w: cellW, h: cellH };
    const maxLines = Math.floor((cellH - 52) / LINE_H);
    return { id, label, rect, lines: wrapText(text || "", charsForWidth(cellW - 28, FONT), maxLines) };
  };
  const quadrants = [
    mk("says", "SAYS", e.says, 0, 0),
    mk("thinks", "THINKS", e.thinks, 1, 0),
    mk("does", "DOES", e.does, 0, 1),
    mk("feels", "FEELS", e.feels, 1, 1),
  ];
  y = gridY + cellH * 2;
  const center = { cx: width / 2, cy: gridY + cellH, r: 62 };
  const footerY = y + 30;
  return { width, height: footerY + 14, margin, headerRect, goalLines, quadrants, center, footerY };
}

// ---------------------------------------------------------------------------
// Stakeholder map layout
// ---------------------------------------------------------------------------

export interface StakeholderLayout {
  width: number;
  height: number;
  margin: number;
  plot: Rect;
  quadrants: { id: StakeholderQuadrant; label: string; advice: string; rect: Rect }[];
  points: { id: string; name: string; x: number; y: number; quadrant: StakeholderQuadrant }[];
  footerY: number;
}

export function stakeholderLayout(list: Stakeholder[]): StakeholderLayout {
  const width = 920;
  const margin = 56;
  const plot: Rect = { x: margin + 30, y: margin + 26, w: width - margin * 2 - 30, h: 520 };
  const hw = plot.w / 2;
  const hh = plot.h / 2;
  const quadrants: StakeholderLayout["quadrants"] = [
    { id: "keep-satisfied", label: QUADRANT_LABELS["keep-satisfied"], advice: QUADRANT_ADVICE["keep-satisfied"], rect: { x: plot.x, y: plot.y, w: hw, h: hh } },
    { id: "manage-closely", label: QUADRANT_LABELS["manage-closely"], advice: QUADRANT_ADVICE["manage-closely"], rect: { x: plot.x + hw, y: plot.y, w: hw, h: hh } },
    { id: "monitor", label: QUADRANT_LABELS.monitor, advice: QUADRANT_ADVICE.monitor, rect: { x: plot.x, y: plot.y + hh, w: hw, h: hh } },
    { id: "keep-informed", label: QUADRANT_LABELS["keep-informed"], advice: QUADRANT_ADVICE["keep-informed"], rect: { x: plot.x + hw, y: plot.y + hh, w: hw, h: hh } },
  ];
  const points = list.map((s) => ({
    id: s.id,
    name: s.name,
    x: plot.x + (clamp(s.interest, 0, 100) / 100) * plot.w,
    y: plot.y + (1 - clamp(s.power, 0, 100) / 100) * plot.h,
    quadrant: stakeholderQuadrant(s),
  }));
  const footerY = plot.y + plot.h + 44;
  return { width, height: footerY + 14, margin, plot, quadrants, points, footerY };
}

/** Inverse of the layout point mapping — used by drag on the SVG grid. */
export function stakeholderFromPoint(layout: StakeholderLayout, x: number, y: number): { power: number; interest: number } {
  const { plot } = layout;
  return {
    interest: Math.round(clamp(((x - plot.x) / Math.max(1, plot.w)) * 100, 0, 100)),
    power: Math.round(clamp((1 - (y - plot.y) / Math.max(1, plot.h)) * 100, 0, 100)),
  };
}

// ---------------------------------------------------------------------------
// Sample starter data (realistic, clearly replaceable)
// ---------------------------------------------------------------------------

export const SAMPLE_JOURNEY: JourneyStage[] = [
  { name: "Discover", actions: "Searches “coffee near me”, checks reviews and opening hours.", thoughts: "“I have ten minutes — will the line be worth it?”", emotion: 0, painPoints: "Unclear wait times; menu not visible online.", opportunities: "Live wait-time badge on the listing." },
  { name: "Arrive & order", actions: "Joins the queue, reads the board, orders at the counter.", thoughts: "“The board is confusing — what's actually in a flat white?”", emotion: -1, painPoints: "Menu jargon; no prices until the till.", opportunities: "Plain-language menu with prices up front." },
  { name: "Wait", actions: "Stands by the counter listening for their name.", thoughts: "“Did they forget my order?”", emotion: -2, painPoints: "No order status; name called once, quietly.", opportunities: "Order-status screen with names and progress." },
  { name: "Enjoy", actions: "Collects the drink, finds a seat, first sip.", thoughts: "“Okay — this is genuinely good.”", emotion: 2, painPoints: "Few seats at peak time.", opportunities: "Loyalty stamp offered at handoff." },
  { name: "Return", actions: "Leaves, gets a loyalty reminder the next morning.", thoughts: "“Same time tomorrow, then.”", emotion: 1, painPoints: "Reminder arrives too early (6am).", opportunities: "Send the nudge at their usual visit time." },
];

export const SAMPLE_BLUEPRINT: BlueprintData = {
  stages: ["Discover", "Order", "Pay", "Prepare", "Handoff"],
  rows: {
    "physical-evidence": ["Google listing, signage", "Menu board, queue rails", "Card reader, receipt", "Counter, cups, order screen", "Cup with name, loyalty card"],
    "customer-actions": ["Searches, checks hours", "Queues, chooses, orders", "Pays by card", "Waits, watches the screen", "Collects drink, sits or leaves"],
    "frontstage-actions": ["—", "Greets, takes the order", "Processes payment", "Calls name when ready", "Hands over drink, offers stamp"],
    "backstage-actions": ["Updates hours & menu online", "Sends order to the bar queue", "Reconciles till", "Grinds, extracts, steams milk", "Logs loyalty stamp"],
    "support-processes": ["Review monitoring", "POS system", "Payment provider", "Bean & milk inventory", "Loyalty platform"],
  },
};

export const SAMPLE_PERSONA: PersonaData = {
  name: "Maya Chen",
  age: "34",
  role: "Clinic patient & working parent",
  location: "Austin, TX",
  quote: "I just want to book, be seen on time, and know what happens next — without three phone calls.",
  bio: "Maya juggles a full-time job and two kids. She books appointments on her phone at night, shows up exactly on time, and switches providers after one chaotic visit.",
  goals: ["Book or reschedule in under a minute", "Be seen within 10 minutes of the appointment time", "Get results and next steps in one clear message"],
  frustrations: ["Phone-only booking during work hours", "Forms that ask for the same details twice", "No idea how long the wait will be"],
  traits: [
    { label: "Tech confidence", value: 80 },
    { label: "Patience for admin", value: 25 },
    { label: "Price sensitivity", value: 55 },
  ],
};

export const SAMPLE_EMPATHY: EmpathyData = {
  name: "Maya Chen",
  goal: "Get a routine check-up booked, attended, and followed up with zero phone tag.",
  says: "“Can I just do this online?”\n“I'll be there at 9 — will I actually be seen at 9?”",
  thinks: "The clinic probably lost my form again.\nIf this takes an hour I'll have to rebook the whole morning.",
  does: "Books at 11pm from her phone.\nArrives 5 minutes early with ID and insurance card ready.",
  feels: "Anxious about wait times.\nRelieved when the visit runs on schedule.\nAnnoyed by duplicate paperwork.",
};

export const SAMPLE_STAKEHOLDERS: Stakeholder[] = [
  { id: "sh-owner", name: "Clinic owner", power: 90, interest: 80 },
  { id: "sh-reception", name: "Front-desk team", power: 45, interest: 95 },
  { id: "sh-it", name: "IT vendor", power: 60, interest: 30 },
  { id: "sh-patients", name: "Patient group", power: 25, interest: 70 },
  { id: "sh-insurer", name: "Insurer", power: 75, interest: 45 },
  { id: "sh-neighbours", name: "Neighbouring businesses", power: 15, interest: 20 },
];

// ---------------------------------------------------------------------------
// DOM export helpers (click handlers only — never during render / SSR)
// ---------------------------------------------------------------------------

function triggerDownload(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
}

export function downloadSvg(svgMarkup: string, filename: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sheetPng(svg: SVGSVGElement, filename: string): void {
  if (typeof document === "undefined" || !svg) return;
  const markup = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale)) || 1200;
    canvas.height = Math.max(1, Math.round(img.height * scale)) || 800;
    // Prefer the viewBox size when the rendered size is 0.
    const vb = svg.viewBox?.baseVal;
    if (vb && vb.width > 0 && (!img.width || !img.height)) {
      canvas.width = vb.width * scale;
      canvas.height = vb.height * scale;
    }
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((png) => {
        if (png) {
          const pngUrl = URL.createObjectURL(png);
          triggerDownload(pngUrl, filename);
          setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        }
        URL.revokeObjectURL(url);
      }, "image/png");
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.src = url;
}

export function printSheet(svgMarkup: string, title: string): void {
  if (typeof window === "undefined") return;
  const w = window.open("", "_blank", "width=1100,height=800");
  if (!w) return;
  const safeTitle = title.replace(/[<>&"]/g, "");
  w.document.write(
    `<!doctype html><html><head><title>${safeTitle}</title><style>` +
      `@page { size: landscape; margin: 12mm; } body { margin: 0; font-family: Arial, Helvetica, sans-serif; } svg { width: 100%; height: auto; } @media print { svg { width: 100%; } }` +
      `</style></head><body>${svgMarkup}</body></html>`
  );
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}
