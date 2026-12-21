import { describe, it, expect } from "vitest";
import { mulberry32 } from "@/lib/arcade/rng";
import { createDeck, type Card } from "@/lib/arcade/cards";
import {
  canStackFoundation,
  canStackTableau,
  dealFreeCell,
  dealKlondike,
  dealPyramid,
  dealTriPeaks,
  freeCellCapacity,
  freeCellMove,
  freeCellWon,
  isRun,
  klondikeDraw,
  klondikeMove,
  klondikeWon,
  peakCoveredBy,
  peakExposed,
  pyramidExposed,
  pyramidIndex,
  pyramidRemove,
  pyramidWon,
  rankAdjacent,
  triPeaksDraw,
  triPeaksPlay,
  triPeaksStuck,
  triPeaksWon,
  type KlondikeState,
  type PileCard,
} from "@/lib/arcade/solitaire";
import {
  blackjackDeal,
  blackjackDouble,
  blackjackHit,
  blackjackStand,
  evaluatePokerHand,
  handValue,
  pokerDeal,
  pokerDraw,
  pokerPayout,
  pokerToggleHold,
} from "@/lib/arcade/casino";
import {
  applyCheckersMove,
  applyPegMove,
  applyReversiMove,
  bestCheckersMove,
  bestConnectMove,
  bestMancalaMove,
  bestReversiMove,
  checkersMoves,
  checkersWinner,
  connectFull,
  connectWinner,
  dropConnect,
  initialCheckers,
  initialConnect,
  initialMancala,
  initialPegs,
  initialReversi,
  mancalaMoves,
  mancalaSow,
  pegMoves,
  pegsLeft,
  reversiFlips,
  reversiMoves,
  reversiOver,
  reversiScore,
} from "@/lib/arcade/board";

const C = (suit: Card["suit"], rank: number): Card => ({ suit, rank, id: `${suit}-${rank}` });
const PC = (suit: Card["suit"], rank: number, up = true): PileCard => ({ ...C(suit, rank), up });

// ============================================================ KLONDIKE

describe("klondike", () => {
  it("deals 7 columns with only the tops face-up and 24 in the stock", () => {
    const s = dealKlondike(mulberry32(11), 1);
    expect(s.tableau.map((p) => p.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.tableau.every((p) => p[p.length - 1].up)).toBe(true);
    expect(s.tableau.flat().filter((c) => c.up)).toHaveLength(7);
    expect(s.stock).toHaveLength(24);
    const ids = new Set([...s.stock, ...s.tableau.flat()].map((c) => c.id));
    expect(ids.size).toBe(52);
  });

  it("drawing moves stock to waste face-up; an empty stock recycles", () => {
    const s = dealKlondike(mulberry32(12), 1);
    const drawn = klondikeDraw(s);
    expect(drawn.stock).toHaveLength(23);
    expect(drawn.waste).toHaveLength(1);
    expect(drawn.waste[0].up).toBe(true);
    const drained = { ...s, stock: [], waste: s.stock.map((c) => ({ ...c, up: true })) };
    const recycled = klondikeDraw(drained);
    expect(recycled.stock).toHaveLength(24);
    expect(recycled.waste).toHaveLength(0);
  });

  it("tableau stacking alternates colors downward; kings fill empty columns", () => {
    expect(canStackTableau(PC("hearts", 7), PC("spades", 8))).toBe(true);
    expect(canStackTableau(PC("diamonds", 7), PC("hearts", 8))).toBe(false); // same color
    expect(canStackTableau(PC("hearts", 6), PC("spades", 8))).toBe(false); // gap
    expect(canStackTableau(PC("clubs", 13), undefined)).toBe(true);
    expect(canStackTableau(PC("clubs", 12), undefined)).toBe(false);
  });

  it("foundations start with aces and climb in suit", () => {
    expect(canStackFoundation(PC("spades", 1), [])).toBe(true);
    expect(canStackFoundation(PC("spades", 2), [])).toBe(false);
    expect(canStackFoundation(PC("spades", 2), [PC("spades", 1)])).toBe(true);
    expect(canStackFoundation(PC("hearts", 2), [PC("spades", 1)])).toBe(false);
  });

  it("a legal waste-to-tableau move lands and scores; an illegal one is refused", () => {
    const base = dealKlondike(mulberry32(13), 1);
    const s: KlondikeState = {
      ...base,
      waste: [PC("hearts", 7)],
      tableau: base.tableau.map((p, i) => (i === 0 ? [PC("spades", 8)] : i === 1 ? [PC("hearts", 9)] : p)),
    };
    const moved = klondikeMove(s, { kind: "waste-to-tableau", dest: 0 });
    expect(moved).not.toBeNull();
    expect(moved!.tableau[0].map((c) => c.id)).toEqual(["spades-8", "hearts-7"]);
    expect(moved!.score).toBe(5);
    expect(klondikeMove(s, { kind: "waste-to-tableau", dest: 1 })).toBeNull();
  });

  it("moving a tableau run flips the exposed card and pays the flip bonus", () => {
    const base = dealKlondike(mulberry32(14), 1);
    const s: KlondikeState = {
      ...base,
      tableau: base.tableau.map((p, i) =>
        i === 0 ? [PC("spades", 9, false), PC("hearts", 8)] : i === 1 ? [PC("clubs", 9)] : p
      ),
    };
    const moved = klondikeMove(s, { kind: "tableau-to-tableau", from: 0, dest: 1, count: 1 });
    expect(moved).not.toBeNull();
    expect(moved!.tableau[0]).toHaveLength(1);
    expect(moved!.tableau[0][0].up).toBe(true);
    expect(moved!.score).toBe(5);
  });

  it("the last foundation card wins the game", () => {
    const base = dealKlondike(mulberry32(15), 1);
    const suits: Card["suit"][] = ["spades", "hearts", "diamonds", "clubs"];
    const foundations = suits.map((suit) =>
      Array.from({ length: 13 }, (_, i) => PC(suit, i + 1)).slice(0, suit === "clubs" ? 12 : 13)
    );
    const s: KlondikeState = { ...base, stock: [], waste: [PC("clubs", 13)], foundations, tableau: [[], [], [], [], [], [], []] };
    expect(klondikeWon(s)).toBe(false);
    const moved = klondikeMove(s, { kind: "waste-to-foundation" });
    expect(moved).not.toBeNull();
    expect(klondikeWon(moved!)).toBe(true);
  });
});

// ============================================================ FREECELL

describe("freecell", () => {
  it("deals all 52 across 8 cascades", () => {
    const s = dealFreeCell(mulberry32(21));
    expect(s.cascades.map((c) => c.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(new Set(s.cascades.flat().map((c) => c.id)).size).toBe(52);
  });

  it("capacity follows the (1+cells)×2^cascades rule", () => {
    const s = dealFreeCell(mulberry32(22));
    expect(freeCellCapacity(s)).toBe(5); // 4 cells free, 0 cascades empty → 5×1
    const withEmpty = { ...s, cascades: s.cascades.map((c, i) => (i === 0 ? [] : c)) };
    expect(freeCellCapacity(withEmpty)).toBe(10);
    expect(freeCellCapacity(withEmpty, 0)).toBe(5); // destination cascade doesn't count itself
  });

  it("runs must descend in alternating colors", () => {
    expect(isRun([C("spades", 9), C("hearts", 8), C("clubs", 7)])).toBe(true);
    expect(isRun([C("spades", 9), C("clubs", 8)])).toBe(false); // same color
    expect(isRun([C("spades", 9), C("hearts", 7)])).toBe(false);
  });

  it("cascade-to-cell and back round-trips a card", () => {
    const base = dealFreeCell(mulberry32(23));
    const s = {
      ...base,
      cascades: base.cascades.map((c, i) => (i === 0 ? [C("spades", 8)] : i === 1 ? [C("hearts", 7)] : c)),
    };
    const parked = freeCellMove(s, { kind: "cascade-to-cell", from: 1, cell: 0 });
    expect(parked).not.toBeNull();
    expect(parked!.cells[0]).toEqual(C("hearts", 7));
    const back = freeCellMove(parked!, { kind: "cell-to-cascade", cell: 0, dest: 0 });
    expect(back).not.toBeNull();
    expect(back!.cascades[0].map((c) => c.id)).toEqual(["spades-8", "hearts-7"]);
  });

  it("a full set of foundations is a win", () => {
    const s = dealFreeCell(mulberry32(24));
    const suits: Card["suit"][] = ["spades", "hearts", "diamonds", "clubs"];
    const won = { ...s, cascades: [[], [], [], [], [], [], [], []], foundations: suits.map((suit) => createDeck().filter((c) => c.suit === suit)) };
    expect(freeCellWon(won)).toBe(true);
    expect(freeCellWon(s)).toBe(false);
  });
});

// ============================================================ TRI-PEAKS

describe("tri-peaks", () => {
  it("the layout has 28 spots; the base row is exposed and the peaks are covered", () => {
    const s = dealTriPeaks(mulberry32(31));
    expect(s.cards).toHaveLength(28);
    for (let i = 18; i < 28; i++) expect(peakExposed(s, i)).toBe(true);
    expect(peakExposed(s, 0)).toBe(false);
    expect(peakCoveredBy(0).sort()).toEqual([3, 4].sort());
    expect(peakCoveredBy(27)).toEqual([]);
  });

  it("ranks wrap: king takes ace, ace takes king", () => {
    expect(rankAdjacent(13, 1)).toBe(true);
    expect(rankAdjacent(1, 13)).toBe(true);
    expect(rankAdjacent(5, 7)).toBe(false);
    expect(rankAdjacent(5, 6)).toBe(true);
  });

  it("playing a card chains the score; drawing resets the chain", () => {
    const deck = createDeck();
    const byId = (id: string) => deck.find((c) => c.id === id)!;
    const s = {
      cards: deck.slice(0, 28),
      removed: Array(28).fill(false),
      stock: deck.slice(29),
      waste: byId("spades-5"),
      chain: 0,
      score: 0,
      moves: 0,
    };
    // Base-row card at index 18 is whatever deck[18] is; find an exposed
    // neighbor of the waste instead by setting one directly.
    const custom = { ...s, cards: s.cards.map((c, i) => (i === 18 ? byId("hearts-6") : c)) };
    const played = triPeaksPlay(custom, 18);
    expect(played).not.toBeNull();
    expect(played!.chain).toBe(1);
    expect(played!.score).toBe(1);
    expect(played!.waste.id).toBe("hearts-6");
    const drawn = triPeaksDraw(played!);
    expect(drawn.chain).toBe(0);
    expect(drawn.stock).toHaveLength(custom.stock.length - 1);
  });

  it("stuck means no stock and no adjacent exposed card; clearing all 28 wins", () => {
    const s = dealTriPeaks(mulberry32(32));
    const cleared = { ...s, removed: Array(28).fill(true) };
    expect(triPeaksWon(cleared)).toBe(true);
    const stuck = { ...s, stock: [], removed: s.removed.map((r, i) => (i < 18 ? true : r)) };
    // Waste is deck[28]; make sure nothing on the base row is adjacent by
    // checking the predicate itself agrees with a manual scan.
    const manual = stuck.cards.some((c, i) => peakExposed(stuck, i) && rankAdjacent(c.rank, stuck.waste.rank));
    expect(triPeaksStuck(stuck)).toBe(!manual);
  });
});

// ============================================================ PYRAMID

describe("pyramid", () => {
  it("index math lays out rows of 1..7 = 28 cards", () => {
    expect(pyramidIndex(0, 0)).toBe(0);
    expect(pyramidIndex(6, 0)).toBe(21);
    expect(pyramidIndex(6, 6)).toBe(27);
  });

  it("only the bottom row starts exposed", () => {
    const s = dealPyramid(mulberry32(41));
    for (let i = 0; i < 21; i++) expect(pyramidExposed(s, i)).toBe(false);
    for (let i = 21; i < 28; i++) expect(pyramidExposed(s, i)).toBe(true);
  });

  it("kings leave alone; pairs must sum to 13; covered cards refuse", () => {
    const deck = createDeck();
    const byId = (id: string) => deck.find((c) => c.id === id)!;
    const base = dealPyramid(mulberry32(42));
    const s = {
      ...base,
      cards: base.cards.map((c, i) => (i === 21 ? byId("spades-13") : i === 22 ? byId("hearts-5") : i === 23 ? byId("clubs-8") : c)),
    };
    const kingGone = pyramidRemove(s, [21]);
    expect(kingGone).not.toBeNull();
    expect(kingGone!.removed[21]).toBe(true);
    const pairGone = pyramidRemove(s, [22, 23]);
    expect(pairGone).not.toBeNull();
    expect(pyramidRemove(s, [22])).toBeNull(); // 5 alone is not 13
    expect(pyramidRemove(s, [0])).toBeNull(); // covered
    const all = { ...s, removed: Array(28).fill(true) };
    expect(pyramidWon(all)).toBe(true);
  });
});

// ============================================================ BLACKJACK

describe("blackjack", () => {
  it("hand values handle aces both ways", () => {
    expect(handValue([C("spades", 1), C("hearts", 13)])).toEqual({ total: 21, soft: true });
    expect(handValue([C("spades", 1), C("hearts", 9), C("clubs", 5)])).toEqual({ total: 15, soft: false });
    expect(handValue([C("spades", 1), C("hearts", 1), C("clubs", 9)])).toEqual({ total: 21, soft: true });
    expect(handValue([C("spades", 10), C("hearts", 8)])).toEqual({ total: 18, soft: false });
  });

  /** A shoe whose pops deal, in order: the listed cards. */
  const shoeFrom = (pops: Card[]): Card[] => [...pops].reverse();

  it("a natural settles immediately at 3:2", () => {
    const shoe = shoeFrom([C("spades", 1), C("hearts", 13), C("clubs", 9), C("diamonds", 7)]);
    const s = blackjackDeal(shoe, 100, 10);
    expect(s.phase).toBe("settled");
    expect(s.chips).toBe(100 - 10 + 25);
    expect(s.message).toContain("Blackjack");
  });

  it("standing lets the dealer play out and bust", () => {
    const shoe = shoeFrom([C("spades", 10), C("hearts", 9), C("clubs", 6), C("diamonds", 10), C("spades", 13)]);
    const s = blackjackDeal(shoe, 100, 10);
    expect(s.phase).toBe("player");
    const settled = blackjackStand(s);
    expect(settled.phase).toBe("settled");
    expect(settled.dealer).toHaveLength(3); // 16 must hit, draws the king, busts
    expect(settled.chips).toBe(110);
  });

  it("hitting over 21 busts and loses the bet", () => {
    const shoe = shoeFrom([C("spades", 10), C("hearts", 6), C("clubs", 9), C("diamonds", 7), C("spades", 12)]);
    const s = blackjackDeal(shoe, 100, 10);
    const bust = blackjackHit(s);
    expect(bust.phase).toBe("settled");
    expect(bust.chips).toBe(90);
  });

  it("doubling takes exactly one card for double the stake", () => {
    const shoe = shoeFrom([C("spades", 5), C("hearts", 6), C("clubs", 9), C("diamonds", 7), C("spades", 10), C("clubs", 8)]);
    const s = blackjackDeal(shoe, 100, 10);
    const doubled = blackjackDouble(s);
    expect(doubled.phase).toBe("settled");
    expect(doubled.player).toHaveLength(3);
    expect(doubled.bet).toBe(20);
    // Player makes 21; dealer has 16, draws the 8, busts: win 2× the doubled bet.
    expect(doubled.chips).toBe(100 - 20 + 40);
  });
});

// ============================================================ VIDEO POKER

describe("video poker", () => {
  const hand = (spec: [Card["suit"], number][]): Card[] => spec.map(([suit, rank]) => C(suit, rank));

  it("evaluates every category", () => {
    expect(evaluatePokerHand(hand([["spades", 10], ["spades", 11], ["spades", 12], ["spades", 13], ["spades", 1]]))).toBe("royal-flush");
    expect(evaluatePokerHand(hand([["hearts", 5], ["hearts", 6], ["hearts", 7], ["hearts", 8], ["hearts", 9]]))).toBe("straight-flush");
    expect(evaluatePokerHand(hand([["spades", 9], ["hearts", 9], ["diamonds", 9], ["clubs", 9], ["spades", 2]]))).toBe("four-of-a-kind");
    expect(evaluatePokerHand(hand([["spades", 9], ["hearts", 9], ["diamonds", 9], ["clubs", 2], ["spades", 2]]))).toBe("full-house");
    expect(evaluatePokerHand(hand([["clubs", 2], ["clubs", 5], ["clubs", 7], ["clubs", 9], ["clubs", 12]]))).toBe("flush");
    expect(evaluatePokerHand(hand([["spades", 5], ["hearts", 6], ["diamonds", 7], ["clubs", 8], ["spades", 9]]))).toBe("straight");
    expect(evaluatePokerHand(hand([["spades", 1], ["hearts", 2], ["diamonds", 3], ["clubs", 4], ["spades", 5]]))).toBe("straight"); // wheel
    expect(evaluatePokerHand(hand([["spades", 7], ["hearts", 7], ["diamonds", 7], ["clubs", 8], ["spades", 9]]))).toBe("three-of-a-kind");
    expect(evaluatePokerHand(hand([["spades", 7], ["hearts", 7], ["diamonds", 8], ["clubs", 8], ["spades", 9]]))).toBe("two-pair");
    expect(evaluatePokerHand(hand([["spades", 11], ["hearts", 11], ["diamonds", 8], ["clubs", 4], ["spades", 9]]))).toBe("jacks-or-better");
    expect(evaluatePokerHand(hand([["spades", 10], ["hearts", 10], ["diamonds", 8], ["clubs", 4], ["spades", 9]]))).toBe("nothing"); // pair of tens doesn't pay
    expect(evaluatePokerHand(hand([["spades", 1], ["hearts", 1], ["diamonds", 8], ["clubs", 4], ["spades", 9]]))).toBe("jacks-or-better"); // aces pay
  });

  it("the paytable is 9/6 with the max-bet royal bonus", () => {
    expect(pokerPayout("full-house", 1)).toBe(9);
    expect(pokerPayout("flush", 1)).toBe(6);
    expect(pokerPayout("royal-flush", 1)).toBe(250);
    expect(pokerPayout("royal-flush", 5)).toBe(4000);
    expect(pokerPayout("nothing", 5)).toBe(0);
  });

  it("deal, hold, and draw replaces only the discards", () => {
    const s = pokerDeal(mulberry32(51), 100, 5);
    expect(s.chips).toBe(95);
    expect(s.hand).toHaveLength(5);
    const heldCard = s.hand[0];
    const held = pokerToggleHold(s, 0);
    const drawn = pokerDraw(held);
    expect(drawn.phase).toBe("settled");
    expect(drawn.hand[0]).toEqual(heldCard);
    expect(drawn.chips).toBe(95 + drawn.lastWin);
    expect(new Set(drawn.hand.map((c) => c.id)).size).toBe(5);
  });
});

// ============================================================ CHECKERS

describe("checkers", () => {
  it("opens with 12 men a side and 7 legal steps for side 1", () => {
    const b = initialCheckers();
    expect(b.filter((v) => v === 1)).toHaveLength(12);
    expect(b.filter((v) => v === 2)).toHaveLength(12);
    expect(checkersMoves(b, 1)).toHaveLength(7);
    expect(checkersWinner(b, 1)).toBe(0);
  });

  it("captures are mandatory and multi-jumps chain", () => {
    const b = Array(64).fill(0);
    // Side 1 man at row 5 col 0 (idx 40); side 2 men at 33 (r4c1) and 17 (r2c1).
    b[40] = 1;
    b[33] = 2;
    b[17] = 2;
    const moves = checkersMoves(b, 1);
    expect(moves).toHaveLength(1);
    expect(moves[0].captures).toEqual([33, 17]);
    expect(moves[0].path).toEqual([40, 26, 8]);
    const after = applyCheckersMove(b, moves[0]);
    expect(after[8]).toBe(1);
    expect(after[33]).toBe(0);
    expect(after[17]).toBe(0);
  });

  it("reaching the far rank crowns a king, which may move backward", () => {
    const b = Array(64).fill(0);
    b[10] = 1; // row 1, col 2
    b[56] = 2;
    const moves = checkersMoves(b, 1).filter((m) => m.path[m.path.length - 1] === 1);
    expect(moves.length).toBeGreaterThan(0);
    const crowned = applyCheckersMove(b, moves[0]);
    expect(crowned[1]).toBe(11);
    const kingMoves = checkersMoves(crowned, 1);
    expect(kingMoves.some((m) => m.path[1] > m.path[0])).toBe(true); // backward step exists
  });

  it("the AI returns a legal move", () => {
    const b = initialCheckers();
    const move = bestCheckersMove(b, 2, 3);
    expect(move).not.toBeNull();
    const legal = checkersMoves(b, 2);
    expect(legal.some((m) => JSON.stringify(m) === JSON.stringify(move))).toBe(true);
  });
});

// ============================================================ REVERSI

describe("reversi", () => {
  it("opens with four discs and four legal moves a side", () => {
    const b = initialReversi();
    expect(reversiScore(b)).toEqual({ one: 2, two: 2 });
    expect(reversiMoves(b, 1).sort()).toEqual([19, 26, 37, 44].sort());
  });

  it("a move flips the bracketed line", () => {
    const b = initialReversi();
    expect(reversiFlips(b, 1, 19)).toEqual([27]);
    const after = applyReversiMove(b, 1, 19);
    expect(after[19]).toBe(1);
    expect(after[27]).toBe(1);
    expect(reversiScore(after)).toEqual({ one: 4, two: 1 });
  });

  it("the AI plays a legal move and the game ends when nobody can move", () => {
    let b = initialReversi();
    const move = bestReversiMove(b, 1);
    expect(move).not.toBeNull();
    expect(reversiMoves(b, 1)).toContain(move);
    const full = Array(64).fill(1);
    expect(reversiOver(full)).toBe(true);
    b = full;
    expect(reversiScore(b).one).toBe(64);
  });
});

// ============================================================ FOUR IN A ROW

describe("four in a row", () => {
  it("pieces stack from the bottom and a full column refuses", () => {
    let b = initialConnect();
    for (let i = 0; i < 6; i++) b = dropConnect(b, 0, 1)!;
    expect(b[0]).toHaveLength(6);
    expect(dropConnect(b, 0, 2)).toBeNull();
    expect(connectFull(b)).toBe(false);
  });

  it("detects vertical, horizontal, and diagonal wins", () => {
    let v = initialConnect();
    for (let i = 0; i < 4; i++) v = dropConnect(v, 2, 1)!;
    expect(connectWinner(v)).toBe(1);
    let h = initialConnect();
    for (const c of [0, 1, 2, 3]) h = dropConnect(h, c, 2)!;
    expect(connectWinner(h)).toBe(2);
    let d = initialConnect();
    // Build a rising diagonal for side 1: (0,0) (1,1) (2,2) (3,3) with filler.
    d = dropConnect(d, 0, 1)!;
    d = dropConnect(d, 1, 2)!;
    d = dropConnect(d, 1, 1)!;
    d = dropConnect(d, 2, 2)!;
    d = dropConnect(d, 2, 2)!;
    d = dropConnect(d, 2, 1)!;
    d = dropConnect(d, 3, 2)!;
    d = dropConnect(d, 3, 2)!;
    d = dropConnect(d, 3, 2)!;
    d = dropConnect(d, 3, 1)!;
    expect(connectWinner(d)).toBe(1);
  });

  it("the AI blocks an open three", () => {
    let b = initialConnect();
    b = dropConnect(b, 0, 1)!;
    b = dropConnect(b, 1, 1)!;
    b = dropConnect(b, 2, 1)!;
    expect(bestConnectMove(b, 2)).toBe(3);
  });
});

// ============================================================ MANCALA

describe("mancala", () => {
  it("sowing distributes one stone per pit, and pit 2's four stones end in the store", () => {
    const b = initialMancala();
    const r = mancalaSow(b, 1, 2)!;
    expect(r.board.slice(0, 7)).toEqual([4, 4, 0, 5, 5, 5, 1]);
    expect(r.extraTurn).toBe(true); // last stone lands in the store
  });

  it("a sow that passes the store drops one stone there without an extra turn", () => {
    const r = mancalaSow(initialMancala(), 1, 5)!; // 4 stones: store, 7, 8, 9
    expect(r.board[6]).toBe(1);
    expect(r.extraTurn).toBe(false);
  });

  it("landing in an empty home pit captures the opposite pit", () => {
    const b = Array(14).fill(0);
    b[0] = 1; // one stone: lands in the empty pit 1
    b[11] = 4; // the pit opposite pit 1
    b[3] = 2; // side 1 keeps stones in play, so no end-sweep interferes
    b[9] = 2; // side 2 keeps stones in play too
    const r = mancalaSow(b, 1, 0)!;
    expect(r.board[6]).toBe(5); // the landed stone + the 4 opposite stones
    expect(r.board[1]).toBe(0);
    expect(r.board[11]).toBe(0);
    expect(r.over).toBe(false);
  });

  it("the game ends with a sweep when a side empties, and the AI is legal", () => {
    const b = Array(14).fill(0);
    b[5] = 1;
    b[7] = 3;
    const r = mancalaSow(b, 1, 5)!;
    expect(r.over).toBe(true);
    expect(r.board[6]).toBe(1);
    expect(r.board[13]).toBe(3);
    const move = bestMancalaMove(initialMancala(), 1);
    expect(mancalaMoves(initialMancala(), 1)).toContain(move);
  });
});

// ============================================================ PEG SOLITAIRE

describe("peg solitaire", () => {
  it("starts with 32 pegs, the center empty, and exactly 4 jumps", () => {
    const b = initialPegs();
    expect(pegsLeft(b)).toBe(32);
    expect(b[3 * 7 + 3]).toBe(0);
    expect(pegMoves(b)).toHaveLength(4);
  });

  it("a jump removes the jumped peg", () => {
    const b = initialPegs();
    const move = pegMoves(b)[0];
    const after = applyPegMove(b, move);
    expect(pegsLeft(after)).toBe(31);
    expect(after[move.from]).toBe(0);
    expect(after[move.over]).toBe(0);
    expect(after[move.to]).toBe(1);
  });
});
