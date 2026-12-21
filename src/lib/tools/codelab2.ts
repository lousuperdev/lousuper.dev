// CODE LAB expansion — pure logic for SqlPlayground, AstExplorer, and
// SortingVisualizer. No DOM, no React: data definitions, pure comparison /
// summarisation helpers, and sorting step generators. Execution (sql.js,
// acorn) lives in the components; everything here is unit-testable.

// ---------------------------------------------------------------------------
// SQL Playground
// ---------------------------------------------------------------------------

export interface SampleDataset {
  id: string;
  label: string;
  sql: string;
}

export const SAMPLE_DATASETS: SampleDataset[] = [
  {
    id: "employees",
    label: "Employees & Departments",
    sql: `CREATE TABLE departments (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  salary INTEGER NOT NULL,
  hired_year INTEGER NOT NULL
);
INSERT INTO departments (id, name) VALUES
  (1, 'Engineering'),
  (2, 'Sales'),
  (3, 'Marketing');
INSERT INTO employees (id, name, department_id, salary, hired_year) VALUES
  (1, 'Ada Lovelace', 1, 145000, 2019),
  (2, 'Alan Turing', 1, 138000, 2020),
  (3, 'Grace Hopper', 1, 152000, 2018),
  (4, 'Edsger Dijkstra', 1, 131000, 2021),
  (5, 'Mary Jackson', 2, 98000, 2020),
  (6, 'Katherine Johnson', 2, 104000, 2019),
  (7, 'Dorothy Vaughan', 2, 96000, 2022),
  (8, 'Radia Perlman', 3, 112000, 2021),
  (9, 'Vint Cerf', 3, 118000, 2019),
  (10, 'Barbara Liskov', 1, 149000, 2017),
  (11, 'Donald Knuth', 3, 121000, 2020);
`,
  },
  {
    id: "store",
    label: "Store Sales",
    sql: `CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  customer TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  ordered_on TEXT NOT NULL
);
INSERT INTO products (id, name, category, price) VALUES
  (1, 'Mechanical Keyboard', 'Accessories', 89.99),
  (2, 'USB-C Hub', 'Accessories', 39.50),
  (3, '27-inch Monitor', 'Displays', 229.00),
  (4, 'Laptop Stand', 'Accessories', 49.99),
  (5, 'Webcam', 'Accessories', 79.00),
  (6, 'Portable SSD 1TB', 'Storage', 119.99);
INSERT INTO orders (id, product_id, customer, quantity, ordered_on) VALUES
  (1, 1, 'Priya', 2, '2026-01-03'),
  (2, 3, 'Marcus', 1, '2026-01-04'),
  (3, 2, 'Priya', 3, '2026-01-05'),
  (4, 6, 'Sofia', 1, '2026-01-06'),
  (5, 1, 'Diego', 1, '2026-01-07'),
  (6, 4, 'Marcus', 2, '2026-01-08'),
  (7, 5, 'Aisha', 1, '2026-01-09'),
  (8, 3, 'Priya', 2, '2026-01-10'),
  (9, 6, 'Diego', 2, '2026-01-11'),
  (10, 2, 'Sofia', 1, '2026-01-12'),
  (11, 5, 'Marcus', 2, '2026-01-13'),
  (12, 4, 'Aisha', 1, '2026-01-14');
`,
  },
  {
    id: "movies",
    label: "Movies & Actors",
    sql: `CREATE TABLE movies (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  year INTEGER NOT NULL,
  genre TEXT NOT NULL
);
CREATE TABLE actors (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE movie_cast (
  movie_id INTEGER NOT NULL REFERENCES movies(id),
  actor_id INTEGER NOT NULL REFERENCES actors(id),
  role_name TEXT NOT NULL,
  PRIMARY KEY (movie_id, actor_id)
);
INSERT INTO movies (id, title, year, genre) VALUES
  (1, 'The Silent Circuit', 2019, 'Sci-Fi'),
  (2, 'Harbor Lights', 2021, 'Drama'),
  (3, 'Paper Moons', 2018, 'Comedy'),
  (4, 'Night Frequency', 2023, 'Sci-Fi');
INSERT INTO actors (id, name) VALUES
  (1, 'June Park'),
  (2, 'Omar Haddad'),
  (3, 'Lena Fischer'),
  (4, 'Tomás Rivera'),
  (5, 'Nia Thompson');
INSERT INTO movie_cast (movie_id, actor_id, role_name) VALUES
  (1, 1, 'Mira'),
  (1, 2, 'Captain Vale'),
  (2, 3, 'Anna'),
  (2, 5, 'Ruth'),
  (3, 4, 'Felix'),
  (3, 1, 'Bea'),
  (4, 2, 'Dr. Ives'),
  (4, 3, 'Noor');
`,
  },
];

export const DEFAULT_SQL_QUERY = `SELECT e.name, d.name AS department, e.salary
FROM employees e
JOIN departments d ON d.id = e.department_id
ORDER BY e.salary DESC
LIMIT 5;`;

export interface SqlChallenge {
  id: string;
  datasetId: string;
  title: string;
  prompt: string;
  /** Query whose result set the user's result is compared against. */
  checkSql: string;
}

export const SQL_CHALLENGES: SqlChallenge[] = [
  {
    id: "emp-engineering",
    datasetId: "employees",
    title: "Who's in Engineering?",
    prompt: "Return one column: the name of every employee in the Engineering department, ordered by name A–Z.",
    checkSql: `SELECT e.name FROM employees e JOIN departments d ON d.id = e.department_id WHERE d.name = 'Engineering' ORDER BY e.name;`,
  },
  {
    id: "emp-dept-headcount",
    datasetId: "employees",
    title: "Headcount per department",
    prompt: "Return two columns: department name and employee count, one row per department, ordered by department name A–Z.",
    checkSql: `SELECT d.name, COUNT(*) FROM departments d JOIN employees e ON e.department_id = d.id GROUP BY d.name ORDER BY d.name;`,
  },
  {
    id: "store-revenue",
    datasetId: "store",
    title: "Revenue per product",
    prompt: "Return two columns: product name and total revenue (price × quantity summed over its orders), one row per product that has orders, ordered by product name A–Z.",
    checkSql: `SELECT p.name, SUM(p.price * o.quantity) FROM products p JOIN orders o ON o.product_id = p.id GROUP BY p.name ORDER BY p.name;`,
  },
  {
    id: "store-big-customers",
    datasetId: "store",
    title: "Customers with 3+ items",
    prompt: "Return two columns: customer name and total items ordered, only for customers whose total quantity is at least 3, ordered by customer name A–Z.",
    checkSql: `SELECT customer, SUM(quantity) FROM orders GROUP BY customer HAVING SUM(quantity) >= 3 ORDER BY customer;`,
  },
  {
    id: "movies-scifi-cast",
    datasetId: "movies",
    title: "Sci-Fi cast list",
    prompt: "Return one column: the name of every actor who appears in any Sci-Fi movie, with no duplicates, ordered by name A–Z.",
    checkSql: `SELECT DISTINCT a.name FROM actors a JOIN movie_cast mc ON mc.actor_id = a.id JOIN movies m ON m.id = mc.movie_id WHERE m.genre = 'Sci-Fi' ORDER BY a.name;`,
  },
  {
    id: "movies-genre-count",
    datasetId: "movies",
    title: "Movies per genre",
    prompt: "Return two columns: genre and the number of movies in it, one row per genre, ordered by genre A–Z.",
    checkSql: `SELECT genre, COUNT(*) FROM movies GROUP BY genre ORDER BY genre;`,
  },
];

/** Minimal shape shared by sql.js QueryExecResult and plain test fixtures. */
export interface SqlResultSet {
  columns: string[];
  values: unknown[][];
}

function valuesOf(input: unknown): unknown {
  // NB: a result set is a non-array object whose `values` is an array —
  // a bare `"values" in x` check would also match plain arrays, because
  // Array.prototype.values exists.
  const isResultSet = (x: unknown): x is SqlResultSet =>
    x !== null && typeof x === "object" && !Array.isArray(x) && Array.isArray((x as SqlResultSet).values);
  if (Array.isArray(input)) {
    // An array of result sets: compare the values of every set, in order.
    if (input.length > 0 && input.every(isResultSet)) {
      return (input as SqlResultSet[]).map((r) => r.values);
    }
    return input;
  }
  if (isResultSet(input)) {
    return input.values;
  }
  return input;
}

/**
 * Two query results are equal when the JSON of their row values matches
 * exactly (same rows, same order, same values). Column names are ignored —
 * what matters is the data the query returned.
 */
export function resultsEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(valuesOf(a)) === JSON.stringify(valuesOf(b));
}

// ---------------------------------------------------------------------------
// AST Explorer
// ---------------------------------------------------------------------------

export interface NodeSummary {
  type: string;
  /** Scalar [key, printable value] pairs worth showing next to the type. */
  props: [string, string][];
  /** Child AST nodes, keyed by the property they were found under. */
  children: { key: string; node: unknown }[];
}

const HIDDEN_KEYS = new Set(["loc", "range", "start", "end", "type"]);

function isAstNode(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && typeof (value as { type?: unknown }).type === "string";
}

function formatScalar(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (value === null) return "null";
  return String(value);
}

/**
 * Summarise any acorn-style node generically: its type, its scalar props
 * (name / value / operator / kind … — anything that isn't a child node,
 * an array, or position metadata), and its child nodes grouped by key.
 */
export function summarizeNode(node: unknown): NodeSummary {
  if (!isAstNode(node)) {
    return { type: typeof node, props: [], children: [] };
  }
  const props: [string, string][] = [];
  const children: { key: string; node: unknown }[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (HIDDEN_KEYS.has(key)) continue;
    if (isAstNode(value)) {
      children.push({ key, node: value });
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (isAstNode(item)) children.push({ key, node: item });
      }
      if (value.length > 0 && value.every((v) => v === null || typeof v !== "object")) {
        props.push([key, value.map(formatScalar).join(", ")]);
      }
    } else if (value === null || typeof value !== "object") {
      if (value !== undefined) props.push([key, formatScalar(value)]);
    }
    // Non-node objects (e.g. regex payloads) are skipped: not tree children.
  }
  return { type: node.type as string, props, children };
}

export const DEFAULT_JS_SNIPPET = `function greet(name) {
  const message = "Hello, " + name + "!";
  if (name.length > 10) {
    return message.toUpperCase();
  }
  return message;
}

const total = [1, 2, 3].reduce((sum, n) => sum + n, 0);
console.log(greet("Code Lab"), total);
`;

// ---------------------------------------------------------------------------
// Sorting Visualizer
// ---------------------------------------------------------------------------

export type SortAlgorithm = "bubble" | "selection" | "insertion" | "quick" | "merge";

export const SORT_ALGORITHMS: { id: SortAlgorithm; label: string }[] = [
  { id: "bubble", label: "Bubble" },
  { id: "selection", label: "Selection" },
  { id: "insertion", label: "Insertion" },
  { id: "quick", label: "Quick" },
  { id: "merge", label: "Merge" },
];

export interface SortStep {
  /** Snapshot of the whole array at this step. */
  array: number[];
  /** Indices being compared at this step, if any. */
  compared: [number, number] | null;
  /** True when this step moved / wrote a value. */
  swapped: boolean;
}

function bubbleSteps(a: number[], steps: SortStep[]): void {
  for (let end = a.length - 1; end > 0; end--) {
    let anySwap = false;
    for (let j = 0; j < end; j++) {
      const willSwap = a[j] > a[j + 1];
      if (willSwap) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        anySwap = true;
      }
      steps.push({ array: [...a], compared: [j, j + 1], swapped: willSwap });
    }
    if (!anySwap) break;
  }
}

function selectionSteps(a: number[], steps: SortStep[]): void {
  for (let i = 0; i < a.length - 1; i++) {
    let min = i;
    for (let j = i + 1; j < a.length; j++) {
      steps.push({ array: [...a], compared: [min, j], swapped: false });
      if (a[j] < a[min]) min = j;
    }
    if (min !== i) {
      [a[i], a[min]] = [a[min], a[i]];
      steps.push({ array: [...a], compared: [i, min], swapped: true });
    }
  }
}

function insertionSteps(a: number[], steps: SortStep[]): void {
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0) {
      const willShift = a[j] > key;
      steps.push({ array: [...a], compared: [j, j + 1], swapped: willShift });
      if (!willShift) break;
      a[j + 1] = a[j];
      j--;
    }
    if (j + 1 !== i) {
      a[j + 1] = key;
      steps.push({ array: [...a], compared: [j + 1, i], swapped: true });
    }
  }
}

function quickSteps(a: number[], steps: SortStep[]): void {
  const qs = (lo: number, hi: number): void => {
    if (lo >= hi) return;
    const pivot = a[hi];
    let i = lo;
    for (let j = lo; j < hi; j++) {
      const willSwap = a[j] < pivot;
      if (willSwap && i !== j) {
        [a[i], a[j]] = [a[j], a[i]];
        steps.push({ array: [...a], compared: [j, hi], swapped: true });
        i++;
      } else {
        steps.push({ array: [...a], compared: [j, hi], swapped: false });
        if (willSwap) i++;
      }
    }
    if (i !== hi) {
      [a[i], a[hi]] = [a[hi], a[i]];
      steps.push({ array: [...a], compared: [i, hi], swapped: true });
    }
    qs(lo, i - 1);
    qs(i + 1, hi);
  };
  qs(0, a.length - 1);
}

function mergeSteps(a: number[], steps: SortStep[]): void {
  const ms = (lo: number, hi: number): void => {
    if (hi - lo <= 1) return;
    const mid = Math.floor((lo + hi) / 2);
    ms(lo, mid);
    ms(mid, hi);
    const left = a.slice(lo, mid);
    const right = a.slice(mid, hi);
    let i = 0;
    let j = 0;
    let k = lo;
    while (i < left.length && j < right.length) {
      const takeLeft = left[i] <= right[j];
      steps.push({ array: [...a], compared: [lo + i, mid + j], swapped: false });
      a[k] = takeLeft ? left[i++] : right[j++];
      steps.push({ array: [...a], compared: [k, k], swapped: true });
      k++;
    }
    while (i < left.length) {
      a[k] = left[i++];
      steps.push({ array: [...a], compared: [k, k], swapped: true });
      k++;
    }
    while (j < right.length) {
      a[k] = right[j++];
      steps.push({ array: [...a], compared: [k, k], swapped: true });
      k++;
    }
  };
  ms(0, a.length);
}

/**
 * Record every step of sorting `arr` with the chosen algorithm. The input
 * is never mutated; the first step is the untouched starting array and the
 * last step is fully sorted.
 */
export function sortingSteps(algorithm: SortAlgorithm, arr: number[]): SortStep[] {
  const a = [...arr];
  const steps: SortStep[] = [{ array: [...a], compared: null, swapped: false }];
  switch (algorithm) {
    case "bubble":
      bubbleSteps(a, steps);
      break;
    case "selection":
      selectionSteps(a, steps);
      break;
    case "insertion":
      insertionSteps(a, steps);
      break;
    case "quick":
      quickSteps(a, steps);
      break;
    case "merge":
      mergeSteps(a, steps);
      break;
  }
  steps.push({ array: [...a], compared: null, swapped: false });
  return steps;
}

/** Count comparisons and swaps/moves across a recorded step list. */
export function countOps(steps: SortStep[]): { comparisons: number; swaps: number } {
  let comparisons = 0;
  let swaps = 0;
  for (const step of steps) {
    if (step.compared !== null) comparisons++;
    if (step.swapped) swaps++;
  }
  return { comparisons, swaps };
}

/** Deterministic-ish shuffled array of `size` distinct heights (5..100). */
export function shuffledArray(size: number, random: () => number = Math.random): number[] {
  const out = Array.from({ length: size }, (_, i) => Math.round(5 + (95 * (i + 1)) / size));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
