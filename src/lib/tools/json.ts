// JSON utilities: formatting, validation, CSV conversion, TypeScript generation.

export interface JsonResult {
  ok: boolean;
  output: string;
  error?: string;
}

export function formatJson(input: string, indent: number = 2): JsonResult {
  try {
    const parsed = JSON.parse(input);
    return { ok: true, output: JSON.stringify(parsed, null, indent) };
  } catch (e) {
    return { ok: false, output: "", error: e instanceof Error ? e.message : String(e) };
  }
}

export function minifyJson(input: string): JsonResult {
  try {
    const parsed = JSON.parse(input);
    return { ok: true, output: JSON.stringify(parsed) };
  } catch (e) {
    return { ok: false, output: "", error: e instanceof Error ? e.message : String(e) };
  }
}

export function validateJson(input: string): { valid: boolean; error?: string } {
  try {
    JSON.parse(input);
    return { valid: true };
  } catch (e) {
    return { valid: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function flattenValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function csvEscape(s: string): string {
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

/** Convert a JSON array of objects (or a single object) to CSV. */
export function jsonToCsv(input: string): JsonResult {
  try {
    const parsed = JSON.parse(input);
    const rows: Record<string, unknown>[] = Array.isArray(parsed) ? parsed : [parsed];
    if (rows.length === 0) return { ok: true, output: "" };
    if (typeof rows[0] !== "object" || rows[0] === null) {
      return { ok: true, output: rows.map((r) => csvEscape(flattenValue(r))).join("\n") };
    }
    const headers: string[] = [];
    for (const row of rows) {
      for (const k of Object.keys(row)) if (!headers.includes(k)) headers.push(k);
    }
    const lines = [headers.map(csvEscape).join(",")];
    for (const row of rows) {
      lines.push(headers.map((h) => csvEscape(flattenValue(row[h]))).join(","));
    }
    return { ok: true, output: lines.join("\n") };
  } catch (e) {
    return { ok: false, output: "", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Parse CSV text into rows of strings. Handles quoted fields and commas inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/\r\n/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

/** Convert CSV (first row = headers) to a JSON array of objects. */
export function csvToJson(input: string): JsonResult {
  try {
    const rows = parseCsv(input);
    if (rows.length === 0) return { ok: true, output: "[]" };
    const headers = rows[0];
    const out = rows.slice(1).map((r) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => (obj[h] = r[i] ?? ""));
      return obj;
    });
    return { ok: true, output: JSON.stringify(out, null, 2) };
  } catch (e) {
    return { ok: false, output: "", error: e instanceof Error ? e.message : String(e) };
  }
}

function tsType(value: unknown, name: string, interfaces: Map<string, string>): string {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (value.length === 0) return "unknown[]";
    const inner = tsType(value[0], name, interfaces);
    return inner.includes("|") ? `(${inner})[]` : `${inner}[]`;
  }
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "object": {
      const childName = name;
      if (!interfaces.has(childName)) {
        interfaces.set(childName, ""); // reserve to avoid infinite recursion on cycles via JSON (none possible)
        const fields = Object.entries(value as Record<string, unknown>)
          .map(([k, v]) => {
            const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
            const childTypeName =
              childName + k.charAt(0).toUpperCase() + k.slice(1).replace(/[^A-Za-z0-9]/g, "");
            return `  ${safeKey}: ${tsType(v, childTypeName, interfaces)};`;
          })
          .join("\n");
        interfaces.set(childName, `export interface ${childName} {\n${fields}\n}`);
      }
      return childName;
    }
    default:
      return "unknown";
  }
}

/** Generate TypeScript interfaces from a JSON sample. */
export function jsonToTypeScript(input: string, rootName: string = "Root"): JsonResult {
  try {
    const parsed = JSON.parse(input);
    const interfaces = new Map<string, string>();
    const rootType = tsType(parsed, rootName, interfaces);
    let output: string;
    if (Array.isArray(parsed)) {
      const itemName = rootName.endsWith("s") ? rootName.slice(0, -1) : rootName + "Item";
      const inner = new Map<string, string>();
      const t = tsType(parsed[0] ?? {}, itemName, inner);
      output =
        [...inner.values()].filter(Boolean).join("\n\n") +
        `\n\nexport type ${rootName} = ${t === itemName ? itemName : rootType};`;
      if (!inner.size) output = `export type ${rootName} = ${rootType};`;
    } else if (parsed !== null && typeof parsed === "object") {
      output = [...interfaces.values()].filter(Boolean).join("\n\n");
    } else {
      output = `export type ${rootName} = ${rootType};`;
    }
    return { ok: true, output: output.trim() };
  } catch (e) {
    return { ok: false, output: "", error: e instanceof Error ? e.message : String(e) };
  }
}
