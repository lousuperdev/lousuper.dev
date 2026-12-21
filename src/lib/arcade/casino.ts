// Casino card games — pure logic for Blackjack and video poker
// (Jacks-or-Better class). Chips here are the game's own play stack; the
// Arcade's tokens are banked by the shell from the final score, never
// wagered. No real money exists anywhere in the Arcade.

import { createShoe, type Card } from "./cards";
import { mulberry32, type Rng } from "./rng";

// ============================================================ SHARED

export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 1) {
      aces++;
      total += 11;
    } else {
      total += Math.min(c.rank, 10);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

// ============================================================ BLACKJACK

export type BlackjackPhase = "player" | "settled";

export interface BlackjackState {
  shoe: Card[];
  player: Card[];
  dealer: Card[];
  chips: number;
  bet: number;
  phase: BlackjackPhase;
  message: string;
  /** Chips change on the last settled hand (0 while playing). */
  lastDelta: number;
  doubled: boolean;
}

export const BLACKJACK_START_CHIPS = 100;
export const BLACKJACK_MIN_BET = 5;

export function newShoe(rng: Rng): Card[] {
  return createShoe(rng, 2);
}

/** Start a hand. The shoe is (re)built by the caller when it runs low —
    the state carries whatever shoe it is given. */
export function blackjackDeal(shoe: Card[], chips: number, bet: number): BlackjackState {
  const s = [...shoe];
  const player = [s.pop()!, s.pop()!];
  const dealer = [s.pop()!, s.pop()!];
  const base: BlackjackState = {
    shoe: s,
    player,
    dealer,
    chips: chips - bet,
    bet,
    phase: "player",
    message: "",
    lastDelta: 0,
    doubled: false,
  };
  const pBJ = handValue(player).total === 21;
  const dBJ = handValue(dealer).total === 21;
  if (pBJ || dBJ) {
    return settleBlackjack(base);
  }
  return { ...base, message: "Your move — hit, stand, or double." };
}

function settleBlackjack(s: BlackjackState): BlackjackState {
  let dealer = [...s.dealer];
  const shoe = [...s.shoe];
  const playerTotal = handValue(s.player).total;
  const playerBust = playerTotal > 21;
  const naturals = (s.player.length === 2 && playerTotal === 21) || (dealer.length === 2 && handValue(dealer).total === 21);
  if (!playerBust && !naturals) {
    while (handValue(dealer).total < 17) {
      dealer = [...dealer, shoe.pop()!];
    }
  }
  const dealerTotal = handValue(dealer).total;
  const pBJ = s.player.length === 2 && playerTotal === 21;
  const dBJ = dealer.length === 2 && dealerTotal === 21;
  let delta = 0;
  let message: string;
  if (playerBust) {
    message = `Bust with ${playerTotal}. The house takes the hand.`;
  } else if (pBJ && !dBJ) {
    delta = s.bet + Math.floor(s.bet * 1.5);
    message = "Blackjack! Pays 3 to 2.";
  } else if (dBJ && !pBJ) {
    message = "Dealer has blackjack.";
  } else if (dealerTotal > 21) {
    delta = s.bet * 2;
    message = `Dealer busts with ${dealerTotal}. You win.`;
  } else if (playerTotal > dealerTotal) {
    delta = s.bet * 2;
    message = `${playerTotal} beats ${dealerTotal}. You win.`;
  } else if (playerTotal < dealerTotal) {
    message = `${dealerTotal} beats ${playerTotal}.`;
  } else {
    delta = s.bet;
    message = `Push at ${playerTotal} — your bet comes back.`;
  }
  return { ...s, dealer, shoe, phase: "settled", chips: s.chips + delta, lastDelta: delta - s.bet, message };
}

export function blackjackHit(s: BlackjackState): BlackjackState {
  if (s.phase !== "player") return s;
  const shoe = [...s.shoe];
  const player = [...s.player, shoe.pop()!];
  const next = { ...s, shoe, player };
  if (handValue(player).total >= 21) return settleBlackjack(next);
  return next;
}

export function blackjackStand(s: BlackjackState): BlackjackState {
  if (s.phase !== "player") return s;
  return settleBlackjack(s);
}

export function blackjackDouble(s: BlackjackState): BlackjackState {
  if (s.phase !== "player" || s.player.length !== 2 || s.chips < s.bet) return s;
  const shoe = [...s.shoe];
  const player = [...s.player, shoe.pop()!];
  const next: BlackjackState = {
    ...s,
    shoe,
    player,
    chips: s.chips - s.bet,
    bet: s.bet * 2,
    doubled: true,
  };
  return settleBlackjack(next);
}

export function blackjackScore(s: BlackjackState): number {
  return s.chips;
}

// ============================================================ VIDEO POKER (Jacks or Better class)

export type PokerCategory =
  | "royal-flush"
  | "straight-flush"
  | "four-of-a-kind"
  | "full-house"
  | "flush"
  | "straight"
  | "three-of-a-kind"
  | "two-pair"
  | "jacks-or-better"
  | "nothing";

export const POKER_LABELS: Record<PokerCategory, string> = {
  "royal-flush": "Royal Flush",
  "straight-flush": "Straight Flush",
  "four-of-a-kind": "Four of a Kind",
  "full-house": "Full House",
  flush: "Flush",
  straight: "Straight",
  "three-of-a-kind": "Three of a Kind",
  "two-pair": "Two Pair",
  "jacks-or-better": "Jacks or Better",
  nothing: "Nothing",
};

/** Per-coin payouts, 9/6 schedule. Royal pays 800/coin at max bet. */
export function pokerPayout(category: PokerCategory, bet: number): number {
  const perCoin: Record<PokerCategory, number> = {
    "royal-flush": bet === 5 ? 800 : 250,
    "straight-flush": 50,
    "four-of-a-kind": 25,
    "full-house": 9,
    flush: 6,
    straight: 4,
    "three-of-a-kind": 3,
    "two-pair": 2,
    "jacks-or-better": 1,
    nothing: 0,
  };
  return perCoin[category] * bet;
}

export function evaluatePokerHand(cards: Card[]): PokerCategory {
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const uniq = [...new Set(ranks)];
  let straight = false;
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[4] - uniq[0] === 4) {
      straight = true;
      straightHigh = uniq[4];
    } else if (JSON.stringify(uniq) === JSON.stringify([1, 2, 3, 4, 5])) {
      straight = true;
      straightHigh = 5;
    } else if (JSON.stringify(uniq) === JSON.stringify([1, 10, 11, 12, 13])) {
      straight = true;
      straightHigh = 14;
    }
  }
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.values()].sort((a, b) => b - a);
  if (straight && flush && straightHigh === 14) return "royal-flush";
  if (straight && flush) return "straight-flush";
  if (groups[0] === 4) return "four-of-a-kind";
  if (groups[0] === 3 && groups[1] === 2) return "full-house";
  if (flush) return "flush";
  if (straight) return "straight";
  if (groups[0] === 3) return "three-of-a-kind";
  if (groups[0] === 2 && groups[1] === 2) return "two-pair";
  if (groups[0] === 2) {
    const pairRank = [...counts.entries()].find(([, n]) => n === 2)![0];
    if (pairRank === 1 || pairRank >= 11) return "jacks-or-better";
  }
  return "nothing";
}

export interface PokerState {
  deck: Card[];
  hand: Card[];
  held: boolean[];
  phase: "draw" | "settled";
  chips: number;
  bet: number;
  lastWin: number;
  category: PokerCategory | null;
}

export const POKER_START_CHIPS = 100;

export function pokerDeal(rng: Rng, chips: number, bet: number): PokerState {
  const deck = createShoe(rng, 1);
  return {
    deck: deck.slice(5),
    hand: deck.slice(0, 5),
    held: [false, false, false, false, false],
    phase: "draw",
    chips: chips - bet,
    bet,
    lastWin: 0,
    category: null,
  };
}

export function pokerToggleHold(s: PokerState, i: number): PokerState {
  if (s.phase !== "draw") return s;
  return { ...s, held: s.held.map((h, j) => (j === i ? !h : h)) };
}

export function pokerDraw(s: PokerState): PokerState {
  if (s.phase !== "draw") return s;
  const deck = [...s.deck];
  const hand = s.hand.map((c, i) => (s.held[i] ? c : deck.pop()!));
  const category = evaluatePokerHand(hand);
  const win = pokerPayout(category, s.bet);
  return { ...s, deck, hand, phase: "settled", category, lastWin: win, chips: s.chips + win };
}

/** A deterministic RNG factory re-exported for tests and components. */
export { mulberry32 };
