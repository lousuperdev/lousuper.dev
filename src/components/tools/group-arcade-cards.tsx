"use client";

// The card room: Klondike, FreeCell, Three Peaks, Pyramid, Blackjack,
// and Video Poker. All logic lives in src/lib/arcade (pure, tested);
// these components only render state and route clicks.

import { useEffect, useRef, useState } from "react";
import { GameShell, useArcade } from "@/components/arcade/GameShell";
import { CardSlot, PlayingCard } from "@/components/arcade/PlayingCard";
import { mulberry32, type Rng } from "@/lib/arcade/rng";
import { rankLabel, SUIT_GLYPH, isRed, type Card } from "@/lib/arcade/cards";
import { sfx } from "@/lib/arcade/sound";
import {
  dealFreeCell,
  dealKlondike,
  dealPyramid,
  dealTriPeaks,
  freeCellCapacity,
  freeCellMove,
  freeCellWon,
  isRun,
  klondikeAutoFinishable,
  klondikeAutoFoundation,
  klondikeDraw,
  klondikeMove,
  klondikeWon,
  peakCoveredBy,
  PEAK_SPOTS,
  pyramidDraw,
  pyramidExposed,
  pyramidIndex,
  pyramidRemove,
  pyramidScore,
  pyramidWon,
  rankAdjacent,
  triPeaksDraw,
  triPeaksPlay,
  triPeaksStuck,
  triPeaksWon,
  type FreeCellState,
  type KlondikeState,
  type PyramidState,
  type TriPeaksState,
} from "@/lib/arcade/solitaire";
import {
  blackjackDeal,
  blackjackDouble,
  blackjackHit,
  blackjackScore,
  blackjackStand,
  handValue,
  newShoe,
  pokerDeal,
  pokerDraw,
  pokerPayout,
  pokerToggleHold,
  BLACKJACK_MIN_BET,
  POKER_LABELS,
  type BlackjackState,
  type PokerCategory,
  type PokerState,
} from "@/lib/arcade/casino";

const freshRng = (): Rng => mulberry32((Date.now() % 2147483646) + 1);

const primaryBtn =
  "min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-display text-base font-bold text-zinc-950 transition hover:bg-amber-300";
const ghostBtn =
  "min-h-11 rounded-lg border border-zinc-600 px-4 py-2 font-display text-base font-semibold text-zinc-100 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-40";

function StartPanel({ blurb, label, onStart }: { blurb: string; label: string; onStart: () => void }) {
  return (
    <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
      <p className="mx-auto max-w-md text-base text-zinc-300">{blurb}</p>
      <button type="button" className={`${primaryBtn} mt-5`} onClick={onStart}>
        {label}
      </button>
    </div>
  );
}

function useSeconds(active: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  return seconds;
}

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// ================================================================ KLONDIKE

type KlondikeSel =
  | { kind: "waste" }
  | { kind: "tableau"; col: number; count: number }
  | { kind: "foundation"; fi: number }
  | null;

function KlondikeGame() {
  const { finish } = useArcade();
  const [state, setState] = useState<KlondikeState | null>(null);
  const [history, setHistory] = useState<KlondikeState[]>([]);
  const [sel, setSel] = useState<KlondikeSel>(null);
  const won = state ? klondikeWon(state) : false;
  const seconds = useSeconds(state !== null && !won);

  useEffect(() => {
    if (state && won) finish({ score: state.score, won: true });
  }, [state, won, finish]);

  const apply = (next: KlondikeState | null) => {
    if (!next || !state) return;
    setHistory((h) => [...h.slice(-199), state]);
    setState(next);
    setSel(null);
  };

  const start = () => {
    setState(dealKlondike(freshRng(), 1));
    setHistory([]);
    setSel(null);
    sfx("deal");
  };

  const tryFoundation = (from: "waste" | number) => {
    if (!state) return;
    const next =
      from === "waste"
        ? klondikeMove(state, { kind: "waste-to-foundation" })
        : klondikeMove(state, { kind: "tableau-to-foundation", from });
    if (next) {
      sfx("move");
      apply(next);
    }
  };

  const clickTableauCard = (col: number, index: number) => {
    if (!state) return;
    const pile = state.tableau[col];
    const card = pile[index];
    if (!card.up) return;
    if (sel) {
      const next =
        sel.kind === "waste"
          ? klondikeMove(state, { kind: "waste-to-tableau", dest: col })
          : sel.kind === "tableau" && sel.col !== col
            ? klondikeMove(state, { kind: "tableau-to-tableau", from: sel.col, dest: col, count: sel.count })
            : sel.kind === "foundation"
              ? klondikeMove(state, { kind: "foundation-to-tableau", foundation: sel.fi, dest: col })
              : null;
      if (next) {
        sfx("move");
        apply(next);
        return;
      }
    }
    // Select the face-up run from the clicked card to the top.
    setSel({ kind: "tableau", col, count: pile.length - index });
    sfx("click");
  };

  const clickTableauSlot = (col: number) => {
    if (!state || !sel) return;
    const next =
      sel.kind === "waste"
        ? klondikeMove(state, { kind: "waste-to-tableau", dest: col })
        : sel.kind === "tableau" && sel.col !== col
          ? klondikeMove(state, { kind: "tableau-to-tableau", from: sel.col, dest: col, count: sel.count })
          : sel.kind === "foundation"
            ? klondikeMove(state, { kind: "foundation-to-tableau", foundation: sel.fi, dest: col })
            : null;
    if (next) {
      sfx("move");
      apply(next);
    }
  };

  const clickFoundation = (fi: number) => {
    if (!state) return;
    if (sel?.kind === "waste") return tryFoundation("waste");
    if (sel?.kind === "tableau" && sel.count === 1) return tryFoundation(sel.col);
    if (state.foundations[fi].length > 0) {
      setSel({ kind: "foundation", fi });
      sfx("click");
    }
  };

  const autoFinish = () => {
    if (!state) return;
    let s = state;
    for (let guard = 0; guard < 60; guard++) {
      let moved = false;
      const wasteTop = s.waste[s.waste.length - 1];
      if (wasteTop && klondikeAutoFoundation(s, wasteTop)) {
        const n = klondikeMove(s, { kind: "waste-to-foundation" });
        if (n) { s = n; moved = true; }
      }
      for (let c = 0; c < 7 && !moved; c++) {
        const pile = s.tableau[c];
        const top = pile[pile.length - 1];
        if (top?.up && klondikeAutoFoundation(s, top)) {
          const n = klondikeMove(s, { kind: "tableau-to-foundation", from: c });
          if (n) { s = n; moved = true; }
        }
      }
      if (!moved) break;
    }
    sfx("win");
    apply(s);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setState(prev);
    setSel(null);
  };

  if (!state) {
    return (
      <StartPanel
        blurb="The classic patience game, draw-one. Build the four foundations from ace to king; stack the tableau in alternating colors. Tap a card, then tap where it goes — double-tap sends a card home."
        label="Deal the cards"
        onStart={start}
      />
    );
  }

  const wasteTop = state.waste[state.waste.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Score <strong className="text-white">{state.score}</strong></span>
        <span>Moves <strong className="text-white">{state.moves}</strong></span>
        <span>Time <strong className="text-white">{fmtTime(seconds)}</strong></span>
        <span className="flex-1" />
        <button type="button" className={ghostBtn} onClick={undo} disabled={history.length === 0}>
          Undo
        </button>
        {klondikeAutoFinishable(state) && !won && (
          <button type="button" className={primaryBtn} onClick={autoFinish}>
            Auto-finish
          </button>
        )}
      </div>

      <div className="flex gap-1.5 sm:gap-3">
        {state.stock.length > 0 ? (
          <PlayingCard
            faceDown
            label={`Draw from the stock, ${state.stock.length} cards left`}
            onClick={() => { apply(klondikeDraw(state)); sfx("flip"); }}
          />
        ) : (
          <CardSlot
            label={state.waste.length > 0 ? "Turn the waste pile back over" : "Stock empty"}
            onClick={() => { if (state.waste.length > 0) { apply(klondikeDraw(state)); sfx("flip"); } }}
          />
        )}
        {wasteTop ? (
          <PlayingCard
            card={wasteTop}
            selected={sel?.kind === "waste"}
            label={`Waste: ${rankLabel(wasteTop.rank)} of ${wasteTop.suit}. Activate to select, double-tap for foundation`}
            onClick={() => { setSel({ kind: "waste" }); sfx("click"); }}
          />
        ) : (
          <CardSlot label="Waste pile is empty" />
        )}
        <span className="flex-1" />
        {state.foundations.map((f, fi) => {
          const top = f[f.length - 1];
          return top ? (
            <PlayingCard
              key={fi}
              card={top}
              selected={sel?.kind === "foundation" && sel.fi === fi}
              label={`Foundation, ${top.suit}, up to ${rankLabel(top.rank)}`}
              onClick={() => clickFoundation(fi)}
            />
          ) : (
            <CardSlot key={fi} label={`Empty foundation for ${["spades", "hearts", "diamonds", "clubs"][fi]}`} onClick={() => clickFoundation(fi)} />
          );
        })}
      </div>

      <div className="flex gap-1.5 sm:gap-3">
        {state.tableau.map((pile, col) => (
          <div key={col} className="flex-1">
            {pile.length === 0 ? (
              <CardSlot label={`Empty tableau column ${col + 1}`} onClick={() => clickTableauSlot(col)} />
            ) : (
              pile.map((card, index) => (
                <div key={card.id} className={index > 0 ? "-mt-9 sm:-mt-[3.25rem]" : ""}>
                  {card.up ? (
                    <PlayingCard
                      card={card}
                      selected={sel?.kind === "tableau" && sel.col === col && index === pile.length - sel.count}
                      label={`${rankLabel(card.rank)} of ${card.suit}, column ${col + 1}`}
                      onClick={() => clickTableauCard(col, index)}
                    />
                  ) : (
                    <PlayingCard faceDown label={`Face-down card, column ${col + 1}`} />
                  )}
                </div>
              ))
            )}
          </div>
        ))}
      </div>
      {won && <p className="text-base font-semibold text-emerald-300">All four foundations are home. That&apos;s a win — banked above.</p>}
    </div>
  );
}

export function KlondikeSolitaire() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="klondike-solitaire" gameName="Klondike Solitaire" onRestart={() => setRound((r) => r + 1)}>
      <KlondikeGame key={round} />
    </GameShell>
  );
}

// ================================================================ FREECELL

type FreeCellSel = { kind: "cascade"; from: number; count: number } | { kind: "cell"; cell: number } | null;

function FreeCellGame() {
  const { finish } = useArcade();
  const [state, setState] = useState<FreeCellState | null>(null);
  const [sel, setSel] = useState<FreeCellSel>(null);
  const won = state ? freeCellWon(state) : false;

  useEffect(() => {
    if (state && won) finish({ score: Math.max(50, 600 - state.moves), won: true });
  }, [state, won, finish]);

  const start = () => {
    setState(dealFreeCell(freshRng()));
    setSel(null);
    sfx("deal");
  };

  if (!state) {
    return (
      <StartPanel
        blurb="Every card face-up, four free cells for parking. Any card order you can defend, you can build — nearly every deal is winnable with enough patience. Tap a run to pick it up, tap a destination to set it down."
        label="Deal the cards"
        onStart={start}
      />
    );
  }

  const apply = (next: FreeCellState | null) => {
    if (!next) return;
    sfx("move");
    setState(next);
    setSel(null);
  };

  const clickCascadeCard = (col: number, index: number) => {
    const pile = state.cascades[col];
    if (sel) {
      const next =
        sel.kind === "cascade" && sel.from !== col
          ? freeCellMove(state, { kind: "cascade-to-cascade", from: sel.from, dest: col, count: sel.count })
          : sel.kind === "cell"
            ? freeCellMove(state, { kind: "cell-to-cascade", cell: sel.cell, dest: col })
            : null;
      if (next) return apply(next);
    }
    // Select the longest movable run that includes the clicked card.
    let startIdx = index;
    while (startIdx > 0 && isRun(pile.slice(startIdx - 1))) startIdx--;
    let count = pile.length - startIdx;
    const cap = freeCellCapacity(state);
    if (count > cap) count = cap;
    setSel({ kind: "cascade", from: col, count });
    sfx("click");
  };

  const clickCascadeSlot = (col: number) => {
    if (!sel) return;
    const next =
      sel.kind === "cascade" && sel.from !== col
        ? freeCellMove(state, { kind: "cascade-to-cascade", from: sel.from, dest: col, count: sel.count })
        : sel.kind === "cell"
          ? freeCellMove(state, { kind: "cell-to-cascade", cell: sel.cell, dest: col })
          : null;
    apply(next);
  };

  const clickCell = (cell: number) => {
    if (sel?.kind === "cascade") {
      // A cell takes the cascade's top card only, whatever run was selected.
      return apply(freeCellMove(state, { kind: "cascade-to-cell", from: sel.from, cell }));
    }
    if (sel?.kind === "cell" && sel.cell === cell) return setSel(null);
    if (state.cells[cell]) {
      setSel({ kind: "cell", cell });
      sfx("click");
    }
  };

  const clickFoundation = () => {
    if (!sel) return;
    const next =
      sel.kind === "cascade"
        ? freeCellMove(state, { kind: "cascade-to-foundation", from: sel.from })
        : freeCellMove(state, { kind: "cell-to-foundation", cell: sel.cell });
    apply(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Moves <strong className="text-white">{state.moves}</strong></span>
        <span>Free cells <strong className="text-white">{state.cells.filter((c) => !c).length}</strong></span>
        <span>You can carry <strong className="text-white">{freeCellCapacity(state)}</strong> cards at once</span>
      </div>

      <div className="flex gap-1.5 sm:gap-3">
        {state.cells.map((card, i) =>
          card ? (
            <PlayingCard
              key={i}
              small
              card={card}
              selected={sel?.kind === "cell" && sel.cell === i}
              label={`Free cell: ${rankLabel(card.rank)} of ${card.suit}`}
              onClick={() => clickCell(i)}
            />
          ) : (
            <CardSlot key={i} small label={`Free cell ${i + 1}, empty`} onClick={() => clickCell(i)} />
          )
        )}
        <span className="flex-1" />
        {state.foundations.map((f, fi) => {
          const top = f[f.length - 1];
          return top ? (
            <PlayingCard key={fi} small card={top} label={`Foundation, ${top.suit}`} onClick={clickFoundation} />
          ) : (
            <CardSlot key={fi} small label="Empty foundation" onClick={clickFoundation} />
          );
        })}
      </div>

      <div className="flex gap-1 sm:gap-2">
        {state.cascades.map((pile, col) => (
          <div key={col} className="flex-1">
            {pile.length === 0 ? (
              <CardSlot small label={`Empty cascade ${col + 1}`} onClick={() => clickCascadeSlot(col)} />
            ) : (
              pile.map((card, index) => (
                <div key={card.id} className={index > 0 ? "-mt-[1.625rem] sm:-mt-[2.125rem]" : ""}>
                  <PlayingCard
                    small
                    card={card}
                    selected={sel?.kind === "cascade" && sel.from === col && index === pile.length - sel.count}
                    label={`${rankLabel(card.rank)} of ${card.suit}, cascade ${col + 1}`}
                    onClick={() => clickCascadeCard(col, index)}
                  />
                </div>
              ))
            )}
          </div>
        ))}
      </div>
      {won && <p className="text-base font-semibold text-emerald-300">Every card is home. FreeCell, solved — banked above.</p>}
    </div>
  );
}

export function FreeCell() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="freecell" gameName="FreeCell" onRestart={() => setRound((r) => r + 1)}>
      <FreeCellGame key={round} />
    </GameShell>
  );
}

// ================================================================ MINI CARDS (peaks / pyramid)

function MiniCard({
  card,
  faceDown = false,
  gone = false,
  hot = false,
  picked = false,
  style,
  onClick,
  label,
}: {
  card: Card;
  faceDown?: boolean;
  gone?: boolean;
  hot?: boolean;
  picked?: boolean;
  style: React.CSSProperties;
  onClick?: () => void;
  label: string;
}) {
  if (gone) return <span style={style} className="absolute" aria-hidden />;
  const red = isRed(card);
  const cls = faceDown
    ? "border-indigo-300/50 bg-indigo-900"
    : `${red ? "text-red-600" : "text-zinc-900"} bg-zinc-50 ${picked ? "ring-2 ring-amber-300" : hot ? "ring-2 ring-emerald-300/70" : "ring-1 ring-zinc-300"}`;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      style={style}
      className={`absolute flex flex-col items-center justify-center rounded-md font-display font-bold leading-none shadow transition ${cls}`}
    >
      {faceDown ? (
        <span aria-hidden className="text-[10px] text-indigo-300 sm:text-sm">✦</span>
      ) : (
        <>
          <span className="text-[11px] sm:text-base">{rankLabel(card.rank)}</span>
          <span className="text-[11px] sm:text-base">{SUIT_GLYPH[card.suit]}</span>
        </>
      )}
    </button>
  );
}

// ================================================================ THREE PEAKS

function TriPeaksGame() {
  const { finish } = useArcade();
  const [state, setState] = useState<TriPeaksState | null>(null);
  const won = state ? triPeaksWon(state) : false;
  const stuck = state ? !won && triPeaksStuck(state) : false;

  useEffect(() => {
    if (!state) return;
    if (won) finish({ score: state.score, won: true });
    else if (stuck) finish({ score: state.score, won: false });
  }, [state, won, stuck, finish]);

  const start = () => {
    setState(dealTriPeaks(freshRng()));
    sfx("deal");
  };

  if (!state) {
    return (
      <StartPanel
        blurb="Three peaks of cards over a shared base row. Clear a card onto the waste pile when it's one rank up or down from the card showing — suit doesn't matter, and kings and aces wrap around. Long unbroken runs pay the most."
        label="Deal the peaks"
        onStart={start}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Score <strong className="text-white">{state.score}</strong></span>
        <span>Chain <strong className="text-amber-300">{state.chain}</strong></span>
        <span>Cards left <strong className="text-white">{state.removed.filter((r) => !r).length}</strong></span>
      </div>

      <div className="relative mx-auto w-full max-w-[620px]" style={{ aspectRatio: "10 / 4.8" }}>
        {state.cards.map((card, i) => {
          const spot = PEAK_SPOTS[i];
          const covered = peakCoveredBy(i).some((j) => !state.removed[j]);
          const exposed = !state.removed[i] && !covered;
          return (
            <MiniCard
              key={card.id}
              card={card}
              gone={state.removed[i]}
              faceDown={covered}
              hot={exposed && rankAdjacent(card.rank, state.waste.rank)}
              label={
                state.removed[i]
                  ? "Cleared"
                  : covered
                    ? "Covered card"
                    : `${rankLabel(card.rank)} of ${card.suit}${rankAdjacent(card.rank, state.waste.rank) ? " — playable" : ""}`
              }
              style={{ left: `${spot.x * 10 + 0.3}%`, top: `${spot.y * 22.5}%`, width: "9.4%", height: "30%" }}
              onClick={() => {
                if (!exposed) return;
                const next = triPeaksPlay(state, i);
                if (next) {
                  sfx("match");
                  setState(next);
                }
              }}
            />
          );
        })}
      </div>

      <div className="flex items-end gap-3">
        {state.stock.length > 0 ? (
          <PlayingCard
            faceDown
            small
            label={`Draw from the stock, ${state.stock.length} left`}
            onClick={() => { setState(triPeaksDraw(state)); sfx("flip"); }}
          />
        ) : (
          <CardSlot small label="Stock empty" />
        )}
        <div>
          <p className="mb-1 text-sm text-zinc-400">Waste — play one up or one down</p>
          <PlayingCard small card={state.waste} label={`Waste: ${rankLabel(state.waste.rank)} of ${state.waste.suit}`} />
        </div>
        {stuck && <p className="pb-2 text-base font-semibold text-red-300">No moves left and the stock is dry — banked above.</p>}
        {won && <p className="pb-2 text-base font-semibold text-emerald-300">All three peaks cleared — banked above.</p>}
      </div>
    </div>
  );
}

export function ThreePeaksSolitaire() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="three-peaks-solitaire" gameName="Three Peaks Solitaire" onRestart={() => setRound((r) => r + 1)}>
      <TriPeaksGame key={round} />
    </GameShell>
  );
}

// ================================================================ PYRAMID

function PyramidGame() {
  const { finish } = useArcade();
  const [state, setState] = useState<PyramidState | null>(null);
  const [sel, setSel] = useState<(number | "waste")[]>([]);
  const won = state ? pyramidWon(state) : false;

  const availableRanks = (s: PyramidState): number[] => {
    const ranks: number[] = [];
    s.cards.forEach((c, i) => {
      if (pyramidExposed(s, i)) ranks.push(c.rank);
    });
    const top = s.waste[s.waste.length - 1];
    if (top) ranks.push(top.rank);
    return ranks;
  };
  const hasMove = (s: PyramidState): boolean => {
    const ranks = availableRanks(s);
    if (ranks.includes(13)) return true;
    const seen = new Set<number>();
    for (const r of ranks) {
      if (seen.has(13 - r)) return true;
      seen.add(r);
    }
    return false;
  };
  const stuck = state ? !won && state.stock.length === 0 && state.redealsLeft === 0 && !hasMove(state) : false;

  useEffect(() => {
    if (!state) return;
    if (won) finish({ score: pyramidScore(state), won: true });
    else if (stuck) finish({ score: pyramidScore(state), won: false });
  }, [state, won, stuck, finish]);

  const start = () => {
    setState(dealPyramid(freshRng()));
    setSel([]);
    sfx("deal");
  };

  if (!state) {
    return (
      <StartPanel
        blurb="Dismantle the pyramid by pairing exposed cards that add to thirteen — kings go alone, queens pair with aces, jacks with twos. Only fully uncovered cards can play, and the waste pile is fair game."
        label="Build the pyramid"
        onStart={start}
      />
    );
  }

  const clickTarget = (target: number | "waste", rank: number) => {
    if (rank === 13) {
      const next = pyramidRemove(state, [target]);
      if (next) {
        sfx("match");
        setState(next);
        setSel([]);
      }
      return;
    }
    if (sel.includes(target)) {
      setSel(sel.filter((t) => t !== target));
      return;
    }
    const nextSel = [...sel, target];
    if (nextSel.length === 2) {
      const removed = pyramidRemove(state, nextSel);
      if (removed) {
        sfx("match");
        setState(removed);
        setSel([]);
      } else {
        sfx("click");
        setSel([target]);
      }
    } else {
      sfx("click");
      setSel(nextSel);
    }
  };

  const wasteTop = state.waste[state.waste.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Score <strong className="text-white">{pyramidScore(state)}</strong></span>
        <span>Cards left <strong className="text-white">{state.removed.filter((r) => !r).length}</strong></span>
        <span>Stock <strong className="text-white">{state.stock.length}</strong></span>
        <span>Redeals <strong className="text-white">{state.redealsLeft}</strong></span>
      </div>

      <div className="relative mx-auto w-full max-w-[560px]" style={{ aspectRatio: "7 / 5.6" }}>
        {Array.from({ length: 7 }, (_, r) =>
          Array.from({ length: r + 1 }, (_, i) => {
            const idx = pyramidIndex(r, i);
            const card = state.cards[idx];
            const exposed = pyramidExposed(state, idx);
            return (
              <MiniCard
                key={card.id}
                card={card}
                gone={state.removed[idx]}
                faceDown={!exposed}
                hot={exposed}
                picked={sel.includes(idx)}
                label={
                  state.removed[idx]
                    ? "Cleared"
                    : exposed
                      ? `${rankLabel(card.rank)} of ${card.suit}, value ${card.rank}`
                      : "Covered card"
                }
                style={{
                  left: `${((i + (6 - r) / 2) / 7) * 100 + 0.35}%`,
                  top: `${r * 12.5}%`,
                  width: "13.6%",
                  height: "25%",
                }}
                onClick={() => {
                  if (exposed) clickTarget(idx, card.rank);
                }}
              />
            );
          })
        )}
      </div>

      <div className="flex items-end gap-3">
        {state.stock.length > 0 || state.redealsLeft > 0 ? (
          <PlayingCard
            faceDown
            small
            label={state.stock.length > 0 ? `Draw from the stock, ${state.stock.length} left` : "Redeal the waste pile"}
            onClick={() => { setState(pyramidDraw(state)); setSel([]); sfx("flip"); }}
          />
        ) : (
          <CardSlot small label="Stock and redeals exhausted" />
        )}
        <div>
          <p className="mb-1 text-sm text-zinc-400">Waste — pairs play from here too</p>
          {wasteTop ? (
            <PlayingCard
              small
              card={wasteTop}
              selected={sel.includes("waste")}
              label={`Waste: ${rankLabel(wasteTop.rank)} of ${wasteTop.suit}, value ${wasteTop.rank}`}
              onClick={() => clickTarget("waste", wasteTop.rank)}
            />
          ) : (
            <CardSlot small label="Waste pile is empty" />
          )}
        </div>
        {stuck && <p className="pb-2 text-base font-semibold text-red-300">No pair makes thirteen and nothing&apos;s left to draw — banked above.</p>}
        {won && <p className="pb-2 text-base font-semibold text-emerald-300">The pyramid is rubble — every card paired off. Banked above.</p>}
      </div>
    </div>
  );
}

export function PyramidSolitaire() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="pyramid-solitaire" gameName="Pyramid Solitaire" onRestart={() => setRound((r) => r + 1)}>
      <PyramidGame key={round} />
    </GameShell>
  );
}

// ================================================================ BLACKJACK

function BlackjackGame() {
  const { finish } = useArcade();
  const [hand, setHand] = useState<BlackjackState | null>(null);
  const [bank, setBank] = useState(100);
  const [bet, setBet] = useState(10);
  const bankedRef = useRef(false);

  const chips = hand ? hand.chips : bank;
  const broke = hand !== null && hand.phase === "settled" && hand.chips < BLACKJACK_MIN_BET;

  useEffect(() => {
    if (broke && !bankedRef.current) {
      bankedRef.current = true;
      finish({ score: hand!.chips, won: false });
    }
  }, [broke, hand, finish]);

  const deal = () => {
    const shoe = !hand || hand.shoe.length < 15 ? newShoe(freshRng()) : hand.shoe;
    setHand(blackjackDeal(shoe, chips, Math.min(bet, chips)));
    sfx("deal");
  };

  const cashOut = () => {
    finish({ score: chips, won: chips > 100 });
    setHand(null);
    setBank(100);
    bankedRef.current = false;
  };

  const playerTotal = hand ? handValue(hand.player).total : 0;
  const dealerShown = hand ? (hand.phase === "settled" ? handValue(hand.dealer).total : handValue([hand.dealer[0]]).total) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Chips <strong className="text-amber-300">{chips}</strong></span>
        {hand && <span>Bet <strong className="text-white">{hand.bet}</strong></span>}
        {!hand && (
          <span className="flex items-center gap-2">
            Bet:
            {[5, 10, 25, 50].map((v) => (
              <button
                key={v}
                type="button"
                disabled={v > bank}
                onClick={() => setBet(v)}
                aria-pressed={bet === v}
                className={`min-h-11 rounded-full px-4 font-display text-base font-bold transition ${bet === v ? "bg-amber-400 text-zinc-950" : "border border-zinc-600 text-zinc-200 hover:border-zinc-400"} disabled:opacity-40`}
              >
                {v}
              </button>
            ))}
          </span>
        )}
        <span className="flex-1" />
        {hand && hand.phase === "settled" && !broke && (
          <button type="button" className={primaryBtn} onClick={deal}>
            Deal the next hand
          </button>
        )}
        {!hand && (
          <button type="button" className={primaryBtn} onClick={deal}>
            Deal
          </button>
        )}
        {(hand === null || hand.phase === "settled") && !broke && (
          <button type="button" className={ghostBtn} onClick={cashOut}>
            Cash out at {chips}
          </button>
        )}
        {broke && (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => { setHand(null); setBank(100); bankedRef.current = false; }}
          >
            Fresh stack of 100
          </button>
        )}
      </div>

      {!hand && (
        <p className="max-w-xl text-base text-zinc-400">
          Beat the dealer to 21 without going over. Dealer stands on all 17s, a natural pays 3:2, and
          doubling is on the table. The chips are imaginary and the stack resets whenever you cash
          out — the only thing that banks is your score.
        </p>
      )}

      {hand && (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-base text-zinc-300">
              Dealer {hand.phase === "settled" ? <strong className="text-white">{dealerShown}</strong> : <span className="text-zinc-400">shows {dealerShown}</span>}
            </p>
            <div className="flex gap-2">
              {hand.dealer.map((c, i) =>
                hand.phase === "player" && i > 0 ? (
                  <PlayingCard key={c.id} small faceDown label="Dealer's hole card" />
                ) : (
                  <PlayingCard key={c.id} small card={c} />
                )
              )}
            </div>
          </div>
          <div>
            <p className="mb-2 text-base text-zinc-300">
              You <strong className="text-white">{playerTotal}</strong>
              {handValue(hand.player).soft && hand.phase === "player" ? <span className="text-zinc-400"> (soft)</span> : null}
            </p>
            <div className="flex gap-2">
              {hand.player.map((c) => (
                <PlayingCard key={c.id} small card={c} />
              ))}
            </div>
          </div>
          <p role="status" className="text-base font-semibold text-zinc-100">{hand.message}</p>
          {hand.phase === "player" && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={() => { setHand(blackjackHit(hand)); sfx("flip"); }}>
                Hit
              </button>
              <button type="button" className={ghostBtn} onClick={() => { setHand(blackjackStand(hand)); sfx("click"); }}>
                Stand
              </button>
              {hand.player.length === 2 && hand.chips >= hand.bet && (
                <button type="button" className={ghostBtn} onClick={() => { setHand(blackjackDouble(hand)); sfx("deal"); }}>
                  Double down
                </button>
              )}
            </div>
          )}
          {hand.phase === "settled" && hand.lastDelta !== 0 && (
            <p className="text-base text-zinc-300">
              That hand: <strong className={hand.lastDelta > 0 ? "text-emerald-300" : "text-red-300"}>{hand.lastDelta > 0 ? `+${hand.lastDelta}` : hand.lastDelta} chips</strong>
              {" · "}running score if you cash out now: {blackjackScore(hand)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function Blackjack() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="blackjack" gameName="Blackjack" onRestart={() => setRound((r) => r + 1)}>
      <BlackjackGame key={round} />
    </GameShell>
  );
}

// ================================================================ VIDEO POKER

const POKER_ORDER: PokerCategory[] = [
  "royal-flush",
  "straight-flush",
  "four-of-a-kind",
  "full-house",
  "flush",
  "straight",
  "three-of-a-kind",
  "two-pair",
  "jacks-or-better",
  "nothing",
];

function VideoPokerGame() {
  const { finish } = useArcade();
  const [state, setState] = useState<PokerState | null>(null);
  const [bet, setBet] = useState(1);
  const bankedRef = useRef(false);

  const chips = state ? state.chips : 100;
  const broke = state !== null && state.phase === "settled" && state.chips < 1;

  useEffect(() => {
    if (broke && !bankedRef.current) {
      bankedRef.current = true;
      finish({ score: state!.chips, won: false });
    }
  }, [broke, state, finish]);

  const deal = () => {
    setState(pokerDeal(freshRng(), chips, bet));
    sfx("deal");
  };

  const cashOut = () => {
    finish({ score: chips, won: chips > 100 });
    setState(null);
    bankedRef.current = false;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Coins <strong className="text-amber-300">{chips}</strong></span>
        <span className="flex items-center gap-2">
          Bet per hand:
          {[1, 2, 3, 4, 5].map((v) => (
            <button
              key={v}
              type="button"
              disabled={state?.phase === "draw" || v > chips}
              onClick={() => setBet(v)}
              aria-pressed={bet === v}
              className={`min-h-11 rounded-full px-4 font-display text-base font-bold transition ${bet === v ? "bg-amber-400 text-zinc-950" : "border border-zinc-600 text-zinc-200 hover:border-zinc-400"} disabled:opacity-40`}
            >
              {v}
            </button>
          ))}
        </span>
        <span className="flex-1" />
        {(!state || state.phase === "settled") && !broke && (
          <>
            <button type="button" className={primaryBtn} onClick={deal}>
              {state ? "Deal again" : "Deal"}
            </button>
            {state && (
              <button type="button" className={ghostBtn} onClick={cashOut}>
                Cash out at {chips}
              </button>
            )}
          </>
        )}
        {state?.phase === "draw" && (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => { setState(pokerDraw(state)); sfx("flip"); }}
          >
            Draw
          </button>
        )}
        {broke && (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => { setState(null); bankedRef.current = false; }}
          >
            Fresh stack of 100
          </button>
        )}
      </div>

      {!state && (
        <p className="max-w-xl text-base text-zinc-400">
          Jacks-or-better on an honest 9/6 paytable: five coins on a royal pays the full 800 per coin.
          Hold what helps, draw the rest — no rake, no house edge beyond the math printed below.
        </p>
      )}

      {state && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {state.hand.map((c, i) => (
              <div key={c.id} className="flex flex-col items-center gap-1">
                <PlayingCard
                  card={c}
                  selected={state.held[i]}
                  label={`${rankLabel(c.rank)} of ${c.suit}${state.held[i] ? ", held" : ""}`}
                  onClick={() => {
                    if (state.phase === "draw") {
                      setState(pokerToggleHold(state, i));
                      sfx("click");
                    }
                  }}
                />
                <span className={`text-sm font-bold ${state.held[i] ? "text-amber-300" : "text-zinc-500"}`}>
                  {state.held[i] ? "HELD" : "hold?"}
                </span>
              </div>
            ))}
          </div>
          {state.phase === "draw" && <p className="text-base text-zinc-300">Tap cards to hold them, then Draw.</p>}
          {state.phase === "settled" && (
            <p role="status" className="text-base font-semibold text-zinc-100">
              {state.category ? POKER_LABELS[state.category] : ""}
              {state.lastWin > 0 ? <span className="text-emerald-300"> — pays {state.lastWin} coins.</span> : <span className="text-zinc-400"> — no pay. The coins were imaginary; the lesson is free.</span>}
            </p>
          )}
        </div>
      )}

      <details className="max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3">
        <summary className="cursor-pointer text-base font-semibold text-zinc-200">Paytable (per coin bet)</summary>
        <ul className="mt-2 space-y-1 text-base text-zinc-300">
          {POKER_ORDER.filter((c) => c !== "nothing").map((c) => (
            <li key={c} className="flex justify-between gap-4">
              <span>{POKER_LABELS[c]}</span>
              <span className="font-semibold text-amber-300">{pokerPayout(c, 1)}{c === "royal-flush" ? " (800 at bet 5)" : ""}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function VideoPoker() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="video-poker" gameName="Video Poker" onRestart={() => setRound((r) => r + 1)}>
      <VideoPokerGame key={round} />
    </GameShell>
  );
}
