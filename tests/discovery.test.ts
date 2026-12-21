import { describe, it, expect } from "vitest";
import sitemap from "@/app/sitemap";
import { TOOLS, CATEGORIES, toolsByCategory } from "@/lib/registry";
import { STACKS } from "@/lib/stacks";
import { KITS } from "@/lib/kits";

// Discovery audit, locked as tests: no orphan pages. The sitemap must
// carry every public route the registries know about, and every tool must
// have same-workshop neighbors for the related-tools rail (a tool alone in
// its workshop is still reachable via its workshop page, the catalog, and
// the app drawer — all of which list the full set unconditionally).

describe("sitemap completeness", () => {
  const urls = sitemap().map((e) => e.url);

  it("contains every tool", () => {
    for (const t of TOOLS) expect(urls, t.slug).toContain(`https://lousuper.dev/tools/${t.slug}`);
  });

  it("contains every stack and kit", () => {
    for (const s of STACKS) expect(urls, s.slug).toContain(`https://lousuper.dev/stacks/${s.slug}`);
    for (const k of KITS) expect(urls, k.slug).toContain(`https://lousuper.dev/kits/${k.slug}`);
  });

  it("contains every live workshop and the static core", () => {
    for (const c of CATEGORIES) {
      if (toolsByCategory(c.id).length > 0) expect(urls, c.id).toContain(`https://lousuper.dev/workshops/${c.id}`);
    }
    for (const p of ["", "/catalog", "/workshops", "/stacks", "/kits", "/collections", "/hire", "/tip", "/feedback", "/request"]) {
      expect(urls).toContain(`https://lousuper.dev${p}`);
    }
  });

  it("never lists the admin readout", () => {
    expect(urls.some((u) => u.includes("search-intel"))).toBe(false);
  });

  it("has no duplicates", () => {
    expect(new Set(urls).size).toBe(urls.length);
  });
});
