import { describe, it, expect } from "vitest";
import {
  SAMPLE_MEDIA_KIT, MAX_KIT_STATS, MAX_KIT_RATES,
  formatFollowersInput, addKitStat, removeKitStat, updateKitStat,
  addKitRate, removeKitRate, updateKitRate, mediaKitToText, wrapText,
  DEFAULT_BENCHMARKS, DEFAULT_RATE_INPUTS, followerTier, roundMoney,
  calculateRate, type RateInputs,
} from "@/lib/tools/creators";

const measure10 = (s: string) => s.length * 10;

describe("PRESS KIT — media kit helpers", () => {
  it("ships a clearly-labeled sample kit with the credit on", () => {
    expect(SAMPLE_MEDIA_KIT.showCredit).toBe(true);
    expect(SAMPLE_MEDIA_KIT.tagline).toContain("SAMPLE");
    expect(SAMPLE_MEDIA_KIT.stats.length).toBeGreaterThan(0);
    expect(SAMPLE_MEDIA_KIT.rates.length).toBeGreaterThan(0);
  });

  it("compacts typed follower counts and leaves free text alone", () => {
    expect(formatFollowersInput("128000")).toBe("128K");
    expect(formatFollowersInput("1500000")).toBe("1.5M");
    expect(formatFollowersInput("1,250,000")).toBe("1.3M");
    expect(formatFollowersInput("9800")).toBe("9.8K");
    expect(formatFollowersInput("850")).toBe("850");
    expect(formatFollowersInput("lots")).toBe("lots");
    expect(formatFollowersInput("")).toBe("");
  });

  it("adds, updates, and removes stat rows with a cap", () => {
    let stats = addKitStat([], "a");
    expect(stats).toHaveLength(1);
    stats = updateKitStat(stats, "a", { platform: "TikTok", followers: "5000" });
    expect(stats[0]).toMatchObject({ platform: "TikTok", followers: "5000" });
    stats = removeKitStat(stats, "a");
    expect(stats).toHaveLength(0);
    let capped = SAMPLE_MEDIA_KIT.stats;
    while (capped.length < MAX_KIT_STATS) capped = addKitStat(capped, `x${capped.length}`);
    expect(addKitStat(capped, "overflow")).toBe(capped);
  });

  it("adds, updates, and removes rate rows with a cap", () => {
    let rates = addKitRate([], "a");
    rates = updateKitRate(rates, "a", { deliverable: "Post", price: "$100" });
    expect(rates[0]).toMatchObject({ deliverable: "Post", price: "$100" });
    expect(removeKitRate(rates, "a")).toHaveLength(0);
    let capped = SAMPLE_MEDIA_KIT.rates;
    while (capped.length < MAX_KIT_RATES) capped = addKitRate(capped, `x${capped.length}`);
    expect(addKitRate(capped, "overflow")).toBe(capped);
  });

  it("renders the text export with the credit only when it is on", () => {
    const withCredit = mediaKitToText(SAMPLE_MEDIA_KIT);
    expect(withCredit).toContain(SAMPLE_MEDIA_KIT.name);
    expect(withCredit).toContain("128K followers");
    expect(withCredit).toContain("Made with lousuper.dev");
    const without = mediaKitToText({ ...SAMPLE_MEDIA_KIT, showCredit: false });
    expect(without).not.toContain("Made with lousuper.dev");
  });

  it("wraps text greedily and hard-splits overlong words", () => {
    expect(wrapText("aaa bbb ccc", 70, measure10)).toEqual(["aaa bbb", "ccc"]);
    expect(wrapText("abcdefghij", 30, measure10)).toEqual(["abc", "def", "ghi", "j"]);
    expect(wrapText("", 70, measure10)).toEqual([""]);
  });
});

describe("PRICE TAG — rate math", () => {
  it("assigns tiers at the exact boundaries", () => {
    expect(followerTier(0).id).toBe("nano");
    expect(followerTier(9_999).id).toBe("nano");
    expect(followerTier(10_000).id).toBe("micro");
    expect(followerTier(99_999).id).toBe("micro");
    expect(followerTier(100_000).id).toBe("mid");
    expect(followerTier(499_999).id).toBe("mid");
    expect(followerTier(500_000).id).toBe("macro");
    expect(followerTier(999_999).id).toBe("macro");
    expect(followerTier(1_000_000).id).toBe("mega");
    expect(followerTier(50_000_000).id).toBe("mega");
  });

  it("composes every multiplier in order", () => {
    const inputs: RateInputs = {
      platform: "youtube",
      followers: 100_000,
      engagementRatePct: 3,
      contentType: "long-video",
      usage: "perpetual",
      exclusivity: "90",
    };
    const r = calculateRate(inputs, DEFAULT_BENCHMARKS);
    // 100K × $0.03 = 3,000 → ×1.6 YouTube = 4,800 → ×2.5 long video = 12,000
    // → ×1.0 engagement (at baseline) = 12,000 → ×2.5 perpetual = 30,000 → ×1.5 exclusivity = 45,000
    expect(r.steps.map((s) => s.amount)).toEqual([3000, 4800, 12000, 12000, 30000, 45000]);
    expect(r.estimate).toBe(45000);
    expect(r.low).toBe(36000);
    expect(r.high).toBe(56300);
  });

  it("clamps the engagement multiplier to the floor and cap", () => {
    const base: RateInputs = { ...DEFAULT_RATE_INPUTS, engagementRatePct: 30 };
    expect(calculateRate(base, DEFAULT_BENCHMARKS).engagementMultiplier).toBe(DEFAULT_BENCHMARKS.engagementCap);
    expect(calculateRate({ ...base, engagementRatePct: 0 }, DEFAULT_BENCHMARKS).engagementMultiplier).toBe(DEFAULT_BENCHMARKS.engagementFloor);
    expect(calculateRate({ ...base, engagementRatePct: 6 }, DEFAULT_BENCHMARKS).engagementMultiplier).toBe(2);
  });

  it("always returns an ordered range around the estimate", () => {
    const cases: RateInputs[] = [
      DEFAULT_RATE_INPUTS,
      { platform: "x", followers: 500, engagementRatePct: 1, contentType: "story", usage: "none", exclusivity: "none" },
      { platform: "twitch", followers: 2_400_000, engagementRatePct: 8, contentType: "live", usage: "12", exclusivity: "30" },
      { platform: "instagram", followers: 0, engagementRatePct: 0, contentType: "post", usage: "none", exclusivity: "none" },
    ];
    for (const inputs of cases) {
      const r = calculateRate(inputs, DEFAULT_BENCHMARKS);
      expect(r.low).toBeLessThanOrEqual(r.estimate);
      expect(r.estimate).toBeLessThanOrEqual(r.high);
      if (r.estimate > 0) expect(r.low).toBeLessThan(r.high);
    }
    expect(calculateRate(DEFAULT_RATE_INPUTS, DEFAULT_BENCHMARKS).estimate).toBe(9900);
  });

  it("rounds money to human quote figures", () => {
    expect(roundMoney(87)).toBe(85);
    expect(roundMoney(999)).toBe(1000);
    expect(roundMoney(12_345)).toBe(12_300);
    expect(roundMoney(0)).toBe(0);
  });

  it("honors edited benchmarks", () => {
    const doubled = {
      ...DEFAULT_BENCHMARKS,
      perFollower: { ...DEFAULT_BENCHMARKS.perFollower, micro: 0.08 },
    };
    const inputs: RateInputs = { platform: "instagram", followers: 50_000, engagementRatePct: 3, contentType: "post", usage: "none", exclusivity: "none" };
    expect(calculateRate(inputs, DEFAULT_BENCHMARKS).estimate).toBe(2000);
    expect(calculateRate(inputs, doubled).estimate).toBe(4000);
  });
});
