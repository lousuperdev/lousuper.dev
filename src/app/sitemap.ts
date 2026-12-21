import type { MetadataRoute } from "next";
import { TOOLS, CATEGORIES, toolsByCategory } from "@/lib/registry";
import { STACKS } from "@/lib/stacks";
import { KITS } from "@/lib/kits";
import { CHEAT_SHEETS } from "@/lib/cheatsheets";

// The complete public map of the site — every tool, workshop, stack, and
// kit, generated from the same registries the pages are built from, so it
// can never drift out of date. /search-intel is deliberately absent: it is
// an unlisted, key-gated admin readout, not a public page.

const BASE = "https://lousuper.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
    "/catalog",
    "/workshops",
    "/stacks",
    "/kits",
    "/collections",
    "/request",
    "/feedback",
    "/hire",
    "/tip",
    "/about",
    "/changelog",
    "/contact",
    "/security",
    "/roadmap",
    "/press",
    "/status",
    "/api-docs",
    "/dispatch",
    "/terms",
    "/privacy",
    "/acceptable-use",
    "/licenses",
  ].map((p) => ({ url: `${BASE}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 }));

  const toolRoutes = TOOLS.map((t) => ({
    url: `${BASE}/tools/${t.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const workshopRoutes = CATEGORIES.filter((c) => toolsByCategory(c.id).length > 0).map((c) => ({
    url: `${BASE}/workshops/${c.id}`,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }));

  const stackRoutes = STACKS.map((s) => ({
    url: `${BASE}/stacks/${s.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const kitRoutes = KITS.map((k) => ({
    url: `${BASE}/kits/${k.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const cheatSheetRoutes = [
    { url: `${BASE}/cheat-sheets`, changeFrequency: "weekly" as const, priority: 0.75 },
    ...CHEAT_SHEETS.map((s) => ({
      url: `${BASE}/cheat-sheets/${s.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

  return [...staticRoutes, ...toolRoutes, ...workshopRoutes, ...stackRoutes, ...kitRoutes, ...cheatSheetRoutes];
}
