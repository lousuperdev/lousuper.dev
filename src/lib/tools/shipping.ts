// Shipping shelf logic — published tables and format rules, all local.
//
// The shelf's rule: work from published tables and the seller's own
// numbers. No live rate-shopping APIs (they would need carrier accounts
// and customer addresses flowing through a server — neither belongs
// here). Every table below carries its source and the date it was
// verified, and a lookup that falls outside the verified data returns
// null so the page can say so instead of estimating.

export const SHIPPING_VERIFIED = "December 20, 2026";

// ------------------------------------------------------ Tracking Detective
// Format rules only. This reads the SHAPE of a number; it queries no
// carrier, stores nothing, and says how sure it is.

export type Confidence = "high" | "likely" | "possible";

export interface TrackingMatch {
  carrier: string;
  confidence: Confidence;
  /** Why the shape points at this carrier. */
  why: string;
  /** Official tracking page, prefilled where the carrier supports it. */
  url: string | null;
}

export function cleanTrackingNumber(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function identifyCarrier(raw: string): TrackingMatch[] {
  const n = cleanTrackingNumber(raw);
  const matches: TrackingMatch[] = [];
  if (!n) return matches;

  if (/^1Z[0-9A-Z]{16}$/.test(n)) {
    matches.push({
      carrier: "UPS",
      confidence: "high",
      why: "Starts with 1Z followed by 16 letters and digits — the classic UPS tracking format.",
      url: `https://www.ups.com/track?tracknum=${n}`,
    });
  }
  if (/^TBA\d{12}$/.test(n)) {
    matches.push({
      carrier: "Amazon Logistics",
      confidence: "high",
      why: "TBA followed by 12 digits is Amazon's own delivery network. It only tracks inside your Amazon account.",
      url: "https://www.amazon.com/gp/css/order-history",
    });
  }
  if (/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(n)) {
    const us = n.endsWith("US");
    matches.push({
      carrier: us ? "USPS (international UPU format)" : "International postal (UPU S10 format)",
      confidence: "high",
      why: "Two letters, nine digits, two letters is the worldwide UPU S10 postal format" + (us ? "; the US suffix means the USPS side of the journey." : ". The last two letters name the origin country."),
      url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`,
    });
  }
  if (/^JD\d{18}$/.test(n)) {
    matches.push({
      carrier: "DHL Express",
      confidence: "high",
      why: "JD followed by 18 digits is a DHL Express shipment number.",
      url: `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`,
    });
  }
  if (/^[CD]\d{13,14}$/.test(n)) {
    matches.push({
      carrier: "OnTrac",
      confidence: "likely",
      why: "OnTrac (including old LaserShip routes) numbers start with C or D followed by a long run of digits.",
      url: "https://www.ontrac.com/tracking",
    });
  }
  if (/^1LS[0-9A-Z]{10,}$/.test(n)) {
    matches.push({
      carrier: "OnTrac (LaserShip legacy)",
      confidence: "likely",
      why: "The 1LS prefix is a legacy LaserShip format; LaserShip merged into OnTrac and the numbers still trace there.",
      url: "https://www.ontrac.com/tracking",
    });
  }
  if (/^\d{22}$/.test(n) && n.startsWith("96")) {
    matches.push({
      carrier: "FedEx Ground",
      confidence: "likely",
      why: "22 digits starting with 96 matches the FedEx Ground barcode format.",
      url: `https://www.fedex.com/fedextrack/?trknbr=${n}`,
    });
  }
  if (/^\d{20,22}$/.test(n) && n.startsWith("9")) {
    matches.push({
      carrier: "USPS",
      confidence: "likely",
      why: "20–22 digits starting with 9 is the USPS Intelligent Mail package barcode shape (common starts: 9400, 9401, 9205, 9270).",
      url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`,
    });
  }
  if (/^\d{15}$/.test(n)) {
    matches.push({
      carrier: "FedEx Ground",
      confidence: "likely",
      why: "15 digits is the classic FedEx Ground tracking length.",
      url: `https://www.fedex.com/fedextrack/?trknbr=${n}`,
    });
  }
  if (/^\d{12}$/.test(n)) {
    matches.push({
      carrier: "FedEx Express",
      confidence: "likely",
      why: "12 digits is the classic FedEx Express tracking length.",
      url: `https://www.fedex.com/fedextrack/?trknbr=${n}`,
    });
  }
  if (/^\d{10}$/.test(n)) {
    matches.push({
      carrier: "DHL Express",
      confidence: "possible",
      why: "10 digits is the DHL Express air waybill length — but several carriers use 10-digit numbers, so treat this as a first guess.",
      url: `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`,
    });
  }
  const rank: Record<Confidence, number> = { high: 0, likely: 1, possible: 2 };
  return matches.sort((a, b) => rank[a.confidence] - rank[b.confidence]);
}

// ------------------------------------------------------- Dimensional weight
// Divisors verified December 20, 2026 against the carriers' published
// dimensional-weight rules: USPS DMM 133/123 (divisor 139, applies to
// parcels over 1 cubic foot), UPS and FedEx daily rate guides (139).

export type DimCarrier = "usps" | "ups" | "fedex" | "dhl";

export const DIM_DIVISORS: Record<DimCarrier, { divisor: number; note: string }> = {
  usps: { divisor: 139, note: "USPS applies dimensional weight only to parcels over 1 cubic foot (1,728 in³), and rounds each dimension up to the next whole inch first." },
  ups: { divisor: 139, note: "UPS divides length × width × height by 139 for US domestic packages." },
  fedex: { divisor: 139, note: "FedEx divides length × width × height by 139 for US domestic packages." },
  dhl: { divisor: 139, note: "DHL Express uses a volumetric divisor equivalent to 139 in³/lb for inch-measured shipments." },
};

export interface DimResult {
  cubicInches: number;
  dimWeightLb: number;
  billableLb: number;
  dimApplies: boolean;
  divisor: number;
}

export function dimWeight(carrier: DimCarrier, length: number, width: number, height: number, actualLb: number): DimResult {
  const { divisor } = DIM_DIVISORS[carrier];
  const l = carrier === "usps" ? Math.ceil(length) : length;
  const w = carrier === "usps" ? Math.ceil(width) : width;
  const h = carrier === "usps" ? Math.ceil(height) : height;
  const cubicInches = l * w * h;
  const dimRaw = cubicInches / divisor;
  const dimApplies = carrier === "usps" ? cubicInches > 1728 : true;
  const dimWeightLb = dimApplies ? Math.ceil(dimRaw) : 0;
  return {
    cubicInches,
    dimWeightLb,
    billableLb: Math.max(actualLb, dimWeightLb),
    dimApplies,
    divisor,
  };
}

// ------------------------------------------------------------ USPS prices
// Retail prices from USPS Notice 123, Price List (Postal Explorer),
// effective October 4, 2026 — these are USPS's time-limited prices,
// scheduled to be replaced January 17, 2027, and the tool says so.
// Transcribed in full for 4 oz – 10 lb (all zones), plus the 20, 30, 50
// and 70 lb rows published in the same notice; cells we did not capture
// from the published table are null, and lookups there return null.
// Zone 9 is the US territories / Freely Associated States column.

export const USPS_PRICES_EFFECTIVE = "October 4, 2026";
export const USPS_PRICES_UNTIL = "January 16, 2027";

export type UspsService = "ground-advantage" | "priority-mail";

/** Weight rows in pounds; 0.25 = 4 oz tier, 0.5 = 8 oz, 0.75 = 12 oz. */
export const USPS_WEIGHT_ROWS = [0.25, 0.5, 0.75, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 50, 70];

/** Prices by weight row, then zone 1..9. null = not in our verified copy of the table. */
export const USPS_PRICES: Record<UspsService, (number | null)[][]> = {
  "ground-advantage": [
    [8.4, 8.55, 8.65, 8.8, 9.35, 9.5, 9.7, 10.2, 10.2],
    [8.4, 8.55, 8.65, 8.8, 9.35, 9.5, 9.7, 10.2, 10.2],
    [10.05, 10.45, 10.7, 11.1, 11.7, 12.1, 12.7, 13.65, 13.65],
    [10.05, 10.45, 10.7, 11.1, 11.7, 12.1, 12.7, 13.65, 13.65],
    [11.3, 12.0, 12.7, 13.5, 14.85, 15.85, 17.2, 19.8, 19.8],
    [11.8, 12.5, 13.15, 14.2, 15.7, 17.2, 19.7, 23.15, 23.15],
    [13.05, 13.55, 14.45, 15.65, 17.8, 19.7, 22.3, 25.65, 25.65],
    [13.75, 14.35, 15.35, 16.6, 18.85, 21.0, 23.8, 27.45, 27.45],
    [14.3, 14.7, 15.65, 17.15, 19.8, 22.45, 25.75, 29.75, 29.75],
    [14.8, 15.2, 16.2, 17.9, 20.85, 23.95, 27.65, 32.0, 32.0],
    [15.4, 15.65, 16.6, 18.45, 21.8, 25.5, 29.85, 34.55, 34.55],
    [15.9, 16.2, 17.05, 19.1, 22.8, 26.95, 32.15, 37.1, 37.1],
    [16.75, 17.1, 18.05, 20.2, 24.25, 28.9, 34.7, 40.85, 40.85],
    [24.0, 24.2, 25.7, 28.55, 37.9, 47.0, 58.25, 72.15, null],
    [null, 44.45, 49.3, 60.45, 76.3, 90.65, 104.8, 120.3, null],
    [null, 61.1, 67.9, 85.7, 110.05, 130.85, 150.4, 171.25, null],
    [null, 72.35, 79.1, 102.5, 134.7, 159.35, 181.65, 204.3, null],
  ],
  "priority-mail": [
    // Priority Mail starts at the 1 lb row; sub-pound rows are null.
    [null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null],
    [11.5, 12.0, 12.15, 12.4, 14.05, 15.5, 16.6, 17.95, 35.25],
    [12.45, 13.15, 13.95, 14.85, 17.85, 19.15, 20.45, 22.55, 43.4],
    [12.95, 13.8, 14.5, 15.65, 19.05, 21.95, 24.85, 28.1, 54.45],
    [14.25, 14.85, 15.85, 17.15, 22.85, 27.45, 30.5, 33.95, 65.05],
    [15.1, 15.75, 16.85, 18.3, 24.2, 29.1, 34.8, 39.0, 75.1],
    [15.7, 16.15, 17.25, 19.0, 25.35, 31.75, 39.1, 43.95, 85.05],
    [16.35, 16.85, 17.9, 19.85, 27.2, 34.4, 43.25, 48.85, 94.75],
    [17.05, 17.3, 18.4, 20.5, 28.5, 37.2, 47.45, 53.8, 104.6],
    [17.65, 17.95, 18.9, 21.65, 29.55, 39.8, 51.55, 58.55, 114.05],
    [18.6, 19.05, 20.0, 22.55, 30.75, 42.7, 55.65, 63.4, 123.65],
    [26.8, 27.05, 28.8, 32.35, 51.25, 75.05, 98.85, 113.7, null],
    [null, 49.6, 55.05, 67.55, 93.3, 113.05, 132.75, 155.3, null],
    [null, 68.5, 76.1, 96.15, 134.55, 155.15, 175.75, 205.15, null],
    [null, 81.15, 88.75, 114.9, 164.5, 189.6, 214.6, 254.5, null],
  ],
};

/** USPS bills by tier: ounces up to 1 lb, then the next whole pound up. */
export function uspsBilledWeight(weightLb: number): number {
  if (weightLb <= 0.25) return 0.25;
  if (weightLb <= 0.5) return 0.5;
  if (weightLb <= 0.75) return 0.75;
  return Math.ceil(weightLb);
}

/**
 * Retail price for a service/weight/zone, or null when that cell is not
 * in our verified copy of Notice 123 — the page says so rather than
 * estimating.
 */
export function uspsPrice(service: UspsService, weightLb: number, zone: number): number | null {
  if (zone < 1 || zone > 9) return null;
  const billed = uspsBilledWeight(weightLb);
  const rowIdx = USPS_WEIGHT_ROWS.indexOf(billed);
  if (rowIdx === -1) return null;
  return USPS_PRICES[service][rowIdx][zone - 1];
}

/** Long-published USPS zone distance bands — a guide, not the chart. */
export const ZONE_BANDS: { zone: number; miles: string }[] = [
  { zone: 1, miles: "Local — up to about 50 miles" },
  { zone: 2, miles: "51–150 miles" },
  { zone: 3, miles: "151–300 miles" },
  { zone: 4, miles: "301–600 miles" },
  { zone: 5, miles: "601–1,000 miles" },
  { zone: 6, miles: "1,001–1,400 miles" },
  { zone: 7, miles: "1,401–1,800 miles" },
  { zone: 8, miles: "Over 1,800 miles" },
  { zone: 9, miles: "US territories & Freely Associated States" },
];

// ---------------------------------------------------------- Freight class
// The NMFC standard density scale, 13 subprovisions, effective July 19,
// 2025 (NMFTA Docket 2025-1). Density = pounds per cubic foot.

export const FREIGHT_SCALE: { minDensity: number; freightClass: number }[] = [
  { minDensity: 50, freightClass: 50 },
  { minDensity: 35, freightClass: 55 },
  { minDensity: 30, freightClass: 60 },
  { minDensity: 22.5, freightClass: 65 },
  { minDensity: 15, freightClass: 70 },
  { minDensity: 12, freightClass: 85 },
  { minDensity: 10, freightClass: 92.5 },
  { minDensity: 8, freightClass: 100 },
  { minDensity: 6, freightClass: 125 },
  { minDensity: 4, freightClass: 175 },
  { minDensity: 2, freightClass: 250 },
  { minDensity: 1, freightClass: 300 },
  { minDensity: 0, freightClass: 400 },
];

export interface FreightResult {
  cubicFeet: number;
  density: number;
  freightClass: number;
}

export function freightClassForDensity(density: number): number {
  for (const row of FREIGHT_SCALE) {
    if (density >= row.minDensity) return row.freightClass;
  }
  return 400;
}

/** Combined density across handling units — how carriers rate a shipment. */
export function freightClass(units: { length: number; width: number; height: number; weightLb: number }[]): FreightResult | null {
  if (!units.length) return null;
  let cube = 0;
  let weight = 0;
  for (const u of units) {
    cube += (u.length * u.width * u.height) / 1728;
    weight += u.weightLb;
  }
  if (cube <= 0 || weight <= 0) return null;
  const density = weight / cube;
  return { cubicFeet: cube, density, freightClass: freightClassForDensity(density) };
}

// ------------------------------------------------------------- Transit times
// Published service standards / typical ground times, verified
// December 20, 2026. Planning estimates only — each carrier's own map
// for a specific ZIP pair is the authority.

export interface TransitRow {
  service: string;
  carrier: string;
  /** Typical business days by zone 1..8 (index 0 = zone 1). */
  byZone: string[];
  note: string;
}

export const TRANSIT_ROWS: TransitRow[] = [
  {
    service: "Ground Advantage",
    carrier: "USPS",
    byZone: ["2–5", "2–5", "2–5", "2–5", "2–5", "2–5", "2–5", "2–5"],
    note: "USPS publishes a 2–5 business day estimate for the contiguous US; it is an estimate, not a guarantee.",
  },
  {
    service: "Priority Mail",
    carrier: "USPS",
    byZone: ["1–3", "1–3", "1–3", "1–3", "1–3", "1–3", "1–3", "1–3"],
    note: "USPS publishes 1–3 business days; day-specific delivery is not guaranteed except on Priority Mail Express.",
  },
  {
    service: "Ground",
    carrier: "UPS",
    byZone: ["1", "1–2", "2", "3", "3–4", "4", "4–5", "5"],
    note: "Typical business days in transit by zone from UPS Ground maps; your exact ZIP pair can differ by a day.",
  },
  {
    service: "Ground",
    carrier: "FedEx",
    byZone: ["1", "1", "2", "2–3", "3", "4", "4–5", "5"],
    note: "Typical business days in transit by zone from FedEx Ground maps; Alaska and Hawaii run 3–7.",
  },
];

// -------------------------------------------------------------- Customs aid
// CN22 vs CN23 guidance: the UPU forms split at 300 Special Drawing
// Rights (roughly $425) of declared value and 2 kg — CN22 is the small
// green form for lighter, lower-value packets; CN23 (with CP71/CP72) is
// the fuller declaration. This prepares the data; the official form is
// still the filing.

export interface CustomsItem {
  description: string;
  quantity: number;
  weightKg: number;
  valueUsd: number;
  hsCode: string;
  origin: string;
}

export interface CustomsParty {
  name: string;
  street: string;
  city: string;
  postal: string;
  country: string;
}

export function customsFormFor(totalValueUsd: number, totalWeightKg: number): { form: "CN22" | "CN23"; why: string } {
  if (totalValueUsd <= 425 && totalWeightKg <= 2) {
    return {
      form: "CN22",
      why: "At or under roughly $425 of declared value (the 300 SDR line) and 2 kg, postal rules use the small CN22 declaration.",
    };
  }
  return {
    form: "CN23",
    why: "Over roughly $425 of declared value (the 300 SDR line) or over 2 kg, postal rules use the fuller CN23 declaration (with a CP71/CP72 dispatch note in many countries).",
  };
}

export function buildCustomsSummary(sender: CustomsParty, receiver: CustomsParty, items: CustomsItem[], giftOrCommercial: "gift" | "commercial" | "documents" | "other"): string {
  const totalValue = items.reduce((s, i) => s + i.valueUsd * i.quantity, 0);
  const totalWeight = items.reduce((s, i) => s + i.weightKg * i.quantity, 0);
  const { form, why } = customsFormFor(totalValue, totalWeight);
  const party = (label: string, p: CustomsParty) => [
    `${label}:`,
    `  ${p.name}`,
    `  ${p.street}`,
    `  ${p.city} ${p.postal}`,
    `  ${p.country}`,
  ];
  const lines = [
    `CUSTOMS DECLARATION PREP — ${form}`,
    `Preparation aid only: copy these values onto the official ${form} form. This page does not file anything.`,
    ``,
    ...party("FROM (sender)", sender),
    ``,
    ...party("TO (recipient)", receiver),
    ``,
    `Category of item: ${giftOrCommercial}`,
    ``,
    `CONTENTS (describe specifically — "clothing" is weak, "1 cotton t-shirt" clears faster):`,
    ...items.map((i) => `  - ${i.description} ×${i.quantity} — ${i.weightKg} kg each — $${i.valueUsd.toFixed(2)} each${i.hsCode ? ` — HS ${i.hsCode}` : ""}${i.origin ? ` — origin ${i.origin}` : ""}`),
    ``,
    `Total value: $${totalValue.toFixed(2)} USD`,
    `Total gross weight: ${totalWeight.toFixed(2)} kg`,
    ``,
    `Form check: ${why}`,
    `Sign and date the official form. Keep a copy with your shipping records.`,
  ];
  return lines.join("\n");
}
