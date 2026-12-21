// Spreadsheet & Database helpers (Wave 4): a small original formula engine,
// pivot tables, CSV -> SQL, table diffing, and schema -> DDL sketching.
// Pure logic only — no React, no DOM — so everything is unit-testable.
// CSV parsing/serialization is reused from ./json (parseCsv) and ./csv
// (rowsToCsv) rather than duplicated.

import { parseCsv } from "./json";

// ===========================================================================
// Spreadsheet grid model
// ===========================================================================

/** Grid scope: columns A..Z (26) and rows 1..100. Stated honestly in the UI. */
export const GRID_COLS = 26;
export const GRID_ROWS = 100;
/** Cap on imported/pasted rows for the table helpers (in-browser sanity). */
export const MAX_TABLE_ROWS = 50000;

export type SheetCells = Record<string, string>;

export type CellValue = number | string | boolean | null;

export interface CellResult {
  value: CellValue;
  /** One of the classic error codes ("#DIV/0!", ...) when the cell failed. */
  error?: string;
}

export const ERR_DIV0 = "#DIV/0!";
export const ERR_VALUE = "#VALUE!";
export const ERR_REF = "#REF!";
export const ERR_NAME = "#NAME?";
export const ERR_NA = "#N/A";
export const ERR_NUM = "#NUM!";
export const ERR_CYCLE = "#CYCLE!";

const ERROR_EXPLANATIONS: Record<string, string> = {
  [ERR_DIV0]: "this formula divides by zero (or averages an empty range). Check the divisor cell.",
  [ERR_VALUE]: "a value is the wrong kind — usually text being used in arithmetic. Check the referenced cells hold numbers where numbers are expected.",
  [ERR_REF]: "the formula points at a cell outside this grid (columns A–Z, rows 1–100) or at a reference that no longer makes sense.",
  [ERR_NAME]: "the formula uses a name or function this spreadsheet does not recognise. Check for typos in function names.",
  [ERR_NA]: "a lookup could not find its value. The thing being searched for is not in the range being searched.",
  [ERR_NUM]: "a numeric problem — e.g. the square root of a negative number, or a date outside the supported range.",
  [ERR_CYCLE]: "this cell depends on itself (directly or through other cells), so it can never settle on a value. Break the loop.",
};

/** Plain-English explanation for an error code, for the selected-cell panel. */
export function errorExplanation(code: string): string {
  return ERROR_EXPLANATIONS[code] ?? "something in this formula could not be calculated.";
}

/** "A" -> 0, "Z" -> 25. Returns -1 for anything else. */
export function colToIndex(letters: string): number {
  if (!/^[A-Za-z]$/.test(letters)) return -1;
  return letters.toUpperCase().charCodeAt(0) - 65;
}

export function indexToCol(index: number): string {
  return String.fromCharCode(65 + index);
}

/**
 * Parse an "A1"-style reference (with optional $ anchors, treated the same
 * as the plain ref). Returns null when the ref is malformed or outside the
 * grid — callers turn that into #REF!.
 */
export function parseRef(ref: string): { col: number; row: number } | null {
  const m = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(ref.trim());
  if (!m) return null;
  if (m[1].length !== 1) return null; // only A..Z exist here
  const col = colToIndex(m[1]);
  const row = Number(m[2]);
  if (col < 0 || row < 1 || row > GRID_ROWS) return null;
  return { col, row };
}

export function makeRef(col: number, row: number): string {
  return `${indexToCol(col)}${row}`;
}

/** Normalise a user-typed ref to canonical "A1" form, or null if invalid. */
export function normalizeRef(ref: string): string | null {
  const p = parseRef(ref);
  return p ? makeRef(p.col, p.row) : null;
}

// ===========================================================================
// Formula engine: tokenizer
// ===========================================================================

type Token =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "ref"; value: string }
  | { kind: "name"; value: string }
  | { kind: "op"; value: string }
  | { kind: "lparen" }
  | { kind: "rparen" }
  | { kind: "comma" }
  | { kind: "colon" }
  | { kind: "percent" };

class FormulaError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (c === '"') {
      let j = i + 1;
      let out = "";
      while (j < src.length) {
        if (src[j] === '"') {
          if (src[j + 1] === '"') { out += '"'; j += 2; }
          else { j++; break; }
        } else { out += src[j]; j++; }
      }
      if (j > src.length || src[j - 1] !== '"') throw new FormulaError(ERR_VALUE);
      tokens.push({ kind: "string", value: out });
      i = j;
      continue;
    }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      if (src[j] === "e" || src[j] === "E") {
        let k = j + 1;
        if (src[k] === "+" || src[k] === "-") k++;
        if (/[0-9]/.test(src[k] ?? "")) { while (k < src.length && /[0-9]/.test(src[k])) k++; j = k; }
      }
      const n = Number(src.slice(i, j));
      if (!Number.isFinite(n)) throw new FormulaError(ERR_NUM);
      tokens.push({ kind: "number", value: n });
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_.$]/.test(src[j])) j++;
      const word = src.slice(i, j);
      // A word shaped like a cell ref (letters then digits) is a ref;
      // anything else is a name (function name or TRUE/FALSE).
      if (/^\$?[A-Za-z]+\$?\d+$/.test(word)) tokens.push({ kind: "ref", value: word });
      else tokens.push({ kind: "name", value: word });
      i = j;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === "<>" || two === "<=" || two === ">=") { tokens.push({ kind: "op", value: two }); i += 2; continue; }
    if ("+-*/^&=<>".includes(c)) { tokens.push({ kind: "op", value: c }); i++; continue; }
    if (c === "(") { tokens.push({ kind: "lparen" }); i++; continue; }
    if (c === ")") { tokens.push({ kind: "rparen" }); i++; continue; }
    if (c === ",") { tokens.push({ kind: "comma" }); i++; continue; }
    if (c === ":") { tokens.push({ kind: "colon" }); i++; continue; }
    if (c === "%") { tokens.push({ kind: "percent" }); i++; continue; }
    throw new FormulaError(ERR_VALUE);
  }
  return tokens;
}

// ===========================================================================
// Formula engine: parser (recursive descent)
// ===========================================================================
// Precedence, loosest first (Excel-compatible):
//   comparisons (= <> < <= > >=)  ->  & concat  ->  + -  ->  * / % (mod op)
//   ->  ^ power (LEFT-associative, as in Excel: 2^3^2 = (2^3)^2 = 64)
//   ->  unary - / +  ->  postfix %  ->  primary.
// Note: % is both the binary modulo operator (between operands) and the
// postfix percent (50% = 0.5); position disambiguates them.

type AstNode =
  | { type: "number"; value: number }
  | { type: "string"; value: string }
  | { type: "boolean"; value: boolean }
  | { type: "ref"; ref: string }
  | { type: "range"; from: string; to: string }
  | { type: "unary"; op: string; arg: AstNode }
  | { type: "binary"; op: string; left: AstNode; right: AstNode }
  | { type: "percent"; arg: AstNode }
  | { type: "call"; name: string; args: AstNode[] };

class Parser {
  private pos = 0;
  constructor(private tokens: Token[]) {}

  private peek(): Token | undefined { return this.tokens[this.pos]; }
  private next(): Token | undefined { return this.tokens[this.pos++]; }

  parse(): AstNode {
    const node = this.parseComparison();
    if (this.pos < this.tokens.length) throw new FormulaError(ERR_VALUE);
    return node;
  }

  private parseComparison(): AstNode {
    let left = this.parseConcat();
    for (;;) {
      const t = this.peek();
      if (t?.kind === "op" && ["=", "<>", "<", "<=", ">", ">="].includes(t.value)) {
        this.next();
        left = { type: "binary", op: t.value, left, right: this.parseConcat() };
      } else return left;
    }
  }

  private parseConcat(): AstNode {
    let left = this.parseAddSub();
    for (;;) {
      const t = this.peek();
      if (t?.kind === "op" && t.value === "&") {
        this.next();
        left = { type: "binary", op: "&", left, right: this.parseAddSub() };
      } else return left;
    }
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    for (;;) {
      const t = this.peek();
      if (t?.kind === "op" && (t.value === "+" || t.value === "-")) {
        this.next();
        left = { type: "binary", op: t.value, left, right: this.parseMulDiv() };
      } else return left;
    }
  }

  private parseMulDiv(): AstNode {
    let left = this.parsePower();
    for (;;) {
      const t = this.peek();
      if (t?.kind === "op" && (t.value === "*" || t.value === "/")) {
        this.next();
        left = { type: "binary", op: t.value, left, right: this.parsePower() };
      } else if (t?.kind === "percent") {
        // parsePostfix left this % unconsumed because an operand follows
        // it — so here it is the binary modulo operator, not postfix.
        this.next();
        left = { type: "binary", op: "%", left, right: this.parsePower() };
      } else return left;
    }
  }

  private parsePower(): AstNode {
    // Left-associative, matching Excel: 2^3^2 = (2^3)^2 = 64.
    let left = this.parseUnary();
    for (;;) {
      const t = this.peek();
      if (t?.kind === "op" && t.value === "^") {
        this.next();
        left = { type: "binary", op: "^", left, right: this.parseUnary() };
      } else return left;
    }
  }

  private parseUnary(): AstNode {
    const t = this.peek();
    if (t?.kind === "op" && (t.value === "-" || t.value === "+")) {
      this.next();
      return { type: "unary", op: t.value, arg: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): AstNode {
    let node = this.parsePrimary();
    while (this.peek()?.kind === "percent") {
      // Percent is postfix only when what follows cannot start an operand's
      // continuation of a binary op — simplest robust rule: treat % as
      // postfix when the token after it is not a number/ref/name/lparen.
      const after = this.tokens[this.pos + 1];
      const binaryFollows = after !== undefined && (after.kind === "number" || after.kind === "ref" || after.kind === "name" || after.kind === "lparen");
      if (binaryFollows) break;
      this.next();
      node = { type: "percent", arg: node };
    }
    return node;
  }

  private parsePrimary(): AstNode {
    const t = this.next();
    if (!t) throw new FormulaError(ERR_VALUE);
    if (t.kind === "number") return { type: "number", value: t.value };
    if (t.kind === "string") return { type: "string", value: t.value };
    if (t.kind === "ref") {
      if (this.peek()?.kind === "colon") {
        this.next();
        const end = this.next();
        if (!end || end.kind !== "ref") throw new FormulaError(ERR_REF);
        return { type: "range", from: t.value, to: end.value };
      }
      return { type: "ref", ref: t.value };
    }
    if (t.kind === "name") {
      const upper = t.value.toUpperCase();
      if (this.peek()?.kind === "lparen") {
        this.next();
        const args: AstNode[] = [];
        if (this.peek()?.kind !== "rparen") {
          args.push(this.parseComparison());
          while (this.peek()?.kind === "comma") { this.next(); args.push(this.parseComparison()); }
        }
        if (this.next()?.kind !== "rparen") throw new FormulaError(ERR_VALUE);
        return { type: "call", name: upper, args };
      }
      if (upper === "TRUE") return { type: "boolean", value: true };
      if (upper === "FALSE") return { type: "boolean", value: false };
      throw new FormulaError(ERR_NAME);
    }
    if (t.kind === "lparen") {
      const node = this.parseComparison();
      if (this.next()?.kind !== "rparen") throw new FormulaError(ERR_VALUE);
      return node;
    }
    throw new FormulaError(ERR_VALUE);
  }
}

// ===========================================================================
// Formula engine: evaluator
// ===========================================================================

interface RangeValue {
  __range: true;
  /** Cell results in row-major order: values[row][col]. */
  values: CellResult[][];
}

type EvalValue = CellValue | RangeValue;

function isRange(v: EvalValue): v is RangeValue {
  return typeof v === "object" && v !== null && (v as RangeValue).__range === true;
}

function unwrap(v: EvalValue): CellResult {
  if (isRange(v)) {
    const first = v.values[0]?.[0];
    return first ?? { value: null, error: ERR_VALUE };
  }
  return { value: v };
}

/** Coerce a scalar to a number for arithmetic. Empty -> 0; text -> #VALUE!. */
function toNumber(v: CellValue): number {
  if (v === null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const t = v.trim();
  if (t !== "" && Number.isFinite(Number(t))) return Number(t);
  throw new FormulaError(ERR_VALUE);
}

function toText(v: CellValue): string {
  if (v === null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}

function toBool(v: CellValue): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (t === "true") return true;
    if (t === "false") return false;
  }
  throw new FormulaError(ERR_VALUE);
}

/** Flatten function arguments (expanding ranges) into scalar cell results. */
function flattenArgs(args: EvalValue[]): CellResult[] {
  const out: CellResult[] = [];
  for (const a of args) {
    if (isRange(a)) for (const row of a.values) out.push(...row);
    else out.push({ value: a });
  }
  return out;
}

function numericArgs(args: EvalValue[]): number[] {
  const nums: number[] = [];
  for (const c of flattenArgs(args)) {
    if (c.error) throw new FormulaError(c.error);
    if (typeof c.value === "number") nums.push(c.value);
    else if (typeof c.value === "boolean") nums.push(c.value ? 1 : 0);
    // text and blanks are ignored by aggregate functions, as in Excel ranges
  }
  return nums;
}

function compareValues(a: CellValue, b: CellValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  const sa = toText(a).toLowerCase();
  const sb = toText(b).toLowerCase();
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

/** Evaluate a SUMIF-style criteria string/number against one cell value. */
function matchCriteria(cell: CellValue, criteria: CellValue): boolean {
  if (criteria === null) return cell === null;
  if (typeof criteria === "number") return typeof cell === "number" && cell === criteria;
  if (typeof criteria === "boolean") return cell === criteria;
  const crit = criteria.trim();
  const m = /^(>=|<=|<>|>|<|=)(.*)$/.exec(crit);
  if (m && m[2] !== "") {
    const op = m[1];
    const rhsRaw = m[2].trim();
    const rhsNum = Number(rhsRaw);
    const rhs: CellValue = Number.isFinite(rhsNum) && rhsRaw !== "" ? rhsNum : rhsRaw;
    const cmp = compareValues(cell, rhs);
    switch (op) {
      case "=": return cmp === 0;
      case "<>": return cmp !== 0;
      case ">": return cmp > 0;
      case "<": return cmp < 0;
      case ">=": return cmp >= 0;
      case "<=": return cmp <= 0;
    }
  }
  if (typeof cell === "number") {
    const n = Number(crit);
    if (crit !== "" && Number.isFinite(n)) return cell === n;
  }
  return toText(cell).toLowerCase() === crit.toLowerCase();
}

interface EvalContext {
  getCell: (ref: string) => CellResult;
  now: Date;
}

function rangeResults(ctx: EvalContext, from: string, to: string): RangeValue {
  const a = parseRef(from);
  const b = parseRef(to);
  if (!a || !b) throw new FormulaError(ERR_REF);
  const r1 = Math.min(a.row, b.row), r2 = Math.max(a.row, b.row);
  const c1 = Math.min(a.col, b.col), c2 = Math.max(a.col, b.col);
  const values: CellResult[][] = [];
  for (let r = r1; r <= r2; r++) {
    const row: CellResult[] = [];
    for (let c = c1; c <= c2; c++) row.push(ctx.getCell(makeRef(c, r)));
    values.push(row);
  }
  return { __range: true, values };
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const KNOWN_FUNCTIONS = new Set([
  "SUM", "AVERAGE", "COUNT", "COUNTA", "MIN", "MAX", "IF", "IFS", "AND", "OR", "NOT",
  "VLOOKUP", "XLOOKUP", "INDEX", "MATCH", "ROUND", "ROUNDUP", "ROUNDDOWN", "ABS",
  "SQRT", "POWER", "MOD", "INT", "LEN", "LEFT", "RIGHT", "MID", "UPPER", "LOWER",
  "TRIM", "CONCAT", "TEXTJOIN", "VALUE", "TODAY", "NOW", "DATE", "IFERROR",
  "ISERROR", "SUMIF", "COUNTIF", "AVERAGEIF",
]);

function evalNode(node: AstNode, ctx: EvalContext): EvalValue {
  switch (node.type) {
    case "number": return node.value;
    case "string": return node.value;
    case "boolean": return node.value;
    case "ref": {
      if (!parseRef(node.ref)) throw new FormulaError(ERR_REF);
      const r = ctx.getCell(normalizeRef(node.ref)!);
      if (r.error) throw new FormulaError(r.error);
      return r.value;
    }
    case "range": return rangeResults(ctx, node.from, node.to);
    case "percent": {
      const v = unwrap(evalNode(node.arg, ctx));
      if (v.error) throw new FormulaError(v.error);
      return toNumber(v.value) / 100;
    }
    case "unary": {
      const v = unwrap(evalNode(node.arg, ctx));
      if (v.error) throw new FormulaError(v.error);
      const n = toNumber(v.value);
      return node.op === "-" ? -n : n;
    }
    case "binary": return evalBinary(node, ctx);
    case "call": return evalCall(node, ctx);
  }
}

function evalBinary(node: Extract<AstNode, { type: "binary" }>, ctx: EvalContext): CellValue {
  const l = unwrap(evalNode(node.left, ctx));
  if (l.error) throw new FormulaError(l.error);
  const r = unwrap(evalNode(node.right, ctx));
  if (r.error) throw new FormulaError(r.error);
  const op = node.op;
  if (op === "&") return toText(l.value) + toText(r.value);
  if (["=", "<>", "<", "<=", ">", ">="].includes(op)) {
    const cmp = compareValues(l.value, r.value);
    switch (op) {
      case "=": return cmp === 0;
      case "<>": return cmp !== 0;
      case "<": return cmp < 0;
      case "<=": return cmp <= 0;
      case ">": return cmp > 0;
      default: return cmp >= 0;
    }
  }
  const a = toNumber(l.value);
  const b = toNumber(r.value);
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/":
      if (b === 0) throw new FormulaError(ERR_DIV0);
      return a / b;
    case "%":
      if (b === 0) throw new FormulaError(ERR_DIV0);
      return a % b;
    case "^": {
      const out = Math.pow(a, b);
      if (!Number.isFinite(out)) throw new FormulaError(ERR_NUM);
      return out;
    }
  }
  throw new FormulaError(ERR_VALUE);
}

function scalarArg(node: AstNode, ctx: EvalContext): CellResult {
  return unwrap(evalNode(node, ctx));
}

function evalCall(node: Extract<AstNode, { type: "call" }>, ctx: EvalContext): EvalValue {
  const name = node.name;
  if (!KNOWN_FUNCTIONS.has(name)) throw new FormulaError(ERR_NAME);
  const args = node.args;

  // Lazy special forms first (branches must not evaluate eagerly).
  if (name === "IF") {
    if (args.length < 2 || args.length > 3) throw new FormulaError(ERR_VALUE);
    const cond = scalarArg(args[0], ctx);
    if (cond.error) throw new FormulaError(cond.error);
    if (toBool(cond.value)) return evalNode(args[1], ctx);
    return args.length === 3 ? evalNode(args[2], ctx) : false;
  }
  if (name === "IFS") {
    if (args.length < 2 || args.length % 2 !== 0) throw new FormulaError(ERR_VALUE);
    for (let i = 0; i < args.length; i += 2) {
      const cond = scalarArg(args[i], ctx);
      if (cond.error) throw new FormulaError(cond.error);
      if (toBool(cond.value)) return evalNode(args[i + 1], ctx);
    }
    throw new FormulaError(ERR_NA);
  }
  if (name === "IFERROR") {
    if (args.length !== 2) throw new FormulaError(ERR_VALUE);
    try {
      const v = evalNode(args[0], ctx);
      const u = unwrap(v);
      if (u.error) throw new FormulaError(u.error);
      return v;
    } catch (e) {
      if (e instanceof FormulaError) return evalNode(args[1], ctx);
      throw e;
    }
  }
  if (name === "ISERROR") {
    if (args.length !== 1) throw new FormulaError(ERR_VALUE);
    try {
      const u = unwrap(evalNode(args[0], ctx));
      return Boolean(u.error);
    } catch {
      return true;
    }
  }

  const vals = args.map((a) => evalNode(a, ctx));
  const scalar = (i: number): CellResult => {
    const v = vals[i];
    if (v === undefined) throw new FormulaError(ERR_VALUE);
    const u = unwrap(v);
    if (u.error) throw new FormulaError(u.error);
    return u;
  };
  const num = (i: number): number => toNumber(scalar(i).value);

  switch (name) {
    case "SUM": return numericArgs(vals).reduce((a, b) => a + b, 0);
    case "AVERAGE": {
      const ns = numericArgs(vals);
      if (ns.length === 0) throw new FormulaError(ERR_DIV0);
      return ns.reduce((a, b) => a + b, 0) / ns.length;
    }
    case "COUNT": return numericArgs(vals).length;
    case "COUNTA": return flattenArgs(vals).filter((c) => !c.error && c.value !== null && c.value !== "").length;
    case "MIN": { const ns = numericArgs(vals); return ns.length ? Math.min(...ns) : 0; }
    case "MAX": { const ns = numericArgs(vals); return ns.length ? Math.max(...ns) : 0; }
    case "AND": {
      const flat = flattenArgs(vals);
      if (flat.length === 0) throw new FormulaError(ERR_VALUE);
      return flat.every((c) => { if (c.error) throw new FormulaError(c.error); return toBool(c.value); });
    }
    case "OR": {
      const flat = flattenArgs(vals);
      if (flat.length === 0) throw new FormulaError(ERR_VALUE);
      return flat.some((c) => { if (c.error) throw new FormulaError(c.error); return toBool(c.value); });
    }
    case "NOT": return !toBool(scalar(0).value);
    case "ROUND": {
      const d = args.length > 1 ? num(1) : 0;
      const f = Math.pow(10, d);
      return Math.round(num(0) * f) / f;
    }
    case "ROUNDUP": {
      const d = args.length > 1 ? num(1) : 0;
      const f = Math.pow(10, d);
      const n = num(0);
      return (n >= 0 ? Math.ceil(n * f) : Math.floor(n * f)) / f;
    }
    case "ROUNDDOWN": {
      const d = args.length > 1 ? num(1) : 0;
      const f = Math.pow(10, d);
      return Math.trunc(num(0) * f) / f;
    }
    case "ABS": return Math.abs(num(0));
    case "SQRT": {
      const n = num(0);
      if (n < 0) throw new FormulaError(ERR_NUM);
      return Math.sqrt(n);
    }
    case "POWER": {
      const out = Math.pow(num(0), num(1));
      if (!Number.isFinite(out)) throw new FormulaError(ERR_NUM);
      return out;
    }
    case "MOD": {
      const d = num(1);
      if (d === 0) throw new FormulaError(ERR_DIV0);
      return num(0) % d;
    }
    case "INT": return Math.floor(num(0));
    case "LEN": return toText(scalar(0).value).length;
    case "LEFT": {
      const s = toText(scalar(0).value);
      const n = args.length > 1 ? num(1) : 1;
      return s.slice(0, Math.max(0, n));
    }
    case "RIGHT": {
      const s = toText(scalar(0).value);
      const n = args.length > 1 ? num(1) : 1;
      return n <= 0 ? "" : s.slice(-n);
    }
    case "MID": {
      const s = toText(scalar(0).value);
      const start = num(1);
      const n = num(2);
      if (start < 1) throw new FormulaError(ERR_VALUE);
      return s.slice(start - 1, start - 1 + Math.max(0, n));
    }
    case "UPPER": return toText(scalar(0).value).toUpperCase();
    case "LOWER": return toText(scalar(0).value).toLowerCase();
    case "TRIM": return toText(scalar(0).value).trim().replace(/\s+/g, " ");
    case "CONCAT": return flattenArgs(vals).map((c) => { if (c.error) throw new FormulaError(c.error); return toText(c.value); }).join("");
    case "TEXTJOIN": {
      const delim = toText(scalar(0).value);
      const ignoreEmpty = args.length > 1 ? toBool(scalar(1).value) : false;
      const parts = flattenArgs(vals.slice(2)).map((c) => { if (c.error) throw new FormulaError(c.error); return toText(c.value); });
      return (ignoreEmpty ? parts.filter((p) => p !== "") : parts).join(delim);
    }
    case "VALUE": {
      const t = toText(scalar(0).value).trim().replace(/[$,]/g, "");
      const n = Number(t);
      if (t === "" || !Number.isFinite(n)) throw new FormulaError(ERR_VALUE);
      return n;
    }
    case "TODAY": return isoDate(ctx.now);
    case "NOW": return ctx.now.toISOString();
    case "DATE": {
      // Dates are represented as ISO "YYYY-MM-DD" strings throughout this
      // engine (see header note in evaluateSheet). Arithmetic on date
      // strings is out of scope.
      const y = num(0), m = num(1), d = num(2);
      if (y < 100 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) throw new FormulaError(ERR_NUM);
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) throw new FormulaError(ERR_NUM);
      return isoDate(dt);
    }
    case "VLOOKUP": return vlookup(vals, scalar);
    case "XLOOKUP": return xlookup(vals, args, ctx);
    case "INDEX": {
      const range = vals[0];
      const rowN = num(1);
      const colN = args.length > 2 ? num(2) : 1;
      if (!isRange(range)) {
        if (rowN !== 1) throw new FormulaError(ERR_REF);
        return scalar(0).value;
      }
      const cell = range.values[rowN - 1]?.[colN - 1];
      if (!cell) throw new FormulaError(ERR_REF);
      if (cell.error) throw new FormulaError(cell.error);
      return cell.value;
    }
    case "MATCH": {
      const target = scalar(0).value;
      const range = vals[1];
      if (!isRange(range)) throw new FormulaError(ERR_VALUE);
      const flat = flattenArgs([range]);
      const matchType = args.length > 2 ? num(2) : 1;
      if (matchType === 0) {
        for (let i = 0; i < flat.length; i++) {
          if (flat[i].error) continue;
          if (compareValues(flat[i].value, target) === 0) return i + 1;
        }
        throw new FormulaError(ERR_NA);
      }
      // Approximate: last position whose value is <= target (ascending).
      let pos = -1;
      for (let i = 0; i < flat.length; i++) {
        if (flat[i].error) continue;
        if (compareValues(flat[i].value, target) <= 0) pos = i;
        else break;
      }
      if (pos < 0) throw new FormulaError(ERR_NA);
      return pos + 1;
    }
    case "SUMIF": case "COUNTIF": case "AVERAGEIF": return criteriaAgg(name, vals, args);
    default: throw new FormulaError(ERR_NAME);
  }
}

function vlookup(vals: EvalValue[], scalar: (i: number) => CellResult): CellValue {
  const target = scalar(0).value;
  const table = vals[1];
  if (!isRange(table)) throw new FormulaError(ERR_VALUE);
  const colIdx = toNumber(scalar(2).value);
  const exact = vals.length > 3 ? !toBool(unwrap(vals[3]).value ?? false) : false;
  // 4th arg FALSE/0 = exact match; TRUE/1 or omitted = approximate (Excel default).
  const rows = table.values;
  const width = rows[0]?.length ?? 0;
  if (colIdx < 1 || colIdx > width) throw new FormulaError(ERR_REF);
  if (exact) {
    for (const row of rows) {
      if (row[0].error) continue;
      if (compareValues(row[0].value, target) === 0) {
        const cell = row[colIdx - 1];
        if (cell.error) throw new FormulaError(cell.error);
        return cell.value;
      }
    }
    throw new FormulaError(ERR_NA);
  }
  let found: CellResult[] | null = null;
  for (const row of rows) {
    if (row[0].error) continue;
    if (compareValues(row[0].value, target) <= 0) found = row;
    else break;
  }
  if (!found) throw new FormulaError(ERR_NA);
  const cell = found[colIdx - 1];
  if (cell.error) throw new FormulaError(cell.error);
  return cell.value;
}

function xlookup(vals: EvalValue[], args: AstNode[], ctx: EvalContext): CellValue {
  const target = unwrap(vals[0]);
  if (target.error) throw new FormulaError(target.error);
  const lookup = vals[1];
  const ret = vals[2];
  if (!isRange(lookup) || !isRange(ret)) throw new FormulaError(ERR_VALUE);
  const flatLookup = flattenArgs([lookup]);
  const flatRet = flattenArgs([ret]);
  for (let i = 0; i < flatLookup.length; i++) {
    if (flatLookup[i].error) continue;
    if (compareValues(flatLookup[i].value, target.value) === 0) {
      const cell = flatRet[i];
      if (!cell) throw new FormulaError(ERR_REF);
      if (cell.error) throw new FormulaError(cell.error);
      return cell.value;
    }
  }
  if (args.length > 3) {
    const fb = scalarArg(args[3], ctx);
    if (fb.error) throw new FormulaError(fb.error);
    return fb.value;
  }
  throw new FormulaError(ERR_NA);
}

function criteriaAgg(name: string, vals: EvalValue[], args: AstNode[]): CellValue {
  void args;
  const critRange = vals[0];
  if (!isRange(critRange)) throw new FormulaError(ERR_VALUE);
  const critCell = unwrap(vals[1]);
  if (critCell.error) throw new FormulaError(critCell.error);
  const criteria = critCell.value;
  const critFlat = flattenArgs([critRange]);
  const sumRange = vals.length > 2 ? vals[2] : vals[0];
  if (!isRange(sumRange)) throw new FormulaError(ERR_VALUE);
  const sumFlat = flattenArgs([sumRange]);
  let count = 0;
  let sum = 0;
  for (let i = 0; i < critFlat.length; i++) {
    const c = critFlat[i];
    if (c.error) continue;
    if (!matchCriteria(c.value, criteria)) continue;
    if (name === "COUNTIF") { count++; continue; }
    const s = sumFlat[i];
    if (!s || s.error || typeof s.value !== "number") continue;
    sum += s.value;
    count++;
  }
  if (name === "COUNTIF") return count;
  if (name === "SUMIF") return sum;
  if (count === 0) throw new FormulaError(ERR_DIV0);
  return sum / count;
}

// ===========================================================================
// Sheet evaluation
// ===========================================================================

/** Interpret a raw (non-formula) cell's text: number, boolean, percent, or text. */
export function parseLiteral(raw: string): CellValue {
  const t = raw.trim();
  if (t === "") return null;
  if (/^true$/i.test(t)) return true;
  if (/^false$/i.test(t)) return false;
  if (/^-?\d+(\.\d+)?%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  if (t !== "" && Number.isFinite(Number(t))) return Number(t);
  return raw;
}

/**
 * Evaluate every cell in a sheet. `cells` maps "A1"-style refs to raw
 * content (a leading "=" means formula). Returns a result per non-empty
 * cell. Dates: TODAY()/DATE() produce ISO "YYYY-MM-DD" strings and NOW()
 * an ISO timestamp string — there is no Excel serial-number date system,
 * and arithmetic on date strings is out of scope.
 *
 * `now` is injected so TODAY()/NOW() are deterministic in tests.
 * Circular references resolve to #CYCLE! via a visiting set.
 */
export function evaluateSheet(cells: SheetCells, now: Date = new Date()): Record<string, CellResult> {
  const cache = new Map<string, CellResult>();
  const visiting = new Set<string>();

  const ctx: EvalContext = {
    now,
    getCell: (ref: string): CellResult => {
      const key = normalizeRef(ref);
      if (!key) return { value: null, error: ERR_REF };
      const cached = cache.get(key);
      if (cached) return cached;
      if (visiting.has(key)) return { value: null, error: ERR_CYCLE };
      const raw = cells[key];
      if (raw === undefined || raw.trim() === "") return { value: null };
      visiting.add(key);
      let result: CellResult;
      try {
        if (raw.trimStart().startsWith("=")) {
          const ast = new Parser(tokenize(raw.trimStart().slice(1))).parse();
          const v = evalNode(ast, ctx);
          const u = unwrap(v);
          result = u.error ? { value: null, error: u.error } : { value: u.value };
        } else {
          result = { value: parseLiteral(raw) };
        }
      } catch (e) {
        result = { value: null, error: e instanceof FormulaError ? e.code : ERR_VALUE };
      } finally {
        visiting.delete(key);
      }
      // A cell caught mid-cycle gets #CYCLE! from the inner lookup but the
      // outer evaluation may still complete; if any dependency was a cycle
      // the FormulaError propagation above already turned this into #CYCLE!.
      cache.set(key, result);
      return result;
    },
  };

  const out: Record<string, CellResult> = {};
  for (const key of Object.keys(cells)) {
    const norm = normalizeRef(key);
    if (!norm) { out[key] = { value: null, error: ERR_REF }; continue; }
    if (cells[key].trim() === "") continue;
    out[norm] = ctx.getCell(norm);
  }
  return out;
}

/** Display text for a cell result (what the grid shows when not editing). */
export function formatCellValue(result: CellResult): string {
  if (result.error) return result.error;
  const v = result.value;
  if (v === null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return ERR_NUM;
    // Trim binary floating point noise (0.1+0.2) without hiding precision.
    return String(Number(v.toPrecision(12)));
  }
  return v;
}

/** Build a sheet from CSV text. Caps at GRID_ROWS x GRID_COLS. */
export function sheetFromCsv(text: string): { cells: SheetCells; truncated: boolean; rowCount: number } {
  const rows = parseCsv(text);
  const cells: SheetCells = {};
  let truncated = false;
  rows.forEach((row, ri) => {
    if (ri >= GRID_ROWS) { truncated = true; return; }
    row.forEach((cell, ci) => {
      if (ci >= GRID_COLS) { truncated = true; return; }
      if (cell !== "") cells[makeRef(ci, ri + 1)] = cell;
    });
  });
  return { cells, truncated, rowCount: Math.min(rows.length, GRID_ROWS) };
}

/** Export the evaluated sheet (display values) as CSV text. */
export function sheetToCsv(cells: SheetCells, now: Date = new Date()): string {
  const evaluated = evaluateSheet(cells, now);
  let maxRow = 0;
  let maxCol = 0;
  for (const key of Object.keys(evaluated)) {
    const p = parseRef(key);
    if (p) { maxRow = Math.max(maxRow, p.row); maxCol = Math.max(maxCol, p.col); }
  }
  if (maxRow === 0) return "";
  const lines: string[] = [];
  for (let r = 1; r <= maxRow; r++) {
    const row: string[] = [];
    for (let c = 0; c <= maxCol; c++) {
      const res = evaluated[makeRef(c, r)];
      row.push(res ? formatCellValue(res) : "");
    }
    lines.push(row.map((v) => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v)).join(","));
  }
  return lines.join("\n");
}

// ===========================================================================
// Pivot tables
// ===========================================================================

export type PivotAgg = "sum" | "count" | "average" | "min" | "max";

export interface PivotOptions {
  rowField: string;
  colField?: string;
  valueField?: string;
  agg: PivotAgg;
}

export interface PivotResult {
  rowKeys: string[];
  colKeys: string[];
  /** cells[rowIdx][colIdx]; null when no numeric data backs that bucket. */
  cells: (number | null)[][];
  rowTotals: (number | null)[];
  colTotals: (number | null)[];
  grandTotal: number | null;
  /** Non-numeric values skipped by sum/average/min/max aggregation. */
  skipped: number;
  /** Data rows (excluding header) that fed the pivot. */
  rowCount: number;
}

/** Lenient numeric parse for table data: strips $, commas, % and spaces. */
export function parseLooseNumber(v: string): number | null {
  const t = v.trim().replace(/[$,]/g, "").replace(/%$/, "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * Build a pivot from a parsed table whose first row is the header.
 * Throws plain-English errors for missing fields / empty input.
 */
export function buildPivot(rows: string[][], opts: PivotOptions): PivotResult {
  if (rows.length === 0) throw new Error("Nothing to pivot yet — the table is empty. Paste some CSV with a header row first.");
  const headers = rows[0].map((h) => h.trim());
  const data = rows.slice(1, 1 + MAX_TABLE_ROWS).filter((r) => r.some((c) => c.trim() !== ""));
  if (data.length === 0) throw new Error("The table has a header row but no data rows under it — add at least one row to pivot.");
  const rowIdx = headers.indexOf(opts.rowField);
  if (rowIdx < 0) throw new Error(`Row field "${opts.rowField}" is not one of the columns (${headers.join(", ")}).`);
  const colIdx = opts.colField ? headers.indexOf(opts.colField) : -1;
  if (opts.colField && colIdx < 0) throw new Error(`Column field "${opts.colField}" is not one of the columns (${headers.join(", ")}).`);
  const valIdx = opts.valueField ? headers.indexOf(opts.valueField) : -1;
  if (opts.agg !== "count" && valIdx < 0) {
    throw new Error(`Pick a value field to ${opts.agg} — "${opts.valueField ?? ""}" is not one of the columns (${headers.join(", ")}).`);
  }

  interface Bucket { sum: number; count: number; numericCount: number; min: number; max: number }
  const newBucket = (): Bucket => ({ sum: 0, count: 0, numericCount: 0, min: Infinity, max: -Infinity });
  const addTo = (b: Bucket, rawVal: string | undefined, counter: { skipped: number }) => {
    b.count += 1;
    if (opts.agg === "count") return;
    const n = parseLooseNumber(rawVal ?? "");
    if (n === null) { counter.skipped += 1; return; }
    b.sum += n;
    b.numericCount += 1;
    b.min = Math.min(b.min, n);
    b.max = Math.max(b.max, n);
  };
  const finish = (b: Bucket | undefined): number | null => {
    if (!b) return null;
    switch (opts.agg) {
      case "count": return b.count;
      case "sum": return b.numericCount ? b.sum : null;
      case "average": return b.numericCount ? b.sum / b.numericCount : null;
      case "min": return b.numericCount ? b.min : null;
      case "max": return b.numericCount ? b.max : null;
    }
  };

  const counter = { skipped: 0 };
  const rowKeys: string[] = [];
  const colKeys: string[] = [];
  const grid = new Map<string, Bucket>();
  const rowBuckets = new Map<string, Bucket>();
  const colBuckets = new Map<string, Bucket>();
  const grand = newBucket();

  for (const r of data) {
    const rk = (r[rowIdx] ?? "").trim() || "(blank)";
    const ck = opts.colField ? ((r[colIdx] ?? "").trim() || "(blank)") : (opts.valueField ?? "Count");
    if (!rowKeys.includes(rk)) rowKeys.push(rk);
    if (!colKeys.includes(ck)) colKeys.push(ck);
    const key = rk + "\u0000" + ck;
    if (!grid.has(key)) grid.set(key, newBucket());
    if (!rowBuckets.has(rk)) rowBuckets.set(rk, newBucket());
    if (!colBuckets.has(ck)) colBuckets.set(ck, newBucket());
    const rawVal = valIdx >= 0 ? r[valIdx] : undefined;
    addTo(grid.get(key)!, rawVal, counter);
    addTo(rowBuckets.get(rk)!, rawVal, counter);
    addTo(colBuckets.get(ck)!, rawVal, counter);
    addTo(grand, rawVal, counter);
  }

  return {
    rowKeys,
    colKeys,
    cells: rowKeys.map((rk) => colKeys.map((ck) => finish(grid.get(rk + "\u0000" + ck)))),
    rowTotals: rowKeys.map((rk) => finish(rowBuckets.get(rk))),
    colTotals: colKeys.map((ck) => finish(colBuckets.get(ck))),
    grandTotal: finish(grand),
    // skipped was counted once per bucket level (cell/row/col/grand = up to
    // 4x); report per-row skips by recomputing the honest number:
    skipped: opts.agg === "count" ? 0 : data.filter((r) => valIdx >= 0 && parseLooseNumber(r[valIdx] ?? "") === null && (r[valIdx] ?? "").trim() !== "").length,
    rowCount: data.length,
  };
}

// ===========================================================================
// CSV -> SQL
// ===========================================================================

export type SqlDialect = "postgres" | "mysql" | "sqlite";

export interface CsvToSqlOptions {
  table: string;
  dialect: SqlDialect;
  batchSize?: number;
  /** Treat "", "NULL" and "null" (any case) as SQL NULL. Default true. */
  emptyAsNull?: boolean;
}

export interface CsvToSqlResult {
  sql: string;
  statements: string[];
  columns: string[];
  rowCount: number;
}

const IDENTIFIER_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Validate a table/identifier name; throws a plain-English error. */
export function assertIdentifier(name: string, what = "Table name"): string {
  const t = name.trim();
  if (!IDENTIFIER_RE.test(t)) {
    throw new Error(`${what} "${name}" is not safe to use — use letters, digits and underscores only, starting with a letter or underscore (e.g. "sales_2026").`);
  }
  return t;
}

export function quoteIdentifier(name: string, dialect: SqlDialect): string {
  return dialect === "mysql" ? "`" + name + "`" : '"' + name + '"';
}

function sqlLiteral(raw: string, dialect: SqlDialect, emptyAsNull: boolean): string {
  const t = raw.trim();
  if (emptyAsNull && (t === "" || /^null$/i.test(t))) return "NULL";
  if (/^(true|false)$/i.test(t)) {
    // Documented mapping: postgres keeps TRUE/FALSE keywords; mysql and
    // sqlite get 1/0 (mysql has no real boolean; sqlite accepts TRUE but
    // 1/0 is the portable, unambiguous form).
    if (dialect === "postgres") return t.toUpperCase();
    return t.toLowerCase() === "true" ? "1" : "0";
  }
  if (/^-?\d+$/.test(t)) return t;
  if (/^-?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?$/.test(t) && /\d/.test(t)) return t;
  if (dialect === "mysql") {
    return "'" + raw.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
  }
  return "'" + raw.replace(/'/g, "''") + "'";
}

/**
 * Turn CSV text (first row = headers) into batched INSERT statements.
 * Throws plain-English errors for bad table names / empty input.
 */
export function csvToSql(text: string, opts: CsvToSqlOptions): CsvToSqlResult {
  const table = assertIdentifier(opts.table);
  const batchSize = Math.max(1, Math.floor(opts.batchSize ?? 100));
  const emptyAsNull = opts.emptyAsNull ?? true;
  if (!text.trim()) throw new Error("Nothing to convert yet — paste some CSV with a header row first.");
  const rows = parseCsv(text);
  if (rows.length === 0) throw new Error("No rows could be parsed. Check the data is really comma-separated CSV.");
  const columns = rows[0].map((h) => h.trim());
  if (columns.some((c) => !IDENTIFIER_RE.test(c))) {
    throw new Error(`Every column name must be letters, digits and underscores only (starting with a letter or underscore) to become SQL. Check: ${columns.filter((c) => !IDENTIFIER_RE.test(c)).join(", ") || "(an empty name)"}.`);
  }
  const data = rows.slice(1, 1 + MAX_TABLE_ROWS).filter((r) => r.some((c) => c.trim() !== ""));
  if (data.length === 0) throw new Error("The CSV has a header row but no data rows — there is nothing to insert.");
  const colList = columns.map((c) => quoteIdentifier(c, opts.dialect)).join(", ");
  const statements: string[] = [];
  for (let i = 0; i < data.length; i += batchSize) {
    const batch = data.slice(i, i + batchSize);
    const tuples = batch.map((r) => "(" + columns.map((_, ci) => sqlLiteral(r[ci] ?? "", opts.dialect, emptyAsNull)).join(", ") + ")");
    statements.push(`INSERT INTO ${quoteIdentifier(table, opts.dialect)} (${colList}) VALUES\n${tuples.join(",\n")};`);
  }
  return { sql: statements.join("\n\n"), statements, columns, rowCount: data.length };
}

// ===========================================================================
// Table diff
// ===========================================================================

export interface TableChange {
  column: string;
  from: string;
  to: string;
}

export interface ChangedRow {
  key: string;
  changes: TableChange[];
}

export interface DiffResult {
  added: Record<string, string>[];
  removed: Record<string, string>[];
  changed: ChangedRow[];
  unchangedCount: number;
}

function parseKeyedTable(text: string, keyColumn: string, label: string): { headers: string[]; byKey: Map<string, Record<string, string>> } {
  if (!text.trim()) throw new Error(`${label} is empty — paste a CSV table with a header row.`);
  const rows = parseCsv(text);
  if (rows.length === 0) throw new Error(`${label}: no rows could be parsed. Check it is really comma-separated CSV.`);
  const headers = rows[0].map((h) => h.trim());
  const keyIdx = headers.indexOf(keyColumn);
  if (keyIdx < 0) throw new Error(`${label} has no column called "${keyColumn}" (it has: ${headers.join(", ")}). Pick a key column that exists in both tables.`);
  const byKey = new Map<string, Record<string, string>>();
  for (const r of rows.slice(1)) {
    if (r.every((c) => c.trim() === "")) continue;
    const key = (r[keyIdx] ?? "").trim();
    if (byKey.has(key)) throw new Error(`${label} has the key "${key}" more than once — keys must be unique or the diff cannot tell the rows apart.`);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => (obj[h] = r[i] ?? ""));
    byKey.set(key, obj);
  }
  return { headers, byKey };
}

/** Diff two CSV tables by a shared key column. Throws plain-English errors. */
export function diffTables(aText: string, bText: string, keyColumn: string): DiffResult {
  const a = parseKeyedTable(aText, keyColumn, "Table A");
  const b = parseKeyedTable(bText, keyColumn, "Table B");
  const columns = [...a.headers, ...b.headers.filter((h) => !a.headers.includes(h))];
  const added: Record<string, string>[] = [];
  const removed: Record<string, string>[] = [];
  const changed: ChangedRow[] = [];
  let unchangedCount = 0;

  for (const [key, brow] of b.byKey) {
    if (!a.byKey.has(key)) added.push(brow);
  }
  for (const [key, arow] of a.byKey) {
    const brow = b.byKey.get(key);
    if (!brow) { removed.push(arow); continue; }
    const changes: TableChange[] = [];
    for (const col of columns) {
      if (col === keyColumn) continue;
      const from = arow[col] ?? "";
      const to = brow[col] ?? "";
      if (from !== to) changes.push({ column: col, from, to });
    }
    if (changes.length > 0) changed.push({ key, changes });
    else unchangedCount += 1;
  }
  return { added, removed, changed, unchangedCount };
}

// ===========================================================================
// Schema sketcher -> DDL
// ===========================================================================

export type SchemaColumnType = "TEXT" | "INTEGER" | "BIGINT" | "REAL" | "BOOLEAN" | "DATE" | "TIMESTAMP" | "SERIAL" | "VARCHAR";

export interface SchemaColumn {
  name: string;
  type: SchemaColumnType;
  /** Only used by VARCHAR. Defaults to 255. */
  length?: number;
  primaryKey?: boolean;
  notNull?: boolean;
  unique?: boolean;
  /** Raw default: numbers, TRUE/FALSE and CURRENT_TIMESTAMP pass through
   *  unquoted; anything else is quoted as a string literal. */
  default?: string;
}

export interface SchemaTable {
  name: string;
  columns: SchemaColumn[];
}

function ddlType(col: SchemaColumn, dialect: SqlDialect): string {
  switch (col.type) {
    case "VARCHAR": return `VARCHAR(${col.length && col.length > 0 ? Math.floor(col.length) : 255})`;
    case "SERIAL":
      // SERIAL mapping (documented): postgres SERIAL; mysql INT
      // AUTO_INCREMENT (the AUTO_INCREMENT keyword is added by the caller);
      // sqlite INTEGER (with PRIMARY KEY AUTOINCREMENT when it is the PK).
      return dialect === "postgres" ? "SERIAL" : dialect === "mysql" ? "INT" : "INTEGER";
    case "BOOLEAN": return dialect === "mysql" ? "TINYINT(1)" : "BOOLEAN";
    default: return col.type;
  }
}

function ddlDefault(raw: string, dialect: SqlDialect): string {
  const t = raw.trim();
  if (/^-?\d+(\.\d+)?$/.test(t) || /^(true|false)$/i.test(t) || /^current_timestamp$/i.test(t)) {
    if (/^(true|false)$/i.test(t) && dialect !== "postgres") return t.toLowerCase() === "true" ? "1" : "0";
    return /^current_timestamp$/i.test(t) ? "CURRENT_TIMESTAMP" : t;
  }
  if (dialect === "mysql") return "'" + raw.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
  return "'" + raw.replace(/'/g, "''") + "'";
}

/** Render CREATE TABLE DDL for a sketched schema. Throws plain-English errors. */
export function schemaToDdl(tables: SchemaTable[], dialect: SqlDialect): string {
  if (tables.length === 0) throw new Error("Add at least one table before generating DDL.");
  const out: string[] = [];
  for (const table of tables) {
    const tname = assertIdentifier(table.name, "Table name");
    if (table.columns.length === 0) throw new Error(`Table "${tname}" has no columns — add at least one.`);
    const pkCols = table.columns.filter((c) => c.primaryKey);
    const compositePk = pkCols.length > 1;
    const lines: string[] = [];
    for (const col of table.columns) {
      const cname = assertIdentifier(col.name, "Column name");
      const q = quoteIdentifier(cname, dialect);
      let line = `${q} ${ddlType(col, dialect)}`;
      const isSerial = col.type === "SERIAL";
      if (isSerial && dialect === "mysql") line += " AUTO_INCREMENT";
      if (isSerial && dialect === "sqlite" && col.primaryKey && !compositePk) {
        // SQLite auto-increment only works in this exact form.
        line += " PRIMARY KEY AUTOINCREMENT";
      } else if (col.primaryKey && !compositePk && !(isSerial && dialect === "sqlite")) {
        line += " PRIMARY KEY";
      }
      if (col.notNull && !col.primaryKey) line += " NOT NULL";
      if (col.unique && !col.primaryKey) line += " UNIQUE";
      if (col.default !== undefined && col.default.trim() !== "") line += ` DEFAULT ${ddlDefault(col.default, dialect)}`;
      lines.push("  " + line);
    }
    if (compositePk) {
      lines.push(`  PRIMARY KEY (${pkCols.map((c) => quoteIdentifier(c.name.trim(), dialect)).join(", ")})`);
    }
    out.push(`CREATE TABLE ${quoteIdentifier(tname, dialect)} (\n${lines.join(",\n")}\n);`);
  }
  return out.join("\n\n");
}
