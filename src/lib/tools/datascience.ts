// Data Science shelf: pure, dependency-free statistics + CSV data helpers.
// Everything here is deterministic and side-effect free so it can run in the
// browser (privacy: files never leave the device) and in vitest alike.

export const MAX_ROWS = 50000;

// ---------------------------------------------------------------------------
// Normal distribution
// ---------------------------------------------------------------------------

function erf(x: number): number {
  // Abramowitz & Stegun 7.1.26 — |error| <= 1.5e-7.
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

/** Standard normal CDF, accurate to ~1e-6. */
export function normalCdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

/** Inverse standard normal CDF (Acklam's algorithm), valid for 0 < p < 1. */
export function normalQuantile(p: number): number {
  if (!(p > 0 && p < 1)) throw new Error("normalQuantile needs a probability between 0 and 1 (exclusive).");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285984469534e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number;
  let r: number;
  let x: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  // One Halley refinement step against our own CDF polishes Acklam's
  // ~1e-4 raw error down to ~1e-9 for all practical probabilities.
  const e = normalCdf(x) - p;
  const pdf = Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  if (pdf > 0) {
    const u = e / pdf;
    x = x - u / (1 + 0.5 * x * u);
  }
  return x;
}

// ---------------------------------------------------------------------------
// Basic descriptive helpers
// ---------------------------------------------------------------------------

export function mean(values: number[]): number {
  if (values.length === 0) throw new Error("Cannot take the mean of no values.");
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: number[]): number {
  if (values.length === 0) throw new Error("Cannot take the median of no values.");
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Sample standard deviation (divides by n-1); 0 for a single value. */
export function sampleStdDev(values: number[]): number {
  if (values.length === 0) throw new Error("Cannot take the standard deviation of no values.");
  if (values.length === 1) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / (values.length - 1));
}

export function mode(values: (string | number)[]): string | number | undefined {
  const counts = new Map<string, { value: string | number; count: number }>();
  for (const v of values) {
    const key = String(v);
    const cur = counts.get(key);
    if (cur) cur.count += 1;
    else counts.set(key, { value: v, count: 1 });
  }
  let best: { value: string | number; count: number } | undefined;
  for (const entry of counts.values()) if (!best || entry.count > best.count) best = entry;
  return best?.value;
}

function quantileOfSorted(sorted: number[], q: number): number {
  // Median-of-halves (exclusive) quartiles helper is below; this is a simple
  // linear-interpolation percentile used only where documented.
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
}

export function quartiles(values: number[]): { q1: number; median: number; q3: number } {
  const s = [...values].sort((a, b) => a - b);
  const med = median(s);
  if (s.length === 1) return { q1: s[0], median: med, q3: s[0] };
  const mid = Math.floor(s.length / 2);
  const lower = s.length % 2 === 1 ? s.slice(0, mid) : s.slice(0, mid);
  const upper = s.length % 2 === 1 ? s.slice(mid + 1) : s.slice(mid);
  return { q1: lower.length ? median(lower) : med, median: med, q3: upper.length ? median(upper) : med };
}

export interface HistogramBin {
  min: number;
  max: number;
  count: number;
}

export function histogramBins(values: number[], binCount = 10): HistogramBin[] {
  if (values.length === 0 || binCount < 1) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return [{ min, max, count: values.length }];
  const width = (max - min) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    min: min + i * width,
    max: min + (i + 1) * width,
    count: 0,
  }));
  for (const v of values) {
    const idx = Math.min(binCount - 1, Math.floor((v - min) / width));
    bins[idx].count += 1;
  }
  return bins;
}

// ---------------------------------------------------------------------------
// A/B test: two-proportion z-test
// ---------------------------------------------------------------------------

export interface TwoProportionResult {
  rateA: number;
  rateB: number;
  diff: number;
  relativeLift: number | null;
  z: number;
  pValue: number;
  chiSquare: number;
  ciLow: number;
  ciHigh: number;
  significant: boolean;
}

/**
 * Two-proportion z-test. The z statistic uses the pooled standard error;
 * the 95% CI for the difference uses the unpooled standard error.
 * chiSquare is exactly z^2 (the chi-square statistic for the 2x2 table
 * with NO Yates continuity correction).
 * Throws on invalid input (non-positive trials, conversions out of range).
 */
export function twoProportionTest(aConv: number, aN: number, bConv: number, bN: number): TwoProportionResult {
  for (const [label, v] of [["A conversions", aConv], ["A visitors", aN], ["B conversions", bConv], ["B visitors", bN]] as const) {
    if (!Number.isFinite(v)) throw new Error(`${label} must be a number.`);
  }
  if (aN <= 0 || bN <= 0) throw new Error("Both groups need at least 1 visitor — a group with 0 trials has no conversion rate.");
  if (aConv < 0 || bConv < 0) throw new Error("Conversions cannot be negative.");
  if (aConv > aN) throw new Error("Group A conversions cannot be more than group A visitors.");
  if (bConv > bN) throw new Error("Group B conversions cannot be more than group B visitors.");

  const rateA = aConv / aN;
  const rateB = bConv / bN;
  const diff = rateB - rateA;
  const pooled = (aConv + bConv) / (aN + bN);
  const pooledSe = Math.sqrt(pooled * (1 - pooled) * (1 / aN + 1 / bN));
  const z = pooledSe === 0 ? 0 : diff / pooledSe;
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));
  const unpooledSe = Math.sqrt((rateA * (1 - rateA)) / aN + (rateB * (1 - rateB)) / bN);
  const margin = normalQuantile(0.975) * unpooledSe;
  return {
    rateA,
    rateB,
    diff,
    relativeLift: rateA === 0 ? null : diff / rateA,
    z,
    pValue,
    chiSquare: z * z,
    ciLow: diff - margin,
    ciHigh: diff + margin,
    significant: pValue < 0.05,
  };
}

// ---------------------------------------------------------------------------
// Sample size
// ---------------------------------------------------------------------------

export interface SampleSizeResult {
  perGroup: number;
  total: number;
}

export function sampleSizeProportions(p1: number, p2: number, alpha = 0.05, power = 0.8, twoSided = true): SampleSizeResult & { perGroupRaw: number } {
  if (!(p1 > 0 && p1 < 1) || !(p2 > 0 && p2 < 1)) throw new Error("Conversion rates must be between 0% and 100% (exclusive).");
  if (p1 === p2) throw new Error("Baseline and target rates are identical — there is no difference to detect, so no sample size exists.");
  if (!(alpha > 0 && alpha < 1)) throw new Error("Alpha must be between 0 and 1.");
  if (!(power > 0 && power < 1)) throw new Error("Power must be between 0 and 1.");
  const zAlpha = twoSided ? normalQuantile(1 - alpha / 2) : normalQuantile(1 - alpha);
  const zBeta = normalQuantile(power);
  const raw = ((zAlpha + zBeta) ** 2 * (p1 * (1 - p1) + p2 * (1 - p2))) / (p2 - p1) ** 2;
  const perGroup = Math.ceil(raw);
  return { perGroup, total: perGroup * 2, perGroupRaw: raw };
}

/** Normal approximation: per-group n = 2 (z_{alpha/2} + z_beta)^2 / d^2. */
export function sampleSizeMeans(effectSize: number, alpha = 0.05, power = 0.8, twoSided = true): SampleSizeResult & { perGroupRaw: number } {
  if (!(effectSize > 0) || !Number.isFinite(effectSize)) throw new Error("Effect size (Cohen's d) must be a positive number.");
  if (!(alpha > 0 && alpha < 1)) throw new Error("Alpha must be between 0 and 1.");
  if (!(power > 0 && power < 1)) throw new Error("Power must be between 0 and 1.");
  const zAlpha = twoSided ? normalQuantile(1 - alpha / 2) : normalQuantile(1 - alpha);
  const zBeta = normalQuantile(power);
  const raw = (2 * (zAlpha + zBeta) ** 2) / effectSize ** 2;
  const perGroup = Math.ceil(raw);
  return { perGroup, total: perGroup * 2, perGroupRaw: raw };
}

// ---------------------------------------------------------------------------
// Regression
// ---------------------------------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

export interface OlsResult {
  slope: number;
  intercept: number;
  r: number;
  rSquared: number;
  residuals: number[];
  n: number;
  predict: (x: number) => number;
}

export function olsRegression(points: Point[]): OlsResult {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length < 2) throw new Error("Regression needs at least 2 valid (x, y) points.");
  const mx = mean(pts.map((p) => p.x));
  const my = mean(pts.map((p) => p.y));
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (sxx === 0) throw new Error("All x values are the same, so no slope can be fitted — spread the x values out.");
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const r = syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
  const predict = (x: number) => slope * x + intercept;
  return {
    slope,
    intercept,
    r,
    rSquared: r * r,
    residuals: pts.map((p) => p.y - predict(p.x)),
    n: pts.length,
    predict,
  };
}

export interface TheilSenResult {
  slope: number;
  intercept: number;
  predict: (x: number) => number;
}

/** Robust Theil–Sen fit: median of all pairwise slopes. */
export function theilSen(points: Point[]): TheilSenResult {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length < 2) throw new Error("Theil–Sen needs at least 2 valid (x, y) points.");
  const slopes: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x;
      if (dx !== 0) slopes.push((pts[j].y - pts[i].y) / dx);
    }
  }
  if (slopes.length === 0) throw new Error("All x values are the same, so no slope can be fitted.");
  const slope = median(slopes);
  const intercept = median(pts.map((p) => p.y - slope * p.x));
  return { slope, intercept, predict: (x: number) => slope * x + intercept };
}

// ---------------------------------------------------------------------------
// Dataset profiling
// ---------------------------------------------------------------------------

export type ColumnKindDs = "number" | "date" | "boolean" | "text" | "empty" | "mixed";

export interface ColumnProfile {
  name: string;
  index: number;
  kind: ColumnKindDs;
  count: number;
  nullCount: number;
  nullPct: number;
  uniqueCount: number;
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  q1?: number;
  q3?: number;
  stdDev?: number;
  mode?: string | number;
  topValues?: { value: string; count: number }[];
  maxLength?: number;
  values: string[]; // raw non-null values (kept for histograms / charts)
  numericValues: number[];
}

export interface DatasetProfile {
  rowCount: number;
  columnCount: number;
  duplicateRowCount: number;
  truncated: boolean;
  columns: ColumnProfile[];
  issues: string[];
}

const NULL_TOKENS = new Set(["", "null", "na", "n/a"]);

export function isNullCell(v: string): boolean {
  return NULL_TOKENS.has(v.trim().toLowerCase());
}

export function parseNumberCell(v: string): number | null {
  const t = v.trim().replace(/[$,]/g, "").replace(/%$/, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function isBooleanCell(v: string): boolean {
  return ["true", "false"].includes(v.trim().toLowerCase());
}

function isDateCell(v: string): boolean {
  const t = v.trim();
  // Require a digit + separator shape so plain words are never "dates".
  if (!/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(t) && !/^\d{4}-\d{2}-\d{2}[T ]/.test(t)) return false;
  return Number.isFinite(Date.parse(t));
}

type CellClass = "number" | "date" | "boolean" | "text";

function classifyCell(v: string): CellClass {
  if (parseNumberCell(v) !== null) return "number";
  if (isBooleanCell(v)) return "boolean";
  if (isDateCell(v)) return "date";
  return "text";
}

/**
 * Kind rule: if every non-null value shares one class, that is the kind.
 * Otherwise, if one non-text class covers >= 80% of non-null values, the
 * column is that kind (with the rest flagged in issues); a text majority
 * with a minority of other types is "mixed" only when no class reaches
 * 80%, otherwise "text". No non-null values at all => "empty".
 */
function inferKind(classes: CellClass[]): ColumnKindDs {
  if (classes.length === 0) return "empty";
  const counts = new Map<CellClass, number>();
  for (const c of classes) counts.set(c, (counts.get(c) ?? 0) + 1);
  const [topClass, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const frac = topCount / classes.length;
  if (frac === 1) return topClass;
  if (frac >= 0.8) return topClass === "text" ? "text" : topClass;
  return "mixed";
}

export function profileDataset(headers: string[], rows: string[][], maxRows = MAX_ROWS): DatasetProfile {
  const truncated = rows.length > maxRows;
  const used = truncated ? rows.slice(0, maxRows) : rows;
  const seen = new Set<string>();
  let duplicateRowCount = 0;
  for (const r of used) {
    const key = JSON.stringify(headers.map((_, i) => r[i] ?? ""));
    if (seen.has(key)) duplicateRowCount += 1;
    else seen.add(key);
  }

  const issues: string[] = [];
  if (truncated) issues.push(`Only the first ${maxRows.toLocaleString()} rows were profiled — the file was larger than the in-browser cap.`);
  if (duplicateRowCount > 0) issues.push(`${duplicateRowCount} exact duplicate row${duplicateRowCount === 1 ? "" : "s"} found.`);

  const columns: ColumnProfile[] = headers.map((rawName, index) => {
    const name = rawName || `Column ${index + 1}`;
    const raw = used.map((r) => r[index] ?? "");
    const nonNull = raw.filter((v) => !isNullCell(v));
    const nullCount = raw.length - nonNull.length;
    const nullPct = raw.length === 0 ? 0 : (nullCount / raw.length) * 100;
    const classes = nonNull.map(classifyCell);
    const kind = inferKind(classes);
    const numericValues = nonNull.map(parseNumberCell).filter((n): n is number => n !== null);
    const uniqueCount = new Set(nonNull.map((v) => v.trim())).size;

    const profile: ColumnProfile = {
      name,
      index,
      kind,
      count: raw.length,
      nullCount,
      nullPct,
      uniqueCount,
      values: nonNull,
      numericValues,
    };

    if (numericValues.length > 0 && (kind === "number" || kind === "mixed")) {
      const qs = quartiles(numericValues);
      profile.min = Math.min(...numericValues);
      profile.max = Math.max(...numericValues);
      profile.mean = mean(numericValues);
      profile.median = qs.median;
      profile.q1 = qs.q1;
      profile.q3 = qs.q3;
      profile.stdDev = sampleStdDev(numericValues);
      const m = mode(numericValues);
      if (m !== undefined) profile.mode = m;
    }
    if (kind === "text" || kind === "mixed" || kind === "boolean" || kind === "date") {
      const counts = new Map<string, number>();
      for (const v of nonNull) counts.set(v.trim(), (counts.get(v.trim()) ?? 0) + 1);
      profile.topValues = [...counts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
        .slice(0, 5);
      profile.maxLength = nonNull.reduce((m, v) => Math.max(m, v.length), 0);
      if (profile.mode === undefined) {
        const m = mode(nonNull.map((v) => v.trim()));
        if (m !== undefined) profile.mode = m;
      }
    }

    if (nullCount > 0) issues.push(`Column '${name}' is ${Math.round(nullPct)}% empty (${nullCount} of ${raw.length} rows).`);
    if (kind === "empty") issues.push(`Column '${name}' has no values at all.`);
    if (kind === "mixed") issues.push(`Column '${name}' mixes different kinds of values — check for numbers stored as text or stray labels.`);
    if (kind === "number" && uniqueCount <= 2 && nonNull.length > 2) issues.push(`Column '${name}' only has ${uniqueCount} distinct numeric value${uniqueCount === 1 ? "" : "s"} — it may really be a category or a flag.`);
    return profile;
  });

  return { rowCount: used.length, columnCount: headers.length, duplicateRowCount, truncated, columns, issues };
}

// ---------------------------------------------------------------------------
// Dataset cleaning
// ---------------------------------------------------------------------------

export interface CleanOps {
  trimWhitespace?: boolean;
  dedupeRows?: boolean;
  dropEmptyRows?: boolean;
  dropEmptyColumns?: boolean;
  fillNulls?: { strategy: "value" | "median" | "mode" | "drop-rows"; value?: string };
  replace?: { find: string; replace: string }[];
  caseTransform?: { column: string | "all"; mode: "lower" | "upper" | "title" };
}

export interface CleanResult {
  headers: string[];
  rows: string[][];
  report: string[];
}

function toTitle(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-_/])(\S)/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

export function cleanDataset(headersIn: string[], rowsIn: string[][], ops: CleanOps, maxRows = MAX_ROWS): CleanResult {
  const report: string[] = [];
  let headers = [...headersIn];
  let rows = rowsIn.slice(0, maxRows).map((r) => headers.map((_, i) => r[i] ?? ""));
  if (rowsIn.length > maxRows) report.push(`Only the first ${maxRows.toLocaleString()} rows were processed (in-browser cap).`);

  if (ops.trimWhitespace) {
    let changed = 0;
    rows = rows.map((r) =>
      r.map((c) => {
        const t = c.trim().replace(/\s+/g, " ");
        if (t !== c) changed += 1;
        return t;
      }),
    );
    headers = headers.map((h) => h.trim());
    report.push(changed > 0 ? `Trimmed whitespace in ${changed} cell${changed === 1 ? "" : "s"}.` : "Trim whitespace: nothing to trim.");
  }

  if (ops.replace && ops.replace.length > 0) {
    for (const rule of ops.replace) {
      if (rule.find === "") continue;
      let changed = 0;
      rows = rows.map((r) =>
        r.map((c) => {
          if (c.includes(rule.find)) {
            changed += c.split(rule.find).length - 1;
            return c.split(rule.find).join(rule.replace);
          }
          return c;
        }),
      );
      report.push(`Replaced "${rule.find}" with "${rule.replace}" in ${changed} place${changed === 1 ? "" : "s"}.`);
    }
  }

  if (ops.caseTransform) {
    const { column, mode: caseMode } = ops.caseTransform;
    const idxs = column === "all" ? headers.map((_, i) => i) : [headers.indexOf(column)].filter((i) => i >= 0);
    if (column !== "all" && idxs.length === 0) {
      report.push(`Case transform skipped: column "${column}" was not found.`);
    } else {
      let changed = 0;
      const apply = (s: string) => (caseMode === "lower" ? s.toLowerCase() : caseMode === "upper" ? s.toUpperCase() : toTitle(s));
      rows = rows.map((r) =>
        r.map((c, i) => {
          if (!idxs.includes(i)) return c;
          const next = apply(c);
          if (next !== c) changed += 1;
          return next;
        }),
      );
      report.push(`Applied ${caseMode} case to ${column === "all" ? "all columns" : `column "${column}"`} (${changed} cell${changed === 1 ? "" : "s"} changed).`);
    }
  }

  if (ops.fillNulls) {
    const { strategy, value } = ops.fillNulls;
    if (strategy === "drop-rows") {
      const before = rows.length;
      rows = rows.filter((r) => !r.some((c) => isNullCell(c)));
      report.push(`Dropped ${before - rows.length} row${before - rows.length === 1 ? "" : "s"} containing empty cells.`);
    } else {
      let filled = 0;
      // Precompute per-column fill values for median/mode.
      const fillByCol: (string | null)[] = headers.map((_, ci) => {
        if (strategy === "value") return value ?? "";
        const nonNull = rows.map((r) => r[ci]).filter((v) => !isNullCell(v));
        if (nonNull.length === 0) return null;
        if (strategy === "median") {
          const nums = nonNull.map(parseNumberCell).filter((n): n is number => n !== null);
          if (nums.length === 0) return null;
          return String(median(nums));
        }
        const m = mode(nonNull.map((v) => v.trim()));
        return m === undefined ? null : String(m);
      });
      rows = rows.map((r) =>
        r.map((c, ci) => {
          if (!isNullCell(c)) return c;
          const fill = fillByCol[ci];
          if (fill === null) return c;
          filled += 1;
          return fill;
        }),
      );
      report.push(
        filled > 0
          ? `Filled ${filled} empty cell${filled === 1 ? "" : "s"} using ${strategy === "value" ? `the value "${value ?? ""}"` : `each column's ${strategy}`}.`
          : `Fill empties (${strategy}): no fillable empty cells found.`,
      );
    }
  }

  if (ops.dropEmptyRows) {
    const before = rows.length;
    rows = rows.filter((r) => !r.every((c) => isNullCell(c)));
    report.push(`Dropped ${before - rows.length} completely empty row${before - rows.length === 1 ? "" : "s"}.`);
  }

  if (ops.dedupeRows) {
    const seen = new Set<string>();
    const before = rows.length;
    rows = rows.filter((r) => {
      const key = JSON.stringify(r);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    report.push(`Removed ${before - rows.length} exact duplicate row${before - rows.length === 1 ? "" : "s"}.`);
  }

  if (ops.dropEmptyColumns) {
    const keep: number[] = [];
    const dropped: string[] = [];
    headers.forEach((h, ci) => {
      if (rows.every((r) => isNullCell(r[ci] ?? ""))) dropped.push(h || `Column ${ci + 1}`);
      else keep.push(ci);
    });
    if (dropped.length > 0) {
      headers = keep.map((i) => headers[i]);
      rows = rows.map((r) => keep.map((i) => r[i] ?? ""));
    }
    report.push(
      dropped.length > 0
        ? `Dropped ${dropped.length} completely empty column${dropped.length === 1 ? "" : "s"}: ${dropped.join(", ")}.`
        : "Drop empty columns: none were completely empty.",
    );
  }

  if (report.length === 0) report.push("No cleaning options were selected — the data is unchanged.");
  return { headers, rows, report };
}

// ---------------------------------------------------------------------------
// Chart helpers (used by ChartBuilder)
// ---------------------------------------------------------------------------

export interface ChartSeries {
  label: string;
  value: number;
}

/** Aggregate a label column + numeric value column into summed series points. */
export function barSeries(headers: string[], rows: string[][], labelCol: number, valueCol: number, maxBars = 30): ChartSeries[] {
  const sums = new Map<string, number>();
  for (const r of rows.slice(0, MAX_ROWS)) {
    const n = parseNumberCell(r[valueCol] ?? "");
    if (n === null) continue;
    const label = (r[labelCol] ?? "").trim() || "(blank)";
    sums.set(label, (sums.get(label) ?? 0) + n);
  }
  return [...sums.entries()].map(([label, value]) => ({ label, value })).slice(0, maxBars);
}

/** Extract numeric (x, y) points from two columns, skipping non-numeric rows. */
export function xyPoints(headers: string[], rows: string[][], xCol: number, yCol: number): Point[] {
  void headers;
  const pts: Point[] = [];
  for (const r of rows.slice(0, MAX_ROWS)) {
    const x = parseNumberCell(r[xCol] ?? "");
    const y = parseNumberCell(r[yCol] ?? "");
    if (x !== null && y !== null) pts.push({ x, y });
  }
  return pts;
}

/** Extract a single numeric column's values in row order (for line charts). */
export function numericColumn(headers: string[], rows: string[][], col: number): number[] {
  void headers;
  const out: number[] = [];
  for (const r of rows.slice(0, MAX_ROWS)) {
    const n = parseNumberCell(r[col] ?? "");
    if (n !== null) out.push(n);
  }
  return out;
}

// Re-exported for callers that want the interpolation percentile.
export { quantileOfSorted };
