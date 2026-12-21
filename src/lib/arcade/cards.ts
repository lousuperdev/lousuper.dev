// A standard 52-card deck model shared by every card game in the Arcade.
// Card faces are rendered from rank + suit glyphs only — original layout,
// no artwork borrowed from any commercial deck.

import { shuffled, type Rng } from "./rng";

export type Suit = "spades" | "hearts" | "diamonds" | "clubs";

export interface Card {
  suit: Suit;
  /** 1 (ace) through 13 (king). */
  rank: number;
  id: string;
}

export const SUITS: Suit[] = ["spades", "hearts", "diamonds", "clubs"];

export const SUIT_GLYPH: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

export function isRed(card: Card): boolean {
  return card.suit === "hearts" || card.suit === "diamonds";
}

export function rankLabel(rank: number): string {
  if (rank === 1) return "A";
  if (rank === 11) return "J";
  if (rank === 12) return "Q";
  if (rank === 13) return "K";
  return String(rank);
}

export function cardLabel(card: Card): string {
  return `${rankLabel(card.rank)}${SUIT_GLYPH[card.suit]}`;
}

/** A fresh ordered deck (aces first by suit). */
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ suit, rank, id: `${suit}-${rank}` });
    }
  }
  return deck;
}

/** `count` decks shuffled together with the given RNG. */
export function createShoe(rng: Rng, count = 1): Card[] {
  const cards: Card[] = [];
  for (let d = 0; d < count; d++) {
    for (const c of createDeck()) {
      cards.push(count === 1 ? c : { ...c, id: `${c.id}-${d}` });
    }
  }
  return shuffled(cards, rng);
}
