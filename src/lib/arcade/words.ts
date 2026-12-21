// Word games — Hangman, Anagram Scramble, and Word Search, all fed by
// one small word list of everyday English vocabulary written for this
// Arcade (common words are facts of the language; the list itself is an
// original selection, not a copy of any published dictionary list).

import { randInt, shuffled, type Rng } from "./rng";

export const WORDS: string[] = [
  "apple", "bridge", "candle", "dolphin", "engine", "forest", "garden", "harbor",
  "island", "jacket", "kitten", "ladder", "market", "needle", "ocean", "pencil",
  "quilt", "river", "saddle", "temple", "uncle", "valley", "window", "yellow",
  "zebra", "anchor", "basket", "camera", "desert", "eagle", "falcon", "glacier",
  "hammer", "igloo", "jungle", "koala", "lemon", "magnet", "napkin", "orchard",
  "palace", "quartz", "rocket", "sunset", "tiger", "umbrella", "violet", "walnut",
  "yogurt", "zipper", "banana", "castle", "dragon", "emerald", "feather", "guitar",
  "helmet", "inkwell", "jewel", "kettle", "lantern", "mirror", "nectar", "onyx",
  "parrot", "quiver", "ribbon", "sailor", "tulip", "urban", "velvet", "willow",
  "yonder", "zephyr", "arcade", "breeze", "compass", "dune", "ember", "fjord",
  "grove", "haven", "isle", "jade", "karma", "lagoon", "meadow", "nomad",
  "oasis", "peak", "quest", "reef", "summit", "tide", "unity", "vista",
  "wander", "yonks", "zenith", "atlas", "birch", "cedar", "delta", "elm",
  "flint", "granite", "heron", "iris", "juniper", "krill", "larch", "maple",
  "north", "otter", "pine", "quart", "rowan", "spruce", "thorn", "umber",
  "viper", "wren", "yew", "zinc", "baker", "carver", "diver", "elder",
  "farmer", "glider", "hunter", "idler", "joiner", "keeper", "leader", "maker",
  "nurse", "owner", "painter", "rider", "singer", "tailor", "usher", "voter",
  "writer", "yonker", "zonal", "amber", "bronze", "copper", "denim", "ebony",
  "flannel", "ginger", "hazel", "ivory", "jasper", "khaki", "linen", "marble",
  "nickel", "olive", "pearl", "russet", "sable", "topaz", "ultra", "vapor",
];

export function pickWord(rng: Rng, minLen = 4, maxLen = 8): string {
  const pool = WORDS.filter((w) => w.length >= minLen && w.length <= maxLen);
  return pool[Math.floor(rng() * pool.length)];
}

// ============================================================ HANGMAN

export const HANGMAN_MAX_WRONG = 6;

export interface HangmanState {
  word: string;
  guessed: string[];
}

export function hangmanWrong(s: HangmanState): number {
  return s.guessed.filter((g) => !s.word.includes(g)).length;
}

export function hangmanStatus(s: HangmanState): "playing" | "won" | "lost" {
  if (s.word.split("").every((ch) => s.guessed.includes(ch))) return "won";
  if (hangmanWrong(s) >= HANGMAN_MAX_WRONG) return "lost";
  return "playing";
}

export function hangmanGuess(s: HangmanState, letter: string): HangmanState {
  const l = letter.toLowerCase();
  if (!/^[a-z]$/.test(l) || s.guessed.includes(l) || hangmanStatus(s) !== "playing") return s;
  return { ...s, guessed: [...s.guessed, l] };
}

export function hangmanMask(s: HangmanState): string {
  return s.word
    .split("")
    .map((ch) => (s.guessed.includes(ch) ? ch : "_"))
    .join(" ");
}

// ============================================================ ANAGRAM SCRAMBLE

export function scrambleWord(word: string, rng: Rng): string {
  if (word.length < 2) return word;
  for (let attempt = 0; attempt < 12; attempt++) {
    const out = shuffled(word.split(""), rng).join("");
    if (out !== word) return out;
  }
  // Last resort: rotate by one — always different for length ≥ 2 with a
  // repeated-letter exception the caller avoids by word choice.
  return word.slice(1) + word[0];
}

/** All dictionary words a set of letters can spell (length ≥ 3), for the
    "how many can you find" anagram rounds. */
export function anagramsOf(letters: string): string[] {
  const counts = new Map<string, number>();
  for (const ch of letters) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return WORDS.filter((w) => {
    if (w.length < 3 || w.length > letters.length) return false;
    const need = new Map<string, number>();
    for (const ch of w) need.set(ch, (need.get(ch) ?? 0) + 1);
    for (const [ch, n] of need) if ((counts.get(ch) ?? 0) < n) return false;
    return true;
  }).sort((a, b) => b.length - a.length || a.localeCompare(b));
}

// ============================================================ WORD SEARCH

export interface PlacedWord {
  word: string;
  /** Cell indices the word occupies, in reading order. */
  cells: number[];
}

export interface WordSearchPuzzle {
  size: number;
  grid: string[];
  placed: PlacedWord[];
}

const WS_DIRS: [number, number][] = [
  [0, 1], [1, 0], [1, 1], [1, -1],
];

export function generateWordSearch(rng: Rng, words: string[], size = 10): WordSearchPuzzle {
  const grid: (string | null)[] = Array(size * size).fill(null);
  const placed: PlacedWord[] = [];
  const candidates = shuffled(words, rng);
  for (const wordRaw of candidates) {
    if (placed.length >= 8) break;
    const word = wordRaw.toUpperCase();
    if (word.length > size) continue;
    let done = false;
    for (let attempt = 0; attempt < 60 && !done; attempt++) {
      const [dr, dc] = WS_DIRS[Math.floor(rng() * WS_DIRS.length)];
      const r0 = randInt(rng, 0, size - 1);
      const c0 = randInt(rng, 0, size - 1);
      const rEnd = r0 + dr * (word.length - 1);
      const cEnd = c0 + dc * (word.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;
      const cells: number[] = [];
      let ok = true;
      for (let k = 0; k < word.length; k++) {
        const at = (r0 + dr * k) * size + (c0 + dc * k);
        cells.push(at);
        const existing = grid[at];
        if (existing !== null && existing !== word[k]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      cells.forEach((at, k) => (grid[at] = word[k]));
      placed.push({ word, cells });
      done = true;
    }
  }
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const filled = grid.map((v) => v ?? letters[Math.floor(rng() * 26)]);
  return { size, grid: filled, placed };
}

/** The cells of a straight line between two cells (row, column, or
    diagonal), or null when the pair is not a straight line. */
export function lineCells(a: number, b: number, size: number): number[] | null {
  const r1 = Math.floor(a / size);
  const c1 = a % size;
  const r2 = Math.floor(b / size);
  const c2 = b % size;
  const dr = Math.sign(r2 - r1);
  const dc = Math.sign(c2 - c1);
  if (dr === 0 && dc === 0) return [a];
  if (!(dr === 0 || dc === 0 || Math.abs(r2 - r1) === Math.abs(c2 - c1))) return null;
  const steps = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  const out: number[] = [];
  for (let k = 0; k <= steps; k++) out.push((r1 + dr * k) * size + (c1 + dc * k));
  return out;
}

/** Does this selection spell a placed word (either direction)? */
export function matchSelection(puzzle: WordSearchPuzzle, cells: number[]): PlacedWord | null {
  const text = cells.map((c) => puzzle.grid[c]).join("");
  const reversed = [...text].reverse().join("");
  return puzzle.placed.find((p) => p.word === text || p.word === reversed) ?? null;
}
