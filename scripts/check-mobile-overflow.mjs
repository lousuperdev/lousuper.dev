#!/usr/bin/env node
/**
 * check-mobile-overflow.mjs — regression check for the iPhone "page is wider
 * than the screen" bug.
 *
 * What actually caused that bug: iOS Safari auto-zooms the page when a
 * focused form control renders text below 16px (the hero search field
 * computed to 14px because `text-sm` beats `text-base` in the generated
 * stylesheet). The zoom is visual-only, so content runs off both edges even
 * though no element overflows. This script therefore checks TWO things at
 * phone widths (360/390/430) with a touch (coarse-pointer) viewport:
 *
 *   1. No horizontal overflow: document.documentElement.scrollWidth <= width.
 *   2. No focus-zoom traps: every visible input/textarea/select computes to
 *      a font-size of at least 16px (the globals.css coarse-pointer guard).
 *
 * Usage:
 *   npm run build && npm run start -- -p 3100        # in one terminal
 *   node scripts/check-mobile-overflow.mjs           # in another
 *
 * Requires playwright-core and a Chromium build (not project dependencies —
 * this is a manual QA tool):
 *   npm i --no-save playwright-core
 *   npx playwright-core install chromium-headless-shell
 * Or point CHROMIUM_PATH at any chrome/chromium executable.
 * BASE overrides the server origin (default http://localhost:3100).
 */
import { chromium } from "playwright-core";

const BASE = process.env.BASE || "http://localhost:3100";
const WIDTHS = [360, 390, 430];
const ROUTES = [
  "/",
  "/tools/json-formatter",
  "/tools/compression-lab",
  "/tools/open-kitchen",
  "/tools/internet-radio",
  "/tools/music-vaults",
  "/tools/your-shelf",
  "/stacks",
  "/stacks/navidrome",
  "/collections",
  "/kits",
  "/request",
  "/licenses",
  "/terms",
  "/feedback",
];

const launchOpts = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
const browser = await chromium.launch(launchOpts);
let failures = 0;

for (const route of ROUTES) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({
      viewport: { width, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    const resp = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 }).catch(() => null);
    await page.waitForTimeout(500);
    const d = await page.evaluate(() => {
      const small = [];
      for (const el of document.querySelectorAll("input, textarea, select")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 16) small.push(`${el.tagName.toLowerCase()} ${fs}px class="${(el.getAttribute("class") || "").slice(0, 60)}"`);
      }
      return { scrollWidth: document.documentElement.scrollWidth, small };
    });
    const problems = [];
    if (!resp || resp.status() !== 200) problems.push(`HTTP ${resp ? resp.status() : "no response"}`);
    if (d.scrollWidth > width) problems.push(`scrollWidth ${d.scrollWidth} > ${width}`);
    if (d.small.length) problems.push(`sub-16px controls: ${d.small.join(" | ")}`);
    if (problems.length) {
      failures++;
      console.log(`FAIL ${route} @ ${width}px — ${problems.join("; ")}`);
    } else {
      console.log(`OK   ${route} @ ${width}px — scrollWidth ${d.scrollWidth}, all controls >= 16px`);
    }
    await ctx.close();
  }
}
await browser.close();
if (failures) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log("\nAll mobile overflow / focus-zoom checks passed.");
