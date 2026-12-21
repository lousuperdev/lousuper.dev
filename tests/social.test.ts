import { describe, expect, it } from "vitest";
import {
  LINK_THEMES,
  PLATFORM_LIMITS,
  HOOK_LIBRARY,
  HASHTAG_SETS,
  PLATFORMS,
  buildLinkPage,
  isSafeUrl,
  validateLinkProfile,
  monthGrid,
  itemsOn,
  exportPlan,
  importPlan,
  planToCsv,
  splitHashtags,
  captionStats,
  splitThread,
  repurpose,
  hashSeed,
  mulberry32,
  parseEntrants,
  drawWinner,
  pipelineSummary,
  exportDeals,
  importDeals,
  dealsToCsv,
  type LinkProfile,
  type PlanItem,
  type Deal,
} from "@/lib/tools/social";

const profile: LinkProfile = {
  name: "Alex Rivers",
  tagline: "Photos of small towns",
  location: "Marfa, TX",
  themeId: "midnight",
  showCredit: true,
  links: [
    { id: "1", label: "Portfolio", url: "https://example.com/work" },
    { id: "2", label: "Email me", url: "mailto:hi@example.com" },
  ],
};

describe("link in bio", () => {
  it("has at least four themes", () => {
    expect(LINK_THEMES.length).toBeGreaterThanOrEqual(4);
  });

  it("escapes HTML in user strings", () => {
    const html = buildLinkPage({ ...profile, name: "<script>alert(1)</script>", tagline: 'a "quoted" <b>tagline</b>' });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<b>tagline</b>");
  });

  it("isSafeUrl allows http/https/mailto and rejects the rest", () => {
    expect(isSafeUrl("https://example.com")).toBe(true);
    expect(isSafeUrl("http://example.com/page")).toBe(true);
    expect(isSafeUrl("mailto:hi@example.com")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("JaVaScRiPt:alert(1)")).toBe(false);
    expect(isSafeUrl("data:text/html;base64,AAAA")).toBe(false);
    expect(isSafeUrl("//evil.example.com")).toBe(false);
    expect(isSafeUrl("https:evil.example.com")).toBe(false);
    expect(isSafeUrl("")).toBe(false);
  });

  it("drops javascript: links from the built page", () => {
    const html = buildLinkPage({
      ...profile,
      links: [
        { id: "1", label: "Click me", url: "javascript:alert(1)" },
        { id: "2", label: "Good", url: "https://example.com" },
      ],
    });
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("Click me");
    expect(html).toContain("https://example.com");
  });

  it("includes credit only when showCredit", () => {
    expect(buildLinkPage(profile)).toContain("Made with lousuper.dev");
    expect(buildLinkPage({ ...profile, showCredit: false })).not.toContain("Made with lousuper.dev");
  });

  it("contains no external URLs in the template chrome", () => {
    const html = buildLinkPage(profile);
    const attrs = [...html.matchAll(/(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
    const userUrls = profile.links.map((l) => l.url);
    for (const attr of attrs) expect(userUrls).toContain(attr);
    expect(html).not.toMatch(/<script/);
    expect(html).not.toMatch(/<link/);
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
  });

  it("validateLinkProfile speaks plain English", () => {
    const problems = validateLinkProfile({ ...profile, name: "", links: [{ id: "x", label: "", url: "javascript:x" }] });
    expect(problems.length).toBeGreaterThanOrEqual(3);
    expect(problems.join(" ")).toMatch(/name/i);
  });
});

describe("thread splitter", () => {
  it("every post is within the limit including suffix, across the 9 to 10 post boundary", () => {
    const text = Array.from({ length: 700 }, (_, i) => `word${i}`).join(" ");
    const posts = splitThread(text, 280, "paren");
    expect(posts.length).toBeGreaterThanOrEqual(10);
    for (const post of posts) expect(post.length).toBeLessThanOrEqual(280);
  });

  it("preserves words in order", () => {
    const words = Array.from({ length: 250 }, (_, i) => `token${i}`);
    const posts = splitThread(words.join(" "), 100, "slash");
    const stripped = posts.map((p) => p.replace(/ \d+\/\d+$/, ""));
    expect(stripped.join(" ").split(" ")).toEqual(words);
  });

  it("numbers posts sequentially and correctly", () => {
    const text = Array.from({ length: 300 }, (_, i) => `w${i}`).join(" ");
    const posts = splitThread(text, 120, "paren");
    posts.forEach((post, i) => {
      expect(post.endsWith(` (${i + 1}/${posts.length})`)).toBe(true);
    });
  });

  it("hard-splits a single word longer than the budget", () => {
    const long = "x".repeat(500);
    const posts = splitThread(long, 100, "none");
    expect(posts.length).toBe(5);
    for (const post of posts) expect(post.length).toBeLessThanOrEqual(100);
    expect(posts.join("")).toBe(long);
  });

  it("collapses whitespace and handles empty input", () => {
    expect(splitThread("", 280, "paren")).toEqual([]);
    expect(splitThread("   \n  ", 280, "paren")).toEqual([]);
    expect(splitThread("hello   \n\n world", 280, "none")).toEqual(["hello world"]);
  });

  it("a short text needs no numbering suffix", () => {
    expect(splitThread("just one post", 280, "paren")).toEqual(["just one post"]);
  });
});

describe("giveaway picker", () => {
  it("hashSeed and mulberry32 are deterministic", () => {
    expect(hashSeed("party")).toBe(hashSeed("party"));
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("parseEntrants dedupes case-insensitively, keeps first-seen order", () => {
    const entrants = parseEntrants("@Sam great post\n@sam duplicate\nJo Smith\n@Alex hi\njo smith");
    expect(entrants).toEqual(["@Sam", "Jo Smith", "@Alex"]);
  });

  it("parseEntrants applies keyword filter and exclusions", () => {
    const text = "@sam I love this\n@alex love it, count me in\n@sam I love this again\n@bot I love this";
    const entrants = parseEntrants(text, { keyword: "love", exclude: ["@bot", "nobody"] });
    expect(entrants).toEqual(["@sam", "@alex"]);
    expect(parseEntrants(text, { keyword: "zzz" })).toEqual([]);
  });

  it("drawWinner is deterministic for the same seed and list", () => {
    const list = ["@a", "@b", "@c", "@d", "@e"];
    const first = drawWinner(list, "launch day");
    const second = drawWinner(list, "launch day");
    expect(first).toEqual(second);
    expect(first.winner).toBe(list[first.index]);
    expect(first.entrantCount).toBe(5);
    expect(first.seed).toBe(hashSeed("launch day"));
  });

  it("drawWinner: the index depends only on seed + count, so reordering the list moves the winner to whoever sits at that index", () => {
    const list = ["@a", "@b", "@c", "@d", "@e"];
    const reordered = [...list].reverse();
    const a = drawWinner(list, "same seed");
    const b = drawWinner(reordered, "same seed");
    expect(b.index).toBe(a.index);
    expect(b.winner).toBe(reordered[b.index]);
  });

  it("drawWinner handles an empty list without crashing", () => {
    const result = drawWinner([], "seed");
    expect(result.entrantCount).toBe(0);
    expect(result.index).toBe(-1);
  });
});

describe("content planner", () => {
  it("monthGrid for Feb 2026 starts Mon Jan 26 and has full weeks", () => {
    const grid = monthGrid(2026, 1);
    expect(grid.length).toBeGreaterThanOrEqual(5);
    expect(grid.length).toBeLessThanOrEqual(6);
    for (const week of grid) expect(week).toHaveLength(7);
    expect(grid[0][0]).toEqual({ date: "2026-01-26", inMonth: false });
    expect(grid[0][6].date).toBe("2026-02-01");
    expect(grid[0][6].inMonth).toBe(true);
    const last = grid[grid.length - 1][6];
    expect(last.date).toBe("2026-03-01");
    const inMonth = grid.flat().filter((c) => c.inMonth);
    expect(inMonth).toHaveLength(28);
    expect(inMonth[0].date).toBe("2026-02-01");
    expect(inMonth[27].date).toBe("2026-02-28");
  });

  it("monthGrid for a month starting on Monday starts on the 1st", () => {
    const grid = monthGrid(2026, 5); // June 2026 starts Monday June 1
    expect(grid[0][0]).toEqual({ date: "2026-06-01", inMonth: true });
  });

  const items: PlanItem[] = [
    { id: "1", title: "Studio tour", platform: "YouTube", date: "2026-02-10", status: "scheduled", notes: "" },
    { id: "2", title: "Desk reel", platform: "Instagram", date: "2026-02-10", status: "idea", notes: "morning light" },
    { id: "3", title: "Thread", platform: "X", date: "2026-02-11", status: "draft", notes: "" },
  ];

  it("itemsOn filters by date", () => {
    expect(itemsOn(items, "2026-02-10")).toHaveLength(2);
    expect(itemsOn(items, "2026-02-12")).toHaveLength(0);
  });

  it("export/import round-trips", () => {
    const result = importPlan(exportPlan(items));
    expect(result.error).toBeUndefined();
    expect(result.items).toEqual(items);
  });

  it("importPlan rejects garbage with a plain-English error", () => {
    expect(importPlan("not json").error).toMatch(/not valid JSON/i);
    expect(importPlan("{}").error).toBeTruthy();
    expect(importPlan('{"items":[{"id":1}]}').error).toBeTruthy();
    expect(importPlan('{"items":[{"id":"a","title":"t","platform":"MySpace","date":"2026-02-10","status":"idea"}]}').error).toMatch(/platform/i);
    expect(importPlan('{"items":[{"id":"a","title":"t","platform":"X","date":"10/02/2026","status":"idea"}]}').error).toMatch(/date/i);
  });

  it("planToCsv includes a header and escapes commas", () => {
    const csv = planToCsv([{ ...items[0], title: "Hello, world" }]);
    expect(csv.split("\n")[0]).toBe("id,title,platform,date,status,notes");
    expect(csv).toContain('"Hello, world"');
  });

  it("PLATFORMS covers the required list", () => {
    for (const p of ["Instagram", "TikTok", "X", "YouTube", "LinkedIn", "Threads", "Bluesky", "Other"])
      expect(PLATFORMS).toContain(p);
  });
});

describe("caption studio", () => {
  it("platform limits match the spec", () => {
    const byId = Object.fromEntries(PLATFORM_LIMITS.map((p) => [p.id, p.caption]));
    expect(byId).toEqual({ x: 280, threads: 500, bluesky: 300, instagram: 2200, tiktok: 2200, linkedin: 3000 });
  });

  it("hook library and hashtag sets meet the minimum sizes", () => {
    expect(HOOK_LIBRARY.length).toBeGreaterThanOrEqual(5);
    for (const cat of HOOK_LIBRARY) expect(cat.hooks.length).toBeGreaterThanOrEqual(6);
    expect(HASHTAG_SETS.length).toBeGreaterThanOrEqual(6);
    for (const set of HASHTAG_SETS) expect(set.tags.length).toBeGreaterThanOrEqual(10);
  });

  it("splitHashtags separates a trailing block", () => {
    const { body, hashtags } = splitHashtags("My new desk setup is finally done.\n\n#desksetup #workspace #wfh");
    expect(body).toBe("My new desk setup is finally done.");
    expect(hashtags).toBe("#desksetup #workspace #wfh");
  });

  it("splitHashtags leaves mid-sentence hashtags in the body", () => {
    const { body, hashtags } = splitHashtags("Loving this #sunset over the lake today");
    expect(body).toBe("Loving this #sunset over the lake today");
    expect(hashtags).toBe("");
  });

  it("captionStats counts chars, words, hashtags, mentions", () => {
    const stats = captionStats("Hi @sam check this #photo #bts moment");
    expect(stats.words).toBe(7);
    expect(stats.hashtags).toBe(2);
    expect(stats.mentions).toBe(1);
    expect(stats.chars).toBe("Hi @sam check this #photo #bts moment".length);
  });
});

describe("repurpose engine", () => {
  it("returns exactly five formats with the inputs slotted in", () => {
    const out = repurpose({
      idea: "How I organise my camera bag",
      hook: "Your camera bag is slowing you down.",
      points: ["Everything has a home pocket", "Heavy items sit low", "A reset ritual after every shoot"],
      cta: "Follow for part two.",
    });
    expect(out).toHaveLength(5);
    expect(out.map((o) => o.format)).toEqual([
      "Single post",
      "Thread",
      "Short-video script",
      "Story sequence",
      "Newsletter blurb",
    ]);
    for (const o of out) {
      expect(o.body.length).toBeGreaterThan(0);
      expect(o.body).not.toMatch(/lorem/i);
    }
    expect(out[0].body).toContain("Your camera bag is slowing you down.");
    expect(out[2].body).toContain("Hook (0–3s)");
    expect(out[2].body).toContain("CTA");
    expect(out[3].body).toContain("Frame 5");
  });

  it("thread output respects the 280 limit per post", () => {
    const out = repurpose({
      idea: "A very long idea ".repeat(30).trim(),
      hook: "Start here. ".repeat(10).trim(),
      points: ["Point ".repeat(20).trim(), "Second ".repeat(20).trim()],
      cta: "Follow along.",
    });
    const thread = out.find((o) => o.id === "thread");
    expect(thread).toBeDefined();
    for (const line of thread!.body.split("\n")) expect(line.length).toBeLessThanOrEqual(280);
  });
});

describe("brand deal tracker", () => {
  const deals: Deal[] = [
    { id: "1", brand: "Acme", status: "pitched", deliverables: "1 post", amount: 500 },
    { id: "2", brand: "Beta", status: "negotiating", deliverables: "1 reel", amount: 800 },
    { id: "3", brand: "Core", status: "agreed", deliverables: "2 posts", amount: 1200, dueDate: "2026-01-10" },
    { id: "4", brand: "Delta", status: "in-production", deliverables: "1 video", amount: 2000, dueDate: "2026-02-01" },
    { id: "5", brand: "Echo", status: "delivered", deliverables: "1 post", amount: 600, dueDate: "2026-01-05" },
    { id: "6", brand: "Foxtrot", status: "paid", deliverables: "1 post", amount: 900, dueDate: "2026-01-01" },
    { id: "7", brand: "Golf", status: "dead", deliverables: "", amount: 5000, dueDate: "2026-01-01" },
  ];

  it("pipelineSummary math with an injected today", () => {
    const s = pipelineSummary(deals, "2026-01-15");
    expect(s.counts.pitched).toBe(1);
    expect(s.counts.paid).toBe(1);
    expect(s.counts.dead).toBe(1);
    // pitched 500 + negotiating 800 + agreed 1200 + in-production 2000
    expect(s.pipelineValue).toBe(4500);
    // agreed 1200 + in-production 2000 + delivered 600
    expect(s.outstanding).toBe(3800);
    expect(s.collected).toBe(900);
    // overdue at 2026-01-15: Core (agreed, due 01-10) + Echo (delivered, due 01-05).
    // Paid and dead deals are never overdue even with past due dates.
    expect(s.overdue.map((d) => d.brand)).toEqual(["Core", "Echo"]);
  });

  it("nothing is overdue when today is before every due date", () => {
    const s = pipelineSummary(deals, "2025-12-01");
    expect(s.overdue).toHaveLength(0);
  });

  it("export/import round-trips and rejects garbage", () => {
    const result = importDeals(exportDeals(deals));
    expect(result.error).toBeUndefined();
    expect(result.deals).toEqual(deals);
    expect(importDeals("nope").error).toMatch(/not valid JSON/i);
    expect(importDeals('{"deals":[{"id":"a","brand":"X","status":"maybe","amount":5}]}').error).toMatch(/status/i);
    expect(importDeals('{"deals":[{"id":"a","brand":"X","status":"paid","amount":"lots"}]}').error).toMatch(/amount/i);
  });

  it("dealsToCsv includes amounts and brands", () => {
    const csv = dealsToCsv(deals);
    expect(csv.split("\n")[0]).toContain("brand");
    expect(csv).toContain("Acme");
    expect(csv).toContain("500");
  });
});
