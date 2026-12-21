// KEYBOARD DERBY math: words-per-minute and accuracy scoring.

export interface TypingScore {
  wpm: number;
  rawWpm: number;
  accuracy: number; // 0–100
  correctChars: number;
  typedChars: number;
  elapsedSeconds: number;
}

/** Standard WPM: one "word" = 5 correct characters, spaces included. */
export function scoreTyping(target: string, typed: string, elapsedMs: number): TypingScore {
  const elapsedSeconds = Math.max(elapsedMs / 1000, 0.001);
  let correct = 0;
  const n = Math.min(target.length, typed.length);
  for (let i = 0; i < n; i++) if (typed[i] === target[i]) correct++;
  const minutes = elapsedSeconds / 60;
  return {
    wpm: Math.round(correct / 5 / minutes),
    rawWpm: Math.round(typed.length / 5 / minutes),
    accuracy: typed.length === 0 ? 100 : Math.round((correct / typed.length) * 100),
    correctChars: correct,
    typedChars: typed.length,
    elapsedSeconds: Math.round(elapsedSeconds * 10) / 10,
  };
}

export const TYPING_SNIPPETS: { label: string; code: string }[] = [
  { label: "JavaScript — array pipeline", code: "const total = items.filter((i) => i.active).map((i) => i.price).reduce((a, b) => a + b, 0);" },
  { label: "TypeScript — interface", code: "interface User { id: number; name: string; roles: string[]; active?: boolean }" },
  { label: "Python — comprehension", code: "squares = [x * x for x in range(10) if x % 2 == 0]" },
  { label: "Rust — main", code: 'fn main() { let name = "world"; println!("hello, {name}"); }' },
  { label: "Go — error handling", code: 'if err != nil { log.Fatalf("failed: %v", err) }' },
  { label: "Shell — find and count", code: "find . -name '*.ts' -type f | wc -l" },
  { label: "SQL — grouped query", code: "SELECT role, COUNT(*) FROM users GROUP BY role ORDER BY 2 DESC;" },
  { label: "CSS — flex centering", code: ".box { display: flex; align-items: center; justify-content: center; }" },
];
