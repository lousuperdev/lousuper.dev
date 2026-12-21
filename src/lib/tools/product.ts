// Product workshop logic: RICE prioritization, PRD assembly, user stories,
// roadmaps, product metrics (NPS / churn / LTV / LTV:CAC), and the launch
// checklist. Pure functions over the PM's own typed or pasted material —
// nothing here talks to a tracker, an account, or a server. Messy input
// answers with a plain-English error in a result object, never a throw.

export type Fail = { ok: false; error: string };
export type Ok<T> = { ok: true } & T;

/* --------------------------------- shared --------------------------------- */

/** Parse a number out of user input, tolerating $, %, commas, and spaces. */
export function parseNum(raw: string): number | null {
  const t = raw.trim().replace(/[$,%\s]/g, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Display for metric results: no float noise, no 40-digit strings. */
export function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  if (n === 0) return "0";
  const rounded = Number(n.toFixed(digits));
  return String(rounded);
}

export function fmtMoney(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Escape one CSV cell (RFC 4180: quote when it holds a comma, quote, or newline). */
export function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

let idCounter = 0;
/** Stable-enough id for local list rows (not cryptographic, just unique per session + content). */
export function rowId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

/* ---------------------------------- RICE ---------------------------------- */

export interface RiceItem {
  id: string;
  name: string;
  /** People or accounts this reaches in the scoring period. */
  reach: number;
  /** Intercom scale: 3 massive, 2 high, 1 medium, 0.5 low, 0.25 minimal. */
  impact: number;
  /** Percent, 0–100: how sure the team is about reach and impact. */
  confidence: number;
  /** Person-months (or person-weeks — one unit, used consistently). */
  effort: number;
  moscow: Moscow;
}

export type Moscow = "must" | "should" | "could" | "wont";

export const MOSCOW_LABELS: Record<Moscow, string> = {
  must: "Must have",
  should: "Should have",
  could: "Could have",
  wont: "Won't have (this time)",
};

/** The classic RICE formula: (Reach × Impact × Confidence) ÷ Effort. */
export function riceScore(item: Pick<RiceItem, "reach" | "impact" | "confidence" | "effort">): number {
  if (item.effort <= 0) return 0;
  return (item.reach * item.impact * (item.confidence / 100)) / item.effort;
}

export function validateRice(item: RiceItem): string | null {
  if (item.reach < 0) return "Reach can't be negative — it's a count of people.";
  if (item.impact < 0) return "Impact can't be negative on the RICE scale.";
  if (item.confidence < 0 || item.confidence > 100) return "Confidence is a percent — keep it between 0 and 100.";
  if (item.effort <= 0) return "Effort must be above zero — a score divides by it, and free features don't exist.";
  return null;
}

/** Highest score first; ties keep their board order (stable sort). */
export function sortByRice<T extends RiceItem>(items: T[]): T[] {
  return [...items].sort((a, b) => riceScore(b) - riceScore(a));
}

export function groupByMoscow<T extends RiceItem>(items: T[]): Record<Moscow, T[]> {
  const out: Record<Moscow, T[]> = { must: [], should: [], could: [], wont: [] };
  for (const item of items) out[item.moscow].push(item);
  return out;
}

/* ----------------------------------- PRD ----------------------------------- */

export interface PrdDoc {
  title: string;
  problem: string;
  audience: string;
  /** One success metric per line. */
  metrics: string;
  scope: string;
  nonGoals: string;
  /** One requirement per line. */
  requirements: string;
  openQuestions: string;
}

export const EMPTY_PRD: PrdDoc = {
  title: "",
  problem: "",
  audience: "",
  metrics: "",
  scope: "",
  nonGoals: "",
  requirements: "",
  openQuestions: "",
};

function lines(text: string): string[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean);
}

function section(heading: string, body: string): string {
  const b = body.trim();
  return b ? `## ${heading}\n\n${b}` : "";
}

function listSection(heading: string, text: string): string {
  const items = lines(text);
  return items.length ? `## ${heading}\n\n${items.map((i) => `- ${i}`).join("\n")}` : "";
}

/** Assemble the PRD as Markdown — the format every doc tool imports cleanly. */
export function prdToMarkdown(doc: PrdDoc): string {
  const parts = [
    `# ${doc.title.trim() || "Untitled product requirements"}`,
    section("Problem", doc.problem),
    section("Audience", doc.audience),
    listSection("Success metrics", doc.metrics),
    section("Scope", doc.scope),
    section("Non-goals", doc.nonGoals),
    listSection("Requirements", doc.requirements),
    listSection("Open questions", doc.openQuestions),
  ].filter(Boolean);
  return parts.join("\n\n") + "\n";
}

/* ------------------------------- user stories ------------------------------ */

export interface UserStory {
  id: string;
  role: string;
  want: string;
  benefit: string;
  /** One acceptance criterion per entry. */
  criteria: string[];
  points: string;
}

export const STORY_RE = /^as an?\s+(.+?),\s*i want\s+(.+?)(?:,\s*so that\s+(.+))?\.?$/i;

/** Parse one "As a …, I want …, so that …" line. Returns null when the line isn't story-shaped. */
export function parseStoryLine(line: string): Omit<UserStory, "id" | "criteria" | "points"> | null {
  const m = line.trim().match(STORY_RE);
  if (!m) return null;
  return { role: m[1].trim(), want: m[2].trim(), benefit: (m[3] ?? "").trim() };
}

/**
 * Bulk-paste parsing: story-shaped lines become full stories; any other
 * non-empty line becomes a story with just the "want" filled in, so nothing
 * pasted is ever silently dropped.
 */
export function parseStoriesBulk(text: string): UserStory[] {
  const out: UserStory[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const parsed = parseStoryLine(line);
    if (parsed) out.push({ id: rowId("story"), ...parsed, criteria: [], points: "" });
    else out.push({ id: rowId("story"), role: "", want: line.replace(/^[-*•]\s*/, ""), benefit: "", criteria: [], points: "" });
  }
  return out;
}

export function storySentence(story: UserStory): string {
  const base = story.role
    ? `As a ${story.role}, I want ${story.want || "…"}`
    : story.want || "…";
  return story.benefit ? `${base}, so that ${story.benefit}` : base;
}

/** Tracker-import shape: a file the user imports into Jira/Linear/etc. themselves. */
export function storiesToCsv(stories: UserStory[]): string {
  return toCsv(
    ["Summary", "Story", "Acceptance Criteria", "Story Points"],
    stories.map((s) => [
      s.want || storySentence(s),
      storySentence(s),
      s.criteria.join("\n"),
      s.points,
    ])
  );
}

export function storiesToJson(stories: UserStory[]): string {
  return JSON.stringify(
    stories.map((s) => ({
      summary: s.want || storySentence(s),
      story: storySentence(s),
      role: s.role,
      want: s.want,
      benefit: s.benefit,
      acceptanceCriteria: s.criteria,
      points: s.points === "" ? null : Number(s.points) || s.points,
    })),
    null,
    2
  );
}

/* --------------------------------- roadmap --------------------------------- */

export type Horizon = "now" | "next" | "later";

export const HORIZONS: { id: Horizon; label: string; hint: string }[] = [
  { id: "now", label: "Now", hint: "In build, or next up — problems being solved this cycle" },
  { id: "next", label: "Next", hint: "Problems queued behind Now, roughly scoped" },
  { id: "later", label: "Later", hint: "Problems worth solving someday — deliberately un-dated" },
];

export interface RoadmapEntry {
  id: string;
  title: string;
  /** The outcome this work buys, in one line — not a feature name restated. */
  outcome: string;
  horizon: Horizon;
  quarter: string;
}

export function groupByHorizon(entries: RoadmapEntry[]): Record<Horizon, RoadmapEntry[]> {
  const out: Record<Horizon, RoadmapEntry[]> = { now: [], next: [], later: [] };
  for (const e of entries) out[e.horizon].push(e);
  return out;
}

/** Distinct quarter labels in first-seen order — the timeline view's columns. */
export function roadmapQuarters(entries: RoadmapEntry[]): string[] {
  const seen: string[] = [];
  for (const e of entries) {
    const q = e.quarter.trim();
    if (q && !seen.includes(q)) seen.push(q);
  }
  return seen;
}

export function roadmapToMarkdown(entries: RoadmapEntry[], credit = true): string {
  const grouped = groupByHorizon(entries);
  const parts = ["# Roadmap — Now / Next / Later"];
  for (const h of HORIZONS) {
    const items = grouped[h.id];
    if (!items.length) continue;
    parts.push(
      `## ${h.label}\n\n` +
        items
          .map((e) => `- **${e.title}**${e.quarter.trim() ? ` (${e.quarter.trim()})` : ""}${e.outcome.trim() ? ` — ${e.outcome.trim()}` : ""}`)
          .join("\n")
    );
  }
  if (credit) parts.push("---\n\nMade with lousuper.dev");
  return parts.join("\n\n") + "\n";
}

/* ------------------------------ product metrics ---------------------------- */

/** Split pasted NPS answers into valid 0–10 scores and a count of rejects. */
export function parseScores(text: string): { scores: number[]; rejected: number } {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  const scores: number[] = [];
  let rejected = 0;
  for (const tok of tokens) {
    const n = Number(tok);
    if (Number.isInteger(n) && n >= 0 && n <= 10) scores.push(n);
    else rejected += 1;
  }
  return { scores, rejected };
}

export interface NpsResult {
  total: number;
  promoters: number;
  passives: number;
  detractors: number;
  promoterPct: number;
  passivePct: number;
  detractorPct: number;
  /** % promoters − % detractors, the standard −100…+100 scale. */
  nps: number;
  /** Count of answers at each score, index 0–10. */
  histogram: number[];
}

export function computeNps(scores: number[]): NpsResult {
  const histogram = new Array<number>(11).fill(0);
  let promoters = 0;
  let passives = 0;
  let detractors = 0;
  for (const s of scores) {
    histogram[s] += 1;
    if (s >= 9) promoters += 1;
    else if (s >= 7) passives += 1;
    else detractors += 1;
  }
  const total = scores.length;
  const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100);
  return {
    total,
    promoters,
    passives,
    detractors,
    promoterPct: pct(promoters),
    passivePct: pct(passives),
    detractorPct: pct(detractors),
    nps: Math.round(pct(promoters) - pct(detractors)),
    histogram,
  };
}

/** Logo churn for a period: customers lost ÷ customers at the start. */
export function churnRate(startRaw: string, lostRaw: string): Ok<{ ratePct: number; kept: number }> | Fail {
  const start = parseNum(startRaw);
  const lost = parseNum(lostRaw);
  if (start === null || lost === null)
    return { ok: false, error: "Enter numbers for customers at the start and customers lost." };
  if (start <= 0) return { ok: false, error: "Customers at the start must be above zero — churn divides by it." };
  if (lost < 0) return { ok: false, error: "Customers lost can't be negative. (A gain goes in the win column, not here.)" };
  if (lost > start) return { ok: false, error: "Lost can't exceed the starting count — you can't lose customers you never had." };
  return { ok: true, ratePct: (lost / start) * 100, kept: start - lost };
}

export interface LtvResult {
  /** Expected customer lifetime in months: 1 ÷ monthly churn. */
  lifetimeMonths: number;
  ltv: number;
}

/** LTV = (monthly revenue per account × gross margin) ÷ monthly churn rate. */
export function computeLtv(arpaRaw: string, marginRaw: string, churnRaw: string): Ok<LtvResult> | Fail {
  const arpa = parseNum(arpaRaw);
  const margin = parseNum(marginRaw);
  const churn = parseNum(churnRaw);
  if (arpa === null || margin === null || churn === null)
    return { ok: false, error: "Enter numbers for revenue per account, gross margin, and monthly churn." };
  if (arpa < 0) return { ok: false, error: "Revenue per account can't be negative." };
  if (margin < 0 || margin > 100) return { ok: false, error: "Gross margin is a percent — keep it between 0 and 100." };
  if (churn <= 0)
    return { ok: false, error: "Churn must be above zero — at zero churn the lifetime (and the LTV) is infinite, which is a lovely dream and useless math." };
  if (churn > 100) return { ok: false, error: "Monthly churn above 100% would mean losing more customers than exist." };
  const lifetimeMonths = 1 / (churn / 100);
  return { ok: true, lifetimeMonths, ltv: (arpa * (margin / 100)) / (churn / 100) };
}

export function ltvCacRatio(ltvRaw: string, cacRaw: string): Ok<{ ratio: number; verdict: string }> | Fail {
  const ltv = parseNum(ltvRaw);
  const cac = parseNum(cacRaw);
  if (ltv === null || cac === null) return { ok: false, error: "Enter numbers for LTV and CAC." };
  if (cac <= 0) return { ok: false, error: "CAC must be above zero — the ratio divides by it, and customers are never truly free to win." };
  if (ltv < 0) return { ok: false, error: "LTV can't be negative." };
  const ratio = ltv / cac;
  const verdict =
    ratio < 1
      ? "Under 1: each customer costs more to win than they ever pay back. The model loses money on every sale."
      : ratio < 3
        ? "Between 1 and 3: customers pay back their cost, but thinly — the classic 'growing broke' zone. Push LTV up or CAC down before scaling spend."
        : "3 or above: the textbook healthy band — each customer returns at least three times their acquisition cost. (Above ~5 often means you're under-investing in growth.)";
  return { ok: true, ratio, verdict };
}

/* ------------------------------ launch checklist --------------------------- */

export interface LaunchSection {
  id: string;
  title: string;
  items: string[];
}

/** Platform-neutral launch runbook — shaped by every launch site, owned by none. */
export const LAUNCH_SECTIONS: LaunchSection[] = [
  {
    id: "positioning",
    title: "Positioning",
    items: [
      "One-sentence pitch a stranger can repeat back",
      "The specific person this is for, named",
      "The painful alternative it replaces, named",
      "Three proof points (numbers, quotes, or demos) — gathered, not hoped for",
      "The honest 'not for you if…' line written down",
    ],
  },
  {
    id: "assets",
    title: "Assets & listing copy",
    items: [
      "Name, tagline, and short + long descriptions written",
      "Screenshots or demo GIF captured at real sizes",
      "Logo / icon / social card exported",
      "Pricing page (or 'free' story) says one clear thing",
      "FAQ answers the five questions every launch gets",
    ],
  },
  {
    id: "readiness",
    title: "Product readiness",
    items: [
      "The first-run path walked by someone who didn't build it",
      "Empty states, error states, and slow-network states checked",
      "Signup / checkout / core action tested end to end, twice",
      "Analytics events firing for the actions the launch will be judged on",
      "A rollback or pause plan exists and is written down",
    ],
  },
  {
    id: "support",
    title: "Support readiness",
    items: [
      "One obvious place to report a problem, monitored on launch day",
      "Canned replies drafted for the ten likeliest questions",
      "Known-issues list published before users find them first",
      "A human assigned to the inbox for the first 48 hours",
    ],
  },
  {
    id: "measurement",
    title: "Measurement",
    items: [
      "The one number that decides if the launch worked, chosen in advance",
      "Baseline for that number recorded before launch",
      "Dashboard or query saved where the team actually looks",
      "A review date on the calendar (day 2, day 7, day 30)",
    ],
  },
  {
    id: "launch-day",
    title: "Launch day",
    items: [
      "Submission / post scheduled for the audience's morning, not yours",
      "Announcement copy adapted per channel — not copy-pasted everywhere",
      "Maker comment / first reply drafted (the story, the ask, the thanks)",
      "Friends-and-family messages ready, with the exact link to share",
      "Nothing else on the calendar that can steal launch day",
    ],
  },
];

export function launchProgress(checked: Record<string, boolean>): { done: number; total: number; pct: number } {
  let total = 0;
  let done = 0;
  for (const s of LAUNCH_SECTIONS) {
    s.items.forEach((_, i) => {
      total += 1;
      if (checked[`${s.id}:${i}`]) done += 1;
    });
  }
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function launchChecklistToMarkdown(checked: Record<string, boolean>, title: string): string {
  const parts = [`# ${title.trim() || "Launch checklist"}`];
  for (const s of LAUNCH_SECTIONS) {
    const body = s.items.map((item, i) => `- [${checked[`${s.id}:${i}`] ? "x" : " "}] ${item}`).join("\n");
    parts.push(`## ${s.title}\n\n${body}`);
  }
  parts.push("---\n\nMade with lousuper.dev");
  return parts.join("\n\n") + "\n";
}
