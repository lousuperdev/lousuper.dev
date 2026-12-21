// Seller & small-business paperwork logic — pure functions.
// Etsy limits verified against Etsy Help Center pages on December 20,
// 2026 (sources stamped in ETSY_LIMITS). Review replies are original
// templates written for this toolbox — a starting draft, not AI output
// and not a script you must send.

import { r2, money } from "./marketplace";
import { rowsToCsv } from "./csv";

export { money };

// --------------------------------------------------------- Etsy title/tags
// Etsy Help Center ("How to Create a Listing", "How to Use Tags to Get
// Found in Search"), verified December 20, 2026:
//  - Title: up to 140 characters. Etsy's Seller Handbook guidance asks
//    for fewer than 15 words, with what the item is stated first.
//  - Tags: up to 13 per listing, each up to 20 characters (spaces count),
//    letters/numbers/spaces plus ' and - inside a tag, never at its start.
// (The 55-character figure sometimes quoted belongs to the shop title,
// not to tags.)

export const ETSY_LIMITS = {
  titleMax: 140,
  titleWordsGuide: 15,
  tagCount: 13,
  tagMax: 20,
  verified: "December 20, 2026",
  sourceName: "Etsy Help Center — How to Create a Listing; How to Use Tags to Get Found in Search",
  sourceUrl: "https://help.etsy.com/hc/en-us/articles/115015628707-How-to-Create-a-Listing",
};

export interface TitleCheck {
  chars: number;
  words: number;
  overLimit: boolean;
  overWordGuide: boolean;
}

export function checkEtsyTitle(title: string): TitleCheck {
  const chars = title.length;
  const words = title.trim() ? title.trim().split(/\s+/).length : 0;
  return {
    chars,
    words,
    overLimit: chars > ETSY_LIMITS.titleMax,
    overWordGuide: words > ETSY_LIMITS.titleWordsGuide,
  };
}

export interface TagCheck {
  tag: string;
  chars: number;
  overLimit: boolean;
  invalidStart: boolean;
  invalidChars: boolean;
  duplicate: boolean;
}

export interface TagReport {
  tags: TagCheck[];
  count: number;
  overCount: boolean;
  duplicates: string[];
}

export function checkEtsyTags(tags: string[]): TagReport {
  const seen = new Map<string, number>();
  const checks: TagCheck[] = tags.map((raw) => {
    const tag = raw.trim();
    const key = tag.toLowerCase();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return {
      tag,
      chars: tag.length,
      overLimit: tag.length > ETSY_LIMITS.tagMax,
      invalidStart: /^['-]/.test(tag),
      invalidChars: !/^[a-zA-Z0-9À-ÿ' -]*$/.test(tag),
      duplicate: tag !== "" && count > 1,
    };
  });
  return {
    tags: checks,
    count: tags.filter((t) => t.trim() !== "").length,
    overCount: tags.filter((t) => t.trim() !== "").length > ETSY_LIMITS.tagCount,
    duplicates: [...seen.entries()].filter(([k, v]) => k !== "" && v > 1).map(([k]) => k),
  };
}

// ---------------------------------------------------------- Listing mapper
// Column-mapping aid between marketplace export/import shapes. It maps
// what you tell it to map — a mapping aid, not a migration guarantee:
// every platform still validates its own import.

export interface TargetField {
  key: string;
  label: string;
  /** Column header the target platform's import expects. */
  header: string;
  required?: boolean;
}

export interface TargetTemplate {
  id: string;
  label: string;
  fields: TargetField[];
  note: string;
}

export const TARGET_TEMPLATES: TargetTemplate[] = [
  {
    id: "etsy",
    label: "Etsy listing upload",
    note: "Etsy's bulk listing fields. Images beyond the second and variations are not mapped here.",
    fields: [
      { key: "title", label: "Title", header: "TITLE", required: true },
      { key: "description", label: "Description", header: "DESCRIPTION" },
      { key: "price", label: "Price", header: "PRICE", required: true },
      { key: "currency", label: "Currency code", header: "CURRENCY_CODE" },
      { key: "quantity", label: "Quantity", header: "QUANTITY" },
      { key: "sku", label: "SKU", header: "SKU" },
      { key: "tags", label: "Tags", header: "TAGS" },
      { key: "materials", label: "Materials", header: "MATERIALS" },
      { key: "image1", label: "Image 1 URL", header: "IMAGE1" },
      { key: "image2", label: "Image 2 URL", header: "IMAGE2" },
    ],
  },
  {
    id: "ebay",
    label: "eBay listing file",
    note: "Core eBay File Exchange-style fields. Category IDs and item specifics still need eBay's own category step.",
    fields: [
      { key: "title", label: "Title", header: "Title", required: true },
      { key: "description", label: "Description", header: "Description" },
      { key: "price", label: "Start price", header: "StartPrice", required: true },
      { key: "quantity", label: "Quantity", header: "Quantity" },
      { key: "sku", label: "SKU (custom label)", header: "CustomLabel" },
      { key: "condition", label: "Condition", header: "Condition" },
      { key: "category", label: "Category", header: "Category" },
      { key: "image1", label: "Picture URL", header: "PicURL" },
    ],
  },
  {
    id: "shopify",
    label: "Shopify product import",
    note: "Core Shopify product CSV columns for a single-variant product. Multi-variant products need one row per variant in Shopify's own format.",
    fields: [
      { key: "title", label: "Title", header: "Title", required: true },
      { key: "description", label: "Body (HTML)", header: "Body (HTML)" },
      { key: "vendor", label: "Vendor", header: "Vendor" },
      { key: "price", label: "Variant price", header: "Variant Price", required: true },
      { key: "sku", label: "Variant SKU", header: "Variant SKU" },
      { key: "quantity", label: "Variant inventory qty", header: "Variant Inventory Qty" },
      { key: "image1", label: "Image src", header: "Image Src" },
      { key: "tags", label: "Tags", header: "Tags" },
    ],
  },
  {
    id: "woocommerce",
    label: "WooCommerce product import",
    note: "Core WooCommerce CSV importer columns for simple products.",
    fields: [
      { key: "title", label: "Name", header: "Name", required: true },
      { key: "description", label: "Description", header: "Description" },
      { key: "price", label: "Regular price", header: "Regular price", required: true },
      { key: "sku", label: "SKU", header: "SKU" },
      { key: "quantity", label: "Stock", header: "Stock" },
      { key: "category", label: "Categories", header: "Categories" },
      { key: "image1", label: "Images", header: "Images" },
      { key: "tags", label: "Tags", header: "Tags" },
    ],
  },
];

const SYNONYMS: Record<string, string[]> = {
  title: ["title", "name", "listing title", "product name", "item title"],
  description: ["description", "body", "body (html)", "desc", "details", "long description"],
  price: ["price", "startprice", "start price", "variant price", "regular price", "sale price", "amount"],
  currency: ["currency_code", "currency", "currency code"],
  quantity: ["quantity", "qty", "stock", "variant inventory qty", "inventory", "quantityavailable"],
  sku: ["sku", "customlabel", "custom label", "variant sku", "mpn", "item id", "product id"],
  tags: ["tags", "tag", "keywords"],
  materials: ["materials", "material"],
  image1: ["image1", "image 1", "image src", "picurl", "picture url", "image", "images", "photo url", "main image"],
  image2: ["image2", "image 2", "second image"],
  vendor: ["vendor", "brand", "manufacturer", "shop"],
  condition: ["condition", "item condition"],
  category: ["category", "categories", "category id", "product type", "type"],
};

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[_\s]+/g, " ");
}

/** Best-guess mapping from source headers to target fields. -1 = unmapped. */
export function autoMapColumns(sourceHeaders: string[], template: TargetTemplate): Record<string, number> {
  const mapping: Record<string, number> = {};
  const used = new Set<number>();
  for (const field of template.fields) {
    const candidates = SYNONYMS[field.key] ?? [field.label.toLowerCase()];
    let best = -1;
    sourceHeaders.forEach((h, i) => {
      if (used.has(i)) return;
      const norm = normalizeHeader(h);
      if (candidates.some((c) => normalizeHeader(c) === norm)) best = i;
    });
    if (best === -1) {
      sourceHeaders.forEach((h, i) => {
        if (used.has(i) || best !== -1) return;
        const norm = normalizeHeader(h);
        if (candidates.some((c) => norm.includes(normalizeHeader(c)) || normalizeHeader(c).includes(norm))) best = i;
      });
    }
    mapping[field.key] = best;
    if (best !== -1) used.add(best);
  }
  return mapping;
}

export interface MappedResult {
  csv: string;
  rowCount: number;
  /** Plain-English problems a human should fix before importing. */
  warnings: string[];
}

export function applyMapping(
  sourceHeaders: string[],
  rows: string[][],
  template: TargetTemplate,
  mapping: Record<string, number>,
): MappedResult {
  const warnings: string[] = [];
  for (const field of template.fields) {
    if (field.required && (mapping[field.key] === undefined || mapping[field.key] === -1)) {
      warnings.push(`"${field.label}" is required by ${template.label} but is not mapped — those rows will fail or import blank.`);
    }
  }
  const outHeaders = template.fields.map((f) => f.header);
  const outRows = rows.map((row) =>
    template.fields.map((f) => {
      const idx = mapping[f.key];
      return idx === undefined || idx === -1 ? "" : (row[idx] ?? "");
    }),
  );
  outRows.forEach((row, i) => {
    template.fields.forEach((f, j) => {
      if (f.required && row[j].trim() === "") {
        warnings.push(`Row ${i + 2} is missing a value for required field "${f.label}".`);
      }
    });
  });
  void sourceHeaders;
  return { csv: rowsToCsv(outHeaders, outRows), rowCount: rows.length, warnings: warnings.slice(0, 12) };
}

// --------------------------------------------------------------- Break-even

export interface BreakEvenResult {
  contributionPerUnit: number;
  unitsNeeded: number;
  revenueAtBreakEven: number;
}

export function breakEven(fixedCosts: number, pricePerUnit: number, variableCostPerUnit: number): BreakEvenResult | { error: string } {
  const contribution = r2(pricePerUnit - variableCostPerUnit);
  if (contribution <= 0) {
    return { error: "Each sale contributes nothing toward your fixed costs at this price — the price has to be above the per-unit cost before break-even exists." };
  }
  const unitsNeeded = Math.ceil(fixedCosts / contribution);
  return {
    contributionPerUnit: contribution,
    unitsNeeded,
    revenueAtBreakEven: r2(unitsNeeded * pricePerUnit),
  };
}

// ------------------------------------------------------------------- Quote

export interface QuoteItem {
  description: string;
  quantity: number;
  rate: number;
}

export interface QuoteData {
  businessName: string;
  businessContact: string;
  clientName: string;
  quoteNumber: string;
  date: string;
  validUntil: string;
  items: QuoteItem[];
  taxPct: number;
  depositPct: number;
  notes: string;
}

export function quoteTotals(d: QuoteData): { subtotal: number; tax: number; total: number; deposit: number } {
  const subtotal = r2(d.items.reduce((s, i) => s + i.quantity * i.rate, 0));
  const tax = r2((subtotal * d.taxPct) / 100);
  const total = r2(subtotal + tax);
  return { subtotal, tax, total, deposit: r2((total * d.depositPct) / 100) };
}

export function buildQuote(d: QuoteData): string {
  const t = quoteTotals(d);
  const lines = [
    `QUOTE / ESTIMATE`,
    `================`,
    ``,
    `From: ${d.businessName}${d.businessContact ? ` — ${d.businessContact}` : ""}`,
    `For:  ${d.clientName}`,
    `Quote #: ${d.quoteNumber}   Date: ${d.date}${d.validUntil ? `   Valid until: ${d.validUntil}` : ""}`,
    ``,
    `LINE ITEMS`,
    `----------`,
    ...d.items.map((i) => `${i.description} — ${i.quantity} × ${money(i.rate)} = ${money(r2(i.quantity * i.rate))}`),
    ``,
    `Subtotal: ${money(t.subtotal)}`,
    ...(d.taxPct > 0 ? [`Tax (${d.taxPct}%): ${money(t.tax)}`] : []),
    `TOTAL: ${money(t.total)}`,
    ...(d.depositPct > 0 ? [`Deposit to start (${d.depositPct}%): ${money(t.deposit)}`] : []),
    ...(d.notes.trim() ? [``, `Notes:`, d.notes.trim()] : []),
    ``,
    `This quote is an estimate based on the scope above. Work outside that scope is quoted before it starts — never billed as a surprise.`,
  ];
  return lines.join("\n");
}

// ------------------------------------------------------------ Packing slip

export interface PackingItem {
  name: string;
  sku: string;
  quantity: number;
}

export interface PackingData {
  shopName: string;
  orderNumber: string;
  date: string;
  buyerName: string;
  buyerAddress: string;
  items: PackingItem[];
  note: string;
}

export function buildPackingSlip(d: PackingData): string {
  const lines = [
    `PACKING SLIP`,
    `============`,
    ``,
    `${d.shopName}`,
    `Order: ${d.orderNumber}   Date: ${d.date}`,
    ``,
    `Ship to:`,
    d.buyerName,
    d.buyerAddress,
    ``,
    `IN THIS PACKAGE`,
    `---------------`,
    ...d.items.map((i) => `${i.quantity} × ${i.name}${i.sku ? ` (SKU: ${i.sku})` : ""}`),
    ``,
    `Total items: ${d.items.reduce((s, i) => s + i.quantity, 0)}`,
    ...(d.note.trim() ? [``, d.note.trim()] : []),
    ``,
    `Questions about this order? Reply to your order confirmation email — it reaches us fastest.`,
  ];
  return lines.join("\n");
}

// ------------------------------------------------------- Review responses
// Original templates. A starting draft in the shop's own voice — edit
// before sending; never paste a reply you haven't read.

export type ReviewTone = "warm" | "professional" | "brief";

export const REVIEW_TEMPLATES: Record<number, Record<ReviewTone, string[]>> = {
  5: {
    warm: [
      "Thank you so much, {name}! Hearing that the {item} made your day honestly makes ours. We're a small shop and reviews like this keep us going — thank you for taking the time. 💛",
      "{name}, this made our whole week. So glad the {item} landed well! If you ever need anything else, you know where to find us.",
    ],
    professional: [
      "Thank you for the five-star review, {name}. We're glad the {item} met your expectations, and we appreciate you taking the time to share your experience.",
      "Thank you, {name} — we're pleased the {item} worked out well for you. We appreciate your business and your review.",
    ],
    brief: [
      "Thanks so much, {name}! Glad you love the {item}.",
      "Thank you, {name} — really appreciate the five stars!",
    ],
  },
  4: {
    warm: [
      "Thanks so much, {name}! Really glad you're happy with the {item}. If there's one small thing we could have done better, we'd genuinely love to hear it — that's how we improve.",
      "{name}, thank you! Four stars and kind words — we'll take it, and we'll keep working on earning that fifth.",
    ],
    professional: [
      "Thank you for your review, {name}. We're glad the {item} served you well. If any part of the experience fell short of excellent, we welcome the specifics — it helps us improve.",
      "Thank you, {name}. We appreciate the four stars and the feedback on the {item}.",
    ],
    brief: [
      "Thanks, {name}! Glad the {item} worked out — feedback always welcome.",
      "Appreciate the review, {name}!",
    ],
  },
  3: {
    warm: [
      "Hi {name}, thanks for the honest review. Three stars means we did some things right and missed on others, and we'd really like to understand the miss. Would you message us about the {item}? We read every word.",
      "Thank you for taking the time, {name}. A middle-of-the-road experience isn't what we aim for — if you'd tell us what would have made it great, we'll listen properly.",
    ],
    professional: [
      "Thank you for your feedback, {name}. We're sorry the {item} only partly met your expectations. Please contact us directly so we can understand what fell short and make it right where we can.",
      "{name}, thank you for the balanced review. We'd value the chance to hear more about your experience with the {item} — please reach out through the shop messages.",
    ],
    brief: [
      "Thanks for the feedback, {name} — message us and tell us what missed; we want to fix it.",
      "Appreciate the honesty, {name}. Tell us more and we'll make it right if we can.",
    ],
  },
  2: {
    warm: [
      "Oh no, {name} — two stars means we let you down, and I'm sorry. Please message us about the {item} so we can sort this out properly. You deserved better and we'd like the chance to prove it.",
      "{name}, I'm really sorry the {item} disappointed. That's not the experience we want anyone to have with {shop}. Send us a message — let's make this right.",
    ],
    professional: [
      "We're sorry to hear this, {name}. A two-star experience with the {item} falls short of our standards. Please contact us directly with your order details so we can review what happened and resolve it.",
      "Thank you for letting us know, {name}. We take this seriously — please reach out so we can look into your order and address the problem with the {item}.",
    ],
    brief: [
      "Sorry about this, {name} — please message us so we can make it right.",
      "{name}, that's on us. Reach out and we'll sort it out.",
    ],
  },
  1: {
    warm: [
      "{name}, I'm genuinely sorry. One star means we failed you, full stop. Please message us directly about the {item} — I want to hear what happened and fix what we can. You won't get a form letter back.",
      "This is hard to read, {name}, and I won't hide behind excuses. The {item} should never have left you feeling this way. Message us and let's talk about how to put it right.",
    ],
    professional: [
      "We sincerely apologize, {name}. This experience with the {item} is not acceptable to us either. Please contact us directly with your order number so we can investigate and resolve this with you.",
      "{name}, thank you for telling us plainly. We'd like the opportunity to review your order and address this — please reach out through the shop's message system and reference this review.",
    ],
    brief: [
      "We're very sorry, {name}. Please message us — we want to make this right.",
      "{name}, this isn't good enough and we know it. Contact us and we'll fix what we can.",
    ],
  },
};

export function composeReviewReply(stars: number, tone: ReviewTone, vars: { name: string; item: string; shop: string }, variant = 0): string {
  const set = REVIEW_TEMPLATES[Math.min(5, Math.max(1, Math.round(stars)))] ?? REVIEW_TEMPLATES[3];
  const options = set[tone];
  const template = options[variant % options.length];
  return template
    .replaceAll("{name}", vars.name || "there")
    .replaceAll("{item}", vars.item || "item")
    .replaceAll("{shop}", vars.shop || "our shop");
}
