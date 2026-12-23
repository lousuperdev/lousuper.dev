import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PACKAGES, PACKAGE_PRICE_PLACEHOLDER, PROJECT_TYPES } from "@/lib/site";

const hirePage = readFileSync(path.join(process.cwd(), "src/app/hire/page.tsx"), "utf8");

describe("/hire packages", () => {
  it("offers the fixed-scope packages with unique ids", () => {
    expect(PACKAGES.length).toBeGreaterThanOrEqual(3);
    expect(new Set(PACKAGES.map((p) => p.id)).size).toBe(PACKAGES.length);
    for (const name of ["The Custom Tool", "The Automation", "The Website"]) {
      expect(PACKAGES.map((p) => p.name)).toContain(name);
    }
  });

  it("writes the scope and deliverables out in full for every package", () => {
    for (const p of PACKAGES) {
      expect(p.tagline.length).toBeGreaterThan(10);
      expect(p.includes.length).toBeGreaterThanOrEqual(3);
      expect(p.deliverables.length).toBeGreaterThanOrEqual(3);
      expect(p.notIncluded.length).toBeGreaterThanOrEqual(1);
      for (const line of [...p.includes, ...p.deliverables, ...p.notIncluded]) {
        expect(line.trim().length).toBeGreaterThan(10);
      }
    }
  });

  it("posts exactly the starting prices Louis set — no invented numbers", () => {
    const expected: Record<string, string> = {
      "custom-tool": "From $400",
      automation: "From $750",
      website: "From $1,200",
      "self-host-setup": "From $600",
    };
    expect(new Set(PACKAGES.map((p) => p.id))).toEqual(new Set(Object.keys(expected)));
    for (const p of PACKAGES) {
      expect(p.price).toBe(expected[p.id]);
    }
    // The placeholder remains the figure-free fallback for an unpriced package.
    expect(PACKAGE_PRICE_PLACEHOLDER).not.toMatch(/\$|\d/);
    expect(PACKAGE_PRICE_PLACEHOLDER.length).toBeGreaterThan(0);
  });

  it("routes every package card into a real brief type", () => {
    for (const p of PACKAGES) {
      expect(PROJECT_TYPES).toContain(p.briefType);
    }
  });

  it("renders the packages from the shared data, not a page-local copy", () => {
    expect(hirePage).toContain("PACKAGES");
    expect(hirePage).toContain("PACKAGE_PRICE_PLACEHOLDER");
  });
});

describe("/hire payment language", () => {
  it("is crypto-only: no card-processor rails named anywhere on the page", () => {
    for (const rail of ["PayPal", "Wise", "ACH", "Bank transfer", "credit card"]) {
      expect(hirePage).not.toContain(rail);
    }
  });

  it("names the stablecoin money and the deposit-to-start mechanics", () => {
    expect(hirePage).toContain("USDC");
    expect(hirePage).toContain("USDT");
    expect(hirePage).toMatch(/deposit/i);
  });

  it("states Louis's terms: half up front, two weeks of fixes included", () => {
    expect(hirePage).toMatch(/half the quoted price/i);
    expect(hirePage).toMatch(/half up front, half on delivery/i);
    expect(hirePage).toMatch(/two weeks \(14 days\) after handover/i);
    expect(hirePage).toMatch(/fixes are included/i);
  });

  it("names the payment node as in setup instead of faking a live button", () => {
    expect(hirePage).toContain("BTCPay");
    expect(hirePage).toContain("Bitcart");
    expect(hirePage).toMatch(/in setup/i);
    // No payment link of any kind is rendered on the page.
    expect(hirePage).not.toMatch(/href="https?:\/\/[^"]*(pay|btcpay|bitcart)/i);
  });

  it("wires the proof section to the live registry, not a hard-coded count", () => {
    expect(hirePage).toContain("TOOLS.length");
    expect(hirePage).toContain("liveCategories()");
    expect(hirePage).not.toMatch(/>\s*272\s*</);
  });
});
