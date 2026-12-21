import { describe, it, expect } from "vitest";
import {
  BLUEPRINT_LANES,
  INTERACTION_LINE_AFTER,
  VISIBILITY_LINE_AFTER,
  QUADRANT_LABELS,
  SAMPLE_BLUEPRINT,
  SAMPLE_EMPATHY,
  SAMPLE_JOURNEY,
  SAMPLE_PERSONA,
  SAMPLE_STAKEHOLDERS,
  blueprintLayout,
  emotionCurvePath,
  emotionPoints,
  empathyLayout,
  journeyLayout,
  personaLayout,
  stakeholderLayout,
  stakeholderQuadrant,
  wrapText,
  type EmpathyData,
  type PersonaData,
} from "@/lib/tools/servicedesign";

describe("emotionCurvePath", () => {
  it("starts with M and uses cubic curves", () => {
    const d = emotionCurvePath([0, 1, -1, 2], 400, 120, 16);
    expect(d.startsWith("M")).toBe(true);
    expect(d).toContain(" C ");
  });

  it("maps emotion 2 above emotion -2 (y inverted)", () => {
    const [high] = emotionPoints([2], 400, 120, 16);
    const [low] = emotionPoints([-2], 400, 120, 16);
    expect(high.y).toBeLessThan(low.y);
    // endpoints of the box: +2 touches the top pad, -2 the bottom pad.
    expect(high.y).toBeCloseTo(16);
    expect(low.y).toBeCloseTo(120 - 16);
  });

  it("places endpoints at the first and last stage x positions", () => {
    const pts = emotionPoints([-2, 0, 2], 400, 120, 16);
    expect(pts[0].x).toBeCloseTo(16);
    expect(pts[2].x).toBeCloseTo(400 - 16);
    expect(pts[0].y).toBeGreaterThan(pts[1].y);
    expect(pts[1].y).toBeGreaterThan(pts[2].y);
  });

  it("handles empty and single inputs without NaN", () => {
    expect(emotionCurvePath([], 400, 120, 16)).toBe("");
    const single = emotionCurvePath([1], 400, 120, 16);
    expect(single.startsWith("M")).toBe(true);
    expect(single).not.toContain("NaN");
  });

  it("clamps out-of-range emotions", () => {
    const [p] = emotionPoints([99], 400, 120, 16);
    expect(p.y).toBeCloseTo(16);
  });
});

describe("wrapText", () => {
  it("wraps on word boundaries", () => {
    expect(wrapText("hello world foo", 5)).toEqual(["hello", "world", "foo"]);
    expect(wrapText("hello world", 11)).toEqual(["hello world"]);
  });

  it("returns [] for empty text", () => {
    expect(wrapText("", 10)).toEqual([]);
    expect(wrapText("   ", 10)).toEqual([]);
  });

  it("hard-splits words longer than a line", () => {
    const lines = wrapText("abcdefghij", 4);
    expect(lines).toEqual(["abcd", "efgh", "ij"]);
  });

  it("truncates with an ellipsis at maxLines", () => {
    const lines = wrapText("one two three four five six seven eight", 9, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    expect(lines[1].length).toBeLessThanOrEqual(9);
  });

  it("respects explicit newlines", () => {
    expect(wrapText("first line\nsecond", 20)).toEqual(["first line", "second"]);
  });
});

describe("blueprint lanes and lines", () => {
  it("has the five lanes in canonical order", () => {
    expect(BLUEPRINT_LANES.map((l) => l.id)).toEqual([
      "physical-evidence",
      "customer-actions",
      "frontstage-actions",
      "backstage-actions",
      "support-processes",
    ]);
  });

  it("puts the interaction line after customer actions (boundary 1) and visibility after frontstage", () => {
    expect(INTERACTION_LINE_AFTER).toBe(1);
    expect(BLUEPRINT_LANES[INTERACTION_LINE_AFTER].id).toBe("customer-actions");
    expect(VISIBILITY_LINE_AFTER).toBe(2);
    expect(BLUEPRINT_LANES[VISIBILITY_LINE_AFTER].id).toBe("frontstage-actions");
  });

  it("places both lines at the bottom edge of their lane in the layout", () => {
    const layout = blueprintLayout(SAMPLE_BLUEPRINT);
    const customer = layout.lanes[INTERACTION_LINE_AFTER];
    const frontstage = layout.lanes[VISIBILITY_LINE_AFTER];
    expect(layout.lines.interaction.y).toBeCloseTo(customer.rect.y + customer.rect.h);
    expect(layout.lines.visibility.y).toBeCloseTo(frontstage.rect.y + frontstage.rect.h);
    expect(layout.lines.visibility.y).toBeGreaterThan(layout.lines.interaction.y);
  });
});

describe("stakeholderQuadrant", () => {
  it("classifies all four quadrants", () => {
    expect(stakeholderQuadrant({ power: 80, interest: 80 })).toBe("manage-closely");
    expect(stakeholderQuadrant({ power: 80, interest: 20 })).toBe("keep-satisfied");
    expect(stakeholderQuadrant({ power: 20, interest: 80 })).toBe("keep-informed");
    expect(stakeholderQuadrant({ power: 20, interest: 20 })).toBe("monitor");
  });

  it("treats exactly 50 as high on both axes", () => {
    expect(stakeholderQuadrant({ power: 50, interest: 50 })).toBe("manage-closely");
    expect(stakeholderQuadrant({ power: 50, interest: 49 })).toBe("keep-satisfied");
    expect(stakeholderQuadrant({ power: 49, interest: 50 })).toBe("keep-informed");
    expect(stakeholderQuadrant({ power: 49, interest: 49 })).toBe("monitor");
  });

  it("has a label for every quadrant", () => {
    for (const s of SAMPLE_STAKEHOLDERS) {
      expect(QUADRANT_LABELS[stakeholderQuadrant(s)].length).toBeGreaterThan(0);
    }
  });
});

function expectRectsInside(width: number, height: number, rects: { x: number; y: number; w: number; h: number }[]) {
  for (const r of rects) {
    expect(Number.isFinite(r.x + r.y + r.w + r.h)).toBe(true);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(width + 0.01);
    expect(r.y + r.h).toBeLessThanOrEqual(height + 0.01);
    expect(r.w).toBeGreaterThan(0);
    expect(r.h).toBeGreaterThan(0);
  }
}

describe("layouts", () => {
  it("journey layout: positive dimensions, cells inside the viewBox, even with long text", () => {
    const long = SAMPLE_JOURNEY.map((s) => ({ ...s, actions: "word ".repeat(120), painPoints: "pain ".repeat(80) }));
    const layout = journeyLayout(long);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
    expectRectsInside(layout.width, layout.height, [layout.header, ...layout.stageHeaders]);
    for (const row of layout.rows) expectRectsInside(layout.width, layout.height, row.cells);
    expect(layout.emotionPts).toHaveLength(long.length);
    expect(layout.emotionPath).toContain(" C ");
    for (const p of layout.emotionPts) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(layout.width);
      expect(p.y).toBeGreaterThanOrEqual(layout.emotionBand.y);
      expect(p.y).toBeLessThanOrEqual(layout.emotionBand.y + layout.emotionBand.h);
    }
  });

  it("journey layout handles an empty stage list", () => {
    const layout = journeyLayout([]);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
    expect(layout.emotionPath).not.toContain("NaN");
  });

  it("blueprint layout: lanes stack in order and cells stay inside", () => {
    const layout = blueprintLayout(SAMPLE_BLUEPRINT);
    expect(layout.lanes.map((l) => l.id)).toEqual(BLUEPRINT_LANES.map((l) => l.id));
    for (let i = 1; i < layout.lanes.length; i++) {
      expect(layout.lanes[i].rect.y).toBeGreaterThanOrEqual(layout.lanes[i - 1].rect.y + layout.lanes[i - 1].rect.h - 0.01);
    }
    for (const lane of layout.lanes) expectRectsInside(layout.width, layout.height, lane.cells);
  });

  it("persona layout: geometry is finite and bars scale with trait values", () => {
    const layout = personaLayout(SAMPLE_PERSONA);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
    expectRectsInside(layout.width, layout.height, [layout.quoteRect, layout.bioRect, layout.goalsRect, layout.frustrationsRect]);
    for (const bar of layout.traitBars) {
      expect(bar.fillW).toBeGreaterThanOrEqual(0);
      expect(bar.fillW).toBeLessThanOrEqual(bar.rect.w + 0.01);
    }
    expect(layout.traitBars[0].fillW).toBeGreaterThan(layout.traitBars[1].fillW); // 80 > 25
  });

  it("persona layout handles empty strings without NaN", () => {
    const empty: PersonaData = { name: "", age: "", role: "", location: "", quote: "", bio: "", goals: [], frustrations: [], traits: [] };
    const layout = personaLayout(empty);
    expect(Number.isFinite(layout.height)).toBe(true);
    expect(layout.height).toBeGreaterThan(0);
    for (const bar of layout.traitBars) expect(Number.isFinite(bar.fillW)).toBe(true);
  });

  it("empathy layout: four quadrants around a centre, empty strings safe", () => {
    const layout = empathyLayout(SAMPLE_EMPATHY);
    expect(layout.quadrants.map((q) => q.id)).toEqual(["says", "thinks", "does", "feels"]);
    expectRectsInside(layout.width, layout.height, layout.quadrants.map((q) => q.rect));
    expect(layout.center.cx).toBeCloseTo(layout.width / 2);

    const empty: EmpathyData = { name: "", goal: "", says: "", thinks: "", does: "", feels: "" };
    const blank = empathyLayout(empty);
    expect(Number.isFinite(blank.height)).toBe(true);
    expect(blank.quadrants.every((q) => q.lines.length === 0)).toBe(true);
  });

  it("stakeholder layout: points land in the plot and match their quadrant", () => {
    const layout = stakeholderLayout(SAMPLE_STAKEHOLDERS);
    expect(layout.points).toHaveLength(SAMPLE_STAKEHOLDERS.length);
    for (const p of layout.points) {
      expect(p.x).toBeGreaterThanOrEqual(layout.plot.x);
      expect(p.x).toBeLessThanOrEqual(layout.plot.x + layout.plot.w);
      expect(p.y).toBeGreaterThanOrEqual(layout.plot.y);
      expect(p.y).toBeLessThanOrEqual(layout.plot.y + layout.plot.h);
    }
    const owner = layout.points.find((p) => p.id === "sh-owner")!;
    expect(owner.quadrant).toBe("manage-closely");
    expectRectsInside(layout.width, layout.height, layout.quadrants.map((q) => q.rect));
  });

  it("sample data is complete", () => {
    expect(SAMPLE_JOURNEY.length).toBeGreaterThanOrEqual(3);
    expect(SAMPLE_BLUEPRINT.stages.length).toBeGreaterThanOrEqual(3);
    for (const lane of BLUEPRINT_LANES) {
      expect(SAMPLE_BLUEPRINT.rows[lane.id]).toHaveLength(SAMPLE_BLUEPRINT.stages.length);
    }
    expect(SAMPLE_PERSONA.traits).toHaveLength(3);
    expect(SAMPLE_STAKEHOLDERS.length).toBeGreaterThanOrEqual(4);
  });
});
