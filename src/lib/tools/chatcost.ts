// Chat Cost Calculator — honest cost math for self-hosting a private
// Matrix (Synapse + Element Web) chat server, as in the PARTY LINE stack.
// Pure functions: no I/O, no randomness, safe to unit-test and to run
// identically on the server or in the browser.
//
// The model is deliberately plain and conservative:
// - A regular user uploads roughly 50 MB of media a month.
// - A "power user" (heavy photo/video sharer) uploads roughly 500 MB a month.
// - Media is kept for the retention window, then purged — so storage is the
//   monthly upload rate times the number of months you keep it.
// - VPS pricing follows the usual budget-provider curve: a small box is
//   $6–12/mo from any provider (we run ours on Vultr); past a few thousand
//   users you are buying dedicated hardware or a small cluster, and the
//   price stops being a single neat number.

export type ChatTier = "small" | "medium" | "large";

export interface ChatCostOptions {
  /** Days of uploaded media to keep before purging. Default 90. */
  mediaRetentionDays?: number;
  /** Percentage of users who are heavy media sharers (0–100). Default 10. */
  powerUserPct?: number;
}

export interface ChatCostEstimate {
  tier: ChatTier;
  /** Short human label for the tier. */
  tierLabel: string;
  /** The class of machine this tier runs on. */
  vpsLabel: string;
  /** Estimated hosting cost in USD per month (server only — not your time). */
  monthlyUsd: number;
  /** Estimated disk needed, in GB, for the database + retained media. */
  storageGb: number;
  /** Plain-English notes: assumptions, drivers, and honest caveats. */
  notes: string[];
}

const REGULAR_MB_PER_MONTH = 50;
const POWER_MB_PER_MONTH = 500;
const BASE_STORAGE_GB = 20; // OS, Synapse itself, and the Postgres database

/** Representative community sizes used to price each tier in the table. */
export const TIER_REFERENCE_USERS: Record<ChatTier, number> = {
  small: 100,
  medium: 2000,
  large: 25000,
};

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function tierForUsers(users: number): ChatTier {
  if (users <= 200) return "small";
  if (users <= 5000) return "medium";
  return "large";
}

export function chatCost(users: number, opts: ChatCostOptions = {}): ChatCostEstimate {
  const userCount = Math.max(1, Math.round(clamp(users, 1, 10_000_000)));
  const retentionDays = clamp(opts.mediaRetentionDays ?? 90, 1, 3650);
  const powerPct = clamp(opts.powerUserPct ?? 10, 0, 100);

  const tier = tierForUsers(userCount);
  const retentionMonths = retentionDays / 30;
  const avgMbPerUserMonth =
    ((100 - powerPct) / 100) * REGULAR_MB_PER_MONTH + (powerPct / 100) * POWER_MB_PER_MONTH;
  const storageGb = Math.ceil(BASE_STORAGE_GB + (userCount * avgMbPerUserMonth * retentionMonths) / 1024);

  let tierLabel: string;
  let vpsLabel: string;
  let monthlyUsd: number;
  if (tier === "small") {
    tierLabel = "Small — friends, family, a club, a small team";
    vpsLabel = "1–2 vCPU / 2–4 GB RAM VPS";
    // The familiar $6–12/mo budget VPS band, scaled gently across the tier.
    monthlyUsd = Math.round(6 + (Math.min(userCount, 200) / 200) * 6);
  } else if (tier === "medium") {
    tierLabel = "Medium — a growing community or a mid-size org";
    vpsLabel = "4–8 vCPU / 8–16 GB RAM VPS, or a small dedicated server";
    monthlyUsd = Math.round(30 + userCount * 0.012);
  } else {
    tierLabel = "Large — public community at real scale";
    vpsLabel = "Dedicated servers or a clustered Synapse deployment — custom territory";
    monthlyUsd = Math.round(150 + userCount * 0.02);
  }

  const notes: string[] = [
    `Assumes about ${Math.round(avgMbPerUserMonth)} MB of media per user per month (${powerPct}% power users) kept for ${Math.round(retentionDays)} days.`,
    "Price is the server only. Your admin time — updates, moderation, backups — is the real cost of self-hosting, and it is not in this number.",
  ];
  if (retentionDays >= 365) {
    notes.push("Keeping a year or more of media is the single biggest storage driver. A 30–90 day media retention policy shrinks the disk bill dramatically.");
  }
  if (powerPct >= 30) {
    notes.push("With this many power users, media dominates everything: consider an S3-compatible object store for media instead of local disk.");
  }
  if (tier === "small") {
    notes.push("A single small VPS from any provider runs this comfortably — for example, a $6–12/mo VPS (we run ours on Vultr). End-to-end encryption works out of the box in Element.");
  } else if (tier === "medium") {
    notes.push("Split media onto object storage and give Postgres its own volume. Federation with big public rooms will push CPU harder than your own users do — budget headroom.");
  } else {
    notes.push("At this scale there is no honest single price: worker-based Synapse, load balancing, object storage, and probably paid admin time. Treat the figure as a floor, not a quote — 1M users is real infrastructure, a small platform team, not a side project.");
  }
  notes.push("Backups, a domain name (~$10–15/yr), and monitoring are extra — backups are not optional.");

  return { tier, tierLabel, vpsLabel, monthlyUsd, storageGb, notes };
}

/** One estimate per tier, priced at each tier's representative community size. */
export function chatCostTiers(opts: ChatCostOptions = {}): ChatCostEstimate[] {
  return (Object.keys(TIER_REFERENCE_USERS) as ChatTier[]).map((tier) =>
    chatCost(TIER_REFERENCE_USERS[tier], opts)
  );
}
