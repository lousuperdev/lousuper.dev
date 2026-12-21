// Sellers arcade — pure game logic for MARGIN PANIC and STOCKROOM
// STACKER. Original games written for this workshop. The stacker uses
// our own piece set (mostly five-block warehouse shapes) and an amber
// palette drawn from the workshop color #ffd166 — no other game's
// assets, names, or piece set.

import { r2 } from "./marketplace";

// ============================================================ MARGIN PANIC
// Run a market stall: customers offer a price for an item whose cost you
// know. Accept good offers, reject bad ones, beat the clock. Both kinds
// of mistake cost a life — taking a loss, and turning away real profit.

export interface StallItem {
  name: string;
  cost: number;
}

export const STALL_ITEMS: StallItem[] = [
  { name: "Speckled stoneware mug", cost: 9 },
  { name: "Vintage band tee", cost: 14 },
  { name: "Hand-poured soy candle", cost: 6 },
  { name: "Leather wallet", cost: 22 },
  { name: "Brass table lamp", cost: 31 },
  { name: "Wool throw blanket", cost: 26 },
  { name: "Enamel pin set", cost: 4 },
  { name: "Cast-iron skillet", cost: 28 },
  { name: "Silk scarf", cost: 17 },
  { name: "Wooden toy train", cost: 12 },
  { name: "Film camera strap", cost: 11 },
  { name: "Ceramic planter", cost: 8 },
  { name: "Denim jacket", cost: 35 },
  { name: "Vinyl record — jazz", cost: 15 },
  { name: "Beeswax wrap set", cost: 5 },
  { name: "Copper kettle", cost: 42 },
];

export interface Offer {
  item: StallItem;
  offer: number;
  /** Lowest price that meets the stall's margin target. */
  minPrice: number;
}

export type OfferKind = "good" | "thin" | "bad";

/** marginPct like 25 means "aim to sell at cost + 25% or better". */
export function makeOffer(rand: () => number, marginPct: number, wave: number): Offer {
  const item = STALL_ITEMS[Math.floor(rand() * STALL_ITEMS.length)];
  // Offers cluster around cost: some generous, some insulting. Higher
  // waves bring more lowballs.
  const lowballChance = Math.min(0.45, 0.3 + wave * 0.02);
  const roll = rand();
  let factor: number;
  if (roll < lowballChance) factor = 0.55 + rand() * 0.4; // below cost
  else if (roll < 0.75) factor = 1.0 + rand() * (marginPct / 100); // at cost → just under target
  else factor = (1 + marginPct / 100) + rand() * 0.6; // meets/beats target
  const offer = Math.max(1, Math.round(item.cost * factor));
  return { item, offer, minPrice: r2(item.cost * (1 + marginPct / 100)) };
}

export function classifyOffer(offer: Offer): OfferKind {
  if (offer.offer >= offer.minPrice) return "good";
  if (offer.offer >= offer.item.cost) return "thin";
  return "bad";
}

export interface JudgeResult {
  kind: OfferKind;
  /** Score change (profit banked, negative when a loss was taken). */
  delta: number;
  /** Lives lost by this decision. */
  livesLost: number;
  message: string;
}

export function judgeOffer(offer: Offer, action: "accept" | "reject"): JudgeResult {
  const kind = classifyOffer(offer);
  const profit = r2(offer.offer - offer.item.cost);
  if (action === "accept") {
    if (kind === "bad") {
      return { kind, delta: profit, livesLost: 1, message: `Sold at a ${Math.abs(profit).toFixed(0)} loss — that one stings.` };
    }
    if (kind === "thin") {
      return { kind, delta: profit, livesLost: 0, message: `Thin deal banked: +$${profit.toFixed(0)}. Under target, but no loss.` };
    }
    return { kind, delta: profit, livesLost: 0, message: `Good deal! +$${profit.toFixed(0)} banked.` };
  }
  // reject
  if (kind === "good") {
    return { kind, delta: 0, livesLost: 1, message: `You turned away a $${profit.toFixed(0)} profit. The next stall took it.` };
  }
  if (kind === "bad") {
    return { kind, delta: 2, livesLost: 0, message: "Lowball dodged. +$2 sharp-eye bonus." };
  }
  return { kind, delta: 0, livesLost: 0, message: "Passed on a thin deal. Fair enough." };
}

/** Milliseconds per customer, shrinking as waves advance. */
export function panicClockMs(wave: number): number {
  return Math.max(1600, 4200 - (wave - 1) * 350);
}

// ======================================================= STOCKROOM STACKER
// Stack falling warehouse shapes on a 10-wide stockroom floor. Our own
// piece set: five-block pentomino-style warehouse shapes plus one crate.

export const STACK_COLS = 10;
export const STACK_ROWS = 18;

export interface StackPiece {
  id: string;
  name: string;
  color: string;
  /** Filled cells as [x, y] inside the piece's bounding box. */
  cells: [number, number][];
  width: number;
  height: number;
}

function piece(id: string, name: string, color: string, rows: string[]): StackPiece {
  const cells: [number, number][] = [];
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === "#") cells.push([x, y]);
    });
  });
  return { id, name, color, cells, width: rows[0].length, height: rows.length };
}

export const STACK_PIECES: StackPiece[] = [
  piece("crate", "Crate", "#ffd166", ["##", "##"]),
  piece("beam", "Beam", "#ffb703", ["#####"]),
  piece("forklift", "Forklift", "#fb8500", ["#.#", "###"]),
  piece("shelf", "Shelf Block", "#f4a261", ["##", "###"]),
  piece("ramp", "Ramp", "#e9c46a", ["#..", "#..", "###"]),
  piece("stairs", "Stairs", "#ffe5a3", ["#..", ".##", "..#"]),
  piece("tape", "Tape Cross", "#d4a373", ["####", ".#.."]),
];

/** Board cells: color string or null. Row 0 is the top. */
export type StackBoard = (string | null)[][];

export function emptyBoard(): StackBoard {
  return Array.from({ length: STACK_ROWS }, () => Array<string | null>(STACK_COLS).fill(null));
}

export function rotateCells(cells: [number, number][], width: number, height: number): { cells: [number, number][]; width: number; height: number } {
  // 90° clockwise: (x, y) -> (height - 1 - y, x); new box is height × width.
  return {
    cells: cells.map(([x, y]) => [height - 1 - y, x] as [number, number]),
    width: height,
    height: width,
  };
}

export function collides(board: StackBoard, cells: [number, number][], px: number, py: number): boolean {
  return cells.some(([cx, cy]) => {
    const x = px + cx;
    const y = py + cy;
    return x < 0 || x >= STACK_COLS || y >= STACK_ROWS || (y >= 0 && board[y][x] !== null);
  });
}

export function mergePiece(board: StackBoard, cells: [number, number][], px: number, py: number, color: string): StackBoard {
  const next = board.map((row) => [...row]);
  for (const [cx, cy] of cells) {
    const x = px + cx;
    const y = py + cy;
    if (y >= 0 && y < STACK_ROWS && x >= 0 && x < STACK_COLS) next[y][x] = color;
  }
  return next;
}

export function clearFullLines(board: StackBoard): { board: StackBoard; cleared: number } {
  const kept = board.filter((row) => row.some((c) => c === null));
  const cleared = STACK_ROWS - kept.length;
  const fresh = Array.from({ length: cleared }, () => Array<string | null>(STACK_COLS).fill(null));
  return { board: [...fresh, ...kept], cleared };
}

/** Points for a clear, before the level multiplier. */
export const LINE_POINTS = [0, 100, 300, 500, 800, 1200];

export function stackLevel(lines: number): number {
  return Math.floor(lines / 10) + 1;
}

export function stackTickMs(lines: number): number {
  return Math.max(110, 650 - (stackLevel(lines) - 1) * 55);
}
