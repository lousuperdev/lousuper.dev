// CODE LAB (TEST TUBE) data: starter exercises for the in-browser code studio.
// Pure data + pure helpers only — execution lives in the component
// (sandboxed iframe for JS/TS, Pyodide Web Worker for Python).

export type CodeLanguage = "javascript" | "typescript" | "python";

export interface Starter {
  id: string;
  language: CodeLanguage;
  title: string;
  brief: string;
  code: string;
  /** Substring the console output must contain for the starter to count as complete. */
  check?: string;
}

export const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
};

export const STARTERS: Starter[] = [
  // ---------------------------------------------------------- JavaScript
  {
    id: "js-hello",
    language: "javascript",
    title: "Hello, Code Lab",
    brief: "Print your first lines with console.log and template literals.",
    code: `const name = "Code Lab";

console.log(\`Hello, \${name}!\`);
console.log("Edit the code, hit Run, and watch this console.");
`,
    check: "Hello, Code Lab!",
  },
  {
    id: "js-fizzbuzz",
    language: "javascript",
    title: "FizzBuzz",
    brief: "The classic interview warm-up: loops, conditionals, and the modulo operator.",
    code: `// Print 1-20. Multiples of 3 -> Fizz, multiples of 5 -> Buzz, both -> FizzBuzz.
for (let n = 1; n <= 20; n++) {
  if (n % 15 === 0) console.log("FizzBuzz");
  else if (n % 3 === 0) console.log("Fizz");
  else if (n % 5 === 0) console.log("Buzz");
  else console.log(n);
}
`,
    check: "FizzBuzz",
  },
  {
    id: "js-palindromes",
    language: "javascript",
    title: "Palindrome Checker",
    brief: "Clean up a string, reverse it, and compare — a tiny text toolkit.",
    code: `function isPalindrome(text) {
  const clean = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const reversed = clean.split("").reverse().join("");
  return clean === reversed;
}

for (const phrase of ["racecar", "hello", "A man a plan a canal Panama"]) {
  console.log(\`\${phrase} -> palindrome: \${isPalindrome(phrase)}\`);
}
`,
    check: "racecar -> palindrome: true",
  },
  {
    id: "js-todo",
    language: "javascript",
    title: "Tiny Project: Console Todo List",
    brief: "Model a todo list with an array of objects, functions, and a summary line.",
    code: `const todos = [];

function addTodo(title) {
  todos.push({ title, done: false });
}

function completeTodo(index) {
  todos[index].done = true;
}

addTodo("Learn variables");
addTodo("Write a loop");
addTodo("Ship a tiny project");
completeTodo(1);

for (const [i, todo] of todos.entries()) {
  console.log(\`\${i + 1}. [\${todo.done ? "x" : " "}] \${todo.title}\`);
}

const doneCount = todos.filter((t) => t.done).length;
console.log(\`\${todos.length} tasks, \${doneCount} done\`);
`,
    check: "3 tasks, 1 done",
  },

  // ---------------------------------------------------------- TypeScript
  {
    id: "ts-hello",
    language: "typescript",
    title: "Hello, Typed World",
    brief: "Your first annotated variables. Types are checked by the editor, stripped before running.",
    code: `const name: string = "TypeScript";
const year: number = 2026;

console.log(\`Hello, \${name}!\`);
console.log(\`Typed, checked, and running in \${year}.\`);
`,
    check: "Hello, TypeScript!",
  },
  {
    id: "ts-fizzbuzz",
    language: "typescript",
    title: "Typed FizzBuzz",
    brief: "FizzBuzz again — this time with a function signature and a return type.",
    code: `function fizzbuzz(limit: number): string[] {
  const out: string[] = [];
  for (let n = 1; n <= limit; n++) {
    if (n % 15 === 0) out.push("FizzBuzz");
    else if (n % 3 === 0) out.push("Fizz");
    else if (n % 5 === 0) out.push("Buzz");
    else out.push(String(n));
  }
  return out;
}

console.log(fizzbuzz(20).join(", "));
`,
    check: "FizzBuzz",
  },
  {
    id: "ts-inventory",
    language: "typescript",
    title: "Typed Inventory Filter",
    brief: "Describe data with an interface, then filter an array of it.",
    code: `interface Product {
  name: string;
  price: number;
  inStock: boolean;
}

const products: Product[] = [
  { name: "Mechanical keyboard", price: 89.99, inStock: true },
  { name: "27-inch monitor", price: 229.0, inStock: false },
  { name: "USB-C hub", price: 39.5, inStock: true },
];

const available = products.filter((p) => p.inStock);

console.log("In stock:");
for (const p of available) {
  console.log(\`- \${p.name}: $\${p.price.toFixed(2)}\`);
}
console.log(\`\${available.length} of \${products.length} products available\`);
`,
    check: "2 of 3 products available",
  },
  {
    id: "ts-cart",
    language: "typescript",
    title: "Tiny Project: Shopping Cart Total",
    brief: "A typed cart, a reduce for the total, and a printed receipt.",
    code: `interface CartItem {
  name: string;
  price: number;
  qty: number;
}

const cart: CartItem[] = [
  { name: "Keyboard", price: 49.99, qty: 1 },
  { name: "Mouse pad", price: 12.5, qty: 2 },
  { name: "USB cable", price: 8.25, qty: 1 },
];

for (const item of cart) {
  console.log(\`\${item.qty} x \${item.name} - $\${(item.price * item.qty).toFixed(2)}\`);
}

const total: number = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
console.log(\`Total: $\${total.toFixed(2)}\`);
`,
    check: "Total: $83.24",
  },

  // -------------------------------------------------------------- Python
  {
    id: "py-hello",
    language: "python",
    title: "Hello, Python",
    brief: "Your first print() calls and an f-string — running on real CPython, compiled to WebAssembly.",
    code: `name = "Code Lab"

print(f"Hello, {name}!")
print("Python is running entirely in your browser.")
`,
    check: "Hello, Code Lab!",
  },
  {
    id: "py-fizzbuzz",
    language: "python",
    title: "FizzBuzz",
    brief: "Loops and conditionals, Python style — indentation is the syntax.",
    code: `# Print 1-20. Multiples of 3 -> Fizz, multiples of 5 -> Buzz, both -> FizzBuzz.
for n in range(1, 21):
    if n % 15 == 0:
        print("FizzBuzz")
    elif n % 3 == 0:
        print("Fizz")
    elif n % 5 == 0:
        print("Buzz")
    else:
        print(n)
`,
    check: "FizzBuzz",
  },
  {
    id: "py-vowels",
    language: "python",
    title: "Vowel Counter",
    brief: "A function, a generator expression, and sum() doing the counting.",
    code: `def count_vowels(text):
    return sum(1 for ch in text.lower() if ch in "aeiou")


sentence = "The quick brown fox jumps over the lazy dog"
print(f"Sentence: {sentence}")
print(f"Vowels: {count_vowels(sentence)}")
`,
    check: "Vowels: 11",
  },
  {
    id: "py-wordfreq",
    language: "python",
    title: "Tiny Project: Word Frequency Counter",
    brief: "Count word frequencies with collections.Counter and print a ranked report.",
    code: `from collections import Counter

text = "the cat sat on the mat and the cat purred"
counts = Counter(text.split())

for word, count in counts.most_common():
    print(f"{word}: {count}")

print(f"{len(counts)} unique words")
`,
    check: "the: 3",
  },
  {
    id: "py-numpy",
    language: "python",
    title: "NumPy in the Browser",
    brief: "Real NumPy, loaded on demand from the CDN: array math and statistics in a few lines.",
    code: `import numpy as np

scores = np.array([1, 2, 3, 4, 5, 6, 7])

print(f"Scores: {scores}")
print(f"Doubled: {scores * 2}")
print(f"Mean: {scores.mean()}")
print(f"Max: {scores.max()}")
`,
    check: "Mean: 4.0",
  },
  {
    id: "py-pandas",
    language: "python",
    title: "Pandas Word Count",
    brief: "Build a tiny DataFrame from a dict and rank values with value_counts().",
    code: `import pandas as pd

df = pd.DataFrame({"word": ["neon", "arcade", "neon", "code", "arcade", "neon"]})
counts = df["word"].value_counts()

print(counts)
print(f"Top word: {counts.index[0]} ({counts.iloc[0]})")
`,
    check: "Top word: neon (3)",
  },
];

/** Starters for one language, in curriculum order. */
export function startersFor(language: CodeLanguage): Starter[] {
  return STARTERS.filter((s) => s.language === language);
}

/**
 * A starter counts as complete when its check substring appears in the
 * console output. With no check defined, any non-empty output counts.
 */
export function outputMatches(output: string, check?: string): boolean {
  if (!check) return output.trim().length > 0;
  return output.includes(check);
}
