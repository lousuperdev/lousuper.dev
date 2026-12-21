import { describe, it, expect } from "vitest";
import { mulberry32, shuffled, randInt, pick } from "@/lib/arcade/rng";
import { createDeck, createShoe, cardLabel, isRed } from "@/lib/arcade/cards";
import {
  emptyProfile,
  parseProfile,
  recordResult,
  tokensForResult,
  totalPlays,
  totalWins,
} from "@/lib/arcade/profile";
import { renderWav } from "@/lib/arcade/sound";

describe("arcade rng", () => {
  it("mulberry32 is deterministic for a seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("different seeds diverge and values stay in [0,1)", () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const xs = Array.from({ length: 50 }, () => a());
    const ys = Array.from({ length: 50 }, () => b());
    expect(xs).not.toEqual(ys);
    expect(xs.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it("shuffle preserves the multiset and does not mutate the input", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffled(input, mulberry32(7));
    expect([...out].sort((x, y) => x - y)).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("randInt stays inside the inclusive range; pick returns a member", () => {
    const rng = mulberry32(9);
    for (let i = 0; i < 200; i++) {
      const v = randInt(rng, 3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
    }
    expect(["a", "b"]).toContain(pick(["a", "b"], rng));
  });
});

describe("arcade cards", () => {
  it("a deck is 52 unique cards, aces through kings in four suits", () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
    expect(deck.filter((c) => c.rank === 1)).toHaveLength(4);
    expect(deck.filter((c) => c.rank === 13)).toHaveLength(4);
  });

  it("a two-deck shoe is 104 unique cards", () => {
    const shoe = createShoe(mulberry32(3), 2);
    expect(shoe).toHaveLength(104);
    expect(new Set(shoe.map((c) => c.id)).size).toBe(104);
  });

  it("labels and colors read the way players expect", () => {
    expect(cardLabel({ suit: "spades", rank: 1, id: "x" })).toBe("A♠");
    expect(cardLabel({ suit: "hearts", rank: 12, id: "y" })).toBe("Q♥");
    expect(isRed({ suit: "diamonds", rank: 5, id: "z" })).toBe(true);
    expect(isRed({ suit: "clubs", rank: 5, id: "w" })).toBe(false);
  });
});

describe("arcade profile (tokens, badges, bests — all local)", () => {
  it("finishing always pays; winning pays more", () => {
    expect(tokensForResult({ score: 0, won: false })).toBeGreaterThan(0);
    expect(tokensForResult({ score: 0, won: true })).toBeGreaterThan(tokensForResult({ score: 0, won: false }));
  });

  it("recordResult banks tokens, counts plays and wins, and tracks bests", () => {
    const first = recordResult(emptyProfile(), "snake", "Snake", { score: 12, won: false }, 1000);
    expect(first.profile.tokens).toBe(first.tokensEarned);
    expect(totalPlays(first.profile)).toBe(1);
    expect(totalWins(first.profile)).toBe(0);
    expect(first.profile.best.snake).toBe(12);
    expect(first.isNewBest).toBe(true);
    const second = recordResult(first.profile, "snake", "Snake", { score: 5, won: true }, 2000);
    expect(second.profile.best.snake).toBe(12); // best only moves up
    expect(second.isNewBest).toBe(false);
    expect(totalWins(second.profile)).toBe(1);
  });

  it("badges: first finish, first win, and the per-game champion", () => {
    const r = recordResult(emptyProfile(), "reversi", "Reversi", { score: 40, won: true }, 500);
    const ids = r.newBadges.map((b) => b.id);
    expect(ids).toContain("first-steps");
    expect(ids).toContain("first-win");
    expect(ids).toContain("win:reversi");
    const again = recordResult(r.profile, "reversi", "Reversi", { score: 41, won: true }, 600);
    expect(again.newBadges.map((b) => b.id)).not.toContain("win:reversi");
  });

  it("parseProfile survives garbage and partial data", () => {
    expect(parseProfile(null)).toEqual(emptyProfile());
    expect(parseProfile("{not json")).toEqual(emptyProfile());
    const partial = parseProfile(JSON.stringify({ tokens: 33 }));
    expect(partial.tokens).toBe(33);
    expect(partial.badges).toEqual([]);
  });
});

describe("arcade sound (synthesized WAVs)", () => {
  it("renderWav produces a valid 16-bit mono WAV header", () => {
    const wav = renderWav([{ freq: 440, at: 0, dur: 0.05 }]);
    const text = (at: number, n: number) => String.fromCharCode(...wav.slice(at, at + n));
    expect(text(0, 4)).toBe("RIFF");
    expect(text(8, 4)).toBe("WAVE");
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(view.getUint32(40, true)).toBe(wav.length - 44);
    expect(wav.length).toBeGreaterThan(44);
  });
});
