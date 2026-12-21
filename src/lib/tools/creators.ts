// Creators workshop logic — PRESS KIT (media kit generator) and
// PRICE TAG (influencer rate calculator). Pure functions live here so the
// rate math and kit helpers are testable; the components are thin shells.
// Everything is manual entry by design: no platform APIs, no scraping.

const num = (v: number, fallback = 0): number => (Number.isFinite(v) ? v : fallback);

// ----------------------------------------------------------------------
// Shared canvas helper
// ----------------------------------------------------------------------

/** Greedy word wrap against a caller-supplied measure function (canvas
 *  measureText in the browser, a stub in tests). Long words are hard-split. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth || !line) {
        if (measure(candidate) > maxWidth && !line) {
          // Single word wider than the box: hard-split it.
          let rest = word;
          while (measure(rest) > maxWidth && rest.length > 1) {
            let cut = rest.length - 1;
            while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
            lines.push(rest.slice(0, cut));
            rest = rest.slice(cut);
          }
          line = rest;
        } else {
          line = candidate;
        }
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

// ----------------------------------------------------------------------
// PRESS KIT — media kit data
// ----------------------------------------------------------------------

export interface KitStat {
  id: string;
  platform: string;
  /** Follower count as typed (a number, or free text like "128K"). */
  followers: string;
  /** Engagement as typed (e.g. "4.2%"). */
  engagement: string;
}

export interface KitRate {
  id: string;
  deliverable: string;
  price: string;
}

export interface MediaKitData {
  name: string;
  handle: string;
  tagline: string;
  location: string;
  email: string;
  website: string;
  bio: string;
  audienceNotes: string;
  stats: KitStat[];
  rates: KitRate[];
  /** The creator-wedge brand credit — on by default, removable in one tap. */
  showCredit: boolean;
}

export const PLATFORM_PRESETS = [
  "Instagram",
  "TikTok",
  "YouTube",
  "X (Twitter)",
  "Twitch",
  "Threads",
  "Podcast",
  "Newsletter",
  "Blog",
] as const;

export const MAX_KIT_STATS = 6;
export const MAX_KIT_RATES = 8;

/** Clearly-fake starter data — the first thing a visitor sees, labeled as a sample. */
export const SAMPLE_MEDIA_KIT: MediaKitData = {
  name: "Alex Rivers",
  handle: "@alxrivers.sample",
  tagline: "SAMPLE KIT — replace everything here with your own numbers",
  location: "Austin, TX (sample)",
  email: "brands@example.com",
  website: "example.com/alexrivers",
  bio: "Sample bio: a creator who posts three times a week about desk setups, mechanical keyboards, and the coffee that fuels both. Every figure on this sheet is made up — type your real ones over it.",
  audienceNotes: "Sample audience notes: mostly 25–34, split evenly, top cities Austin / Chicago / Toronto. Brands keep coming back for the Friday build series.",
  stats: [
    { id: "s1", platform: "Instagram", followers: "128000", engagement: "4.2%" },
    { id: "s2", platform: "TikTok", followers: "342000", engagement: "6.8%" },
    { id: "s3", platform: "YouTube", followers: "86000", engagement: "3.1%" },
  ],
  rates: [
    { id: "r1", deliverable: "Sponsored post (feed)", price: "$1,500" },
    { id: "r2", deliverable: "Short-form video (Reel / TikTok)", price: "$2,200" },
    { id: "r3", deliverable: "Story set (3 frames)", price: "$600" },
    { id: "r4", deliverable: "Dedicated long-form video", price: "$4,500" },
  ],
  showCredit: true,
};

/** Compact-format a typed follower count: "128000" → "128K", "1500000" → "1.5M".
 *  Free text ("lots", "128K") passes through untouched. */
export function formatFollowersInput(raw: string): string {
  const cleaned = raw.replace(/[,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return raw.trim();
  const n = Number(cleaned);
  if (n < 1000) return String(Math.round(n));
  const units: [number, string][] = [
    [1_000_000_000, "B"],
    [1_000_000, "M"],
    [1_000, "K"],
  ];
  for (const [value, suffix] of units) {
    if (n >= value) {
      const scaled = n / value;
      const text = scaled >= 100 ? String(Math.round(scaled)) : String(Math.round(scaled * 10) / 10).replace(/\.0$/, "");
      return `${text}${suffix}`;
    }
  }
  return String(Math.round(n));
}

export function addKitStat(stats: KitStat[], id: string): KitStat[] {
  if (stats.length >= MAX_KIT_STATS) return stats;
  return [...stats, { id, platform: "Instagram", followers: "", engagement: "" }];
}

export function removeKitStat(stats: KitStat[], id: string): KitStat[] {
  return stats.filter((s) => s.id !== id);
}

export function updateKitStat(stats: KitStat[], id: string, patch: Partial<KitStat>): KitStat[] {
  return stats.map((s) => (s.id === id ? { ...s, ...patch, id: s.id } : s));
}

export function addKitRate(rates: KitRate[], id: string): KitRate[] {
  if (rates.length >= MAX_KIT_RATES) return rates;
  return [...rates, { id, deliverable: "", price: "" }];
}

export function removeKitRate(rates: KitRate[], id: string): KitRate[] {
  return rates.filter((r) => r.id !== id);
}

export function updateKitRate(rates: KitRate[], id: string, patch: Partial<KitRate>): KitRate[] {
  return rates.map((r) => (r.id === id ? { ...r, ...patch, id: r.id } : r));
}

/** Plain-text version of the kit, for pasting into an email or DM. */
export function mediaKitToText(data: MediaKitData): string {
  const lines: string[] = [];
  lines.push(data.name || "Your name");
  if (data.handle) lines.push(data.handle);
  if (data.tagline) lines.push(data.tagline);
  lines.push("");
  if (data.bio) lines.push(data.bio, "");
  if (data.stats.length) {
    lines.push("AUDIENCE");
    for (const s of data.stats) {
      const bits = [s.platform, formatFollowersInput(s.followers) && `${formatFollowersInput(s.followers)} followers`, s.engagement && `${s.engagement} engagement`].filter(Boolean);
      lines.push(`- ${bits.join(" · ")}`);
    }
    lines.push("");
  }
  if (data.audienceNotes) lines.push(data.audienceNotes, "");
  if (data.rates.length) {
    lines.push("RATES");
    for (const r of data.rates) lines.push(`- ${r.deliverable || "Deliverable"}: ${r.price || "—"}`);
    lines.push("");
  }
  const contact = [data.email, data.website, data.location].filter(Boolean).join(" · ");
  if (contact) lines.push(`Contact: ${contact}`);
  if (data.showCredit) lines.push("", "Made with lousuper.dev");
  return lines.join("\n");
}

// ----------------------------------------------------------------------
// PRICE TAG — influencer rate calculator
// ----------------------------------------------------------------------

export type RatePlatform = "instagram" | "tiktok" | "youtube" | "x" | "twitch";
export type ContentType = "story" | "post" | "short-video" | "long-video" | "live";
export type TierId = "nano" | "micro" | "mid" | "macro" | "mega";

export const PLATFORM_LABELS: Record<RatePlatform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X (Twitter)",
  twitch: "Twitch",
};

export const CONTENT_LABELS: Record<ContentType, string> = {
  story: "Story / ephemeral",
  post: "Feed post (static or carousel)",
  "short-video": "Short-form video (Reel / TikTok / Short)",
  "long-video": "Long-form video",
  live: "Live stream segment",
};

export const USAGE_OPTIONS = [
  { id: "none", label: "Organic only (no paid usage)" },
  { id: "3", label: "3 months of paid usage" },
  { id: "6", label: "6 months of paid usage" },
  { id: "12", label: "12 months of paid usage" },
  { id: "perpetual", label: "Perpetual / in perpetuity" },
] as const;

export const EXCLUSIVITY_OPTIONS = [
  { id: "none", label: "No exclusivity" },
  { id: "30", label: "30 days category exclusivity" },
  { id: "90", label: "90 days category exclusivity" },
] as const;

export interface RateBenchmarks {
  /** Dollars per follower for a base deliverable, by tier. Editable starting points. */
  perFollower: Record<TierId, number>;
  platformMultiplier: Record<RatePlatform, number>;
  contentMultiplier: Record<ContentType, number>;
  usageMultiplier: Record<string, number>;
  exclusivityMultiplier: Record<string, number>;
  /** The "typical" engagement rate the creator's rate is compared against. */
  engagementBaselinePct: number;
  engagementFloor: number;
  engagementCap: number;
  rangeLowFactor: number;
  rangeHighFactor: number;
}

export const DEFAULT_BENCHMARKS: RateBenchmarks = {
  perFollower: { nano: 0.05, micro: 0.04, mid: 0.03, macro: 0.025, mega: 0.02 },
  platformMultiplier: { instagram: 1.0, tiktok: 0.9, youtube: 1.6, x: 0.6, twitch: 1.1 },
  contentMultiplier: { story: 0.4, post: 1.0, "short-video": 1.5, "long-video": 2.5, live: 2.0 },
  usageMultiplier: { none: 1.0, "3": 1.3, "6": 1.5, "12": 1.75, perpetual: 2.5 },
  exclusivityMultiplier: { none: 1.0, "30": 1.25, "90": 1.5 },
  engagementBaselinePct: 3,
  engagementFloor: 0.5,
  engagementCap: 2.5,
  rangeLowFactor: 0.8,
  rangeHighFactor: 1.25,
};

export interface RateInputs {
  platform: RatePlatform;
  followers: number;
  engagementRatePct: number;
  contentType: ContentType;
  usage: string;
  exclusivity: string;
}

export const DEFAULT_RATE_INPUTS: RateInputs = {
  platform: "instagram",
  followers: 85000,
  engagementRatePct: 4.5,
  contentType: "short-video",
  usage: "3",
  exclusivity: "none",
};

export interface Tier {
  id: TierId;
  label: string;
  rangeLabel: string;
}

export function followerTier(followers: number): Tier {
  const f = Math.max(0, num(followers));
  if (f < 10_000) return { id: "nano", label: "Nano", rangeLabel: "under 10K followers" };
  if (f < 100_000) return { id: "micro", label: "Micro", rangeLabel: "10K–100K followers" };
  if (f < 500_000) return { id: "mid", label: "Mid-tier", rangeLabel: "100K–500K followers" };
  if (f < 1_000_000) return { id: "macro", label: "Macro", rangeLabel: "500K–1M followers" };
  return { id: "mega", label: "Mega", rangeLabel: "1M+ followers" };
}

/** Round a money figure to a number a human would actually quote:
 *  nearest $5 under $100, nearest $25 under $1,000, nearest $100 above. */
export function roundMoney(v: number): number {
  const n = Math.max(0, num(v));
  if (n < 100) return Math.round(n / 5) * 5;
  if (n < 1000) return Math.round(n / 25) * 25;
  return Math.round(n / 100) * 100;
}

export function formatMoney(v: number): string {
  return `$${Math.round(num(v)).toLocaleString("en-US")}`;
}

export interface RateStep {
  label: string;
  detail: string;
  amount: number;
}

export interface RateResult {
  tier: Tier;
  engagementMultiplier: number;
  estimate: number;
  low: number;
  high: number;
  steps: RateStep[];
}

export function calculateRate(inputs: RateInputs, b: RateBenchmarks): RateResult {
  const followers = Math.max(0, num(inputs.followers));
  const tier = followerTier(followers);
  const perFollower = num(b.perFollower[tier.id]);
  const steps: RateStep[] = [];

  const base = followers * perFollower;
  steps.push({
    label: "Base rate",
    detail: `${followers.toLocaleString("en-US")} followers × $${perFollower.toFixed(3)}/follower — the ${tier.label.toLowerCase()} tier starting point (${tier.rangeLabel})`,
    amount: base,
  });

  const platformMult = num(b.platformMultiplier[inputs.platform], 1);
  const afterPlatform = base * platformMult;
  steps.push({
    label: "Platform",
    detail: `× ${platformMult} for ${PLATFORM_LABELS[inputs.platform]}`,
    amount: afterPlatform,
  });

  const contentMult = num(b.contentMultiplier[inputs.contentType], 1);
  const afterContent = afterPlatform * contentMult;
  steps.push({
    label: "Content type",
    detail: `× ${contentMult} for ${CONTENT_LABELS[inputs.contentType].toLowerCase()}`,
    amount: afterContent,
  });

  const baseline = num(b.engagementBaselinePct, 3) || 3;
  const rawEngagement = num(inputs.engagementRatePct) / baseline;
  const engagementMultiplier = Math.min(num(b.engagementCap, 2.5), Math.max(num(b.engagementFloor, 0.5), rawEngagement));
  const afterEngagement = afterContent * engagementMultiplier;
  steps.push({
    label: "Engagement",
    detail: `Your ${num(inputs.engagementRatePct)}% engagement against a ${baseline}% typical baseline → ×${engagementMultiplier.toFixed(2)} (kept between ×${num(b.engagementFloor, 0.5)} and ×${num(b.engagementCap, 2.5)} so one viral month can't wreck the math)`,
    amount: afterEngagement,
  });

  const usageMult = num(b.usageMultiplier[inputs.usage], 1);
  const afterUsage = afterEngagement * usageMult;
  const usageLabel = USAGE_OPTIONS.find((o) => o.id === inputs.usage)?.label ?? "Organic only";
  steps.push({
    label: "Usage rights",
    detail: `× ${usageMult} — ${usageLabel.toLowerCase()}. Usage is where creators most often undercharge: the post is the cheap part, the brand re-running it as an ad is the valuable part`,
    amount: afterUsage,
  });

  const exclMult = num(b.exclusivityMultiplier[inputs.exclusivity], 1);
  const afterExclusivity = afterUsage * exclMult;
  const exclLabel = EXCLUSIVITY_OPTIONS.find((o) => o.id === inputs.exclusivity)?.label ?? "No exclusivity";
  steps.push({
    label: "Exclusivity",
    detail: `× ${exclMult} — ${exclLabel.toLowerCase()}. Exclusivity means turning down the brand's competitors, and that costs money`,
    amount: afterExclusivity,
  });

  const estimate = roundMoney(afterExclusivity);
  // Derive the range from the unrounded figure so rounding the estimate
  // first can't collapse the range to a single point at small amounts.
  const low = Math.min(roundMoney(afterExclusivity * num(b.rangeLowFactor, 0.8)), estimate);
  const high = Math.max(roundMoney(afterExclusivity * num(b.rangeHighFactor, 1.25)), estimate);
  return { tier, engagementMultiplier, estimate, low, high, steps };
}
