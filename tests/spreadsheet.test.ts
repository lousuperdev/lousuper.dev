// Wave 4 — Spreadsheet & Database helpers.
// Every expectation below is hand-computed and documented inline; the
// formula engine choices under test are:
//   * ^ is LEFT-associative, matching Excel: 2^3^2 = (2^3)^2 = 64.
//   * Dates are ISO strings ("2026-01-15"), not Excel serial numbers.
//   * SQL booleans: postgres TRUE/FALSE; mysql/sqlite 1/0.

import { describe, expect, it } from "vitest";
import {
  ERR_CYCLE,
  ERR_DIV0,
  ERR_NA,
  ERR_NAME,
  ERR_NUM,
  ERR_REF,
  ERR_VALUE,
  buildPivot,
  csvToSql,
  diffTables,
  evaluateSheet,
  schemaToDdl,
  sheetFromCsv,
  sheetToCsv,
  type SheetCells,
} from "@/lib/tools/spreadsheet";

const NOW = new Date(Date.UTC(2026, 0, 15, 12, 0, 0)); // 2026-01-15T12:00:00Z

function val(cells: SheetCells, ref: string, now: Date = NOW) {
  return evaluateSheet(cells, now)[ref];
}
function f(formula: string, extra: SheetCells = {}) {
  return val({ ...extra, Z9: formula }, "Z9");
}

// ---------------------------------------------------------------- formulas

describe("formula engine — arithmetic and precedence", () => {
  it("multiplication binds tighter than addition: 2+3*4 = 14", () => {
    expect(f("=2+3*4").value).toBe(14);
  });
  it("parentheses override: (2+3)*4 = 20", () => {
    expect(f("=(2+3)*4").value).toBe(20);
  });
  it("^ is left-associative (Excel semantics): 2^3^2 = (2^3)^2 = 64", () => {
    expect(f("=2^3^2").value).toBe(64);
  });
  it("unary minus and subtraction: -3+10-4 = 3", () => {
    expect(f("=-3+10-4").value).toBe(3);
  });
  it("percent postfix: 50% = 0.5 and 200*10% = 20", () => {
    expect(f("=50%").value).toBe(0.5);
    expect(f("=200*10%").value).toBe(20);
  });
  it("binary % is modulo when an operand follows: 10%3 = 1", () => {
    expect(f("=10%3").value).toBe(1);
  });
  it("string concatenation with &: \"foo\" & \"bar\" = foobar", () => {
    expect(f('="foo"&"bar"').value).toBe("foobar");
    expect(f('="n="&42').value).toBe("n=42");
  });
  it("comparisons produce TRUE/FALSE and are case-insensitive for text", () => {
    expect(f("=1<2").value).toBe(true);
    expect(f("=2<=1").value).toBe(false);
    expect(f('="a"="A"').value).toBe(true);
    expect(f("=3<>3").value).toBe(false);
    expect(f("=5>=5").value).toBe(true);
  });
  it("absolute refs behave like plain refs: $A$1 = A1", () => {
    expect(f("=$A$1*2", { A1: "21" }).value).toBe(42);
  });
});

describe("formula engine — aggregate functions over ranges", () => {
  // A1=10, A2 blank, A3="x" (text), A4=20
  const sheet: SheetCells = { A1: "10", A3: "x", A4: "20" };
  it("SUM ignores blanks and text: 10+20 = 30", () => {
    expect(f("=SUM(A1:A4)", sheet).value).toBe(30);
  });
  it("AVERAGE divides by the number of numeric cells: 30/2 = 15", () => {
    expect(f("=AVERAGE(A1:A4)", sheet).value).toBe(15);
  });
  it("COUNT counts numbers only: 2", () => {
    expect(f("=COUNT(A1:A4)", sheet).value).toBe(2);
  });
  it("COUNTA counts numbers and text, not blanks: 3", () => {
    expect(f("=COUNTA(A1:A4)", sheet).value).toBe(3);
  });
  it("MIN/MAX over the numeric cells: 10 and 20", () => {
    expect(f("=MIN(A1:A4)", sheet).value).toBe(10);
    expect(f("=MAX(A1:A4)", sheet).value).toBe(20);
  });
  it("AVERAGE of an empty range is #DIV/0!", () => {
    expect(f("=AVERAGE(B1:B3)", sheet).error).toBe(ERR_DIV0);
  });
});

describe("formula engine — logic, lookup, text, criteria", () => {
  it("nested IF picks the right branch", () => {
    expect(f('=IF(1>2,"a",IF(2>1,"b","c"))').value).toBe("b");
    expect(f('=IF(1>2,"a","c")').value).toBe("c");
  });
  it("IFS returns the first true branch", () => {
    expect(f('=IFS(1>2,"a",2>1,"b",TRUE,"c")').value).toBe("b");
  });
  it("AND / OR / NOT", () => {
    expect(f("=AND(1<2,2<3)").value).toBe(true);
    expect(f("=OR(1>2,2<3)").value).toBe(true);
    expect(f("=NOT(TRUE)").value).toBe(false);
  });

  // Lookup table: D1:E3 = (1,"one"), (10,"ten"), (20,"twenty")
  const table: SheetCells = {
    D1: "1", E1: "one", D2: "10", E2: "ten", D3: "20", E3: "twenty",
  };
  it("VLOOKUP exact hit and miss", () => {
    expect(f('=VLOOKUP(10,D1:E3,2,FALSE)', table).value).toBe("ten");
    expect(f('=VLOOKUP(7,D1:E3,2,FALSE)', table).error).toBe(ERR_NA);
  });
  it("VLOOKUP approximate finds the largest key <= lookup: 15 -> ten", () => {
    expect(f('=VLOOKUP(15,D1:E3,2,TRUE)', table).value).toBe("ten");
  });
  it("XLOOKUP exact, with and without if_not_found", () => {
    expect(f('=XLOOKUP(20,D1:D3,E1:E3)', table).value).toBe("twenty");
    expect(f('=XLOOKUP(99,D1:D3,E1:E3,"missing")', table).value).toBe("missing");
    expect(f('=XLOOKUP(99,D1:D3,E1:E3)', table).error).toBe(ERR_NA);
  });
  it("INDEX/MATCH combo: MATCH finds row 2, INDEX reads it", () => {
    const data: SheetCells = { A1: "10", A2: "20", A3: "30" };
    expect(f("=MATCH(20,A1:A3,0)", data).value).toBe(2);
    expect(f("=INDEX(A1:A3,MATCH(20,A1:A3,0))", data).value).toBe(20);
    expect(f("=INDEX(A1:A3,3)", data).value).toBe(30);
  });
  it("ROUND family: 2.567 -> 2.57 / 2.57 / 2.56", () => {
    expect(f("=ROUND(2.567,2)").value).toBe(2.57);
    expect(f("=ROUNDUP(2.561,2)").value).toBe(2.57);
    expect(f("=ROUNDDOWN(2.569,2)").value).toBe(2.56);
    expect(f("=ROUND(2.5,0)").value).toBe(3);
  });
  it("text functions", () => {
    expect(f('=LEFT("hello",2)').value).toBe("he");
    expect(f('=RIGHT("hello",2)').value).toBe("lo");
    expect(f('=MID("hello",2,3)').value).toBe("ell");
    expect(f('=LEN("hello")').value).toBe(5);
    expect(f('=UPPER("aBc")').value).toBe("ABC");
    expect(f('=LOWER("aBc")').value).toBe("abc");
    expect(f('=TRIM("  a   b  ")').value).toBe("a b");
    expect(f('=CONCAT("a","b",1)').value).toBe("ab1");
  });
  it("TEXTJOIN joins a range, skipping empties when asked", () => {
    const data: SheetCells = { A1: "a", A3: "c" };
    expect(f('=TEXTJOIN("-",TRUE,A1:A3)', data).value).toBe("a-c");
    expect(f('=TEXTJOIN("-",FALSE,A1:A3)', data).value).toBe("a--c");
  });
  it("math helpers: ABS, SQRT, POWER, MOD, INT, VALUE", () => {
    expect(f("=ABS(-4)").value).toBe(4);
    expect(f("=SQRT(9)").value).toBe(3);
    expect(f("=POWER(2,10)").value).toBe(1024);
    expect(f("=MOD(10,3)").value).toBe(1);
    expect(f("=INT(2.9)").value).toBe(2);
    expect(f('=VALUE("42")').value).toBe(42);
    expect(f("=SQRT(-1)").error).toBe(ERR_NUM);
  });

  // Criteria data: A=region, B=amount
  // North 100, South 50, North 30
  const sales: SheetCells = {
    A1: "North", B1: "100", A2: "South", B2: "50", A3: "North", B3: "30",
  };
  it("SUMIF sums matching rows: North = 100+30 = 130", () => {
    expect(f('=SUMIF(A1:A3,"North",B1:B3)', sales).value).toBe(130);
  });
  it("COUNTIF counts matching rows: North = 2", () => {
    expect(f('=COUNTIF(A1:A3,"North")', sales).value).toBe(2);
  });
  it("AVERAGEIF averages matching rows: North = 130/2 = 65", () => {
    expect(f('=AVERAGEIF(A1:A3,"North",B1:B3)', sales).value).toBe(65);
  });
  it("criteria support operators: amounts > 40 are 100 and 50", () => {
    expect(f('=COUNTIF(B1:B3,">40")', sales).value).toBe(2);
    expect(f('=SUMIF(B1:B3,">=50")', sales).value).toBe(150);
  });
});

describe("formula engine — errors and dates", () => {
  it("division by zero is #DIV/0!", () => {
    expect(f("=1/0").error).toBe(ERR_DIV0);
  });
  it("text in arithmetic is #VALUE!", () => {
    expect(f("=A1+1", { A1: "hello" }).error).toBe(ERR_VALUE);
  });
  it("unknown function is #NAME?", () => {
    expect(f("=NOSUCHFN(1)").error).toBe(ERR_NAME);
  });
  it("out-of-grid refs are #REF!", () => {
    expect(f("=A0").error).toBe(ERR_REF);
    expect(f("=AA1").error).toBe(ERR_REF);
    expect(f("=A101").error).toBe(ERR_REF);
  });
  it("circular references are #CYCLE! on both cells", () => {
    const out = evaluateSheet({ A1: "=B1", B1: "=A1" }, NOW);
    expect(out.A1.error).toBe(ERR_CYCLE);
    expect(out.B1.error).toBe(ERR_CYCLE);
  });
  it("IFERROR catches #DIV/0!; ISERROR reports it", () => {
    expect(f('=IFERROR(1/0,"oops")').value).toBe("oops");
    expect(f("=IFERROR(1/1,0)").value).toBe(1);
    expect(f("=ISERROR(1/0)").value).toBe(true);
    expect(f("=ISERROR(1/1)").value).toBe(false);
  });
  it("TODAY() uses the injected clock and returns an ISO date string", () => {
    expect(f("=TODAY()").value).toBe("2026-01-15");
  });
  it("NOW() returns the injected instant as ISO", () => {
    expect(f("=NOW()").value).toBe("2026-01-15T12:00:00.000Z");
  });
  it("DATE builds an ISO date string; impossible dates are #NUM!", () => {
    expect(f("=DATE(2026,2,28)").value).toBe("2026-02-28");
    expect(f("=DATE(2026,2,30)").error).toBe(ERR_NUM);
  });
  it("literal cells: numbers, percents, booleans, text", () => {
    const out = evaluateSheet({ A1: "42", A2: "50%", A3: "TRUE", A4: "hello" }, NOW);
    expect(out.A1.value).toBe(42);
    expect(out.A2.value).toBe(0.5);
    expect(out.A3.value).toBe(true);
    expect(out.A4.value).toBe("hello");
  });
  it("sheet CSV round trip evaluates formulas to values", () => {
    const { cells } = sheetFromCsv("a,b\n1,2\n3,=A2+B2");
    // Row 3 in CSV terms is sheet row 3: A3=3, B3 = A2+B2 = 1+2 = 3
    const csv = sheetToCsv(cells, NOW);
    expect(csv).toBe("a,b\n1,2\n3,3");
  });
});

// ------------------------------------------------------------------- pivot

describe("buildPivot", () => {
  // Hand-computed from this fixture:
  //        Widgets  Gadgets  Total
  // North    150       80     230
  // South    150       60     210
  // East       —      200     200
  // Total    300      340     640
  const rows = [
    ["region", "product", "amount"],
    ["North", "Widgets", "120"],
    ["North", "Gadgets", "80"],
    ["South", "Widgets", "150"],
    ["South", "Gadgets", "60"],
    ["North", "Widgets", "30"],
    ["East", "Gadgets", "200"],
  ];
  it("sums with row/col/grand totals", () => {
    const p = buildPivot(rows, { rowField: "region", colField: "product", valueField: "amount", agg: "sum" });
    expect(p.rowKeys).toEqual(["North", "South", "East"]);
    expect(p.colKeys).toEqual(["Widgets", "Gadgets"]);
    expect(p.cells).toEqual([
      [150, 80],
      [150, 60],
      [null, 200],
    ]);
    expect(p.rowTotals).toEqual([230, 210, 200]);
    expect(p.colTotals).toEqual([300, 340]);
    expect(p.grandTotal).toBe(640);
    expect(p.skipped).toBe(0);
  });
  it("counts rows per bucket (North=3, South=2, East=1, grand=6)", () => {
    const p = buildPivot(rows, { rowField: "region", colField: "product", agg: "count" });
    expect(p.cells[0]).toEqual([2, 1]);
    expect(p.rowTotals).toEqual([3, 2, 1]);
    expect(p.grandTotal).toBe(6);
  });
  it("averages: North Widgets = (120+30)/2 = 75", () => {
    const p = buildPivot(rows, { rowField: "region", colField: "product", valueField: "amount", agg: "average" });
    expect(p.cells[0][0]).toBe(75);
    expect(p.cells[2][1]).toBe(200);
  });
  it("min/max: North Widgets min 30, max 120", () => {
    const mn = buildPivot(rows, { rowField: "region", colField: "product", valueField: "amount", agg: "min" });
    const mx = buildPivot(rows, { rowField: "region", colField: "product", valueField: "amount", agg: "max" });
    expect(mn.cells[0][0]).toBe(30);
    expect(mx.cells[0][0]).toBe(120);
  });
  it("non-numeric values are skipped and reported, currency parses leniently", () => {
    const messy = [
      ["region", "amount"],
      ["North", "$1,000"],
      ["North", "abc"],
      ["North", ""],
      ["South", "50"],
    ];
    const p = buildPivot(messy, { rowField: "region", valueField: "amount", agg: "sum" });
    expect(p.rowTotals).toEqual([1000, 50]);
    expect(p.grandTotal).toBe(1050);
    expect(p.skipped).toBe(1); // "abc" only; the blank is absent data, not a bad value
  });
  it("degenerate inputs throw plain-English errors", () => {
    expect(() => buildPivot([], { rowField: "x", agg: "count" })).toThrow(/empty/);
    expect(() => buildPivot([["a"]], { rowField: "a", agg: "count" })).toThrow(/no data rows/);
    expect(() => buildPivot(rows, { rowField: "nope", agg: "count" })).toThrow(/not one of the columns/);
  });
});

// ---------------------------------------------------------------- csvToSql

describe("csvToSql", () => {
  const csv = "id,name,price,active,note\n1,O'Brien,49.99,true,\n2,Lamp,25,false,NULL";
  it("postgres: double-quote identifiers, '' escaping, TRUE, NULL", () => {
    const r = csvToSql(csv, { table: "products", dialect: "postgres" });
    expect(r.sql).toContain('INSERT INTO "products" ("id", "name", "price", "active", "note") VALUES');
    expect(r.sql).toContain("(1, 'O''Brien', 49.99, TRUE, NULL)");
    expect(r.sql).toContain("(2, 'Lamp', 25, FALSE, NULL)");
    expect(r.rowCount).toBe(2);
  });
  it("mysql: backtick identifiers, backslash escaping, booleans as 1/0", () => {
    const r = csvToSql(csv, { table: "products", dialect: "mysql" });
    expect(r.sql).toContain("INSERT INTO `products` (`id`, `name`)".slice(0, 28));
    expect(r.sql).toContain("(1, 'O\\'Brien', 49.99, 1, NULL)");
    expect(r.sql).toContain("(2, 'Lamp', 25, 0, NULL)");
  });
  it("sqlite: double-quote identifiers, '' escaping, booleans as 1/0", () => {
    const r = csvToSql(csv, { table: "products", dialect: "sqlite" });
    expect(r.sql).toContain("(1, 'O''Brien', 49.99, 1, NULL)");
  });
  it("emptyAsNull=false keeps empty strings as ''", () => {
    const r = csvToSql("a,b\n1,", { table: "t", dialect: "postgres", emptyAsNull: false });
    expect(r.sql).toContain("(1, '')");
  });
  it("batching: 5 rows at batchSize 2 make 3 statements", () => {
    const five = "n\n1\n2\n3\n4\n5";
    const r = csvToSql(five, { table: "nums", dialect: "sqlite", batchSize: 2 });
    expect(r.statements).toHaveLength(3);
    expect(r.statements[0]).toContain("(1),\n(2);");
    expect(r.statements[2]).toContain("(5);");
  });
  it("invalid table names are rejected in plain English", () => {
    expect(() => csvToSql(csv, { table: "my table; DROP", dialect: "postgres" })).toThrow(/not safe to use/);
    expect(() => csvToSql(csv, { table: "9lives", dialect: "postgres" })).toThrow(/not safe to use/);
  });
  it("empty input is a plain-English error, not a crash", () => {
    expect(() => csvToSql("", { table: "t", dialect: "postgres" })).toThrow(/Nothing to convert/);
    expect(() => csvToSql("a,b", { table: "t", dialect: "postgres" })).toThrow(/no data rows/);
  });
});

// --------------------------------------------------------------- diffTables

describe("diffTables", () => {
  const a = "sku,name,price\nA1,Chair,50\nA2,Lamp,25\nA3,Desk,200\nA4,Stool,40";
  const b = "sku,name,price\nA1,Chair,55\nA2,Lamp,25\nA3,Desk,200\nA5,Rug,90";
  it("added / removed / changed / unchanged all exercised", () => {
    const d = diffTables(a, b, "sku");
    expect(d.added).toEqual([{ sku: "A5", name: "Rug", price: "90" }]);
    expect(d.removed).toEqual([{ sku: "A4", name: "Stool", price: "40" }]);
    expect(d.changed).toEqual([{ key: "A1", changes: [{ column: "price", from: "50", to: "55" }] }]);
    expect(d.unchangedCount).toBe(2); // A2 and A3
  });
  it("identical tables diff to nothing", () => {
    const d = diffTables(a, a, "sku");
    expect(d.added).toHaveLength(0);
    expect(d.removed).toHaveLength(0);
    expect(d.changed).toHaveLength(0);
    expect(d.unchangedCount).toBe(4);
  });
  it("duplicate keys and missing key columns are plain-English errors", () => {
    expect(() => diffTables("sku\nA1\nA1", b, "sku")).toThrow(/more than once/);
    expect(() => diffTables(a, b, "nope")).toThrow(/no column called "nope"/);
  });
});

// ------------------------------------------------------------- schemaToDdl

describe("schemaToDdl", () => {
  const schema = [
    {
      name: "users",
      columns: [
        { name: "id", type: "SERIAL" as const, primaryKey: true },
        { name: "email", type: "VARCHAR" as const, length: 255, notNull: true, unique: true },
        { name: "admin", type: "BOOLEAN" as const, default: "false" },
      ],
    },
    {
      name: "orders",
      columns: [
        { name: "id", type: "SERIAL" as const, primaryKey: true },
        { name: "total", type: "REAL" as const, notNull: true, default: "0" },
      ],
    },
  ];
  it("postgres: SERIAL stays SERIAL, double-quoted identifiers", () => {
    const ddl = schemaToDdl(schema, "postgres");
    expect(ddl).toContain('CREATE TABLE "users"');
    expect(ddl).toContain('"id" SERIAL PRIMARY KEY');
    expect(ddl).toContain('"email" VARCHAR(255) NOT NULL UNIQUE');
    expect(ddl).toContain('"admin" BOOLEAN DEFAULT false');
    expect(ddl).toContain('CREATE TABLE "orders"');
  });
  it("mysql: SERIAL becomes INT AUTO_INCREMENT, backticks, BOOLEAN -> TINYINT(1)", () => {
    const ddl = schemaToDdl(schema, "mysql");
    expect(ddl).toContain("CREATE TABLE `users`");
    expect(ddl).toContain("`id` INT AUTO_INCREMENT PRIMARY KEY");
    expect(ddl).toContain("`admin` TINYINT(1) DEFAULT 0");
  });
  it("sqlite: SERIAL becomes INTEGER PRIMARY KEY AUTOINCREMENT", () => {
    const ddl = schemaToDdl(schema, "sqlite");
    expect(ddl).toContain('CREATE TABLE "users"');
    expect(ddl).toContain('"id" INTEGER PRIMARY KEY AUTOINCREMENT');
    expect(ddl).toContain('"admin" BOOLEAN DEFAULT 0');
  });
  it("bad names and empty schemas are plain-English errors", () => {
    expect(() => schemaToDdl([], "postgres")).toThrow(/at least one table/);
    expect(() => schemaToDdl([{ name: "bad name", columns: [{ name: "x", type: "TEXT" }] }], "postgres")).toThrow(/not safe to use/);
  });
});
