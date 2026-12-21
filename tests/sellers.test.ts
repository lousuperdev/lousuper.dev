// Sellers & Small Business wave — hand-computed cases.
// Every fee expectation below was computed by hand from the platform's
// official fee schedule (sources in src/lib/tools/marketplace.ts), every
// postage expectation from USPS Notice 123 as transcribed in shipping.ts.

import { describe, expect, it } from "vitest";
import {
  calculateFees, priceForMargin, priceForProfit, profitAt,
} from "@/lib/tools/marketplace";
import {
  applyMapping, autoMapColumns, breakEven, buildPackingSlip, buildQuote,
  checkEtsyTags, checkEtsyTitle, composeReviewReply, quoteTotals,
  TARGET_TEMPLATES,
} from "@/lib/tools/sellers";
import {
  customsFormFor, dimWeight, freightClass, freightClassForDensity,
  identifyCarrier, uspsPrice,
} from "@/lib/tools/shipping";
import {
  classifyOffer, clearFullLines, collides, emptyBoard, judgeOffer,
  makeOffer, rotateCells, STACK_COLS, STACK_ROWS,
  type Offer,
} from "@/lib/tools/games";

describe("marketplace fees — official schedules, computed by hand", () => {
  it("Etsy: $50 item, free shipping = $0.20 + $3.25 + $1.75 = $5.20", () => {
    const r = calculateFees("etsy", { price: 50, shipping: 0 });
    expect(r.totalFees).toBe(5.2);
    expect(r.youKeep).toBe(44.8);
  });

  it("Etsy: transaction fee rides on price + shipping charged", () => {
    const r = calculateFees("etsy", { price: 50, shipping: 5 });
    // listing .20 + 6.5% of 55 = 3.575→3.58? engine rounds per line:
    // transaction r2(3.575)=3.58 (banker's? no — r2 = round half up on float)
    // processing 3% of 55 + .25 = 1.90
    expect(r.lines.find((l) => l.label.includes("Transaction"))?.amount).toBeCloseTo(3.58, 2);
    expect(r.totalFees).toBeCloseTo(0.2 + 3.58 + 1.9, 2);
  });

  it("eBay most categories: $50 + $5 shipping = 13.6% of $55 + $0.40 = $7.88", () => {
    const r = calculateFees("ebay", { price: 50, shipping: 5, category: "most" });
    expect(r.totalFees).toBe(7.88);
    expect(r.youKeep).toBe(47.12);
  });

  it("eBay guitars: 6.7% rate", () => {
    const r = calculateFees("ebay", { price: 100, shipping: 0, category: "guitars" });
    expect(r.totalFees).toBe(7.1); // 6.70 + 0.40 per-order
  });

  it("Amazon Home & Kitchen: $25 = 15% = $3.75", () => {
    const r = calculateFees("amazon", { price: 25, shipping: 0, category: "home-kitchen", amazonPlan: "professional" });
    expect(r.totalFees).toBe(3.75);
  });

  it("Amazon minimum referral fee applies under the percentage", () => {
    const r = calculateFees("amazon", { price: 1, shipping: 0, category: "everything-else", amazonPlan: "professional" });
    expect(r.totalFees).toBe(0.3); // $0.30 minimum beats 15% of $1
  });

  it("Poshmark: flat $2.95 under $15, 20% at and above", () => {
    expect(calculateFees("poshmark", { price: 10, shipping: 0 }).totalFees).toBe(2.95);
    expect(calculateFees("poshmark", { price: 20, shipping: 0 }).totalFees).toBe(4);
  });

  it("Mercari: 10% of price + buyer-paid shipping", () => {
    const r = calculateFees("mercari", { price: 25, shipping: 5 });
    expect(r.totalFees).toBe(3);
  });

  it("Depop US: no selling fee, 3.3% + $0.45 processing", () => {
    const r = calculateFees("depop", { price: 35, shipping: 0 });
    expect(r.totalFees).toBe(1.61); // 1.155 + 0.45 = 1.605 → 1.61
  });
});

describe("profit & pricing solvers", () => {
  const base = { platform: "etsy" as const, shipping: 5, shippingCost: 6.5, cogs: 12, packaging: 1.25 };

  it("priceForProfit round-trips through profitAt", () => {
    const p = priceForProfit(base, 15);
    expect(p).not.toBeNull();
    const profit = profitAt({ ...base, price: p! }).profit;
    expect(Math.abs(profit - 15)).toBeLessThanOrEqual(0.06);
  });

  it("priceForMargin round-trips", () => {
    const p = priceForMargin(base, 30);
    expect(p).not.toBeNull();
    const m = profitAt({ ...base, price: p! }).marginPct;
    expect(Math.abs(m - 30)).toBeLessThanOrEqual(0.6);
  });

  it("profitAt counts every cost", () => {
    const r = profitAt({ ...base, price: 50 });
    expect(r.revenue).toBe(55);
    expect(r.totalCosts).toBe(r.fees + 6.5 + 12 + 1.25);
    expect(r.profit).toBe(r.revenue - r.totalCosts);
  });
});

describe("Etsy title & tags — the real limits", () => {
  it("title: 140 chars is the hard line", () => {
    expect(checkEtsyTitle("a".repeat(140)).overLimit).toBe(false);
    expect(checkEtsyTitle("a".repeat(141)).overLimit).toBe(true);
  });

  it("tags: 20 chars each, duplicates flagged", () => {
    const r = checkEtsyTags(["ceramic mug", "ceramic mug", "a".repeat(21), "ok tag"]);
    expect(r.tags[0].duplicate).toBe(false);
    expect(r.tags[1].duplicate).toBe(true);
    expect(r.tags[2].overLimit).toBe(true);
    expect(r.duplicates).toEqual(["ceramic mug"]);
  });

  it("tags: leading apostrophe/hyphen flagged", () => {
    const r = checkEtsyTags(["'quoted", "-dash"]);
    expect(r.tags[0].invalidStart).toBe(true);
    expect(r.tags[1].invalidStart).toBe(true);
  });
});

describe("CSV mapper", () => {
  const shopify = TARGET_TEMPLATES.find((t) => t.id === "shopify")!;

  it("auto-maps by header synonyms", () => {
    const m = autoMapColumns(["Title", "Body (HTML)", "Variant Price", "Variant SKU"], shopify);
    expect(m.title).toBe(0);
    expect(m.price).toBe(2);
    expect(m.sku).toBe(3);
  });

  it("applies a mapping and flags missing required values", () => {
    const headers = ["Title", "Variant Price"];
    const rows = [["Mug", "25"], ["", "10"]];
    const m = { title: 0, price: 1 };
    const out = applyMapping(headers, rows, shopify, m);
    expect(out.csv.split("\n")[0]).toContain("Title");
    expect(out.warnings.some((w) => w.includes("Row 3"))).toBe(true);
  });
});

describe("small-business shelf", () => {
  it("break-even: $1200 fixed, $45 price, $18 variable → 45 units, $2,025", () => {
    const r = breakEven(1200, 45, 18);
    if ("error" in r) throw new Error(r.error);
    expect(r.contributionPerUnit).toBe(27);
    expect(r.unitsNeeded).toBe(45);
    expect(r.revenueAtBreakEven).toBe(2025);
  });

  it("break-even refuses price ≤ variable cost", () => {
    const r = breakEven(1200, 18, 18);
    expect("error" in r).toBe(true);
  });

  it("quote totals: subtotal, tax, deposit", () => {
    const t = quoteTotals({
      businessName: "B", businessContact: "", clientName: "C", quoteNumber: "Q1",
      date: "2026-12-20", validUntil: "", taxPct: 10, depositPct: 50, notes: "",
      items: [{ description: "Work", quantity: 2, rate: 100 }],
    });
    expect(t.subtotal).toBe(200);
    expect(t.tax).toBe(20);
    expect(t.total).toBe(220);
    expect(t.deposit).toBe(110);
  });

  it("quote and packing slip render the essentials", () => {
    const q = buildQuote({
      businessName: "Studio", businessContact: "", clientName: "Pat", quoteNumber: "Q-1",
      date: "2026-12-20", validUntil: "", taxPct: 0, depositPct: 0, notes: "",
      items: [{ description: "Design", quantity: 1, rate: 900 }],
    });
    expect(q).toContain("Studio");
    expect(q).toContain("$900.00");
    const slip = buildPackingSlip({
      shopName: "Shop", orderNumber: "#1", date: "2026-12-20", buyerName: "Jamie",
      buyerAddress: "1 Street", note: "", items: [{ name: "Mug", sku: "M1", quantity: 2 }],
    });
    expect(slip).toContain("Total items: 2");
    expect(slip).not.toContain("$"); // slips carry no prices, deliberately
  });

  it("review replies fill placeholders for every rating and tone", () => {
    for (const stars of [1, 2, 3, 4, 5]) {
      for (const tone of ["warm", "professional", "brief"] as const) {
        const reply = composeReviewReply(stars, tone, { name: "Alex", item: "mug", shop: "Shop" });
        expect(reply.length).toBeGreaterThan(10);
        expect(reply).not.toContain("{name}");
      }
    }
  });
});

describe("shipping shelf", () => {
  it("tracking formats identify their carriers", () => {
    expect(identifyCarrier("1Z999AA10123456784")[0]).toMatchObject({ carrier: "UPS", confidence: "high" });
    expect(identifyCarrier("JD123456789012345678")[0].carrier).toBe("DHL Express");
    expect(identifyCarrier("LX123456789US")[0].carrier).toContain("USPS");
    expect(identifyCarrier("123456789012")[0].carrier).toBe("FedEx Express");
    expect(identifyCarrier("9400111899561234567895")[0].carrier).toBe("USPS");
    expect(identifyCarrier("C12345678901234")[0].carrier).toBe("OnTrac");
    expect(identifyCarrier("not-a-number")).toEqual([]);
  });

  it("USPS prices match Notice 123 spot checks", () => {
    expect(uspsPrice("ground-advantage", 5, 5)).toBe(18.85);
    expect(uspsPrice("priority-mail", 1, 1)).toBe(11.5);
    expect(uspsPrice("ground-advantage", 0.25, 1)).toBe(8.4);
    expect(uspsPrice("ground-advantage", 30, 1)).toBeNull(); // uncaptured cell says so
    expect(uspsPrice("priority-mail", 0.5, 3)).toBeNull(); // PM starts at 1 lb
  });

  it("dim weight: USPS threshold and the ÷139 rule", () => {
    const small = dimWeight("usps", 10, 10, 10, 3); // 1,000 in³ — under 1 ft³
    expect(small.dimApplies).toBe(false);
    expect(small.billableLb).toBe(3);
    const big = dimWeight("ups", 18, 14, 10, 6); // 2,520 / 139 = 18.13 → 19
    expect(big.dimWeightLb).toBe(19);
    expect(big.billableLb).toBe(19);
  });

  it("freight class: 40×48×48 at 800 lb → density 15 → class 70", () => {
    const r = freightClass([{ length: 40, width: 48, height: 48, weightLb: 800 }]);
    expect(r).not.toBeNull();
    expect(r!.density).toBeCloseTo(15, 1);
    expect(r!.freightClass).toBe(70);
    expect(freightClassForDensity(50)).toBe(50);
    expect(freightClassForDensity(0.5)).toBe(400);
  });

  it("customs: CN22 under both lines, CN23 over either", () => {
    expect(customsFormFor(100, 1).form).toBe("CN22");
    expect(customsFormFor(500, 1).form).toBe("CN23");
    expect(customsFormFor(100, 3).form).toBe("CN23");
  });
});

describe("sellers arcade", () => {
  const offer = (cost: number, price: number, min: number): Offer => ({
    item: { name: "Test item", cost }, offer: price, minPrice: min,
  });

  it("classifies offers against cost and target", () => {
    expect(classifyOffer(offer(10, 13, 12.5))).toBe("good");
    expect(classifyOffer(offer(10, 11, 12.5))).toBe("thin");
    expect(classifyOffer(offer(10, 8, 12.5))).toBe("bad");
  });

  it("both mistakes cost a life; correct calls don't", () => {
    expect(judgeOffer(offer(10, 8, 12.5), "accept").livesLost).toBe(1); // took a loss
    expect(judgeOffer(offer(10, 14, 12.5), "reject").livesLost).toBe(1); // waved off profit
    expect(judgeOffer(offer(10, 14, 12.5), "accept").delta).toBe(4);
    expect(judgeOffer(offer(10, 8, 12.5), "reject").livesLost).toBe(0);
    expect(judgeOffer(offer(10, 11, 12.5), "accept").livesLost).toBe(0); // thin but no loss
  });

  it("makeOffer always prices at $1+", () => {
    let seed = 42;
    const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 200; i++) {
      const o = makeOffer(rand, 25, 3);
      expect(o.offer).toBeGreaterThanOrEqual(1);
      expect(o.minPrice).toBeCloseTo(o.item.cost * 1.25, 2);
    }
  });

  it("stacker: rotation swaps the box, floor collides, lines clear", () => {
    const r = rotateCells([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 5, 1);
    expect(r.width).toBe(1);
    expect(r.height).toBe(5);
    const board = emptyBoard();
    expect(collides(board, [[0, 0]], 0, STACK_ROWS)).toBe(true);
    expect(collides(board, [[0, 0]], 0, STACK_ROWS - 1)).toBe(false);
    const full = emptyBoard();
    full[STACK_ROWS - 1] = Array(STACK_COLS).fill("#ffd166");
    const { board: after, cleared } = clearFullLines(full);
    expect(cleared).toBe(1);
    expect(after[STACK_ROWS - 1].every((c) => c === null)).toBe(true);
  });
});
