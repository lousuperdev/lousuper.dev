// Puzzle games — pure logic for Sudoku, Minefield, Dark Room (lights-out
// class), Codebreaker (mastermind class), Memory Match, and Tile Merge
// (2048 class). Generators are seeded and verified: sudoku puzzles have a
// unique solution by construction, Dark Room boards are solvable by
// construction, and every claim is covered by the test suite.

import { randInt, shuffled, type Rng } from "./rng";

// ============================================================ SUDOKU

export type SudokuGrid = number[]; // 81 cells, 0 = empty

function sudokuLegal(grid: SudokuGrid, at: number, v: number): boolean {
  const r = Math.floor(at / 9);
  const c = at % 9;
  for (let i = 0; i < 9; i++) {
    if (grid[r * 9 + i] === v || grid[i * 9 + c] === v) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (grid[(br + dr) * 9 + (bc + dc)] === v) return false;
    }
  }
  return true;
}

/** Count solutions up to `limit` (2 is enough to prove uniqueness). */
export function countSudokuSolutions(grid: SudokuGrid, limit = 2): number {
  const g = [...grid];
  let count = 0;
  const walk = (): boolean => {
    const at = g.indexOf(0);
    if (at === -1) {
      count++;
      return count >= limit;
    }
    for (let v = 1; v <= 9; v++) {
      if (sudokuLegal(g, at, v)) {
        g[at] = v;
        if (walk()) return true;
        g[at] = 0;
      }
    }
    return false;
  };
  walk();
  return count;
}

export function solveSudoku(grid: SudokuGrid): SudokuGrid | null {
  const g = [...grid];
  const walk = (): boolean => {
    const at = g.indexOf(0);
    if (at === -1) return true;
    for (let v = 1; v <= 9; v++) {
      if (sudokuLegal(g, at, v)) {
        g[at] = v;
        if (walk()) return true;
        g[at] = 0;
      }
    }
    return false;
  };
  return walk() ? g : null;
}

function fullSudoku(rng: Rng): SudokuGrid {
  const g = Array(81).fill(0);
  const walk = (): boolean => {
    const at = g.indexOf(0);
    if (at === -1) return true;
    for (const v of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)) {
      if (sudokuLegal(g, at, v)) {
        g[at] = v;
        if (walk()) return true;
        g[at] = 0;
      }
    }
    return false;
  };
  walk();
  return g;
}

export type SudokuDifficulty = "easy" | "medium" | "hard";
const SUDOKU_HOLES: Record<SudokuDifficulty, number> = { easy: 40, medium: 48, hard: 54 };

export function generateSudoku(rng: Rng, difficulty: SudokuDifficulty): { puzzle: SudokuGrid; solution: SudokuGrid } {
  const solution = fullSudoku(rng);
  const puzzle = [...solution];
  const target = SUDOKU_HOLES[difficulty];
  let holes = 0;
  // Dig in mirrored pairs; keep the dig only while the solution stays unique.
  const order = shuffled(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  );
  for (const at of order) {
    if (holes >= target) break;
    const mirror = 80 - at;
    const cells = mirror === at ? [at] : [at, mirror];
    const saved = cells.map((c) => puzzle[c]);
    if (saved.every((v) => v === 0)) continue;
    cells.forEach((c) => (puzzle[c] = 0));
    if (countSudokuSolutions(puzzle, 2) !== 1) {
      cells.forEach((c, i) => (puzzle[c] = saved[i]));
    } else {
      holes += cells.filter((c) => saved[cells.indexOf(c)] !== 0).length;
    }
  }
  return { puzzle, solution };
}

/** Cells whose value breaks a rule (duplicate in row/col/box), for the
    live conflict highlighting. */
export function sudokuConflicts(grid: SudokuGrid): Set<number> {
  const bad = new Set<number>();
  const groups: number[][] = [];
  for (let r = 0; r < 9; r++) groups.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c++) groups.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const g: number[] = [];
      for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) g.push((br * 3 + dr) * 9 + (bc * 3 + dc));
      groups.push(g);
    }
  }
  for (const g of groups) {
    const seen = new Map<number, number[]>();
    for (const at of g) {
      const v = grid[at];
      if (v === 0) continue;
      seen.set(v, [...(seen.get(v) ?? []), at]);
    }
    for (const cells of seen.values()) if (cells.length > 1) cells.forEach((c) => bad.add(c));
  }
  return bad;
}

// ============================================================ MINEFIELD (minesweeper class)

export interface MinefieldState {
  rows: number;
  cols: number;
  mines: number;
  /** -1 = mine, else adjacent count. Null until the first reveal places them. */
  board: number[] | null;
  revealed: boolean[];
  flagged: boolean[];
  over: boolean;
  won: boolean;
}

export function newMinefield(rows: number, cols: number, mines: number): MinefieldState {
  return {
    rows,
    cols,
    mines,
    board: null,
    revealed: Array(rows * cols).fill(false),
    flagged: Array(rows * cols).fill(false),
    over: false,
    won: false,
  };
}

function neighbors(rows: number, cols: number, at: number): number[] {
  const r = Math.floor(at / cols);
  const c = at % cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
    }
  }
  return out;
}

function placeMines(s: MinefieldState, safeAt: number, rng: Rng): number[] {
  const total = s.rows * s.cols;
  const banned = new Set([safeAt, ...neighbors(s.rows, s.cols, safeAt)]);
  const spots: number[] = [];
  for (let i = 0; i < total; i++) if (!banned.has(i)) spots.push(i);
  const mineSet = new Set(shuffled(spots, rng).slice(0, s.mines));
  const board = Array(total).fill(0);
  for (const m of mineSet) board[m] = -1;
  for (let i = 0; i < total; i++) {
    if (board[i] === -1) continue;
    board[i] = neighbors(s.rows, s.cols, i).filter((n) => board[n] === -1).length;
  }
  return board;
}

export function revealMine(s: MinefieldState, at: number, rng: Rng): MinefieldState {
  if (s.over || s.revealed[at] || s.flagged[at]) return s;
  const board = s.board ?? placeMines(s, at, rng);
  const revealed = [...s.revealed];
  if (board[at] === -1) {
    // Show every mine on the losing reveal.
    board.forEach((v, i) => {
      if (v === -1) revealed[i] = true;
    });
    return { ...s, board, revealed, over: true, won: false };
  }
  const stack = [at];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (revealed[cur] || s.flagged[cur]) continue;
    revealed[cur] = true;
    if (board[cur] === 0) {
      for (const n of neighbors(s.rows, s.cols, cur)) if (!revealed[n]) stack.push(n);
    }
  }
  const won = board.every((v, i) => v === -1 || revealed[i]);
  return { ...s, board, revealed, over: won, won };
}

export function toggleFlag(s: MinefieldState, at: number): MinefieldState {
  if (s.over || s.revealed[at]) return s;
  return { ...s, flagged: s.flagged.map((f, i) => (i === at ? !f : f)) };
}

export const flagsUsed = (s: MinefieldState): number => s.flagged.filter(Boolean).length;

// ============================================================ DARK ROOM (lights-out class)

export type LightsGrid = boolean[]; // 25 cells, true = lit

export function pressLight(grid: LightsGrid, at: number): LightsGrid {
  const next = [...grid];
  const r = Math.floor(at / 5);
  const c = at % 5;
  const flip = (i: number) => (next[i] = !next[i]);
  flip(at);
  if (r > 0) flip(at - 5);
  if (r < 4) flip(at + 5);
  if (c > 0) flip(at - 1);
  if (c < 4) flip(at + 1);
  return next;
}

/** Built by pressing random lights on a dark board, so a solution always
    exists (undo the presses). `presses` is the par for scoring. */
export function generateLights(rng: Rng, presses: number): { grid: LightsGrid; par: number } {
  let grid: LightsGrid = Array(25).fill(false);
  const used = new Set<number>();
  let applied = 0;
  let guard = 0;
  while (applied < presses && guard++ < 500) {
    const at = randInt(rng, 0, 24);
    if (used.has(at)) continue;
    used.add(at);
    grid = pressLight(grid, at);
    applied++;
  }
  // A set of presses can (rarely) cancel out to a dark board — keep
  // pressing fresh cells until the board is genuinely lit.
  while (grid.every((v) => !v) && guard++ < 600) {
    const at = randInt(rng, 0, 24);
    if (used.has(at)) continue;
    used.add(at);
    grid = pressLight(grid, at);
    applied++;
  }
  return { grid, par: applied };
}

export const lightsSolved = (grid: LightsGrid): boolean => grid.every((v) => !v);

// ============================================================ CODEBREAKER (mastermind class)

export const CODE_COLORS = 6;
export const CODE_LENGTH = 4;
export const CODE_MAX_GUESSES = 10;

export function makeCode(rng: Rng): number[] {
  return Array.from({ length: CODE_LENGTH }, () => randInt(rng, 0, CODE_COLORS - 1));
}

export function scoreGuess(code: number[], guess: number[]): { exact: number; partial: number } {
  let exact = 0;
  const codeRest: number[] = [];
  const guessRest: number[] = [];
  code.forEach((v, i) => {
    if (v === guess[i]) exact++;
    else {
      codeRest.push(v);
      guessRest.push(guess[i]);
    }
  });
  let partial = 0;
  const pool = [...codeRest];
  for (const g of guessRest) {
    const at = pool.indexOf(g);
    if (at >= 0) {
      partial++;
      pool.splice(at, 1);
    }
  }
  return { exact, partial };
}

// ============================================================ MEMORY MATCH

export const MEMORY_GLYPHS = ["♠", "♥", "♦", "♣", "★", "●", "▲", "■", "◆", "⬟", "✿", "☾"];

export function memoryDeck(rng: Rng, pairs = 8): string[] {
  const glyphs = shuffled(MEMORY_GLYPHS, rng).slice(0, pairs);
  return shuffled([...glyphs, ...glyphs], rng);
}

// ============================================================ TILE MERGE (2048 class)

export type TileGrid = number[]; // 16 cells, 0 = empty
export type MergeDir = "up" | "down" | "left" | "right";

function slideLine(line: number[]): { line: number[]; gained: number } {
  const tiles = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      const merged = tiles[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { line: out, gained };
}

export function moveTiles(grid: TileGrid, dir: MergeDir): { grid: TileGrid; gained: number; moved: boolean } {
  const next = Array(16).fill(0);
  let gained = 0;
  for (let k = 0; k < 4; k++) {
    // Extract the k-th line in movement order.
    const lineAt = (j: number): number => {
      if (dir === "left") return grid[k * 4 + j];
      if (dir === "right") return grid[k * 4 + (3 - j)];
      if (dir === "up") return grid[j * 4 + k];
      return grid[(3 - j) * 4 + k];
    };
    const line = [0, 1, 2, 3].map(lineAt);
    const slid = slideLine(line);
    gained += slid.gained;
    slid.line.forEach((v, j) => {
      if (dir === "left") next[k * 4 + j] = v;
      else if (dir === "right") next[k * 4 + (3 - j)] = v;
      else if (dir === "up") next[j * 4 + k] = v;
      else next[(3 - j) * 4 + k] = v;
    });
  }
  const moved = next.some((v, i) => v !== grid[i]);
  return { grid: next, gained, moved };
}

export function spawnTile(grid: TileGrid, rng: Rng): TileGrid {
  const empty = grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return grid;
  const next = [...grid];
  next[empty[Math.floor(rng() * empty.length)]] = rng() < 0.9 ? 2 : 4;
  return next;
}

export function tilesCanMove(grid: TileGrid): boolean {
  if (grid.some((v) => v === 0)) return true;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = grid[r * 4 + c];
      if (c < 3 && grid[r * 4 + c + 1] === v) return true;
      if (r < 3 && grid[(r + 1) * 4 + c] === v) return true;
    }
  }
  return false;
}

export const tilesWon = (grid: TileGrid): boolean => grid.some((v) => v >= 2048);
export const tilesScore = (grid: TileGrid): number => Math.max(...grid);
