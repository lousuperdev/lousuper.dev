// Debugging Trio library: pure logic for the Code Examiner (FINE-TOOTH
// COMB), Fix My Code (DUCT TAPE), and Break My Code (WRECKING BALL).
//
// Everything here is deterministic and side-effect free: line statistics,
// acorn AST metrics, code-smell detection, conservative whitespace fixes,
// the Break My Code assault set, and result tagging. Error explanations are
// NOT reimplemented here — they come from the PANIC BUTTON pattern library
// in ./errors, re-exported below so the trio shares one source of truth.

import { diffLines, type DiffLine } from "./text";

export { analyzeError, ERROR_PATTERNS } from "./errors";
export type { ErrorAnalysis, ErrorPattern } from "./errors";
export { diffLines };
export type { DiffLine };

/** Line diff used by Fix My Code's diff view (re-export of the Text Diff helper). */
export function lineDiff(a: string, b: string): DiffLine[] {
  return diffLines(a, b);
}

export type DebugLanguage = "javascript" | "typescript" | "python";

// ---------------------------------------------------------------------------
// Line statistics
// ---------------------------------------------------------------------------

export interface LineStats {
  totalLines: number;
  blankLines: number;
  commentLines: number;
  codeLines: number;
}

/**
 * Count total / blank / comment / code lines. Comment detection is a light
 * line-oriented pass (// and /* *\/ for JS/TS, # for Python) — a line that
 * mixes code and a trailing comment counts as code.
 */
export function computeLineStats(code: string, language: DebugLanguage = "javascript"): LineStats {
  const lines = code.length === 0 ? [] : code.split("\n");
  let blankLines = 0;
  let commentLines = 0;
  let inBlock = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") {
      blankLines++;
      continue;
    }
    if (language === "python") {
      if (line.startsWith("#")) commentLines++;
      continue;
    }
    if (inBlock) {
      commentLines++;
      if (line.includes("*/")) inBlock = false;
      continue;
    }
    if (line.startsWith("//")) {
      commentLines++;
      continue;
    }
    if (line.startsWith("/*")) {
      commentLines++;
      if (!line.includes("*/")) inBlock = true;
      continue;
    }
    if (line.startsWith("*")) {
      // Block-comment continuation line (e.g. inside a JSDoc block).
      commentLines++;
      if (line.includes("*/")) inBlock = false;
    }
  }
  return {
    totalLines: lines.length,
    blankLines,
    commentLines,
    codeLines: lines.length - blankLines - commentLines,
  };
}

// ---------------------------------------------------------------------------
// JavaScript AST metrics (acorn-shaped nodes, walked structurally)
// ---------------------------------------------------------------------------

export interface JsAstMetrics {
  functionCount: number;
  maxNestingDepth: number;
  longestFunctionLines: number;
}

interface AstNodeLike {
  type?: string;
  loc?: { start: { line: number }; end: { line: number } } | null;
  [key: string]: unknown;
}

const FUNCTION_TYPES = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const CONTROL_TYPES = new Set([
  "IfStatement",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "SwitchStatement",
  "TryStatement",
  "CatchClause",
  "ConditionalExpression",
]);

function isNode(value: unknown): value is AstNodeLike {
  return typeof value === "object" && value !== null && typeof (value as AstNodeLike).type === "string";
}

/**
 * Walk an acorn AST and measure it: how many functions it defines, the
 * deepest control-flow nesting inside any one function (nesting resets at
 * each function boundary — a deeply nested helper is its own problem), and
 * the line span of the longest function (from its loc, so it is an
 * approximation for generated/minified shapes).
 */
export function analyzeJsAst(ast: unknown): JsAstMetrics {
  let functionCount = 0;
  let maxNestingDepth = 0;
  let longestFunctionLines = 0;

  function walk(node: unknown, depth: number): void {
    if (Array.isArray(node)) {
      for (const child of node) walk(child, depth);
      return;
    }
    if (!isNode(node)) return;

    let childDepth = depth;
    if (FUNCTION_TYPES.has(node.type as string)) {
      functionCount++;
      if (node.loc) {
        const span = node.loc.end.line - node.loc.start.line + 1;
        if (span > longestFunctionLines) longestFunctionLines = span;
      }
      childDepth = 0; // nesting is measured per function
    } else if (CONTROL_TYPES.has(node.type as string)) {
      childDepth = depth + 1;
      if (childDepth > maxNestingDepth) maxNestingDepth = childDepth;
    }

    for (const key of Object.keys(node)) {
      if (key === "loc" || key === "start" || key === "end" || key === "range") continue;
      walk(node[key], childDepth);
    }
  }

  walk(ast, 0);
  return { functionCount, maxNestingDepth, longestFunctionLines };
}

// ---------------------------------------------------------------------------
// Code smells
// ---------------------------------------------------------------------------

export type SmellSeverity = "high" | "medium" | "low";

export interface Smell {
  id: string;
  label: string;
  /** Plain-English "why it matters" — rendered verbatim in the report card. */
  why: string;
  severity: SmellSeverity;
  count: number;
  /** 1-based line numbers, capped at 12 entries. */
  lines: number[];
}

function lineOfIndex(code: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < code.length; i++) {
    if (code.charCodeAt(i) === 10) line++;
  }
  return line;
}

function collectLines(code: string, pattern: RegExp, perLine: boolean): number[] {
  const lines: number[] = [];
  if (perLine) {
    const rows = code.split("\n");
    for (let i = 0; i < rows.length; i++) {
      pattern.lastIndex = 0;
      if (pattern.test(rows[i])) lines.push(i + 1);
    }
  } else {
    let m: RegExpExecArray | null;
    pattern.lastIndex = 0;
    while ((m = pattern.exec(code)) !== null) {
      lines.push(lineOfIndex(code, m.index));
      if (m.index === pattern.lastIndex) pattern.lastIndex++;
    }
  }
  return lines;
}

function makeSmell(
  id: string,
  label: string,
  why: string,
  severity: SmellSeverity,
  lines: number[],
): Smell | null {
  if (lines.length === 0) return null;
  return { id, label, why, severity, count: lines.length, lines: lines.slice(0, 12) };
}

/**
 * Pattern-based smell census. Deliberately simple regex/line checks (they
 * can be fooled by strings and comments that merely look like code) — the
 * UI says so. The JS empty-catch check is the one exception the examiner
 * can also confirm from the AST; this census stays textual so it works
 * identically on code that does not parse.
 */
export function detectSmells(code: string, language: DebugLanguage): Smell[] {
  const smells: Smell[] = [];
  const push = (s: Smell | null) => {
    if (s) smells.push(s);
  };
  const isJs = language === "javascript" || language === "typescript";

  // Shared: markers, long lines, eval.
  push(
    makeSmell(
      "todo-markers",
      "TODO / FIXME / HACK markers",
      "Markers are IOUs written to your future self. A FIXME that survives a release is a bug that has been documented instead of fixed — census them before they fossilize.",
      "low",
      collectLines(code, /\b(TODO|FIXME|HACK|XXX)\b/, true),
    ),
  );
  push(
    makeSmell(
      "long-lines",
      "Lines over 120 characters",
      "Very long lines hide in code review (they scroll off-screen), tangle diffs, and usually signal an expression doing too much at once.",
      "low",
      collectLines(code, /^.{121,}$/, true),
    ),
  );
  push(
    makeSmell(
      "eval-usage",
      "eval() usage",
      "eval runs a string as code with full access to the surrounding scope. If any part of that string comes from user input, it is remote code execution; even with trusted input it defeats optimizers and hides errors until runtime.",
      "high",
      collectLines(code, /\beval\s*\(/, true),
    ),
  );

  if (isJs) {
    push(
      makeSmell(
        "empty-catch",
        "Empty catch blocks",
        "A catch that does nothing swallows the error completely — no log, no recovery, no trace. When something later breaks mysteriously, an empty catch somewhere upstream is a prime suspect.",
        "high",
        collectLines(code, /catch\s*(\([^)]*\))?\s*\{\s*\}/g, false),
      ),
    );
    push(
      makeSmell(
        "loose-equality",
        "Loose equality (== instead of ===)",
        "== coerces types before comparing, so '' == 0 and null == undefined are both true. Those coercions are the source of a classic family of 'impossible' bugs; === compares value and type with no surprises.",
        "medium",
        collectLines(code, /(?<![=!<>])==(?!=)/, true),
      ),
    );
    push(
      makeSmell(
        "console-leftovers",
        "console.log / console.debug leftovers",
        "Debug logging left in shipped code leaks internal state to anyone who opens devtools, adds noise that buries real errors, and usually means the debugging session ended without a cleanup pass.",
        "low",
        collectLines(code, /console\.(log|debug)\s*\(/, true),
      ),
    );
    push(
      makeSmell(
        "var-usage",
        "var declarations",
        "var is function-scoped and hoisted, which produces surprises like variables leaking out of loops and blocks. let and const are block-scoped and behave the way the code looks — there is no modern reason to reach for var.",
        "medium",
        collectLines(code, /(^|[^\w$.])var\s+[\w$]/, true),
      ),
    );
  } else {
    push(
      makeSmell(
        "stray-print",
        "Stray print() calls",
        "Print debugging that survives into real runs writes noise into stdout — which corrupts anything piping your program's output — and leaks internal state. A logging call can be filtered later; a stray print cannot.",
        "low",
        collectLines(code, /^\s*print\s*\(/, true),
      ),
    );
    push(
      makeSmell(
        "bare-except",
        "Bare except: clauses",
        "A bare except catches everything — including KeyboardInterrupt, SystemExit, and the MemoryError you actually needed to see — then usually pretends nothing happened. Name the exceptions you expect so real failures stay loud.",
        "high",
        collectLines(code, /^\s*except\s*:/, true),
      ),
    );
    push(
      makeSmell(
        "mutable-default",
        "Mutable default arguments (def f(x=[]))",
        "Default argument values are created once, when the def runs — not per call. A list or dict default is shared by every call, so appends leak between invocations in a way that looks like black magic until you know the rule. Use None and build the list inside.",
        "high",
        collectLines(code, /def\s+\w+\s*\([^)]*=\s*(\[\]|\{\}|list\(\)|dict\(\))/, true),
      ),
    );
  }

  const order: Record<SmellSeverity, number> = { high: 0, medium: 1, low: 2 };
  smells.sort((a, b) => order[a.severity] - order[b.severity] || b.count - a.count);
  return smells;
}

export function severityCounts(smells: Smell[]): Record<SmellSeverity, number> {
  const counts: Record<SmellSeverity, number> = { high: 0, medium: 0, low: 0 };
  for (const s of smells) counts[s.severity] += s.count;
  return counts;
}

// ---------------------------------------------------------------------------
// Report-card grade (Code Examiner)
// ---------------------------------------------------------------------------

export interface GradeInput {
  syntaxOk: boolean;
  lintErrors: number;
  lintWarnings: number;
  smells: Smell[];
}

export interface Grade {
  score: number;
  letter: string;
  blurb: string;
}

/** A deliberately simple, honest heuristic — counts, not vibes. */
export function gradeCode(input: GradeInput): Grade {
  if (!input.syntaxOk) {
    return {
      score: 0,
      letter: "—",
      blurb: "It does not parse yet, so there is nothing to grade. Fix the syntax error first; everything else on this card is provisional.",
    };
  }
  const counts = severityCounts(input.smells);
  let score = 100;
  score -= input.lintErrors * 8;
  score -= input.lintWarnings * 3;
  score -= counts.high * 10;
  score -= counts.medium * 4;
  score -= counts.low * 1;
  score = Math.max(5, Math.min(100, score));
  const letter = score >= 90 ? "A" : score >= 80 ? "B" : score >= 65 ? "C" : score >= 50 ? "D" : "F";
  const blurb =
    score >= 90
      ? "Clean bill of health from the comb — nothing structural to worry about."
      : score >= 80
        ? "Solid code with a short list of nits worth sweeping up."
        : score >= 65
          ? "Workable, but the findings below are worth a deliberate pass."
          : score >= 50
            ? "Several real problems in the list — budget time to work through them."
            : "The comb found a lot. Start with the high-severity findings; they are the ones that bite in production.";
  return { score, letter, blurb };
}

// ---------------------------------------------------------------------------
// Conservative built-in fixes (Fix My Code, layer a fallback)
// ---------------------------------------------------------------------------

export type IndentStyle = "spaces2" | "spaces4" | "tabs";

export interface SafeFixResult {
  output: string;
  /** Human descriptions of the fix kinds that actually changed something. */
  applied: string[];
}

/**
 * The fixes that are always safe because they never change what the code
 * means: trailing whitespace, leading-tab conversion per the chosen indent
 * style, and exactly one final newline. (Turning == into === or inserting
 * semicolons by regex is NOT safe in general, so those are left to ESLint's
 * real fixer when it is available.)
 */
export function applySafeFixes(code: string, indent: IndentStyle): SafeFixResult {
  const applied: string[] = [];
  let out = code.replace(/\r\n?/g, "\n");
  if (out !== code) applied.push("Normalized line endings to \\n");

  const rows = out.split("\n");
  let trimmed = false;
  const noTrailing = rows.map((row) => {
    const t = row.replace(/[ \t]+$/, "");
    if (t !== row) trimmed = true;
    return t;
  });
  if (trimmed) applied.push("Trimmed trailing whitespace");
  out = noTrailing.join("\n");

  if (indent === "spaces2" || indent === "spaces4") {
    const width = indent === "spaces2" ? 2 : 4;
    let converted = false;
    out = out
      .split("\n")
      .map((row) => {
        const match = row.match(/^\t+/);
        if (!match) return row;
        converted = true;
        return " ".repeat(match[0].length * width) + row.slice(match[0].length);
      })
      .join("\n");
    if (converted) applied.push(`Converted leading tabs to ${width} spaces`);
  } else {
    let converted = false;
    out = out
      .split("\n")
      .map((row) => {
        const match = row.match(/^( {4})+/);
        if (!match) return row;
        converted = true;
        const groups = match[0].length / 4;
        return "\t".repeat(groups) + row.slice(match[0].length);
      })
      .join("\n");
    if (converted) applied.push("Converted groups of 4 leading spaces to tabs");
  }

  const withFinal = out.replace(/\n*$/, "\n");
  if (withFinal !== out) applied.push("Ensured exactly one final newline");
  out = withFinal;

  return { output: out, applied };
}

// ---------------------------------------------------------------------------
// Break My Code: the assault set
// ---------------------------------------------------------------------------

export interface AttackInput {
  id: string;
  label: string;
  /** Self-contained JS expression string evaluating to the attack value. */
  jsExpr?: string;
  /** Self-contained Python expression string evaluating to the attack value. */
  pyExpr?: string;
}

/**
 * The fixed assault set (24 attacks). Each entry is an expression STRING so
 * the exact same value can be materialized inside the JS sandbox iframe or
 * the Pyodide worker without shipping live values across postMessage.
 */
export const ATTACK_INPUTS: AttackInput[] = [
  { id: "zero", label: "0", jsExpr: "0", pyExpr: "0" },
  { id: "negative-one", label: "-1", jsExpr: "-1", pyExpr: "-1" },
  { id: "huge-number", label: "999999999999 (a trillion-ish)", jsExpr: "999999999999", pyExpr: "999999999999" },
  { id: "nan", label: "NaN", jsExpr: "NaN", pyExpr: "float('nan')" },
  { id: "infinity", label: "Infinity", jsExpr: "Infinity", pyExpr: "float('inf')" },
  { id: "null", label: "null / None", jsExpr: "null", pyExpr: "None" },
  { id: "undefined", label: "undefined", jsExpr: "undefined" },
  { id: "empty-string", label: '"" (empty string)', jsExpr: '""', pyExpr: '""' },
  { id: "whitespace-string", label: '" " (a single space)', jsExpr: '" "', pyExpr: '" "' },
  { id: "long-string", label: '"a" repeated 10,000 times', jsExpr: '"a".repeat(10000)', pyExpr: '"a" * 10000' },
  { id: "emoji-flood", label: "🔥 repeated 500 times", jsExpr: '"🔥".repeat(500)', pyExpr: '"🔥" * 500' },
  { id: "empty-array", label: "[] (empty array / list)", jsExpr: "[]", pyExpr: "[]" },
  { id: "nested-array", label: "[[]] (array in an array)", jsExpr: "[[]]", pyExpr: "[[]]" },
  { id: "deep-array", label: '[[["deep"]]] (buried value)', jsExpr: '[[["deep"]]]', pyExpr: '[[["deep"]]]' },
  { id: "empty-object", label: "{} (empty object / dict)", jsExpr: "{}", pyExpr: "{}" },
  { id: "string-zero", label: '"0" (zero, but a string)', jsExpr: '"0"', pyExpr: '"0"' },
  { id: "string-number", label: '"123" (a number in string clothing)', jsExpr: '"123"', pyExpr: '"123"' },
  { id: "string-px", label: '"12px" (number with a unit tail)', jsExpr: '"12px"', pyExpr: '"12px"' },
  { id: "boolean-true", label: "true", jsExpr: "true", pyExpr: "True" },
  { id: "array-with-null", label: "[null] / [None]", jsExpr: "[null]", pyExpr: "[None]" },
  { id: "object-undefined", label: "{ a: undefined }", jsExpr: "({ a: undefined })" },
  { id: "negative-zero", label: "-0", jsExpr: "-0", pyExpr: "-0.0" },
  {
    id: "float-artifact",
    label: "0.30000000000000004 (the 0.1 + 0.2 artifact)",
    jsExpr: "0.30000000000000004",
    pyExpr: "0.30000000000000004",
  },
  {
    id: "unsafe-int",
    label: "2^53 + 1 (past JS's safe integer) / 10^30 in Python",
    jsExpr: "(2 ** 53 + 1)",
    pyExpr: "10 ** 30",
  },
];

export type AttackStatus = "ok" | "threw" | "timeout";

export interface AttackResult {
  attackId: string;
  status: AttackStatus;
  /** Serialized return value (status ok) or "Name: message" of the error. */
  detail: string;
  /** Coarse type tag of the return value, e.g. "number", "NaN", "undefined". */
  resultTag?: string;
}

const SUSPICIOUS_TAGS = new Set(["NaN", "Infinity", "-Infinity", "undefined", "None"]);

/**
 * A call that returns normally can still be wrong: NaN, ±Infinity, or
 * undefined/None coming back from a function that was fed numbers is the
 * classic silent-corruption shape, so those results are flagged suspicious
 * rather than counted as clean passes.
 */
export function isSuspicious(resultTag: string | undefined): boolean {
  if (!resultTag) return false;
  return SUSPICIOUS_TAGS.has(resultTag);
}
