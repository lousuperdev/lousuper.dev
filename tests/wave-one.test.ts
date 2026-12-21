import { describe, it, expect } from "vitest";
import { analyzeError, detectLanguage, parseStackFrames, ERROR_PATTERNS } from "@/lib/tools/errors";
import { relativeLuminance, contrastRatio, contrastVerdict, generatePalette, buildGradientCss, pngToIco, randomBaseColor } from "@/lib/tools/design";
import { hexToRgb } from "@/lib/tools/web";
import { columnStats, rowsToCsv, compareCells } from "@/lib/tools/csv";
import { initialGitState, gitCommit, gitBranch, gitCheckout, gitMerge, parseGitCommand } from "@/lib/tools/gitsim";
import { initialShellState, runCommand, getNode, cwdPath } from "@/lib/tools/shell";
import { scoreTyping } from "@/lib/tools/typing";

describe("error decoder", () => {
  it("explains the classic undefined property read", () => {
    const a = analyzeError("TypeError: Cannot read properties of undefined (reading 'name')\n    at UserCard (app/UserCard.tsx:14:22)");
    expect(a.matchedPatternId).toBe("js-undefined-property");
    expect(a.language).toBe("javascript");
    expect(a.errorName).toBe("TypeError");
    expect(a.causes.length).toBeGreaterThan(1);
    expect(a.fixes.length).toBeGreaterThan(1);
    expect(a.frames).toHaveLength(1);
    expect(a.frames[0].file).toContain("UserCard.tsx");
    expect(a.frames[0].line).toBe(14);
  });
  it("explains python tracebacks", () => {
    const tb = [
      "Traceback (most recent call last):",
      '  File "app.py", line 12, in <module>',
      "    print(user['email'])",
      "KeyError: 'email'",
    ].join("\n");
    const a = analyzeError(tb);
    expect(a.language).toBe("python");
    expect(a.matchedPatternId).toBe("py-key-error");
    expect(a.frames[0]).toMatchObject({ file: "app.py", line: 12 });
  });
  it("explains module and indentation failures", () => {
    expect(analyzeError("ModuleNotFoundError: No module named 'requests'").matchedPatternId).toBe("py-module-not-found");
    expect(analyzeError("IndentationError: unexpected indent").matchedPatternId).toBe("py-indentation");
    expect(analyzeError("ReferenceError: foo is not defined").matchedPatternId).toBe("js-not-defined");
    expect(analyzeError("Error: Cannot find module 'left-pad'").matchedPatternId).toBe("js-cannot-find-module");
    expect(analyzeError("error TS2304: Cannot find name 'windo'.").matchedPatternId).toBe("ts-cannot-find-name");
  });
  it("falls back honestly for unknown errors", () => {
    const a = analyzeError("FluxCapacitorError: the gigawatts are misaligned");
    expect(a.matchedPatternId).toBeUndefined();
    expect(a.title).toContain("FluxCapacitorError");
    expect(a.summary).toContain("not in the pattern library");
  });
  it("detects languages and parses frames", () => {
    expect(detectLanguage("Traceback (most recent call last):")).toBe("python");
    expect(detectLanguage("TypeError: x is not a function\n    at f (a.js:1:1)")).toBe("javascript");
    expect(detectLanguage("something odd happened")).toBe("generic");
    expect(parseStackFrames("    at go (src/x.ts:3:7)")).toEqual([
      expect.objectContaining({ func: "go", file: "src/x.ts", line: 3, column: 7 }),
    ]);
    expect(ERROR_PATTERNS.length).toBeGreaterThanOrEqual(25);
    const ids = ERROR_PATTERNS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("design lab math", () => {
  it("computes WCAG luminance and ratios at the known anchors", () => {
    const black = hexToRgb("#000000")!;
    const white = hexToRgb("#ffffff")!;
    expect(relativeLuminance(black)).toBeCloseTo(0, 5);
    expect(relativeLuminance(white)).toBeCloseTo(1, 5);
    expect(contrastRatio(black, white)).toBeCloseTo(21, 1);
    expect(contrastRatio(white, white)).toBeCloseTo(1, 5);
    expect(contrastRatio(white, black)).toBeCloseTo(contrastRatio(black, white), 10);
  });
  it("verdicts match WCAG thresholds", () => {
    const strong = contrastVerdict("#ffffff", "#000000")!;
    expect(strong.aaaNormal).toBe(true);
    const weak = contrastVerdict("#777777", "#888888")!;
    expect(weak.aaNormal).toBe(false);
    expect(weak.aaLarge).toBe(false);
    const siteBody = contrastVerdict("#f4f4f5", "#0d0a26")!;
    expect(siteBody.aaNormal).toBe(true);
    expect(contrastVerdict("nope", "#000000")).toBeNull();
  });
  it("generates 5-swatch palettes for every harmony", () => {
    for (const h of ["analogous", "complementary", "triadic", "split", "mono", "tetradic"] as const) {
      const p = generatePalette("#22d3ee", h);
      expect(p).toHaveLength(5);
      p.forEach((hex) => expect(hex).toMatch(/^#[0-9a-f]{6}$/));
    }
    expect(generatePalette("not-a-color", "mono")).toEqual([]);
    expect(randomBaseColor(42)).toBe(randomBaseColor(42));
    expect(randomBaseColor(42)).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("builds gradient CSS with sorted stops", () => {
    const css = buildGradientCss(
      [
        { color: "#000000", position: 100 },
        { color: "#ffffff", position: 0 },
      ],
      90,
      "linear"
    );
    expect(css).toBe("linear-gradient(90deg, #ffffff 0%, #000000 100%)");
    expect(buildGradientCss([{ color: "#123456", position: 0 }], 0, "radial")).toContain("radial-gradient(circle");
  });
  it("wraps PNG bytes in a valid ICO container", () => {
    // 1x1 transparent PNG
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64"
    );
    const ico = pngToIco(new Uint8Array(png), 256)!;
    expect(ico).not.toBeNull();
    expect(ico[2]).toBe(1); // type: icon
    expect(ico[4]).toBe(1); // one image
    expect(ico[6]).toBe(0); // 256 encoded as 0
    expect(ico.length).toBe(22 + png.length);
    expect(pngToIco(new Uint8Array([1, 2, 3]), 32)).toBeNull();
    expect(pngToIco(new Uint8Array(png), 0)).toBeNull();
  });
});

describe("csv explorer", () => {
  const headers = ["name", "score", "city"];
  const rows = [
    ["Ada", "10", "London"],
    ["Grace", "30", "NYC"],
    ["Alan", "", "London"],
  ];
  it("computes column statistics", () => {
    const stats = columnStats(headers, rows);
    expect(stats[0]).toMatchObject({ kind: "text", unique: 3, empty: 0 });
    expect(stats[1].kind).toBe("number");
    expect(stats[1].empty).toBe(1);
    expect(stats[1].min).toBe(10);
    expect(stats[1].max).toBe(30);
    expect(stats[1].mean).toBe(20);
    expect(stats[2].unique).toBe(2);
  });
  it("serializes rows back to CSV with escaping", () => {
    expect(rowsToCsv(["a", "b"], [["x,y", 'say "hi"']])).toBe('a,b\n"x,y","say ""hi"""');
    expect(rowsToCsv(headers, rows.slice(0, 1))).toBe("name,score,city\nAda,10,London");
  });
  it("sorts numbers numerically and text alphabetically", () => {
    expect(compareCells("9", "10")).toBeLessThan(0);
    expect(compareCells("banana", "apple")).toBeGreaterThan(0);
    expect(compareCells("$1,200", "$900")).toBeGreaterThan(0);
  });
});

describe("git simulator", () => {
  it("commits advance the current branch only", () => {
    let s = initialGitState();
    s = gitCommit(s, "second");
    expect(s.commits).toHaveLength(2);
    expect(s.branches.main).toBe(2);
    expect(s.commits[1].parents).toEqual([1]);
  });
  it("branches, checkout, and fast-forward merge", () => {
    let s = initialGitState();
    const b = gitBranch(s, "feature");
    expect(b.error).toBeUndefined();
    s = b.state;
    s = gitCheckout(s, "feature").state;
    s = gitCommit(s, "feature work");
    expect(s.branches.feature).toBe(2);
    expect(s.branches.main).toBe(1);
    s = gitCheckout(s, "main").state;
    const m = gitMerge(s, "feature");
    expect(m.error).toBeUndefined();
    expect(m.note).toContain("Fast-forward");
    expect(m.state.branches.main).toBe(2);
    expect(m.state.commits).toHaveLength(2); // no merge commit for a fast-forward
  });
  it("diverged branches produce a two-parent merge commit", () => {
    let s = initialGitState();
    s = gitBranch(s, "feature").state;
    s = gitCheckout(s, "feature").state;
    s = gitCommit(s, "feature work");
    s = gitCheckout(s, "main").state;
    s = gitCommit(s, "main work");
    const m = gitMerge(s, "feature");
    expect(m.error).toBeUndefined();
    const mergeCommit = m.state.commits[m.state.commits.length - 1];
    expect(mergeCommit.parents).toHaveLength(2);
    expect(m.state.branches.main).toBe(mergeCommit.id);
  });
  it("rejects nonsense politely", () => {
    const s = initialGitState();
    expect(gitBranch(s, "main").error).toContain("already exists");
    expect(gitCheckout(s, "nope").error).toContain("does not exist");
    expect(gitMerge(s, "main").error).toContain("itself");
  });
  it("parses typed commands", () => {
    expect(parseGitCommand('git commit -m "hello world"')).toEqual({ kind: "commit", message: "hello world" });
    expect(parseGitCommand("git branch dev")).toEqual({ kind: "branch", name: "dev" });
    expect(parseGitCommand("checkout dev")).toEqual({ kind: "checkout", name: "dev" });
    expect(parseGitCommand("git merge dev")).toEqual({ kind: "merge", name: "dev" });
    expect(parseGitCommand("git status")).toBeNull();
  });
});

describe("shell school", () => {
  it("navigates and reads files", () => {
    let s = initialShellState();
    expect(cwdPath(s)).toBe("/home/cadet");
    let r = runCommand(s, "cat welcome.txt");
    expect(r.output.join("\n")).toContain("SHELL SCHOOL");
    r = runCommand(s, "cd projects");
    s = r.state;
    expect(cwdPath(s)).toBe("/home/cadet/projects");
    r = runCommand(s, "ls");
    expect(r.output[0]).toContain("arcade/");
    r = runCommand(s, "cd ../../../etc");
    expect(cwdPath(r.state)).toBe("/etc");
    r = runCommand(r.state, "cat hostname");
    expect(r.output[0]).toBe("arcade-01");
  });
  it("hides dotfiles until -a", () => {
    const s = initialShellState();
    expect(runCommand(s, "ls").output[0]).not.toContain(".secret");
    expect(runCommand(s, "ls -a").output[0]).toContain(".secret");
  });
  it("creates, writes, and deletes in the sandbox", () => {
    let s = initialShellState();
    s = runCommand(s, "mkdir hq").state;
    expect(getNode(s.root, ["home", "cadet", "hq"])?.dir).toBe(true);
    s = runCommand(s, "echo I was here > note.txt").state;
    const note = getNode(s.root, ["home", "cadet", "note.txt"]);
    expect(note?.content).toContain("I was here");
    s = runCommand(s, "rm todo.txt").state;
    expect(getNode(s.root, ["home", "cadet", "todo.txt"])).toBeNull();
    const guarded = runCommand(s, "rm projects");
    expect(guarded.output[0]).toContain("Is a directory");
  });
  it("errors like a real shell", () => {
    const s = initialShellState();
    expect(runCommand(s, "cat nope.txt").output[0]).toContain("No such file");
    expect(runCommand(s, "frobnicate").output[0]).toContain("command not found");
  });
});

describe("typing race", () => {
  it("scores wpm and accuracy", () => {
    const target = "hello world";
    const perfect = scoreTyping(target, target, 6000); // 11 chars in 6s
    expect(perfect.accuracy).toBe(100);
    expect(perfect.wpm).toBe(22); // 11/5 words in 0.1 min
    const sloppy = scoreTyping(target, "hello wurld", 6000);
    expect(sloppy.correctChars).toBe(10);
    expect(sloppy.accuracy).toBe(91);
    const empty = scoreTyping(target, "", 1000);
    expect(empty.wpm).toBe(0);
    expect(empty.accuracy).toBe(100);
  });
});
