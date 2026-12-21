// Marketplace fee schedules and seller math — pure functions, no network.
//
// Every schedule below was transcribed from the platform's OWN official
// seller/fee pages on the verified date stamped into each entry. Fees
// change; each schedule carries its source and the date it was checked,
// and the calculators print that stamp. Anything we could not verify from
// an official page was left out rather than estimated.

export function r2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function money(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export const FEES_VERIFIED = "December 20, 2026";

export type PlatformId = "etsy" | "ebay" | "amazon" | "poshmark" | "mercari" | "depop";

export interface FeeLine {
  label: string;
  amount: number;
  note?: string;
}

export interface FeeBreakdown {
  platform: PlatformId;
  platformName: string;
  lines: FeeLine[];
  totalFees: number;
  /** What the seller receives from the buyer total, before their own costs. */
  youKeep: number;
  /** Fees as a percentage of the buyer total (price + shipping charged). */
  effectivePct: number;
  verified: string;
  sourceName: string;
  sourceUrl?: string;
  notes: string[];
}

export interface FeeInput {
  /** Item sale price in USD. */
  price: number;
  /** Shipping charged to the buyer in USD (0 for free shipping). */
  shipping: number;
  /** Platform category id (ebay / amazon). */
  category?: string;
  /** Etsy Offsite Ads attribution. */
  etsyAds?: "none" | "standard" | "high-volume";
  /** Amazon selling plan. */
  amazonPlan?: "individual" | "professional";
  /** Depop: the listing sold through a Boost. */
  depopBoost?: boolean;
}

interface ScheduleMeta {
  name: string;
  sourceName: string;
  sourceUrl?: string;
}

export const PLATFORM_META: Record<PlatformId, ScheduleMeta> = {
  etsy: {
    name: "Etsy",
    sourceName: "Etsy Help Center — Fees and Taxes for Selling on Etsy, and the Etsy Fees & Payments Policy",
    sourceUrl: "https://help.etsy.com/hc/en-us/articles/115014483627-What-are-the-Fees-and-Taxes-for-Selling-on-Etsy",
  },
  ebay: {
    name: "eBay",
    sourceName: "eBay Seller Center — Seller fees (sellers without a Store subscription)",
    sourceUrl: "https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees",
  },
  amazon: {
    name: "Amazon",
    sourceName: "Amazon Seller Central — Referral fees",
    sourceUrl: "https://sellercentral.amazon.com/help/hub/reference/external/GTG4BAWSY39Z98Z3",
  },
  poshmark: {
    name: "Poshmark",
    sourceName: "Poshmark Support — What are the fees for selling on Poshmark?",
    sourceUrl: "https://support.poshmark.com/s/article/297755057",
  },
  mercari: {
    name: "Mercari",
    sourceName: "Mercari Help Center — Fees on Mercari (structure effective January 6, 2025)",
  },
  depop: {
    name: "Depop",
    sourceName: "Depop Help Centre — Seller fees and charges; Depop newsroom fee announcement (July 15, 2024)",
    sourceUrl: "https://news.depop.com/depop-removes-selling-fees-in-the-united-states-evolves-fee-structure/",
  },
};

// ------------------------------------------------------------------ Etsy
// US seller, Etsy Payments. Sources: Etsy Help Center + Fees & Payments
// Policy, verified December 20, 2026.
//  - Listing fee $0.20 per listing (4 months; charged again per unit sold
//    on multi-quantity listings, and on renewal).
//  - Transaction fee 6.5% of item price + shipping + gift wrap.
//  - Payment processing (US) 3% + $0.25 on the total sale incl. shipping
//    and any sales tax Etsy collects (tax is not an input here — see note).
//  - Offsite Ads: 15% of the order total, or 12% for shops over $10,000
//    in trailing-365-day sales; capped at $100 per order. Only on orders
//    attributed to an Offsite Ad.
//  - The US is not charged Etsy's regulatory operating fee.

function etsyFees(input: FeeInput): FeeLine[] {
  const total = input.price + input.shipping;
  const lines: FeeLine[] = [
    { label: "Listing fee", amount: 0.2, note: "Per listing; charged again when a unit sells and at each 4-month renewal" },
    { label: "Transaction fee — 6.5% of price + shipping", amount: r2(0.065 * total) },
    { label: "Payment processing — 3% + $0.25", amount: r2(0.03 * total + 0.25), note: "US rate, on the total including shipping" },
  ];
  if (input.etsyAds && input.etsyAds !== "none") {
    const rate = input.etsyAds === "high-volume" ? 0.12 : 0.15;
    lines.push({
      label: `Offsite Ads fee — ${rate * 100}% of the order total`,
      amount: Math.min(r2(rate * total), 100),
      note: "Only on orders Etsy attributes to an Offsite Ad; capped at $100 per order",
    });
  }
  return lines;
}

// ------------------------------------------------------------------ eBay
// Sellers without a Store subscription, ebay.com. Source: eBay Seller
// Center "Seller fees", verified December 20, 2026.
//  - Final value fee is a percentage of the total amount of the sale
//    (item + shipping + handling + sales tax; tax is not an input here).
//  - Per-order fee: $0.30 when the total is $10.00 or less, $0.40 above.
//  - "Tiered" categories charge the first rate up to the threshold and the
//    lower rate only on the portion above it. "Whole-sale" categories
//    (jewelry, bullion) pick one rate by the total and apply it to all of
//    it. Athletic shoes at $150+ pay a flat 8% with no per-order fee.

export interface Tier {
  /** Band ceiling in USD; null = the rest. */
  upTo: number | null;
  rate: number;
}

export interface EbayCategory {
  id: string;
  label: string;
  mode: "tiered" | "whole";
  tiers: Tier[];
}

export const EBAY_CATEGORIES: EbayCategory[] = [
  { id: "most", label: "Most categories", mode: "tiered", tiers: [{ upTo: 7500, rate: 0.136 }, { upTo: null, rate: 0.0235 }] },
  { id: "books-media", label: "Books, movies & music (except vinyl)", mode: "tiered", tiers: [{ upTo: 7500, rate: 0.153 }, { upTo: null, rate: 0.0235 }] },
  { id: "cards-coins", label: "Trading cards, comics, coins & paper money", mode: "tiered", tiers: [{ upTo: 7500, rate: 0.1325 }, { upTo: null, rate: 0.0235 }] },
  { id: "guitars", label: "Guitars & basses", mode: "tiered", tiers: [{ upTo: 7500, rate: 0.067 }, { upTo: null, rate: 0.0235 }] },
  { id: "watches", label: "Watches, parts & accessories", mode: "tiered", tiers: [{ upTo: 1000, rate: 0.15 }, { upTo: 7500, rate: 0.065 }, { upTo: null, rate: 0.03 }] },
  { id: "jewelry", label: "Jewelry (except watches) — whole-sale rate", mode: "whole", tiers: [{ upTo: 5000, rate: 0.15 }, { upTo: null, rate: 0.09 }] },
  { id: "bullion", label: "Bullion — whole-sale rate", mode: "whole", tiers: [{ upTo: 7500, rate: 0.136 }, { upTo: null, rate: 0.07 }] },
  { id: "sneakers", label: "Athletic shoes (sneakers)", mode: "tiered", tiers: [{ upTo: 7500, rate: 0.136 }, { upTo: null, rate: 0.0235 }] },
  { id: "nfts", label: "NFTs", mode: "tiered", tiers: [{ upTo: null, rate: 0.05 }] },
  { id: "heavy-equipment", label: "Heavy equipment, printing presses & food trucks", mode: "tiered", tiers: [{ upTo: 15000, rate: 0.03 }, { upTo: null, rate: 0.005 }] },
];

/** Percentage fee for a tiered schedule: each rate applies inside its band. */
export function tieredFee(total: number, tiers: Tier[]): number {
  let fee = 0;
  let floor = 0;
  for (const t of tiers) {
    const ceiling = t.upTo === null ? total : Math.min(total, t.upTo);
    if (ceiling > floor) fee += (ceiling - floor) * t.rate;
    floor = t.upTo === null ? total : t.upTo;
    if (total <= floor) break;
  }
  return fee;
}

/** Percentage fee for a whole-sale schedule: the total picks one rate for all of it. */
export function wholeFee(total: number, tiers: Tier[]): number {
  for (const t of tiers) {
    if (t.upTo === null || total <= t.upTo) return total * t.rate;
  }
  return 0;
}

function ebayFees(input: FeeInput): { lines: FeeLine[]; notes: string[] } {
  const total = input.price + input.shipping;
  const cat = EBAY_CATEGORIES.find((c) => c.id === input.category) ?? EBAY_CATEGORIES[0];
  const notes: string[] = [];
  let pct: number;
  let perOrder = total <= 10 ? 0.3 : 0.4;
  if (cat.id === "sneakers" && total >= 150) {
    pct = total * 0.08;
    perOrder = 0;
    notes.push("Athletic shoes at $150 or more pay a flat 8% and no per-order fee.");
  } else if (cat.mode === "whole") {
    pct = wholeFee(total, cat.tiers);
  } else {
    pct = tieredFee(total, cat.tiers);
  }
  const lines: FeeLine[] = [
    { label: `Final value fee — ${cat.label}`, amount: r2(pct) },
    { label: "Per-order fee", amount: perOrder, note: total <= 10 ? "$0.30 on orders of $10.00 or less" : "$0.40 on orders over $10.00" },
  ];
  notes.push("Rates are for sellers without an eBay Store; Store subscribers pay lower rates in most categories.");
  notes.push("Insertion fees: the first 250 listings a month are free, then $0.35 per listing — not a per-sale fee, so it is not in this breakdown.");
  return { lines, notes };
}

// ---------------------------------------------------------------- Amazon
// Referral fee on the total sales price (item + shipping + gift wrap the
// buyer pays), per unit. Source: Amazon Seller Central "Referral fees",
// verified December 20, 2026. Most categories carry a $0.30 per-item
// minimum referral fee. "Portion" categories apply each rate inside its
// band; "whole" categories pick one rate by the total price.

export interface AmazonCategory {
  id: string;
  label: string;
  mode: "flat" | "portion" | "whole";
  tiers: Tier[];
  minFee: number;
  /** Extra per-item fee (Media's closing fee). */
  closingFee?: number;
}

const az = (id: string, label: string, rate: number, minFee = 0.3): AmazonCategory => ({
  id, label, mode: "flat", tiers: [{ upTo: null, rate }], minFee,
});

export const AMAZON_CATEGORIES: AmazonCategory[] = [
  az("everything-else", "Everything Else", 0.15),
  az("home-kitchen", "Home and Kitchen", 0.15),
  az("toys-games", "Toys and Games", 0.15),
  az("sports-outdoors", "Sports and Outdoors", 0.15),
  az("pet-products", "Pet Products", 0.15),
  az("pet-vet-diets", "Pet Products — veterinary diets", 0.22),
  az("footwear", "Footwear", 0.15),
  az("backpacks-luggage", "Backpacks, Handbags, and Luggage", 0.15),
  az("eyewear", "Eyewear", 0.15),
  az("consumer-electronics", "Consumer Electronics", 0.08),
  az("computers", "Computers", 0.08),
  az("full-appliances", "Appliances — Full-Size", 0.08),
  az("video-game-consoles", "Video Game Consoles", 0.08, 0),
  az("video-games", "Video Games and Gaming Accessories", 0.15, 0),
  az("automotive", "Automotive and Powersports", 0.12),
  az("biss", "Business, Industrial, and Scientific Supplies", 0.12),
  az("power-tools", "Base Equipment Power Tools", 0.12),
  az("tires", "Tires", 0.1),
  az("gift-cards", "Gift Cards", 0.2, 0),
  az("device-accessories", "Amazon Device Accessories", 0.45),
  { id: "media", label: "Media — Books, DVD, Music, Software, Video", mode: "flat", tiers: [{ upTo: null, rate: 0.15 }], minFee: 0, closingFee: 1.8 },
  { id: "baby", label: "Baby Products", mode: "whole", tiers: [{ upTo: 10, rate: 0.08 }, { upTo: null, rate: 0.15 }], minFee: 0.3 },
  { id: "beauty", label: "Beauty, Health and Personal Care", mode: "whole", tiers: [{ upTo: 10, rate: 0.08 }, { upTo: null, rate: 0.15 }], minFee: 0.3 },
  { id: "clothing", label: "Clothing and Accessories", mode: "whole", tiers: [{ upTo: 15, rate: 0.05 }, { upTo: 20, rate: 0.1 }, { upTo: null, rate: 0.17 }], minFee: 0.3 },
  { id: "grocery", label: "Grocery and Gourmet", mode: "whole", tiers: [{ upTo: 15, rate: 0.08 }, { upTo: null, rate: 0.15 }], minFee: 0 },
  { id: "3d-printers", label: "3D Printers", mode: "portion", tiers: [{ upTo: 200, rate: 0.12 }, { upTo: null, rate: 0.05 }], minFee: 0.3 },
  { id: "compact-appliances", label: "Appliances — Compact", mode: "portion", tiers: [{ upTo: 300, rate: 0.15 }, { upTo: null, rate: 0.08 }], minFee: 0.3 },
  { id: "electronics-accessories", label: "Electronics Accessories", mode: "portion", tiers: [{ upTo: 100, rate: 0.15 }, { upTo: null, rate: 0.08 }], minFee: 0.3 },
  { id: "jewelry", label: "Jewelry", mode: "portion", tiers: [{ upTo: 250, rate: 0.2 }, { upTo: null, rate: 0.05 }], minFee: 0.3 },
  { id: "watches", label: "Watches", mode: "portion", tiers: [{ upTo: 1500, rate: 0.16 }, { upTo: null, rate: 0.03 }], minFee: 0.3 },
  { id: "fine-art", label: "Fine Art", mode: "portion", tiers: [{ upTo: 100, rate: 0.2 }, { upTo: 1000, rate: 0.15 }, { upTo: 5000, rate: 0.1 }, { upTo: null, rate: 0.05 }], minFee: 1 },
];

function amazonFees(input: FeeInput): { lines: FeeLine[]; notes: string[] } {
  const total = input.price + input.shipping;
  const cat = AMAZON_CATEGORIES.find((c) => c.id === input.category) ?? AMAZON_CATEGORIES[0];
  let pct = cat.mode === "whole" ? wholeFee(total, cat.tiers) : tieredFee(total, cat.tiers);
  const lines: FeeLine[] = [];
  if (cat.minFee > 0 && pct < cat.minFee) {
    lines.push({ label: `Referral fee — ${cat.label} (per-item minimum)`, amount: cat.minFee, note: `The percentage works out under the ${money(cat.minFee)} minimum, so the minimum applies` });
    pct = cat.minFee;
  } else {
    lines.push({ label: `Referral fee — ${cat.label}`, amount: r2(pct) });
    pct = r2(pct);
  }
  if (cat.closingFee) lines.push({ label: "Closing fee (Media)", amount: cat.closingFee, note: "Per item, on top of the referral fee" });
  if (input.amazonPlan === "individual") {
    lines.push({ label: "Individual selling plan", amount: 0.99, note: "Per item sold; the Professional plan is $39.99/month instead" });
  }
  return {
    lines,
    notes: ["Referral fees only. Fulfillment by Amazon (FBA) fees are a separate, size-and-weight schedule and are not included."],
  };
}

// -------------------------------------------------------------- Poshmark
// Source: Poshmark Support, verified December 20, 2026. Commission is on
// the final order price (after discounts); shipping is buyer-paid to
// Poshmark and is not part of the fee base.

function poshmarkFees(input: FeeInput): FeeLine[] {
  if (input.price < 15) {
    return [{ label: "Commission — flat fee under $15", amount: 2.95 }];
  }
  return [{ label: "Commission — 20% of the sale price", amount: r2(0.2 * input.price), note: "You keep 80%" }];
}

// --------------------------------------------------------------- Mercari
// Source: Mercari Help Center "Fees on Mercari", structure effective
// January 6, 2025, verified December 20, 2026. Selling fee 10% of the
// item price plus the shipping the buyer pays. Buyers pay a separate
// 3.6% Buyer Protection fee — shown for honesty, never deducted here.

function mercariFees(input: FeeInput): { lines: FeeLine[]; notes: string[] } {
  const base = input.price + input.shipping;
  return {
    lines: [{ label: "Selling fee — 10% of price + buyer-paid shipping", amount: r2(0.1 * base) }],
    notes: ["Buyers also pay a 3.6% Buyer Protection fee on the same base — it comes out of the buyer's pocket, not your payout, so it is not deducted here."],
  };
}

// ----------------------------------------------------------------- Depop
// US sellers. Source: Depop Help Centre "Seller fees and charges" and the
// Depop newsroom announcement, verified December 20, 2026. The 10%
// selling fee was removed for US sellers on July 18, 2024. What remains:
// payment processing 3.3% + $0.45 on item + shipping + tax, and an
// optional 12% Boosting fee (listings from March 23, 2026) when a boosted
// listing sells. Buyers pay a separate Marketplace fee (up to 5% + $1).

function depopFees(input: FeeInput): { lines: FeeLine[]; notes: string[] } {
  const total = input.price + input.shipping;
  const lines: FeeLine[] = [
    { label: "Selling fee", amount: 0, note: "Removed for US sellers on July 18, 2024" },
    { label: "Payment processing — 3.3% + $0.45", amount: r2(0.033 * total + 0.45), note: "On the item price plus shipping (and any tax)" },
  ];
  if (input.depopBoost) {
    lines.push({ label: "Boosting fee — 12% of the item price", amount: r2(0.12 * input.price), note: "Only when a boosted listing sells" });
  }
  return {
    lines,
    notes: ["Buyers pay a separate Marketplace fee (up to 5% of the item price plus up to $1) at checkout — it never comes out of your payout."],
  };
}

// ------------------------------------------------------------- the engine

export function calculateFees(platform: PlatformId, input: FeeInput): FeeBreakdown {
  const meta = PLATFORM_META[platform];
  let lines: FeeLine[];
  let notes: string[] = [];
  switch (platform) {
    case "etsy":
      lines = etsyFees(input);
      notes = ["US seller rates. Etsy also charges the 3% processing fee on any sales tax it collects for the order — tax is not an input here, so add a little headroom if your state taxes the sale."];
      break;
    case "ebay": {
      const r = ebayFees(input);
      lines = r.lines;
      notes = [...r.notes, "eBay charges the percentage on the total amount of the sale including sales tax; tax is not an input here."];
      break;
    }
    case "amazon": {
      const r = amazonFees(input);
      lines = r.lines;
      notes = r.notes;
      break;
    }
    case "poshmark":
      lines = poshmarkFees(input);
      notes = ["Shipping on Poshmark is a buyer-paid prepaid label, so it is never part of your fee base — the shipping field is ignored for Poshmark."];
      break;
    case "mercari": {
      const r = mercariFees(input);
      lines = r.lines;
      notes = r.notes;
      break;
    }
    case "depop": {
      const r = depopFees(input);
      lines = r.lines;
      notes = r.notes;
      break;
    }
  }
  const totalFees = r2(lines.reduce((s, l) => s + l.amount, 0));
  const buyerTotal = input.price + input.shipping;
  const youKeep = platform === "poshmark" ? r2(input.price - totalFees) : r2(buyerTotal - totalFees);
  return {
    platform,
    platformName: meta.name,
    lines,
    totalFees,
    youKeep,
    effectivePct: buyerTotal > 0 ? r2((totalFees / buyerTotal) * 100) : 0,
    verified: FEES_VERIFIED,
    sourceName: meta.sourceName,
    sourceUrl: meta.sourceUrl,
    notes,
  };
}

// ------------------------------------------------------- profit & pricing

export interface ProfitInput extends FeeInput {
  platform: PlatformId;
  /** What the seller actually pays to ship the order. */
  shippingCost: number;
  /** Cost of the item itself. */
  cogs: number;
  /** Box, mailer, tape, label — per order. */
  packaging: number;
}

export interface ProfitResult {
  revenue: number;
  fees: number;
  feeBreakdown: FeeBreakdown;
  totalCosts: number;
  profit: number;
  /** Profit as a percentage of the item price. */
  marginPct: number;
}

export function profitAt(input: ProfitInput): ProfitResult {
  const feeBreakdown = calculateFees(input.platform, input);
  const revenue = r2(input.price + input.shipping);
  const totalCosts = r2(feeBreakdown.totalFees + input.shippingCost + input.cogs + input.packaging);
  const profit = r2(revenue - totalCosts);
  return {
    revenue,
    fees: feeBreakdown.totalFees,
    feeBreakdown,
    totalCosts,
    profit,
    marginPct: input.price > 0 ? r2((profit / input.price) * 100) : 0,
  };
}

/**
 * Find the list price at which profit equals `target` dollars. Fees are
 * monotonic in price, so bisection converges to the cent.
 */
export function priceForProfit(input: Omit<ProfitInput, "price">, target: number): number | null {
  let lo = 0.01;
  let hi = 1_000_000;
  if (profitAt({ ...input, price: hi }).profit < target) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (profitAt({ ...input, price: mid }).profit < target) lo = mid;
    else hi = mid;
  }
  return r2(hi);
}

/** Find the list price at which profit equals `marginPct`% of the price. */
export function priceForMargin(input: Omit<ProfitInput, "price">, marginPct: number): number | null {
  if (marginPct >= 100) return null;
  let lo = 0.01;
  let hi = 1_000_000;
  const gap = (price: number) => profitAt({ ...input, price }).profit - (marginPct / 100) * price;
  if (gap(hi) < 0) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) < 0) lo = mid;
    else hi = mid;
  }
  return r2(hi);
}
