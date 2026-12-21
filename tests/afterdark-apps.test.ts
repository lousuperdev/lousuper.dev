import { describe, it, expect } from "vitest";
import {
  NEGOTIATION_ITEMS,
  encodeNegotiation,
  decodeNegotiation,
  negotiationFromHash,
  compareNegotiation,
  TIP_MENU_TEMPLATES,
  TIP_MENU_THEMES,
  addTipItem,
  removeTipItem,
  updateTipItem,
  moveTipItem,
  tipMenuToText,
  tipMenuTheme,
  type TipMenu,
  EMPTY_RECORDS_INPUT,
  buildShootChecklist,
  buildRecordsDocument,
  INSPECTION_READINESS,
  DICE_DECKS,
  rollAfterHours,
  DEFAULT_GATE_OPTIONS,
  buildGateHtml,
  buildGateReact,
  buildGateScript,
  type GateOptions,
} from "@/lib/tools/afterdark-apps";

describe("the negotiation (THE OVERLAP)", () => {
  it("the checklist is a real list with stable, unique ids", () => {
    expect(NEGOTIATION_ITEMS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(NEGOTIATION_ITEMS.map((i) => i.id)).size).toBe(NEGOTIATION_ITEMS.length);
    for (const item of NEGOTIATION_ITEMS) expect(item.label.length).toBeGreaterThan(3);
  });

  it("share payloads round-trip through the fragment encoding", () => {
    const answers = { "holding-hands": "y" as const, blindfold: "m" as const, "no-media": "n" as const };
    const encoded = encodeNegotiation("Alex", answers);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodeNegotiation(encoded)).toEqual({ name: "Alex", answers });
    // a full pasted link decodes too
    const link = `https://lousuper.dev/tools/boundaries-checklist#n=${encoded}`;
    expect(decodeNegotiation(link)).toEqual({ name: "Alex", answers });
    expect(negotiationFromHash(`#n=${encoded}`)).toBe(encoded);
    expect(negotiationFromHash("#other")).toBeNull();
    expect(() => decodeNegotiation("!!!not-a-link!!!")).toThrow();
    expect(() => decodeNegotiation("")).toThrow();
  });

  it("encoding drops unknown items and invalid values", () => {
    const encoded = encodeNegotiation("Sam", { "not-a-real-item": "y", cuddling: "y", kissing: "x" } as never);
    const decoded = decodeNegotiation(encoded);
    expect(decoded.answers).toEqual({ cuddling: "y" });
  });

  it("compare shows only the overlap — a one-sided yes never appears", () => {
    const mine = { cuddling: "y" as const, blindfold: "y" as const, "oil-massage": "y" as const, safeword: "y" as const };
    const theirs = { cuddling: "y" as const, blindfold: "n" as const, "oil-massage": "m" as const };
    const r = compareNegotiation(mine, theirs);
    // both-yes: only cuddling
    expect(r.bothYes.map((i) => i.id)).toEqual(["cuddling"]);
    // yes/maybe mix lands in the discuss pile
    expect(r.bothMaybe.map((i) => i.id)).toEqual(["oil-massage"]);
    // blindfold (my yes, their no) is nowhere in either list…
    const listed = [...r.bothYes, ...r.bothMaybe].map((i) => i.id);
    expect(listed).not.toContain("blindfold");
    // …it is only counted, and unanswered-by-both items are outside the universe
    expect(r.hiddenCount).toBe(1);
    expect(r.sharedCount).toBe(3); // safeword excluded: partner never answered it
  });

  it("maybe/maybe is a discuss item; no/no is hidden, never listed", () => {
    const r = compareNegotiation(
      { "bold-talk": "m", "ice-play": "n", "roleplay": "n" },
      { "bold-talk": "m", "ice-play": "n", "roleplay": "y" },
    );
    expect(r.bothMaybe.map((i) => i.id)).toEqual(["bold-talk"]);
    expect(r.bothYes).toEqual([]);
    expect(r.hiddenCount).toBe(2);
  });
});

describe("tip menu builder (TOKEN GESTURE)", () => {
  const base = [
    { id: "a", label: "Song request", price: "25" },
    { id: "b", label: "Shout-out", price: "10" },
  ];
  it("add / update / remove / move behave", () => {
    const added = addTipItem(base, "  Dance break ", "75", "c");
    expect(added).toHaveLength(3);
    expect(added[2]).toEqual({ id: "c", label: "Dance break", price: "75" });
    expect(addTipItem(base, "   ", "5", "x")).toBe(base); // blank label is a no-op
    expect(updateTipItem(added, "a", { price: "30" })[0].price).toBe("30");
    expect(removeTipItem(added, "b").map((i) => i.id)).toEqual(["a", "c"]);
    expect(moveTipItem(base, "b", -1).map((i) => i.id)).toEqual(["b", "a"]);
    expect(moveTipItem(base, "a", -1)).toBe(base); // already at the edge
    expect(moveTipItem(base, "ghost", 1)).toBe(base);
  });
  it("text export carries the performer, items, and prices", () => {
    const menu: TipMenu = { performer: "Velvet V", tagline: "hi loves", themeId: "velvet", items: base };
    const text = tipMenuToText(menu);
    expect(text).toContain("Velvet V");
    expect(text).toContain("Song request — 25 tokens");
    expect(text).toContain("TOKEN GESTURE");
  });
  it("templates and themes are complete", () => {
    expect(TIP_MENU_TEMPLATES.length).toBeGreaterThanOrEqual(3);
    for (const t of TIP_MENU_TEMPLATES) {
      expect(t.items.length).toBeGreaterThanOrEqual(5);
      for (const item of t.items) { expect(item.label).toBeTruthy(); expect(item.price).toMatch(/^\d+$/); }
    }
    expect(TIP_MENU_THEMES).toHaveLength(4);
    expect(tipMenuTheme("does-not-exist")).toBe(TIP_MENU_THEMES[0]);
  });
});

describe("2257 records assistant (FILING CABINET)", () => {
  const input = {
    ...EMPTY_RECORDS_INPUT,
    producerName: "Pat Producer",
    performerStageName: "Velvet V",
    performerLegalName: "Val Example",
    shootTitle: "Velvet Hour 01",
    shootDate: "2026-12-20",
    custodianName: "Pat Producer",
    custodianAddress: "123 File Cabinet Lane",
  };
  it("the document includes the entered fields and the disclaimer", () => {
    const doc = buildRecordsDocument(input);
    expect(doc).toContain("Pat Producer");
    expect(doc).toContain("Velvet V");
    expect(doc).toContain("Val Example");
    expect(doc).toContain("Velvet Hour 01");
    expect(doc).toContain("123 File Cabinet Lane");
    expect(doc).toContain("not legal advice");
    expect(doc).toContain("18 years of age or");
  });
  it("blank fields fall back to bracketed placeholders, never to 'undefined'", () => {
    const doc = buildRecordsDocument(EMPTY_RECORDS_INPUT);
    expect(doc).toContain("[Shoot title]");
    expect(doc).not.toContain("undefined");
  });
  it("the shoot checklist is personalized and the readiness list is real", () => {
    const list = buildShootChecklist(input);
    expect(list.length).toBeGreaterThanOrEqual(7);
    expect(list.join(" ")).toContain("Velvet V");
    expect(list.join(" ")).toContain("Velvet Hour 01");
    expect(INSPECTION_READINESS.length).toBeGreaterThanOrEqual(6);
  });
});

describe("after hours dice (LOADED DICE)", () => {
  it("ships three decks of eight actions and eight settings", () => {
    for (const level of ["warm", "hot", "scorching"] as const) {
      expect(DICE_DECKS[level].actions).toHaveLength(8);
      expect(DICE_DECKS[level].settings).toHaveLength(8);
      for (const line of [...DICE_DECKS[level].actions, ...DICE_DECKS[level].settings]) expect(line.length).toBeGreaterThan(5);
    }
  });
  it("rolls land inside the deck at both rng extremes", () => {
    const first = rollAfterHours("warm", () => 0);
    expect(first.action).toBe(DICE_DECKS.warm.actions[0]);
    expect(first.setting).toBe(DICE_DECKS.warm.settings[0]);
    const last = rollAfterHours("scorching", () => 0.999999);
    expect(last.action).toBe(DICE_DECKS.scorching.actions[7]);
    expect(last.setting).toBe(DICE_DECKS.scorching.settings[7]);
    const mid = rollAfterHours("hot", () => 0.5);
    expect(DICE_DECKS.hot.actions).toContain(mid.action);
    expect(DICE_DECKS.hot.settings).toContain(mid.setting);
  });
});

describe("18+ gate kit (VELVET ROPE)", () => {
  const opts: GateOptions = { siteName: "Velvet Vault", mode: "checkbox", rememberDays: 14, redirectUrl: "https://example.org/goodbye" };
  it("every output carries the configured options and the honesty note", () => {
    for (const build of [buildGateHtml, buildGateReact, buildGateScript]) {
      const code = build(opts);
      expect(code).toContain("Velvet Vault");
      expect(code).toContain("https://example.org/goodbye");
      expect(code).toContain(String(14 * 86400000)); // remember-me window, in ms
      expect(code).toMatch(/NOT legal age verification/);
      expect(code).toContain("age-gate-ok");
    }
  });
  it("the mode switch changes the control in all three outputs", () => {
    const dob: GateOptions = { ...opts, mode: "dob" };
    const dateInput = /type\s*=\s*"date"|type="date"/;
    for (const build of [buildGateHtml, buildGateReact, buildGateScript]) {
      expect(build(opts)).toContain("I confirm that I am 18 years of age or older.");
      expect(build(opts)).not.toMatch(dateInput);
      expect(build(dob)).toMatch(dateInput);
      expect(build(dob)).toContain("Date of birth");
    }
  });
  it("the vanilla output is genuinely CSS-free (styles are set from JS)", () => {
    const code = buildGateScript(DEFAULT_GATE_OPTIONS);
    expect(code).not.toContain("<style");
    expect(code).not.toContain("cssText = \"\"");
    expect(code).toContain("style.cssText");
    expect(code).toContain("createElement");
  });
  it("defaults are sane", () => {
    expect(DEFAULT_GATE_OPTIONS.rememberDays).toBeGreaterThan(0);
    expect(buildGateHtml(DEFAULT_GATE_OPTIONS)).toContain(DEFAULT_GATE_OPTIONS.siteName);
  });
});
