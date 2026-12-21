import { describe, it, expect } from "vitest";
import {
  riceScore,
  validateRice,
  sortByRice,
  groupByMoscow,
  prdToMarkdown,
  parseStoryLine,
  parseStoriesBulk,
  storySentence,
  storiesToCsv,
  storiesToJson,
  groupByHorizon,
  roadmapQuarters,
  roadmapToMarkdown,
  parseScores,
  computeNps,
  churnRate,
  computeLtv,
  ltvCacRatio,
  launchProgress,
  launchChecklistToMarkdown,
  LAUNCH_SECTIONS,
  type RiceItem,
} from "@/lib/tools/product";

const item = (over: Partial<RiceItem>): RiceItem => ({
  id: "x",
  name: "Feature",
  reach: 1000,
  impact: 2,
  confidence: 80,
  effort: 4,
  moscow: "should",
  ...over,
});

describe("RICE", () => {
  it("computes the classic formula (worked example)", () => {
    // 1,000 users × impact 2 × 80% confidence ÷ 4 person-months = 400.
    expect(riceScore(item({}))).toBe(400);
    // Intercom's own textbook shape: reach 2000, impact 3, confidence 50%, effort 5 → 600.
    expect(riceScore(item({ reach: 2000, impact: 3, confidence: 50, effort: 5 }))).toBe(600);
  });
  it("never divides by zero effort", () => {
    expect(riceScore(item({ effort: 0 }))).toBe(0);
  });
  it("sorts highest first and groups by MoSCoW", () => {
    const a = item({ id: "a", reach: 10, moscow: "must" });
    const b = item({ id: "b", reach: 5000, moscow: "could" });
    expect(sortByRice([a, b]).map((i) => i.id)).toEqual(["b", "a"]);
    const grouped = groupByMoscow([a, b]);
    expect(grouped.must.map((i) => i.id)).toEqual(["a"]);
    expect(grouped.could.map((i) => i.id)).toEqual(["b"]);
    expect(grouped.wont).toEqual([]);
  });
  it("validates with plain-English complaints", () => {
    expect(validateRice(item({}))).toBeNull();
    expect(validateRice(item({ confidence: 120 }))).toMatch(/percent/);
    expect(validateRice(item({ effort: 0 }))).toMatch(/above zero/);
  });
});

describe("PRD builder", () => {
  it("assembles sections and lists, skipping blanks", () => {
    const md = prdToMarkdown({
      title: "Offline mode",
      problem: "Field techs lose signal.",
      audience: "Field technicians",
      metrics: "Sync success ≥ 99%\nSupport tickets about data loss → 0",
      scope: "",
      nonGoals: "Real-time collaboration",
      requirements: "Queue writes locally\nSync on reconnect",
      openQuestions: "",
    });
    expect(md).toContain("# Offline mode");
    expect(md).toContain("## Problem\n\nField techs lose signal.");
    expect(md).toContain("- Sync success ≥ 99%");
    expect(md).toContain("- Queue writes locally");
    expect(md).not.toContain("## Scope");
    expect(md).not.toContain("## Open questions");
  });
});

describe("user stories", () => {
  it("parses the canonical sentence", () => {
    const s = parseStoryLine("As a field technician, I want my forms to save offline, so that I never lose a report");
    expect(s).toEqual({ role: "field technician", want: "my forms to save offline", benefit: "I never lose a report" });
    expect(parseStoryLine("As an admin, I want an export button.")).toEqual({ role: "admin", want: "an export button", benefit: "" });
    expect(parseStoryLine("just a note")).toBeNull();
  });
  it("bulk paste keeps non-story lines instead of dropping them", () => {
    const stories = parseStoriesBulk("As a user, I want dark mode, so that my eyes rest\n- Add keyboard shortcuts\n\n");
    expect(stories).toHaveLength(2);
    expect(stories[0].role).toBe("user");
    expect(stories[1].want).toBe("Add keyboard shortcuts");
    expect(stories[1].role).toBe("");
  });
  it("renders the sentence and tracker-shaped exports", () => {
    const [s] = parseStoriesBulk("As a user, I want dark mode, so that my eyes rest");
    s.criteria = ["Toggle in settings", "Persists across sessions"];
    s.points = "3";
    expect(storySentence(s)).toBe("As a user, I want dark mode, so that my eyes rest");
    const csv = storiesToCsv([s]);
    expect(csv.split("\n")[0]).toBe("Summary,Story,Acceptance Criteria,Story Points");
    expect(csv).toContain('"Toggle in settings\nPersists across sessions"');
    const json = JSON.parse(storiesToJson([s]));
    expect(json[0].acceptanceCriteria).toEqual(["Toggle in settings", "Persists across sessions"]);
    expect(json[0].points).toBe(3);
  });
});

describe("roadmap", () => {
  const entries = [
    { id: "1", title: "Offline mode", outcome: "No lost field reports", horizon: "now" as const, quarter: "Q1 2027" },
    { id: "2", title: "Team sharing", outcome: "Crews see each other's sites", horizon: "next" as const, quarter: "Q2 2027" },
    { id: "3", title: "Offline mode v2", outcome: "", horizon: "now" as const, quarter: "Q1 2027" },
  ];
  it("groups by horizon and lists quarters once, in order", () => {
    expect(groupByHorizon(entries).now).toHaveLength(2);
    expect(groupByHorizon(entries).later).toEqual([]);
    expect(roadmapQuarters(entries)).toEqual(["Q1 2027", "Q2 2027"]);
  });
  it("exports markdown with the credit line", () => {
    const md = roadmapToMarkdown(entries);
    expect(md).toContain("## Now");
    expect(md).toContain("**Offline mode** (Q1 2027) — No lost field reports");
    expect(md).toContain("Made with lousuper.dev");
    expect(roadmapToMarkdown(entries, false)).not.toContain("Made with");
  });
});

describe("product metrics", () => {
  it("parses pasted NPS scores and counts rejects honestly", () => {
    const { scores, rejected } = parseScores("9 10 7\n8, 3; 11 abc 0");
    expect(scores).toEqual([9, 10, 7, 8, 3, 0]);
    expect(rejected).toBe(2);
  });
  it("computes NPS from the distribution, not vibes (worked example)", () => {
    // 10 promoters, 5 passives, 3 detractors of 18 → 55.6% − 16.7% → NPS 39.
    const scores = [...Array(10).fill(9), ...Array(5).fill(7), ...Array(3).fill(2)];
    const r = computeNps(scores);
    expect(r.total).toBe(18);
    expect(r.promoters).toBe(10);
    expect(r.passives).toBe(5);
    expect(r.detractors).toBe(3);
    expect(r.nps).toBe(39);
    expect(r.histogram[9]).toBe(10);
    expect(r.histogram.reduce((a, b) => a + b, 0)).toBe(18);
  });
  it("computes logo churn and refuses impossible inputs", () => {
    const r = churnRate("1000", "25");
    expect(r.ok && r.ratePct).toBe(2.5);
    expect(r.ok && r.kept).toBe(975);
    const bad = churnRate("100", "140");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/exceed/);
  });
  it("computes LTV from ARPA, margin, and churn (worked example)", () => {
    // $50 ARPA × 80% margin ÷ 4% monthly churn = $1,000 LTV, 25-month lifetime.
    const r = computeLtv("50", "80", "4");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ltv).toBe(1000);
      expect(r.lifetimeMonths).toBe(25);
    }
    const zero = computeLtv("50", "80", "0");
    expect(zero.ok).toBe(false);
  });
  it("grades LTV:CAC with the standard bands", () => {
    const good = ltvCacRatio("1000", "250");
    expect(good.ok && good.ratio).toBe(4);
    expect(good.ok && good.verdict).toMatch(/healthy/);
    const bad = ltvCacRatio("100", "200");
    expect(bad.ok && bad.verdict).toMatch(/loses money/);
    expect(ltvCacRatio("100", "0").ok).toBe(false);
  });
});

describe("launch checklist", () => {
  it("counts progress across every section", () => {
    const total = LAUNCH_SECTIONS.reduce((n, s) => n + s.items.length, 0);
    expect(launchProgress({}).total).toBe(total);
    expect(launchProgress({}).done).toBe(0);
    const first = `${LAUNCH_SECTIONS[0].id}:0`;
    expect(launchProgress({ [first]: true }).done).toBe(1);
  });
  it("exports a markdown checklist with state and credit", () => {
    const md = launchChecklistToMarkdown({ [`${LAUNCH_SECTIONS[0].id}:0`]: true }, "Big Launch");
    expect(md).toContain("# Big Launch");
    expect(md).toContain("- [x]");
    expect(md).toContain("- [ ]");
    expect(md).toContain("Made with lousuper.dev");
  });
});
