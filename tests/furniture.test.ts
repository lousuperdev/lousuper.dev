import { describe, it, expect } from "vitest";
import sitemap from "@/app/sitemap";
import { CHANGELOG } from "@/lib/changelog";
import { DOCTRINES, DOGFOOD_LINE, FLAGSHIPS, type BuildStatus } from "@/lib/publicRoadmap";
import { STATUS_URL } from "@/lib/site";

// The site furniture (about/changelog/contact/security/roadmap/press/
// status/api-docs/dispatch) locked as tests: the changelog stays
// newest-first and honest, the public roadmap only carries real
// statuses, and every furniture page is in the sitemap — no orphans.

const FURNITURE_ROUTES = [
  "/about",
  "/changelog",
  "/contact",
  "/security",
  "/roadmap",
  "/press",
  "/status",
  "/api-docs",
  "/dispatch",
];

describe("site furniture", () => {
  it("every furniture page is in the sitemap", () => {
    const urls = sitemap().map((e) => e.url);
    for (const route of FURNITURE_ROUTES) {
      expect(urls, route).toContain(`https://lousuper.dev${route}`);
    }
  });

  it("changelog is dated, titled, and newest-first", () => {
    expect(CHANGELOG.length).toBeGreaterThanOrEqual(10);
    for (const entry of CHANGELOG) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.body.length).toBeGreaterThan(0);
    }
    const dates = CHANGELOG.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("changelog is seeded with the real launch-day milestones", () => {
    const titles = CHANGELOG.map((e) => e.title).join(" · ");
    expect(titles).toContain("opens its doors");
    expect(titles).toContain("mega build");
    // The launch arc happened on one day; no entry may predate it.
    for (const entry of CHANGELOG) expect(entry.date >= "2026-12-20").toBe(true);
  });

  it("public roadmap carries only real statuses", () => {
    const allowed: BuildStatus[] = ["Live", "Building", "Roadmapped", "Staged", "Queued"];
    expect(DOCTRINES.length).toBeGreaterThanOrEqual(5);
    for (const f of FLAGSHIPS) {
      expect(allowed, f.codename).toContain(f.status);
      expect(f.body.length).toBeGreaterThan(0);
    }
    for (const d of DOGFOOD_LINE) {
      expect(allowed, d.name).toContain(d.status);
    }
    // PARTY LINE and the office are live in fact — the page must say so.
    expect(FLAGSHIPS.find((f) => f.codename === "PARTY LINE")?.status).toBe("Live");
    expect(DOGFOOD_LINE.filter((d) => d.status === "Live").length).toBeGreaterThanOrEqual(2);
  });

  it("status URL follows the honest-config pattern", () => {
    if (STATUS_URL) {
      expect(STATUS_URL).toMatch(/^https:\/\//);
      expect(STATUS_URL).toContain("lousuper.dev");
    }
  });
});
