import { describe, it, expect } from "vitest";
import {
  CATEGORIES,
  TOOLS,
  getCategoryBySlug,
  liveCategories,
  newestTools,
  searchTools,
  toolsByCategory,
} from "@/lib/registry";

describe("workshop routing (registry-driven)", () => {
  it("every category resolves from its slug, and only its slug", () => {
    for (const c of CATEGORIES) {
      expect(getCategoryBySlug(c.id)?.id).toBe(c.id);
    }
    expect(getCategoryBySlug("not-a-workshop")).toBeUndefined();
    expect(getCategoryBySlug("")).toBeUndefined();
    // Slugs are the route params: unique by construction.
    expect(new Set(CATEGORIES.map((c) => c.id)).size).toBe(CATEGORIES.length);
  });

  it("every live category has at least one tool", () => {
    const live = liveCategories();
    expect(live.length).toBeGreaterThan(0);
    for (const c of live) {
      expect(toolsByCategory(c.id).length, `empty workshop ${c.id}`).toBeGreaterThan(0);
    }
    // Live + upcoming partitions the category list.
    const upcoming = CATEGORIES.filter((c) => toolsByCategory(c.id).length === 0);
    expect(live.length + upcoming.length).toBe(CATEGORIES.length);
  });

  it("every tool appears on exactly its own workshop page", () => {
    // toolsByCategory is a partition of the catalog: disjoint, complete.
    const seen = new Map<string, number>();
    for (const c of CATEGORIES) {
      for (const t of toolsByCategory(c.id)) {
        expect(t.category, `${t.slug} filed under ${c.id} but says ${t.category}`).toBe(c.id);
        seen.set(t.slug, (seen.get(t.slug) ?? 0) + 1);
      }
    }
    expect(seen.size).toBe(TOOLS.length);
    for (const t of TOOLS) {
      expect(seen.get(t.slug), `${t.slug} must appear exactly once across workshops`).toBe(1);
    }
  });
});

describe("catalog data", () => {
  it("an empty search returns the whole catalog", () => {
    expect(searchTools("")).toHaveLength(TOOLS.length);
    expect(searchTools("   ")).toHaveLength(TOOLS.length);
    expect(new Set(searchTools("").map((t) => t.slug)).size).toBe(TOOLS.length);
  });

  it("search spans the full registry, across workshops", () => {
    // "json" lives in Developers (formatter) and Data (converter) alike —
    // proof the homepage/catalog search is registry-wide, not per-section.
    const hits = searchTools("json");
    const cats = new Set(hits.map((t) => t.category));
    expect(hits.length).toBeGreaterThan(1);
    expect(cats.size).toBeGreaterThan(1);
    // A codename search finds its tool wherever it is shelved.
    expect(searchTools("squeeze play").map((t) => t.slug)).toContain("compression-lab");
    expect(searchTools("definitely-not-a-tool-zzz")).toHaveLength(0);
  });
});

describe("new & featured data", () => {
  it("newestTools returns real, unique tools, newest first", () => {
    const fresh = newestTools(6);
    expect(fresh).toHaveLength(6);
    expect(new Set(fresh.map((t) => t.slug)).size).toBe(6);
    for (const t of fresh) expect(TOOLS).toContain(t);
    // The two most recent launches lead the row.
    expect(fresh[0].slug).toBe("media-kit-generator");
    expect(fresh[1].slug).toBe("influencer-rate-calculator");
    expect(newestTools(0)).toHaveLength(0);
  });
});
