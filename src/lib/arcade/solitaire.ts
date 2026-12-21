// Solitaire family — pure game logic for Klondike, FreeCell, Tri-Peaks,
// and Pyramid. Every rule lives here as pure functions over plain state so
// the whole family is unit-testable without a browser. All four games are
// centuries-old public-domain mechanics in original code.

import { createDeck, createShoe, isRed, type Card } from "./cards";
import { shuffled, type Rng } from "./rng";

export interface PileCard extends Card {
  up: boolean;
}

const up = (c: Card): PileCard => ({ ...c, up: true });
const down = (c: Card): PileCard => ({ ...c, up: false });

// ============================================================ KLONDIKE

export interface KlondikeState {
  stock: PileCard[];
  waste: PileCard[];
  /** Four piles, one per suit, in SUITS order. */
  foundations: PileCard[][];
  tableau: PileCard[][];
  drawCount: 1 | 3;
  moves: number;
  score: number;
  redealsUsed: number;
}

export function dealKlondike(rng: Rng, drawCount: 1 | 3 = 1): KlondikeState {
  const deck = createShoe(rng, 1);
  const tableau: PileCard[][] = [[], [], [], [], [], [], []];
  let i = 0;
  for (let col = 0; col < 7; col++) {
    for (let k = 0; k <= col; k++) {
      const c = deck[i++];
      tableau[col].push(k === col ? up(c) : down(c));
    }
  }
  return {
    stock: deck.slice(i).map(down),
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    drawCount,
    moves: 0,
    score: 0,
    redealsUsed: 0,
  };
}

/** Draw from the stock to the waste; recycles the waste when the stock is
    empty (each recycle past the first costs points in draw-1). */
export function klondikeDraw(s: KlondikeState): KlondikeState {
  if (s.stock.length === 0) {
    if (s.waste.length === 0) return s;
    const penalty = s.drawCount === 1 ? 20 : 5;
    return {
      ...s,
      stock: [...s.waste].reverse().map(down),
      waste: [],
      moves: s.moves + 1,
      redealsUsed: s.redealsUsed + 1,
      score: s.redealsUsed === 0 ? s.score : Math.max(0, s.score - penalty),
    };
  }
  const n = Math.min(s.drawCount, s.stock.length);
  const drawn = s.stock.slice(s.stock.length - n).map(up);
  return {
    ...s,
    stock: s.stock.slice(0, s.stock.length - n),
    waste: [...s.waste, ...drawn],
    moves: s.moves + 1,
  };
}

export function canStackTableau(card: PileCard, destTop: PileCard | undefined): boolean {
  if (!destTop) return card.rank === 13;
  return destTop.up && isRed(destTop) !== isRed(card) && destTop.rank === card.rank + 1;
}

export function canStackFoundation(card: PileCard, foundation: PileCard[]): boolean {
  const top = foundation[foundation.length - 1];
  if (!top) return card.rank === 1;
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export type KlondikeMove =
  | { kind: "waste-to-tableau"; dest: number }
  | { kind: "waste-to-foundation" }
  | { kind: "tableau-to-tableau"; from: number; dest: number; count: number }
  | { kind: "tableau-to-foundation"; from: number }
  | { kind: "foundation-to-tableau"; foundation: number; dest: number };

function flipExposed(s: KlondikeState, col: number): { state: KlondikeState; flipped: boolean } {
  const pile = s.tableau[col];
  const top = pile[pile.length - 1];
  if (top && !top.up) {
    const tableau = s.tableau.map((p, i) => (i === col ? [...p.slice(0, -1), { ...top, up: true }] : p));
    return { state: { ...s, tableau }, flipped: true };
  }
  return { state: s, flipped: false };
}

/** Apply a move, or return null when it is not legal. Scores follow the
    classic schedule: onto tableau 5, onto foundation 10, foundation back
    to tableau −15, flipping a tableau card 5. */
export function klondikeMove(s: KlondikeState, m: KlondikeMove): KlondikeState | null {
  const done = (next: KlondikeState, delta: number, flipCol?: number): KlondikeState => {
    let out = { ...next, moves: s.moves + 1, score: Math.max(0, s.score + delta) };
    if (flipCol !== undefined) {
      const f = flipExposed(out, flipCol);
      out = f.flipped ? { ...f.state, score: out.score + 5 } : f.state;
    }
    return out;
  };

  if (m.kind === "waste-to-tableau") {
    const card = s.waste[s.waste.length - 1];
    if (!card) return null;
    const dest = s.tableau[m.dest];
    if (!canStackTableau(card, dest[dest.length - 1])) return null;
    return done(
      { ...s, waste: s.waste.slice(0, -1), tableau: s.tableau.map((p, i) => (i === m.dest ? [...p, card] : p)) },
      5
    );
  }
  if (m.kind === "waste-to-foundation") {
    const card = s.waste[s.waste.length - 1];
    if (!card) return null;
    const fi = ["spades", "hearts", "diamonds", "clubs"].indexOf(card.suit);
    if (!canStackFoundation(card, s.foundations[fi])) return null;
    return done(
      { ...s, waste: s.waste.slice(0, -1), foundations: s.foundations.map((p, i) => (i === fi ? [...p, card] : p)) },
      10
    );
  }
  if (m.kind === "tableau-to-tableau") {
    const src = s.tableau[m.from];
    const moving = src.slice(src.length - m.count);
    if (moving.length !== m.count || moving.length === 0 || !moving[0].up) return null;
    // The moving run must itself be a valid descending alternating run.
    for (let i = 1; i < moving.length; i++) {
      if (!canStackTableau(moving[i], moving[i - 1])) return null;
    }
    const dest = s.tableau[m.dest];
    if (!canStackTableau(moving[0], dest[dest.length - 1])) return null;
    return done(
      {
        ...s,
        tableau: s.tableau.map((p, i) =>
          i === m.from ? p.slice(0, p.length - m.count) : i === m.dest ? [...p, ...moving] : p
        ),
      },
      0,
      m.from
    );
  }
  if (m.kind === "tableau-to-foundation") {
    const src = s.tableau[m.from];
    const card = src[src.length - 1];
    if (!card || !card.up) return null;
    const fi = ["spades", "hearts", "diamonds", "clubs"].indexOf(card.suit);
    if (!canStackFoundation(card, s.foundations[fi])) return null;
    return done(
      {
        ...s,
        tableau: s.tableau.map((p, i) => (i === m.from ? p.slice(0, -1) : p)),
        foundations: s.foundations.map((p, i) => (i === fi ? [...p, card] : p)),
      },
      10,
      m.from
    );
  }
  // foundation-to-tableau
  const f = s.foundations[m.foundation];
  const card = f[f.length - 1];
  if (!card) return null;
  const dest = s.tableau[m.dest];
  if (!canStackTableau(card, dest[dest.length - 1])) return null;
  return done(
    {
      ...s,
      foundations: s.foundations.map((p, i) => (i === m.foundation ? p.slice(0, -1) : p)),
      tableau: s.tableau.map((p, i) => (i === m.dest ? [...p, card] : p)),
    },
    -15
  );
}

/** The foundation a double-clicked card wants, if the move is legal. */
export function klondikeAutoFoundation(s: KlondikeState, card: PileCard): boolean {
  const fi = ["spades", "hearts", "diamonds", "clubs"].indexOf(card.suit);
  return canStackFoundation(card, s.foundations[fi]);
}

export function klondikeWon(s: KlondikeState): boolean {
  return s.foundations.reduce((n, f) => n + f.length, 0) === 52;
}

/** Every face-up tableau card and the waste card is home — the rest is
    bookkeeping, so the game may offer the auto-finish. */
export function klondikeAutoFinishable(s: KlondikeState): boolean {
  return s.stock.length === 0 && s.tableau.every((p) => p.every((c) => c.up));
}

// ============================================================ FREECELL

export interface FreeCellState {
  cells: (Card | null)[];
  foundations: Card[][];
  cascades: Card[][];
  moves: number;
}

export function dealFreeCell(rng: Rng): FreeCellState {
  const deck = createShoe(rng, 1);
  const cascades: Card[][] = [[], [], [], [], [], [], [], []];
  deck.forEach((c, i) => cascades[i % 8].push(c));
  return { cells: [null, null, null, null], foundations: [[], [], [], []], cascades, moves: 0 };
}

export function isRun(cards: Card[]): boolean {
  for (let i = 1; i < cards.length; i++) {
    const below = cards[i - 1];
    const card = cards[i];
    if (!(isRed(below) !== isRed(card) && below.rank === card.rank + 1)) return false;
  }
  return true;
}

/** How many cards may move at once given the open cells and cascades.
    Moving into an empty cascade halves its contribution (classic rule). */
export function freeCellCapacity(s: FreeCellState, destCascade?: number): number {
  const emptyCells = s.cells.filter((c) => c === null).length;
  const emptyCascades = s.cascades.filter((c) => c.length === 0).length;
  const usable = destCascade !== undefined && s.cascades[destCascade].length === 0 ? emptyCascades - 1 : emptyCascades;
  return (1 + emptyCells) * Math.pow(2, Math.max(0, usable));
}

export type FreeCellMove =
  | { kind: "cascade-to-cascade"; from: number; dest: number; count: number }
  | { kind: "cascade-to-cell"; from: number; cell: number }
  | { kind: "cell-to-cascade"; cell: number; dest: number }
  | { kind: "cascade-to-foundation"; from: number }
  | { kind: "cell-to-foundation"; cell: number };

export function freeCellMove(s: FreeCellState, m: FreeCellMove): FreeCellState | null {
  const bump = (next: FreeCellState): FreeCellState => ({ ...next, moves: s.moves + 1 });
  const toFoundation = (card: Card): number => {
    const fi = ["spades", "hearts", "diamonds", "clubs"].indexOf(card.suit);
    return canStackFoundation({ ...card, up: true }, s.foundations[fi].map((c) => ({ ...c, up: true }))) ? fi : -1;
  };

  if (m.kind === "cascade-to-cascade") {
    const src = s.cascades[m.from];
    const moving = src.slice(src.length - m.count);
    if (moving.length !== m.count || moving.length === 0) return null;
    if (!isRun(moving)) return null;
    if (moving.length > freeCellCapacity(s, m.dest)) return null;
    const dest = s.cascades[m.dest];
    const destTop = dest[dest.length - 1];
    if (destTop && !(isRed(destTop) !== isRed(moving[0]) && destTop.rank === moving[0].rank + 1)) return null;
    return bump({
      ...s,
      cascades: s.cascades.map((p, i) =>
        i === m.from ? p.slice(0, p.length - m.count) : i === m.dest ? [...p, ...moving] : p
      ),
    });
  }
  if (m.kind === "cascade-to-cell") {
    if (s.cells[m.cell] !== null) return null;
    const src = s.cascades[m.from];
    const card = src[src.length - 1];
    if (!card) return null;
    return bump({
      ...s,
      cells: s.cells.map((c, i) => (i === m.cell ? card : c)),
      cascades: s.cascades.map((p, i) => (i === m.from ? p.slice(0, -1) : p)),
    });
  }
  if (m.kind === "cell-to-cascade") {
    const card = s.cells[m.cell];
    if (!card) return null;
    const dest = s.cascades[m.dest];
    const destTop = dest[dest.length - 1];
    if (destTop && !(isRed(destTop) !== isRed(card) && destTop.rank === card.rank + 1)) return null;
    return bump({
      ...s,
      cells: s.cells.map((c, i) => (i === m.cell ? null : c)),
      cascades: s.cascades.map((p, i) => (i === m.dest ? [...p, card] : p)),
    });
  }
  if (m.kind === "cascade-to-foundation") {
    const src = s.cascades[m.from];
    const card = src[src.length - 1];
    if (!card) return null;
    const fi = toFoundation(card);
    if (fi < 0) return null;
    return bump({
      ...s,
      cascades: s.cascades.map((p, i) => (i === m.from ? p.slice(0, -1) : p)),
      foundations: s.foundations.map((p, i) => (i === fi ? [...p, card] : p)),
    });
  }
  const card = s.cells[m.cell];
  if (!card) return null;
  const fi = toFoundation(card);
  if (fi < 0) return null;
  return bump({
    ...s,
    cells: s.cells.map((c, i) => (i === m.cell ? null : c)),
    foundations: s.foundations.map((p, i) => (i === fi ? [...p, card] : p)),
  });
}

export function freeCellWon(s: FreeCellState): boolean {
  return s.foundations.reduce((n, f) => n + f.length, 0) === 52;
}

// ============================================================ TRI-PEAKS ("Three Peaks")

/** Card coordinates in the classic three-pyramid layout. x is in card
    units (the base row spans 0..9), y is the row from the top. */
export interface PeakSpot {
  x: number;
  y: number;
}

export const PEAK_SPOTS: PeakSpot[] = (() => {
  const spots: PeakSpot[] = [];
  // Peaks (y=0), then y=1, then y=2, then the shared base row (y=3).
  spots.push({ x: 1.5, y: 0 }, { x: 4.5, y: 0 }, { x: 7.5, y: 0 });
  spots.push({ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 1 }, { x: 7, y: 1 }, { x: 8, y: 1 });
  spots.push(
    { x: 0.5, y: 2 }, { x: 1.5, y: 2 }, { x: 2.5, y: 2 },
    { x: 3.5, y: 2 }, { x: 4.5, y: 2 }, { x: 5.5, y: 2 },
    { x: 6.5, y: 2 }, { x: 7.5, y: 2 }, { x: 8.5, y: 2 }
  );
  for (let i = 0; i < 10; i++) spots.push({ x: i, y: 3 });
  return spots;
})();

/** Indices of the cards that physically cover spot i (the two cards a
    half-step below-left and below-right), derived from the geometry. */
export function peakCoveredBy(i: number): number[] {
  const a = PEAK_SPOTS[i];
  const out: number[] = [];
  PEAK_SPOTS.forEach((b, j) => {
    if (b.y === a.y + 1 && Math.abs(b.x - a.x) === 0.5) out.push(j);
  });
  return out;
}

export interface TriPeaksState {
  cards: Card[];
  removed: boolean[];
  stock: Card[];
  waste: Card;
  chain: number;
  score: number;
  moves: number;
}

export function dealTriPeaks(rng: Rng): TriPeaksState {
  const deck = createShoe(rng, 1);
  return {
    cards: deck.slice(0, 28),
    removed: Array(28).fill(false),
    waste: deck[28],
    stock: deck.slice(29),
    chain: 0,
    score: 0,
    moves: 0,
  };
}

export function peakExposed(s: TriPeaksState, i: number): boolean {
  if (s.removed[i]) return false;
  return peakCoveredBy(i).every((j) => s.removed[j]);
}

export function rankAdjacent(a: number, b: number): boolean {
  const d = Math.abs(a - b);
  return d === 1 || d === 12; // King wraps to Ace and back.
}

export function triPeaksPlay(s: TriPeaksState, i: number): TriPeaksState | null {
  if (!peakExposed(s, i)) return null;
  if (!rankAdjacent(s.cards[i].rank, s.waste.rank)) return null;
  const chain = s.chain + 1;
  return {
    ...s,
    removed: s.removed.map((r, j) => (j === i ? true : r)),
    waste: s.cards[i],
    chain,
    score: s.score + chain,
    moves: s.moves + 1,
  };
}

export function triPeaksDraw(s: TriPeaksState): TriPeaksState {
  if (s.stock.length === 0) return s;
  return { ...s, waste: s.stock[s.stock.length - 1], stock: s.stock.slice(0, -1), chain: 0, moves: s.moves + 1 };
}

export function triPeaksWon(s: TriPeaksState): boolean {
  return s.removed.every(Boolean);
}

export function triPeaksStuck(s: TriPeaksState): boolean {
  if (s.stock.length > 0) return false;
  return !s.cards.some((c, i) => peakExposed(s, i) && rankAdjacent(c.rank, s.waste.rank));
}

// ============================================================ PYRAMID

export interface PyramidState {
  cards: Card[];
  removed: boolean[];
  stock: Card[];
  waste: Card[];
  redealsLeft: number;
  moves: number;
}

export function dealPyramid(rng: Rng): PyramidState {
  const deck = createShoe(rng, 1);
  return {
    cards: deck.slice(0, 28),
    removed: Array(28).fill(false),
    stock: deck.slice(28),
    waste: [],
    redealsLeft: 1,
    moves: 0,
  };
}

/** Pyramid index of row r (0-based from the top), position i in the row. */
export function pyramidIndex(r: number, i: number): number {
  return (r * (r + 1)) / 2 + i;
}

export function pyramidExposed(s: PyramidState, idx: number): boolean {
  if (s.removed[idx]) return false;
  // Find the row of idx.
  let r = 0;
  while (pyramidIndex(r + 1, 0) <= idx) r++;
  if (r === 6) return true;
  const i = idx - pyramidIndex(r, 0);
  return s.removed[pyramidIndex(r + 1, i)] && s.removed[pyramidIndex(r + 1, i + 1)];
}

export function pyramidDraw(s: PyramidState): PyramidState {
  if (s.stock.length === 0) {
    if (s.redealsLeft <= 0 || s.waste.length === 0) return s;
    return { ...s, stock: [...s.waste].reverse(), waste: [], redealsLeft: s.redealsLeft - 1, moves: s.moves + 1 };
  }
  return { ...s, waste: [...s.waste, s.stock[s.stock.length - 1]], stock: s.stock.slice(0, -1), moves: s.moves + 1 };
}

/** Remove one King, or a pair summing to 13, from the exposed pyramid
    cards and/or the waste top. `targets` are pyramid indices, or the
    string "waste" for the waste top. */
export function pyramidRemove(s: PyramidState, targets: (number | "waste")[]): PyramidState | null {
  const valueOf = (t: number | "waste"): number | null => {
    if (t === "waste") {
      const top = s.waste[s.waste.length - 1];
      return top ? top.rank : null;
    }
    return pyramidExposed(s, t) ? s.cards[t].rank : null;
  };
  if (targets.length === 1) {
    if (valueOf(targets[0]) !== 13) return null;
  } else if (targets.length === 2) {
    const a = valueOf(targets[0]);
    const b = valueOf(targets[1]);
    if (a === null || b === null || a + b !== 13) return null;
  } else {
    return null;
  }
  const removed = [...s.removed];
  let waste = s.waste;
  for (const t of targets) {
    if (t === "waste") waste = waste.slice(0, -1);
    else removed[t] = true;
  }
  return { ...s, removed, waste, moves: s.moves + 1 };
}

export function pyramidWon(s: PyramidState): boolean {
  return s.removed.every(Boolean);
}

export function pyramidScore(s: PyramidState): number {
  return s.removed.filter(Boolean).length * 10;
}

/** A fresh shuffled deck helper re-exported for the casino games. */
export { createDeck, shuffled };
