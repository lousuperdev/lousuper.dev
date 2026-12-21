// Board games — pure logic for Checkers, Reversi, Four in a Row,
// Mancala (Kalah), and Peg Solitaire. Boards are plain arrays; every rule
// is a pure function, and the computer opponents are small alpha-beta
// searches over those same functions, so the AI can never make a move the
// rules would refuse a human.

export type Side = 1 | 2;
export const other = (s: Side): Side => (s === 1 ? 2 : 1);

// ============================================================ CHECKERS
// Cells: 0 empty, 1/2 = men for side 1/2, 11/12 = kings. Only dark
// squares (row+col odd) are playable. Side 1 starts at the bottom
// (rows 5-7) and moves toward row 0.

export type CheckersBoard = number[];

export function initialCheckers(): CheckersBoard {
  const b = Array(64).fill(0);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 0) continue;
      if (r < 3) b[r * 8 + c] = 2;
      else if (r > 4) b[r * 8 + c] = 1;
    }
  }
  return b;
}

const ownerOf = (v: number): Side | 0 => (v === 0 ? 0 : v % 10 === 1 || v === 1 ? 1 : 2);
const isKing = (v: number) => v > 10;
const idx = (r: number, c: number) => r * 8 + c;
const onBoard = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

export interface CheckersMove {
  /** Squares visited, start first. */
  path: number[];
  captures: number[];
}

function dirsFor(v: number): [number, number][] {
  const all: [number, number][] = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  if (isKing(v)) return all;
  const forward = ownerOf(v) === 1 ? -1 : 1;
  return all.filter(([dr]) => dr === forward);
}

function capturesFrom(b: CheckersBoard, at: number, v: number): CheckersMove[] {
  const r = Math.floor(at / 8);
  const c = at % 8;
  const out: CheckersMove[] = [];
  for (const [dr, dc] of dirsFor(v)) {
    const mr = r + dr;
    const mc = c + dc;
    const lr = r + 2 * dr;
    const lc = c + 2 * dc;
    if (!onBoard(mr, mc) || !onBoard(lr, lc)) continue;
    const mid = b[idx(mr, mc)];
    if (mid !== 0 && ownerOf(mid) !== 0 && ownerOf(mid) !== ownerOf(v) && b[idx(lr, lc)] === 0) {
      const next = [...b];
      next[at] = 0;
      next[idx(mr, mc)] = 0;
      const crowned = !isKing(v) && (lr === 0 || lr === 7);
      next[idx(lr, lc)] = crowned ? v + 10 : v;
      if (crowned) {
        out.push({ path: [at, idx(lr, lc)], captures: [idx(mr, mc)] });
      } else {
        const chains = capturesFrom(next, idx(lr, lc), next[idx(lr, lc)]);
        if (chains.length === 0) {
          out.push({ path: [at, idx(lr, lc)], captures: [idx(mr, mc)] });
        } else {
          for (const ch of chains) {
            out.push({ path: [at, ...ch.path], captures: [idx(mr, mc), ...ch.captures] });
          }
        }
      }
    }
  }
  return out;
}

function stepsFrom(b: CheckersBoard, at: number, v: number): CheckersMove[] {
  const r = Math.floor(at / 8);
  const c = at % 8;
  const out: CheckersMove[] = [];
  for (const [dr, dc] of dirsFor(v)) {
    const nr = r + dr;
    const nc = c + dc;
    if (onBoard(nr, nc) && b[idx(nr, nc)] === 0) out.push({ path: [at, idx(nr, nc)], captures: [] });
  }
  return out;
}

/** Legal moves for a side. Captures are mandatory: when any capture
    exists, only captures are legal (multi-jumps are single moves). */
export function checkersMoves(b: CheckersBoard, side: Side): CheckersMove[] {
  const captures: CheckersMove[] = [];
  const steps: CheckersMove[] = [];
  for (let i = 0; i < 64; i++) {
    if (ownerOf(b[i]) !== side) continue;
    captures.push(...capturesFrom(b, i, b[i]));
    steps.push(...stepsFrom(b, i, b[i]));
  }
  return captures.length > 0 ? captures : steps;
}

export function applyCheckersMove(b: CheckersBoard, m: CheckersMove): CheckersBoard {
  const next = [...b];
  let v = next[m.path[0]];
  next[m.path[0]] = 0;
  for (const cap of m.captures) next[cap] = 0;
  const end = m.path[m.path.length - 1];
  const endRow = Math.floor(end / 8);
  if (!isKing(v) && (endRow === 0 || endRow === 7)) v += 10;
  next[end] = v;
  return next;
}

export function checkersWinner(b: CheckersBoard, sideToMove: Side): Side | 0 {
  const hasPieces = (s: Side) => b.some((v) => ownerOf(v) === s);
  if (!hasPieces(1)) return 2;
  if (!hasPieces(2)) return 1;
  if (checkersMoves(b, sideToMove).length === 0) return other(sideToMove);
  return 0;
}

function checkersEval(b: CheckersBoard, side: Side): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const v = b[i];
    if (v === 0) continue;
    const mine = ownerOf(v) === side;
    const value = isKing(v) ? 300 : 100 + (ownerOf(v) === 1 ? 7 - Math.floor(i / 8) : Math.floor(i / 8)) * 4;
    score += mine ? value : -value;
  }
  return score;
}

export function bestCheckersMove(b: CheckersBoard, side: Side, depth = 4): CheckersMove | null {
  const moves = checkersMoves(b, side);
  if (moves.length === 0) return null;
  const search = (board: CheckersBoard, turn: Side, d: number, alpha: number, beta: number): number => {
    const winner = checkersWinner(board, turn);
    if (winner !== 0) return winner === side ? 100000 + d : -100000 - d;
    if (d === 0) return checkersEval(board, side);
    const legal = checkersMoves(board, turn);
    if (turn === side) {
      let best = -Infinity;
      for (const m of legal) {
        best = Math.max(best, search(applyCheckersMove(board, m), other(turn), d - 1, alpha, beta));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of legal) {
      best = Math.min(best, search(applyCheckersMove(board, m), other(turn), d - 1, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  };
  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const s = search(applyCheckersMove(b, m), other(side), depth - 1, -Infinity, Infinity);
    if (s > bestScore) {
      bestScore = s;
      bestMove = m;
    }
  }
  return bestMove;
}

// ============================================================ REVERSI
// Cells: 0 empty, 1/2 = discs of side 1/2.

export type ReversiBoard = number[];

export function initialReversi(): ReversiBoard {
  const b = Array(64).fill(0);
  b[idx(3, 3)] = 2;
  b[idx(3, 4)] = 1;
  b[idx(4, 3)] = 1;
  b[idx(4, 4)] = 2;
  return b;
}

const RDIRS: [number, number][] = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

export function reversiFlips(b: ReversiBoard, side: Side, at: number): number[] {
  if (b[at] !== 0) return [];
  const r = Math.floor(at / 8);
  const c = at % 8;
  const out: number[] = [];
  for (const [dr, dc] of RDIRS) {
    const line: number[] = [];
    let nr = r + dr;
    let nc = c + dc;
    while (onBoard(nr, nc) && b[idx(nr, nc)] === other(side)) {
      line.push(idx(nr, nc));
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && onBoard(nr, nc) && b[idx(nr, nc)] === side) out.push(...line);
  }
  return out;
}

export function reversiMoves(b: ReversiBoard, side: Side): number[] {
  const out: number[] = [];
  for (let i = 0; i < 64; i++) if (reversiFlips(b, side, i).length > 0) out.push(i);
  return out;
}

export function applyReversiMove(b: ReversiBoard, side: Side, at: number): ReversiBoard {
  const next = [...b];
  next[at] = side;
  for (const f of reversiFlips(b, side, at)) next[f] = side;
  return next;
}

export function reversiScore(b: ReversiBoard): { one: number; two: number } {
  return { one: b.filter((v) => v === 1).length, two: b.filter((v) => v === 2).length };
}

export function reversiOver(b: ReversiBoard): boolean {
  return reversiMoves(b, 1).length === 0 && reversiMoves(b, 2).length === 0;
}

const REVERSI_WEIGHTS = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];

export function bestReversiMove(b: ReversiBoard, side: Side): number | null {
  const moves = reversiMoves(b, side);
  if (moves.length === 0) return null;
  const empties = b.filter((v) => v === 0).length;
  const depth = empties <= 9 ? empties : 4;
  const evalBoard = (board: ReversiBoard): number => {
    if (reversiOver(board)) {
      const s = reversiScore(board);
      return (side === 1 ? s.one - s.two : s.two - s.one) * 1000;
    }
    let score = 0;
    for (let i = 0; i < 64; i++) {
      if (board[i] === side) score += REVERSI_WEIGHTS[i];
      else if (board[i] !== 0) score -= REVERSI_WEIGHTS[i];
    }
    score += (reversiMoves(board, side).length - reversiMoves(board, other(side)).length) * 4;
    return score;
  };
  const search = (board: ReversiBoard, turn: Side, d: number, alpha: number, beta: number): number => {
    if (d === 0 || reversiOver(board)) return evalBoard(board);
    const legal = reversiMoves(board, turn);
    if (legal.length === 0) return search(board, other(turn), d - 1, alpha, beta);
    if (turn === side) {
      let best = -Infinity;
      for (const m of legal) {
        best = Math.max(best, search(applyReversiMove(board, turn, m), other(turn), d - 1, alpha, beta));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of legal) {
      best = Math.min(best, search(applyReversiMove(board, turn, m), other(turn), d - 1, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  };
  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const s = search(applyReversiMove(b, side, m), other(side), depth - 1, -Infinity, Infinity);
    if (s > bestScore) {
      bestScore = s;
      bestMove = m;
    }
  }
  return bestMove;
}

// ============================================================ FOUR IN A ROW
// Columns of pieces, bottom first. Cells hold Side or 0.

export type ConnectBoard = number[][]; // 7 columns × up to 6

export function initialConnect(): ConnectBoard {
  return Array.from({ length: 7 }, () => []);
}

export function connectWinner(b: ConnectBoard): Side | 0 {
  const cell = (c: number, r: number): number => (c < 0 || c > 6 || r < 0 || r >= b[c].length ? 0 : b[c][r]);
  for (let c = 0; c < 7; c++) {
    for (let r = 0; r < 6; r++) {
      const v = cell(c, r);
      if (v === 0) continue;
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as [number, number][]) {
        if (cell(c + dc, r + dr) === v && cell(c + 2 * dc, r + 2 * dr) === v && cell(c + 3 * dc, r + 3 * dr) === v) {
          return v as Side;
        }
      }
    }
  }
  return 0;
}

export function connectFull(b: ConnectBoard): boolean {
  return b.every((col) => col.length >= 6);
}

export function dropConnect(b: ConnectBoard, col: number, side: Side): ConnectBoard | null {
  if (col < 0 || col > 6 || b[col].length >= 6) return null;
  return b.map((c, i) => (i === col ? [...c, side] : c));
}

function connectEval(b: ConnectBoard, side: Side): number {
  const cell = (c: number, r: number): number => (c < 0 || c > 6 || r < 0 || r > 5 ? -1 : r < b[c].length ? b[c][r] : 0);
  let score = 0;
  const windowScore = (cells: number[]): number => {
    const mine = cells.filter((v) => v === side).length;
    const theirs = cells.filter((v) => v === other(side)).length;
    const empty = cells.filter((v) => v === 0).length;
    if (mine > 0 && theirs > 0) return 0;
    if (mine === 3 && empty === 1) return 60;
    if (theirs === 3 && empty === 1) return -55;
    if (mine === 2 && empty === 2) return 8;
    if (theirs === 2 && empty === 2) return -6;
    return 0;
  };
  for (let c = 0; c < 7; c++) {
    for (let r = 0; r < 6; r++) {
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as [number, number][]) {
        const cells = [0, 1, 2, 3].map((k) => cell(c + k * dc, r + k * dr));
        if (cells.includes(-1)) continue;
        score += windowScore(cells);
      }
    }
    // Center column preference.
    score += b[c].filter((v) => v === side).length * (c === 3 ? 6 : 0);
    score -= b[c].filter((v) => v === other(side)).length * (c === 3 ? 6 : 0);
  }
  return score;
}

export function bestConnectMove(b: ConnectBoard, side: Side): number | null {
  const open = [0, 1, 2, 3, 4, 5, 6].filter((c) => b[c].length < 6);
  if (open.length === 0) return null;
  const search = (board: ConnectBoard, turn: Side, d: number, alpha: number, beta: number): number => {
    const w = connectWinner(board);
    if (w !== 0) return w === side ? 10000 + d : -10000 - d;
    if (connectFull(board)) return 0;
    if (d === 0) return connectEval(board, side);
    const cols = [0, 1, 2, 3, 4, 5, 6].filter((c) => board[c].length < 6);
    if (turn === side) {
      let best = -Infinity;
      for (const c of cols) {
        best = Math.max(best, search(dropConnect(board, c, turn)!, other(turn), d - 1, alpha, beta));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const c of cols) {
      best = Math.min(best, search(dropConnect(board, c, turn)!, other(turn), d - 1, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  };
  let bestCol = open[0];
  let bestScore = -Infinity;
  for (const c of open) {
    const s = search(dropConnect(b, c, side)!, other(side), 5, -Infinity, Infinity);
    if (s > bestScore) {
      bestScore = s;
      bestCol = c;
    }
  }
  return bestCol;
}

// ============================================================ MANCALA (Kalah 6×4)
// Pits 0-5: side 1. Pit 6: side 1 store. Pits 7-12: side 2. Pit 13:
// side 2 store. Landing in your store earns another turn; landing in an
// empty pit on your side captures that stone and the opposite pit.

export type MancalaBoard = number[];

export function initialMancala(): MancalaBoard {
  return [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0];
}

export const mancalaStore = (side: Side) => (side === 1 ? 6 : 13);
export const mancalaPits = (side: Side) => (side === 1 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);

export function mancalaMoves(b: MancalaBoard, side: Side): number[] {
  return mancalaPits(side).filter((p) => b[p] > 0);
}

export interface MancalaResult {
  board: MancalaBoard;
  extraTurn: boolean;
  over: boolean;
}

export function mancalaSow(b: MancalaBoard, side: Side, pit: number): MancalaResult | null {
  if (!mancalaPits(side).includes(pit) || b[pit] === 0) return null;
  const board = [...b];
  let stones = board[pit];
  board[pit] = 0;
  let at = pit;
  const foeStore = mancalaStore(other(side));
  while (stones > 0) {
    at = (at + 1) % 14;
    if (at === foeStore) continue;
    board[at]++;
    stones--;
  }
  const myStore = mancalaStore(side);
  const extraTurn = at === myStore;
  // Capture: last stone in an empty pit on my side.
  if (!extraTurn && mancalaPits(side).includes(at) && board[at] === 1) {
    const opposite = 12 - at;
    if (board[opposite] > 0) {
      board[myStore] += board[at] + board[opposite];
      board[at] = 0;
      board[opposite] = 0;
    }
  }
  // Game end: either side's pits are empty — sweep the rest.
  let over = false;
  if (mancalaMoves(board, 1).length === 0 || mancalaMoves(board, 2).length === 0) {
    over = true;
    for (const s of [1, 2] as Side[]) {
      const store = mancalaStore(s);
      for (const p of mancalaPits(s)) {
        board[store] += board[p];
        board[p] = 0;
      }
    }
  }
  return { board, extraTurn, over };
}

export function bestMancalaMove(b: MancalaBoard, side: Side): number | null {
  const moves = mancalaMoves(b, side);
  if (moves.length === 0) return null;
  const evalBoard = (board: MancalaBoard): number => {
    const mine = board[mancalaStore(side)];
    const theirs = board[mancalaStore(other(side))];
    const myPits = mancalaPits(side).reduce((n, p) => n + board[p], 0);
    const theirPits = mancalaPits(other(side)).reduce((n, p) => n + board[p], 0);
    return (mine - theirs) * 10 + (myPits - theirPits);
  };
  const search = (board: MancalaBoard, turn: Side, d: number, alpha: number, beta: number): number => {
    const legal = mancalaMoves(board, turn);
    if (legal.length === 0 || d === 0) return evalBoard(board);
    const maximizing = turn === side;
    let best = maximizing ? -Infinity : Infinity;
    for (const m of legal) {
      const r = mancalaSow(board, turn, m)!;
      const nextTurn = r.extraTurn ? turn : other(turn);
      const s = r.over ? evalBoard(r.board) : search(r.board, nextTurn, d - 1, alpha, beta);
      if (maximizing) {
        best = Math.max(best, s);
        alpha = Math.max(alpha, best);
      } else {
        best = Math.min(best, s);
        beta = Math.min(beta, best);
      }
      if (beta <= alpha) break;
    }
    return best;
  };
  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const r = mancalaSow(b, side, m)!;
    const s = r.over ? evalBoard(r.board) : search(r.board, r.extraTurn ? side : other(side), 6, -Infinity, Infinity);
    if (s > bestScore) {
      bestScore = s;
      bestMove = m;
    }
  }
  return bestMove;
}

// ============================================================ PEG SOLITAIRE
// English board: 7×7 with the four 2×2 corners cut away (-1). 1 = peg,
// 0 = empty. Classic start: every hole filled except the center.

export type PegBoard = number[];

export function initialPegs(): PegBoard {
  const b: PegBoard = [];
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const corner = (r < 2 || r > 4) && (c < 2 || c > 4);
      b.push(corner ? -1 : 1);
    }
  }
  b[3 * 7 + 3] = 0;
  return b;
}

export interface PegMove {
  from: number;
  over: number;
  to: number;
}

export function pegMoves(b: PegBoard): PegMove[] {
  const out: PegMove[] = [];
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const at = r * 7 + c;
      if (b[at] !== 1) continue;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as [number, number][]) {
        const or = r + dr;
        const oc = c + dc;
        const tr = r + 2 * dr;
        const tc = c + 2 * dc;
        if (tr < 0 || tr > 6 || tc < 0 || tc > 6) continue;
        if (b[or * 7 + oc] === 1 && b[tr * 7 + tc] === 0) {
          out.push({ from: at, over: or * 7 + oc, to: tr * 7 + tc });
        }
      }
    }
  }
  return out;
}

export function applyPegMove(b: PegBoard, m: PegMove): PegBoard {
  const next = [...b];
  next[m.from] = 0;
  next[m.over] = 0;
  next[m.to] = 1;
  return next;
}

export const pegsLeft = (b: PegBoard): number => b.filter((v) => v === 1).length;
