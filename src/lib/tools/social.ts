/**
 * Social Media shelf — pure logic for the Creators workshop.
 *
 * HOUSE BOUNDARY (absolute): no posting automation, no account credentials,
 * no scraping, no platform logins. Everything here works on what the creator
 * types or pastes locally. Persistence (in the components) is localStorage
 * only.
 */

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function todayString(from: Date = new Date()): string {
  const y = from.getFullYear();
  const m = String(from.getMonth() + 1).padStart(2, "0");
  const d = String(from.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ------------------------------------------------------------------ */
/* 1. Link in bio                                                      */
/* ------------------------------------------------------------------ */

export interface LinkItem {
  id: string;
  label: string;
  url: string;
  note?: string;
}

export interface LinkProfile {
  name: string;
  tagline: string;
  location?: string;
  avatarInitials?: string;
  themeId: string;
  showCredit: boolean;
  links: LinkItem[];
}

export interface LinkTheme {
  id: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
  card: string;
}

export const LINK_THEMES: LinkTheme[] = [
  { id: "midnight", label: "Midnight Neon", bg: "#0b0b12", fg: "#f4f4f8", accent: "#22d3ee", card: "#17171f" },
  { id: "sunset", label: "Sunset Studio", bg: "#1d0f14", fg: "#fff4ec", accent: "#fb923c", card: "#2c1a20" },
  { id: "meadow", label: "Meadow", bg: "#0d1710", fg: "#eef7ee", accent: "#4ade80", card: "#18271c" },
  { id: "paper", label: "Clean Paper", bg: "#faf7f2", fg: "#1c1917", accent: "#7c3aed", card: "#ffffff" },
  { id: "rose", label: "Rose Gold", bg: "#170d12", fg: "#fdf2f8", accent: "#f472b6", card: "#26141d" },
];

export function getLinkTheme(themeId: string): LinkTheme {
  return LINK_THEMES.find((t) => t.id === themeId) ?? LINK_THEMES[0];
}

/**
 * Only http:, https: and mailto: links are allowed. This rejects
 * javascript:, data:, vbscript:, protocol-relative ("//evil…") and
 * scheme-relative tricks, plus anything with whitespace/control tricks.
 */
export function isSafeUrl(url: string): boolean {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (trimmed.startsWith("//")) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("mailto:")) {
    return trimmed.length > "mailto:".length && !trimmed.slice(7).includes(":");
  }
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.length > 0;
    } catch {
      return false;
    }
  }
  return false;
}

export function validateLinkProfile(profile: LinkProfile): string[] {
  const problems: string[] = [];
  if (!profile.name.trim()) problems.push("Add your name — it is the heading of your page.");
  if (!profile.tagline.trim()) problems.push("Add a tagline so visitors know what you make.");
  if (profile.links.length === 0) problems.push("Add at least one link.");
  profile.links.forEach((link, i) => {
    if (!link.label.trim()) problems.push(`Link ${i + 1} needs a label — the button text people tap.`);
    if (!link.url.trim()) problems.push(`Link ${i + 1} ("${link.label || "untitled"}") needs a web address.`);
    else if (!isSafeUrl(link.url))
      problems.push(
        `Link ${i + 1} ("${link.label || "untitled"}") has an address we cannot use. Links must start with https://, http:// or mailto:.`
      );
  });
  return problems;
}

export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Builds a COMPLETE, self-contained HTML document: inline <style>, zero
 * external requests, responsive and accessible. Every user string is
 * HTML-escaped, and links with unsafe addresses are dropped.
 */
export function buildLinkPage(profile: LinkProfile): string {
  const theme = getLinkTheme(profile.themeId);
  const name = escapeHtml(profile.name.trim() || "Your name");
  const tagline = escapeHtml(profile.tagline.trim());
  const location = profile.location?.trim() ? escapeHtml(profile.location.trim()) : "";
  const initials = escapeHtml((profile.avatarInitials?.trim() || initialsFor(profile.name)).slice(0, 3));
  const safeLinks = profile.links.filter((l) => isSafeUrl(l.url) && l.label.trim().length > 0);
  const linksHtml = safeLinks
    .map((link) => {
      const note = link.note?.trim()
        ? `<span class="note">${escapeHtml(link.note.trim())}</span>`
        : "";
      return `      <a class="link" href="${escapeHtml(link.url.trim())}"><span class="label">${escapeHtml(link.label.trim())}</span>${note}</a>`;
    })
    .join("\n");
  const credit = profile.showCredit
    ? `\n    <footer class="credit">Made with lousuper.dev</footer>`
    : "";
  const locationHtml = location ? `\n      <p class="location">${location}</p>` : "";
  const taglineHtml = tagline ? `\n      <p class="tagline">${tagline}</p>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} — links</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: ${theme.bg}; color: ${theme.fg}; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; display: flex; justify-content: center; padding: 40px 16px; }
  main { width: 100%; max-width: 480px; text-align: center; }
  .avatar { width: 88px; height: 88px; margin: 0 auto 16px; border-radius: 9999px; background: ${theme.accent}; color: ${theme.bg}; display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 700; letter-spacing: 1px; }
  h1 { font-size: 26px; margin: 0 0 6px; line-height: 1.2; }
  .tagline { margin: 0 0 4px; font-size: 16px; opacity: 0.85; }
  .location { margin: 0 0 8px; font-size: 14px; opacity: 0.65; }
  .links { display: flex; flex-direction: column; gap: 12px; margin-top: 24px; }
  .link { display: block; background: ${theme.card}; color: ${theme.fg}; border: 1px solid ${theme.accent}; border-radius: 12px; padding: 14px 18px; text-decoration: none; transition: transform 0.12s ease, border-color 0.12s ease; }
  .link:hover, .link:focus-visible { transform: translateY(-1px); outline: 2px solid ${theme.accent}; outline-offset: 2px; }
  .link .label { display: block; font-size: 16px; font-weight: 600; }
  .link .note { display: block; font-size: 13px; opacity: 0.7; margin-top: 2px; }
  .credit { margin-top: 32px; font-size: 12px; opacity: 0.55; }
  @media (prefers-reduced-motion: reduce) { .link { transition: none; } }
</style>
</head>
<body>
  <main>
    <div class="avatar" aria-hidden="true">${initials}</div>
    <header>
      <h1>${name}</h1>${taglineHtml}${locationHtml}
    </header>
    <nav class="links" aria-label="Links">
${linksHtml}
    </nav>${credit}
  </main>
</body>
</html>
`;
}

/* ------------------------------------------------------------------ */
/* 2. Content planner                                                  */
/* ------------------------------------------------------------------ */

export const PLATFORMS = [
  "Instagram",
  "TikTok",
  "X",
  "YouTube",
  "LinkedIn",
  "Threads",
  "Bluesky",
  "Other",
] as const;

export type PlanStatus = "idea" | "draft" | "scheduled" | "posted";
export const PLAN_STATUSES: PlanStatus[] = ["idea", "draft", "scheduled", "posted"];

export interface PlanItem {
  id: string;
  title: string;
  platform: string;
  date: string; // YYYY-MM-DD
  status: PlanStatus;
  notes: string;
}

export interface MonthCell {
  date: string;
  inMonth: boolean;
}

function fmtUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Weeks starting Monday, 5–6 rows of full 7-day weeks covering the month.
 * Example: Feb 2026 starts on a Sunday, so the first cell is Mon Jan 26 2026.
 */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const dow = first.getUTCDay(); // 0 = Sunday
  const offset = (dow + 6) % 7; // days back to Monday
  const start = new Date(Date.UTC(year, month, 1 - offset));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const rows = Math.ceil((offset + daysInMonth) / 7);
  const weeks: MonthCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const week: MonthCell[] = [];
    for (let c = 0; c < 7; c++) {
      const d = new Date(start.getTime() + (r * 7 + c) * 86_400_000);
      week.push({ date: fmtUTC(d), inMonth: d.getUTCMonth() === month && d.getUTCFullYear() === year });
    }
    weeks.push(week);
  }
  return weeks;
}

export function itemsOn(items: PlanItem[], date: string): PlanItem[] {
  return items.filter((i) => i.date === date);
}

export function exportPlan(items: PlanItem[]): string {
  return JSON.stringify({ items }, null, 2);
}

function validatePlanItem(raw: unknown, index: number): { item?: PlanItem; error?: string } {
  if (typeof raw !== "object" || raw === null)
    return { error: `Item ${index + 1} is not an object — the file may be damaged.` };
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id)
    return { error: `Item ${index + 1} is missing its id.` };
  if (typeof o.title !== "string")
    return { error: `Item ${index + 1} is missing its title.` };
  if (typeof o.platform !== "string" || !(PLATFORMS as readonly string[]).includes(o.platform))
    return { error: `Item ${index + 1} ("${o.title || "untitled"}") has a platform we do not recognise.` };
  if (typeof o.date !== "string" || !isValidDateString(o.date))
    return { error: `Item ${index + 1} ("${o.title || "untitled"}") has a date that is not YYYY-MM-DD.` };
  if (typeof o.status !== "string" || !(PLAN_STATUSES as string[]).includes(o.status))
    return { error: `Item ${index + 1} ("${o.title || "untitled"}") has a status we do not recognise.` };
  if (o.notes !== undefined && typeof o.notes !== "string")
    return { error: `Item ${index + 1} ("${o.title || "untitled"}") has notes that are not text.` };
  return {
    item: {
      id: o.id,
      title: o.title,
      platform: o.platform,
      date: o.date,
      status: o.status as PlanStatus,
      notes: typeof o.notes === "string" ? o.notes : "",
    },
  };
}

export function importPlan(text: string): { items?: PlanItem[]; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "That file is not valid JSON, so nothing was imported. Export a plan from this tool and try again." };
  }
  const list: unknown[] | null = Array.isArray(parsed)
    ? (parsed as unknown[])
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items
      : null;
  if (!list) return { error: "That JSON does not contain a list of plan items, so nothing was imported." };
  const items: PlanItem[] = [];
  for (let i = 0; i < list.length; i++) {
    const v = validatePlanItem(list[i], i);
    if (v.error || !v.item) return { error: v.error ?? "That file could not be imported." };
    items.push(v.item);
  }
  return { items };
}

export function planToCsv(items: PlanItem[]): string {
  const header = "id,title,platform,date,status,notes";
  const rows = items.map((i) =>
    [i.id, i.title, i.platform, i.date, i.status, i.notes].map((v) => csvCell(String(v))).join(",")
  );
  return [header, ...rows].join("\n") + "\n";
}

/* ------------------------------------------------------------------ */
/* 3. Caption studio                                                   */
/* ------------------------------------------------------------------ */

export const PLATFORM_LIMITS: { id: string; label: string; caption: number }[] = [
  { id: "x", label: "X", caption: 280 },
  { id: "threads", label: "Threads", caption: 500 },
  { id: "bluesky", label: "Bluesky", caption: 300 },
  { id: "instagram", label: "Instagram", caption: 2200 },
  { id: "tiktok", label: "TikTok", caption: 2200 },
  { id: "linkedin", label: "LinkedIn", caption: 3000 },
];

export const HOOK_LIBRARY: { category: string; hooks: string[] }[] = [
  {
    category: "Questions",
    hooks: [
      "What is the one thing you wish someone had told you on day one?",
      "Be honest — have you ever tried this and given up halfway?",
      "Which one would you pick, and why is everyone else wrong?",
      "What would you do differently if you started again today?",
      "Can we talk about the part nobody posts about?",
      "If you could only keep one of these, which survives?",
    ],
  },
  {
    category: "Hot takes",
    hooks: [
      "Unpopular opinion: the beginner advice everyone repeats is backwards.",
      "Stop doing the polished version. The rough version works better.",
      "Nobody needs more gear. Everybody needs more reps.",
      "The algorithm is not the problem. The first three seconds are.",
      "Your niche is not too crowded. Your opening line is too safe.",
      "Consistency beats talent here, and it is not close.",
    ],
  },
  {
    category: "Tutorials",
    hooks: [
      "Three steps, no fluff — here is exactly how I do it.",
      "Save this: the checklist I run before every single post.",
      "I broke this into the smallest steps possible so you can copy it today.",
      "Watch the mistake at step two — almost everyone makes it.",
      "This takes four minutes once you know the order.",
      "Beginner-friendly version, with the exact settings I use.",
    ],
  },
  {
    category: "Storytelling",
    hooks: [
      "A year ago I nearly deleted this whole account. Then this happened.",
      "The post that changed everything started as a note I almost threw away.",
      "I was embarrassed to share this. Sharing it anyway.",
      "Day one versus today — the difference is smaller and bigger than you think.",
      "The comment that stopped me mid-scroll, and what I did next.",
      "This failed three times before it worked once. Here is the fourth try.",
    ],
  },
  {
    category: "Mistakes & lessons",
    hooks: [
      "I wasted a month on this mistake so you do not have to.",
      "The lesson cost me followers, money and one very awkward email.",
      "Everything I got wrong in my first ninety days, in order.",
      "I believed this myth for a year. Here is what actually happened.",
      "My worst-performing post taught me more than my best one.",
      "If your numbers stalled, check this before you blame the platform.",
    ],
  },
  {
    category: "Behind the scenes",
    hooks: [
      "The unglamorous setup behind the shot everyone asks about.",
      "What this post looked like before the edit — swipe for the mess.",
      "My real workflow, including the part I usually crop out.",
      "One hour of work for nine seconds of video. Worth it?",
      "The tools on my desk are not the ones you expect.",
      "How a rough idea on Tuesday becomes Friday's post.",
    ],
  },
];

export const HASHTAG_SETS: { niche: string; tags: string[] }[] = [
  {
    niche: "Photography",
    tags: ["#photography", "#photooftheday", "#photographer", "#shotonfilm", "#streetphotography", "#portraitphotography", "#goldenhour", "#lightroomedits", "#cameragear", "#phototips", "#visualstorytelling", "#behindthelens"],
  },
  {
    niche: "Fitness",
    tags: ["#fitnessjourney", "#gymlife", "#workoutmotivation", "#strengthtraining", "#fitnesscoach", "#trainhard", "#healthylifestyle", "#personaltrainer", "#fitfam", "#progressnotperfection", "#morningworkout", "#gymtips"],
  },
  {
    niche: "Food & cooking",
    tags: ["#foodie", "#homecooking", "#easyrecipes", "#foodphotography", "#mealprep", "#comfortfood", "#recipeshare", "#instafood", "#cookingathome", "#weeknightdinner", "#bakingfromscratch", "#foodblogger"],
  },
  {
    niche: "Beauty",
    tags: ["#beautytips", "#makeuptutorial", "#skincareroutine", "#beautyblogger", "#grwm", "#makeuplover", "#skincarecommunity", "#cleanbeauty", "#makeuphacks", "#glowup", "#beautyroutine", "#selfcare"],
  },
  {
    niche: "Small business",
    tags: ["#smallbusiness", "#shoplocal", "#supportsmallbusiness", "#entrepreneurlife", "#smallbusinessowner", "#handmadewithlove", "#shopsmall", "#businessowner", "#makersgonnamake", "#womeninbusiness", "#smallbiztips", "#behindthebusiness"],
  },
  {
    niche: "Travel",
    tags: ["#travelgram", "#wanderlust", "#travelphotography", "#hiddenGems", "#travelblogger", "#slowtravel", "#budgettravel", "#solotravel", "#roadtrip", "#travelguide", "#passportready", "#exploremore"],
  },
  {
    niche: "Gaming",
    tags: ["#gaming", "#gamerlife", "#indiegames", "#gamingcommunity", "#streamer", "#retrogaming", "#gamingsetup", "#twitchstreamer", "#videogames", "#gamenight", "#speedrun", "#cozygames"],
  },
];

/**
 * Splits a caption into its body and a trailing hashtag block. The block is
 * the run of hashtag tokens at the very end of the caption (they may span
 * several lines); hashtags used mid-sentence stay in the body.
 */
export function splitHashtags(caption: string): { body: string; hashtags: string } {
  const trimmed = caption.trim();
  if (!trimmed) return { body: "", hashtags: "" };
  const tokens = trimmed.split(/\s+/);
  const trailing: string[] = [];
  while (tokens.length > 0 && /^#[\p{L}\p{N}_]+$/u.test(tokens[tokens.length - 1])) {
    trailing.unshift(tokens.pop() as string);
  }
  if (trailing.length === 0) return { body: trimmed, hashtags: "" };
  return { body: tokens.join(" "), hashtags: trailing.join(" ") };
}

export function captionStats(text: string): { chars: number; words: number; hashtags: number; mentions: number } {
  const trimmed = text.trim();
  return {
    chars: text.length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    hashtags: (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length,
    mentions: (text.match(/@[\p{L}\p{N}_]+/gu) ?? []).length,
  };
}

/* ------------------------------------------------------------------ */
/* 4. Thread splitter                                                  */
/* ------------------------------------------------------------------ */

export type ThreadNumberingStyle = "paren" | "slash" | "none";

export const THREAD_LIMITS: { id: string; label: string; caption: number }[] = PLATFORM_LIMITS.filter(
  (p) => p.id === "x" || p.id === "threads" || p.id === "bluesky"
);

function suffixFor(index: number, total: number, style: ThreadNumberingStyle): string {
  if (style === "none" || total <= 1) return "";
  if (style === "paren") return ` (${index + 1}/${total})`;
  return ` ${index + 1}/${total}`;
}

function maxSuffixWidth(total: number, style: ThreadNumberingStyle): number {
  if (style === "none" || total <= 1) return 0;
  return suffixFor(total - 1, total, style).length;
}

function chunkWords(normalized: string, budget: number): string[] {
  const words = normalized.split(" ");
  const chunks: string[] = [];
  let current = "";
  const flush = () => {
    if (current) {
      chunks.push(current);
      current = "";
    }
  };
  for (const word of words) {
    if (word.length > budget) {
      flush();
      let rest = word;
      while (rest.length > budget) {
        chunks.push(rest.slice(0, budget));
        rest = rest.slice(budget);
      }
      current = rest;
      continue;
    }
    if (!current) current = word;
    else if (current.length + 1 + word.length <= budget) current += " " + word;
    else {
      chunks.push(current);
      current = word;
    }
  }
  flush();
  return chunks;
}

/**
 * Splits text into posts of at most `limit` characters INCLUDING the
 * numbering suffix. Splits on word boundaries; a single word longer than
 * the budget is hard-split. The suffix width depends on the total count,
 * so splitting iterates until the count is stable (the 9 → 10 posts case,
 * where every suffix gets one character wider, is handled).
 */
export function splitThread(text: string, limit: number, style: ThreadNumberingStyle): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const safeLimit = Math.max(10, Math.floor(limit) || 280);
  let total = 1;
  let chunks: string[] = [];
  for (let iter = 0; iter < 12; iter++) {
    const budget = Math.max(1, safeLimit - maxSuffixWidth(total, style));
    chunks = chunkWords(normalized, budget);
    if (chunks.length === total) break;
    total = chunks.length;
  }
  return chunks.map((chunk, i) => chunk + suffixFor(i, chunks.length, style));
}

/* ------------------------------------------------------------------ */
/* 5. Repurpose engine                                                 */
/* ------------------------------------------------------------------ */

export interface RepurposeInput {
  idea: string;
  hook: string;
  points: string[];
  cta: string;
}

export interface RepurposedOutput {
  id: string;
  format: string;
  title: string;
  body: string;
}

export function repurpose(input: RepurposeInput): RepurposedOutput[] {
  const idea = input.idea.trim();
  const hook = input.hook.trim() || idea;
  const points = input.points.map((p) => p.trim()).filter(Boolean);
  const cta = input.cta.trim();
  const pointLines = points.map((p) => `• ${p}`).join("\n");
  const numberedPoints = points.map((p, i) => `${i + 1}. ${p}`).join("\n");

  const singleBody = [hook, idea, pointLines, cta].filter(Boolean).join("\n\n");

  const threadSource = [hook, idea, ...points, cta].filter(Boolean).join(" ");
  const threadPosts = splitThread(threadSource, 280, "paren");
  const threadBody = threadPosts.join("\n");

  const videoBody = [
    `Hook (0–3s): ${hook}`,
    `Setup (3–10s): ${idea}`,
    `Points (10–45s):\n${numberedPoints || "Walk through your main point, one beat at a time."}`,
    `Payoff (45–55s): Restate the one takeaway: ${idea}`,
    `CTA (last 5s): ${cta || "Follow for the next part."}`,
  ].join("\n\n");

  const frames = [
    `Frame 1 — The hook: ${hook}`,
    `Frame 2 — The setup: ${idea}`,
    points[0] ? `Frame 3 — Point one: ${points[0]}` : `Frame 3 — The problem, up close.`,
    points[1] ? `Frame 4 — Point two: ${points[1]}` : `Frame 4 — The turning point.`,
    `Frame 5 — The takeaway + CTA: ${cta || "Save this for later."}`,
  ];
  const storyBody = frames.join("\n");

  const newsletterBody = [
    `Subject idea: ${hook}`,
    ``,
    `Hi friend,`,
    ``,
    idea,
    ``,
    numberedPoints,
    ``,
    cta || "Hit reply and tell me your take — I read every one.",
  ]
    .filter((line, i, arr) => line !== "" || (arr[i - 1] !== "" && arr[i + 1] !== ""))
    .join("\n")
    .trim();

  return [
    { id: "single-post", format: "Single post", title: "Single post", body: singleBody },
    { id: "thread", format: "Thread", title: `Thread (${threadPosts.length} posts)`, body: threadBody },
    { id: "short-video", format: "Short-video script", title: "Short-video script (60 seconds)", body: videoBody },
    { id: "story", format: "Story sequence", title: "Story sequence (5 frames)", body: storyBody },
    { id: "newsletter", format: "Newsletter blurb", title: "Newsletter blurb", body: newsletterBody },
  ];
}

/* ------------------------------------------------------------------ */
/* 6. Giveaway picker                                                  */
/* ------------------------------------------------------------------ */

/** FNV-1a 32-bit hash of a string — the draw seed. */
export function hashSeed(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — small, fast, deterministic seeded RNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Parses entrants from pasted text. The rule: each non-empty line is ONE
 * entry. If a line starts with an @handle, the handle is the entry (the rest
 * of the line is treated as their comment). Otherwise the whole trimmed line
 * is the entry. When `keyword` is given, a line only counts if it contains
 * the keyword (case-insensitive). Entries are de-duplicated
 * case-insensitively, keeping first-seen order, and anything on the
 * `exclude` list (also case-insensitive, @ optional) is dropped.
 */
export function parseEntrants(text: string, opts?: { keyword?: string; exclude?: string[] }): string[] {
  const keyword = opts?.keyword?.trim().toLowerCase();
  const excluded = new Set(
    (opts?.exclude ?? []).map((e) => e.trim().toLowerCase().replace(/^@/, "")).filter(Boolean)
  );
  const seen = new Set<string>();
  const entrants: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (keyword && !line.toLowerCase().includes(keyword)) continue;
    const handleMatch = line.match(/^@[\p{L}\p{N}._]+/u);
    const entry = handleMatch ? handleMatch[0] : line;
    const key = entry.toLowerCase().replace(/^@/, "");
    if (excluded.has(key)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    entrants.push(entry);
  }
  return entrants;
}

export interface DrawResult {
  winner: string;
  index: number;
  seed: number;
  entrantCount: number;
}

/**
 * Fully deterministic draw: the same seed phrase + the same entrant list
 * (in the same order) always picks the same winner. Anyone with the seed,
 * the count and the winning index can reproduce it.
 */
export function drawWinner(entrants: string[], seedPhrase: string): DrawResult {
  const seed = hashSeed(seedPhrase);
  if (entrants.length === 0) return { winner: "", index: -1, seed, entrantCount: 0 };
  const rng = mulberry32(seed);
  const index = Math.floor(rng() * entrants.length);
  return { winner: entrants[index], index, seed, entrantCount: entrants.length };
}

/* ------------------------------------------------------------------ */
/* 7. Brand deal tracker                                               */
/* ------------------------------------------------------------------ */

export type DealStatus =
  | "pitched"
  | "negotiating"
  | "agreed"
  | "in-production"
  | "delivered"
  | "paid"
  | "dead";

export const DEAL_STATUSES: DealStatus[] = [
  "pitched",
  "negotiating",
  "agreed",
  "in-production",
  "delivered",
  "paid",
  "dead",
];

export interface Deal {
  id: string;
  brand: string;
  contact?: string;
  status: DealStatus;
  deliverables: string;
  /** Amount in the creator's own currency; `currency` is just a label. */
  amount: number;
  currency?: string;
  dueDate?: string;
  notes?: string;
}

export interface PipelineSummary {
  counts: Record<DealStatus, number>;
  pipelineValue: number;
  outstanding: number;
  collected: number;
  overdue: Deal[];
}

const PIPELINE_STATUSES: DealStatus[] = ["pitched", "negotiating", "agreed", "in-production"];
const OUTSTANDING_STATUSES: DealStatus[] = ["agreed", "in-production", "delivered"];

/**
 * Summarises the deal pipeline. `today` is injectable (YYYY-MM-DD string or
 * Date) so overdue math is testable; it defaults to the real today.
 */
export function pipelineSummary(deals: Deal[], today: string | Date = new Date()): PipelineSummary {
  const todayStr = typeof today === "string" ? today : todayString(today);
  const counts = Object.fromEntries(DEAL_STATUSES.map((s) => [s, 0])) as Record<DealStatus, number>;
  let pipelineValue = 0;
  let outstanding = 0;
  let collected = 0;
  const overdue: Deal[] = [];
  for (const deal of deals) {
    counts[deal.status] = (counts[deal.status] ?? 0) + 1;
    const amount = Number.isFinite(deal.amount) ? deal.amount : 0;
    if (PIPELINE_STATUSES.includes(deal.status)) pipelineValue += amount;
    if (OUTSTANDING_STATUSES.includes(deal.status)) outstanding += amount;
    if (deal.status === "paid") collected += amount;
    if (
      deal.dueDate &&
      isValidDateString(deal.dueDate) &&
      deal.dueDate < todayStr &&
      deal.status !== "paid" &&
      deal.status !== "dead"
    ) {
      overdue.push(deal);
    }
  }
  return { counts, pipelineValue, outstanding, collected, overdue };
}

export function exportDeals(deals: Deal[]): string {
  return JSON.stringify({ deals }, null, 2);
}

function validateDeal(raw: unknown, index: number): { deal?: Deal; error?: string } {
  if (typeof raw !== "object" || raw === null)
    return { error: `Deal ${index + 1} is not an object — the file may be damaged.` };
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return { error: `Deal ${index + 1} is missing its id.` };
  if (typeof o.brand !== "string" || !o.brand.trim())
    return { error: `Deal ${index + 1} is missing its brand name.` };
  if (typeof o.status !== "string" || !(DEAL_STATUSES as string[]).includes(o.status))
    return { error: `Deal ${index + 1} ("${o.brand}") has a status we do not recognise.` };
  if (typeof o.amount !== "number" || !Number.isFinite(o.amount))
    return { error: `Deal ${index + 1} ("${o.brand}") has an amount that is not a number.` };
  if (o.deliverables !== undefined && typeof o.deliverables !== "string")
    return { error: `Deal ${index + 1} ("${o.brand}") has deliverables that are not text.` };
  if (o.dueDate !== undefined && o.dueDate !== "" && (typeof o.dueDate !== "string" || !isValidDateString(o.dueDate)))
    return { error: `Deal ${index + 1} ("${o.brand}") has a due date that is not YYYY-MM-DD.` };
  for (const key of ["contact", "currency", "notes"] as const) {
    if (o[key] !== undefined && typeof o[key] !== "string")
      return { error: `Deal ${index + 1} ("${o.brand}") has a ${key} field that is not text.` };
  }
  return {
    deal: {
      id: o.id,
      brand: o.brand,
      contact: typeof o.contact === "string" ? o.contact : undefined,
      status: o.status as DealStatus,
      deliverables: typeof o.deliverables === "string" ? o.deliverables : "",
      amount: o.amount,
      currency: typeof o.currency === "string" ? o.currency : undefined,
      dueDate: typeof o.dueDate === "string" && o.dueDate ? o.dueDate : undefined,
      notes: typeof o.notes === "string" ? o.notes : undefined,
    },
  };
}

export function importDeals(text: string): { deals?: Deal[]; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "That file is not valid JSON, so nothing was imported. Export deals from this tool and try again." };
  }
  const list: unknown[] | null = Array.isArray(parsed)
    ? (parsed as unknown[])
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { deals?: unknown }).deals)
      ? (parsed as { deals: unknown[] }).deals
      : null;
  if (!list) return { error: "That JSON does not contain a list of deals, so nothing was imported." };
  const deals: Deal[] = [];
  for (let i = 0; i < list.length; i++) {
    const v = validateDeal(list[i], i);
    if (v.error || !v.deal) return { error: v.error ?? "That file could not be imported." };
    deals.push(v.deal);
  }
  return { deals };
}

export function dealsToCsv(deals: Deal[]): string {
  const header = "id,brand,contact,status,deliverables,amount,currency,dueDate,notes";
  const rows = deals.map((d) =>
    [d.id, d.brand, d.contact ?? "", d.status, d.deliverables, String(d.amount), d.currency ?? "", d.dueDate ?? "", d.notes ?? ""]
      .map((v) => csvCell(String(v)))
      .join(",")
  );
  return [header, ...rows].join("\n") + "\n";
}
