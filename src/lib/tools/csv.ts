// CSV Explorer utilities: column statistics and CSV serialization.
// Parsing itself lives in ./json (parseCsv) and is reused as-is.

export type ColumnKind = "number" | "text" | "empty" | "mixed";

export interface ColumnStats {
  name: string;
  index: number;
  kind: ColumnKind;
  rows: number;
  empty: number;
  unique: number;
  min?: number;
  max?: number;
  mean?: number;
  longest?: number;
}

function isNumericCell(v: string): boolean {
  if (v.trim() === "") return false;
  return Number.isFinite(Number(v.replace(/[$,]/g, "")));
}

export function columnStats(headers: string[], rows: string[][]): ColumnStats[] {
  return headers.map((name, index) => {
    const values = rows.map((r) => (r[index] ?? "").trim());
    const nonEmpty = values.filter((v) => v !== "");
    const numeric = nonEmpty.filter(isNumericCell);
    let kind: ColumnKind = "text";
    if (nonEmpty.length === 0) kind = "empty";
    else if (numeric.length === nonEmpty.length) kind = "number";
    else if (numeric.length > 0) kind = "mixed";

    const stats: ColumnStats = {
      name: name || `Column ${index + 1}`,
      index,
      kind,
      rows: values.length,
      empty: values.length - nonEmpty.length,
      unique: new Set(nonEmpty).size,
    };
    if (kind === "number" && numeric.length > 0) {
      const nums = numeric.map((v) => Number(v.replace(/[$,]/g, "")));
      stats.min = Math.min(...nums);
      stats.max = Math.max(...nums);
      stats.mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    }
    if (kind === "text" || kind === "mixed") {
      stats.longest = nonEmpty.reduce((m, v) => Math.max(m, v.length), 0);
    }
    return stats;
  });
}

function escapeCell(v: string): string {
  if (/[",\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
  return v;
}

/** Serialize headers + rows back to CSV text. */
export function rowsToCsv(headers: string[], rows: string[][]): string {
  const lines = [headers.map(escapeCell).join(",")];
  for (const row of rows) lines.push(headers.map((_, i) => escapeCell(row[i] ?? "")).join(","));
  return lines.join("\n");
}

/** Compare two cells for sorting: numbers numerically, everything else as text. */
export function compareCells(a: string, b: string): number {
  const na = Number(a.replace(/[$,]/g, ""));
  const nb = Number(b.replace(/[$,]/g, ""));
  const aNum = a.trim() !== "" && Number.isFinite(na);
  const bNum = b.trim() !== "" && Number.isFinite(nb);
  if (aNum && bNum) return na - nb;
  return a.localeCompare(b, undefined, { numeric: true });
}
