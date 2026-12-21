// Basic SQL formatter: keyword casing, clause line breaks, indentation.
// Intentionally lightweight — handles common SELECT/INSERT/UPDATE/DELETE/DDL shapes.

const KEYWORDS = [
  "SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET",
  "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE TABLE", "DROP TABLE",
  "ALTER TABLE", "ADD COLUMN", "JOIN", "LEFT JOIN", "RIGHT JOIN", "INNER JOIN",
  "FULL OUTER JOIN", "CROSS JOIN", "ON", "AND", "OR", "NOT", "IN", "IS NULL",
  "IS NOT NULL", "LIKE", "BETWEEN", "CASE", "WHEN", "THEN", "ELSE", "END", "AS",
  "DISTINCT", "UNION", "UNION ALL", "EXCEPT", "INTERSECT", "WITH", "RETURNING",
  "PRIMARY KEY", "FOREIGN KEY", "REFERENCES", "NOT NULL", "DEFAULT", "COUNT",
  "SUM", "AVG", "MIN", "MAX", "EXISTS",
];

const CLAUSE_STARTERS = [
  "SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET",
  "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE", "UNION", "UNION ALL",
  "LEFT JOIN", "RIGHT JOIN", "INNER JOIN", "FULL OUTER JOIN", "CROSS JOIN", "JOIN",
  "RETURNING", "WITH",
];

export function formatSql(sql: string): string {
  // Protect string literals, quoted identifiers, and comments FIRST:
  // keywords inside them must never be re-cased or line-broken, or the
  // formatted output would be different SQL than the input.
  const protectedSegs: string[] = [];
  const shielded = sql.replace(
    /'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|--[^\n]*|\/\*[\s\S]*?\*\//g,
    (seg) => {
      protectedSegs.push(seg);
      return `\u0001${protectedSegs.length - 1}\u0002`;
    }
  );
  let out = shielded.replace(/\s+/g, " ").trim();
  // Normalize keyword casing first (word-boundary, longest first to catch multi-word).
  const sorted = [...KEYWORDS].sort((a, b) => b.length - a.length);
  for (const kw of sorted) {
    const re = new RegExp(`\\b${kw.replace(/ /g, "\\s+")}\\b`, "gi");
    out = out.replace(re, kw);
  }
  // Break lines before clause starters.
  const clauseRe = new RegExp(`\\s+(${CLAUSE_STARTERS.map((c) => c.replace(/ /g, "\\s+")).join("|")})\\b`, "g");
  out = out.replace(clauseRe, "\n$1");
  // Indent AND/OR under WHERE.
  out = out.replace(/\s+(AND|OR)\s+/g, "\n  $1 ");
  // One selected column per line when a simple list is present.
  out = out.replace(/^(SELECT)\s+(DISTINCT\s+)?([^]+?)(?=\nFROM\b|$)/m, (_m, sel, distinct, cols) => {
    const list = String(cols)
      .split(",")
      .map((c: string) => c.trim())
      .filter(Boolean);
    if (list.length <= 1) return `${sel} ${distinct ?? ""}${cols}`;
    return `${sel} ${distinct ?? ""}\n  ${list.join(",\n  ")}`;
  });
  return out
    .trim()
    .replace(/\u0001(\d+)\u0002/g, (_m, i) => protectedSegs[Number(i)] ?? "");
}

export function minifySql(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}
