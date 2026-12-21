"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionButton } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";
import { money } from "@/lib/tools/marketplace";
import {
  LINE_POINTS, STACK_COLS, STACK_PIECES, STACK_ROWS, clearFullLines, collides,
  emptyBoard, judgeOffer, makeOffer, mergePiece, panicClockMs, rotateCells,
  stackLevel, stackTickMs,
  type Offer, type StackBoard, type StackPiece,
} from "@/lib/tools/games";

// ======================================================================
// MARGIN PANIC — the stall game. Numbers first: cost, offer, target.
// ======================================================================

type PanicPhase = "idle" | "playing" | "over";

export function MarginPanic() {
  const [phase, setPhase] = useState<PanicPhase>("idle");
  const [marginPct] = useState(25);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [served, setServed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(1); // 0..1 fraction
  const [flash, setFlash] = useState("");
  const [best, setBest] = useStoredState<number>("lousuper:margin-panic-best", 0);
  const deadlineRef = useRef(0);
  const stateRef = useRef({ phase, offer, lives, score, wave, best });
  useEffect(() => {
    stateRef.current = { phase, offer, lives, score, wave, best };
  });

  const nextCustomer = useCallback((w: number) => {
    setOffer(makeOffer(Math.random, marginPct, w));
    deadlineRef.current = Date.now() + panicClockMs(w);
  }, [marginPct]);

  const endGame = useCallback((finalScore: number) => {
    setPhase("over");
    setOffer(null);
    setBest(Math.max(stateRef.current.best, Math.round(finalScore)));
  }, [setBest]);

  const decide = useCallback((action: "accept" | "reject" | "timeout") => {
    const s = stateRef.current;
    if (s.phase !== "playing" || !s.offer) return;
    if (action === "timeout") {
      // The customer walks: treated like rejecting whatever stood there.
      const r = judgeOffer(s.offer, "reject");
      const newLives = s.lives - Math.max(1, r.livesLost);
      setFlash(r.livesLost > 0 ? "Too slow — and that was a good deal walking away." : "Too slow — the customer wandered off.");
      setLives(newLives);
      if (newLives <= 0) { endGame(s.score); return; }
    } else {
      const r = judgeOffer(s.offer, action);
      const newScore = s.score + r.delta;
      const newLives = s.lives - r.livesLost;
      setScore(newScore);
      setLives(newLives);
      setFlash(r.message);
      if (newLives <= 0) { endGame(newScore); return; }
    }
    const newServed = served + 1;
    setServed(newServed);
    const newWave = Math.floor(newServed / 10) + 1;
    setWave(newWave);
    nextCustomer(newWave);
  }, [endGame, nextCustomer, served]);

  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => {
      const total = panicClockMs(stateRef.current.wave);
      const left = deadlineRef.current - Date.now();
      setTimeLeft(Math.max(0, left / total));
      if (left <= 0) decide("timeout");
    }, 50);
    return () => clearInterval(id);
  }, [phase, decide]);

  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "a") { e.preventDefault(); decide("accept"); }
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "r") { e.preventDefault(); decide("reject"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, decide]);

  function start() {
    setScore(0);
    setLives(3);
    setWave(1);
    setServed(0);
    setFlash("First customer incoming…");
    setPhase("playing");
    nextCustomer(1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-display text-sm">
        <span className="text-zinc-300">Profit banked <strong className="text-amber-300">{money(Math.round(score))}</strong></span>
        <span className="text-zinc-300">Lives <strong className="text-zinc-100">{"♥".repeat(Math.max(0, lives))}{"♡".repeat(Math.max(0, 3 - lives))}</strong></span>
        <span className="text-zinc-300">Wave <strong className="text-zinc-100">{wave}</strong></span>
        <span className="text-zinc-300">Customers <strong className="text-zinc-100">{served}</strong></span>
        <span className="text-zinc-400">Best banked <strong className="text-zinc-200">{money(best)}</strong></span>
      </div>

      {phase === "idle" && (
        <div className="rounded-xl border border-line bg-pane p-5 text-center">
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-zinc-300">
            You run a market stall. Your margin target is <strong className="text-amber-300">{marginPct}% over cost</strong>.
            Each customer names a price — <strong>SELL</strong> (→ or A) if it makes money, <strong>PASS</strong> (← or R)
            if it doesn&apos;t. Selling at a loss costs a life. So does waving off a genuinely good offer —
            both mistakes bleed a real stall. The line moves faster every wave.
          </p>
          <div className="mt-4"><ActionButton primary onClick={start}>Open the stall</ActionButton></div>
        </div>
      )}

      {phase === "playing" && offer && (
        <div className="rounded-xl border border-amber-300/40 bg-pane p-5">
          <div className="h-2 overflow-hidden rounded-full bg-pane3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(timeLeft * 100)} aria-label="Time left for this customer">
            <div className="h-full bg-amber-300 transition-[width] duration-75" style={{ width: `${timeLeft * 100}%` }} />
          </div>
          <p className="mt-4 text-center font-display text-lg text-zinc-200">“I&apos;ll give you <strong className="text-2xl text-amber-300">{money(offer.offer)}</strong> for it.”</p>
          <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border border-line bg-void px-2 py-3">
              <p className="font-display text-[11px] uppercase tracking-widest text-zinc-500">Item</p>
              <p className="mt-1 text-sm font-semibold text-zinc-100">{offer.item.name}</p>
            </div>
            <div className="rounded-lg border border-line bg-void px-2 py-3">
              <p className="font-display text-[11px] uppercase tracking-widest text-zinc-500">Your cost</p>
              <p className="mt-1 font-mono text-lg text-zinc-100">{money(offer.item.cost)}</p>
            </div>
            <div className="rounded-lg border border-line bg-void px-2 py-3">
              <p className="font-display text-[11px] uppercase tracking-widest text-zinc-500">Target price ({marginPct}%+)</p>
              <p className="mt-1 font-mono text-lg text-zinc-100">{money(offer.minPrice)}</p>
            </div>
          </div>
          <div className="mt-5 flex justify-center gap-3">
            <button type="button" onClick={() => decide("reject")}
              className="min-h-12 rounded-md border border-red-400/50 bg-red-500/10 px-6 py-3 font-display text-base font-semibold text-red-200 transition hover:bg-red-500/20">
              ← PASS
            </button>
            <button type="button" onClick={() => decide("accept")}
              className="min-h-12 rounded-md bg-emerald-400 px-6 py-3 font-display text-base font-semibold text-void shadow-[0_0_18px_-4px_rgba(52,211,153,0.8)] transition hover:bg-emerald-300">
              SELL →
            </button>
          </div>
          <p className="mt-3 min-h-5 text-center text-sm text-zinc-400" aria-live="polite">{flash}</p>
        </div>
      )}

      {phase === "over" && (
        <div className="rounded-xl border border-line bg-pane p-5 text-center">
          <p className="font-display text-xl font-bold text-zinc-100">Stall closed.</p>
          <p className="mt-1 text-sm text-zinc-300">
            You banked <strong className="text-amber-300">{money(Math.round(score))}</strong> across {served} customers
            {Math.round(score) >= best && score > 0 ? " — a new best day at the market." : ` — best day so far: ${money(best)}.`}
          </p>
          <div className="mt-4"><ActionButton primary onClick={start}>Run it back</ActionButton></div>
        </div>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The arithmetic is the job: an offer is only “good” against your cost and your target, not against
        the customer&apos;s confidence. Best score is kept in this browser only.
      </p>
    </div>
  );
}

// ======================================================================
// STOCKROOM STACKER — original warehouse block-stacker.
// ======================================================================

interface Falling {
  piece: StackPiece;
  cells: [number, number][];
  width: number;
  height: number;
  x: number;
  y: number;
}

function spawn(rand: () => number): Falling {
  const piece = STACK_PIECES[Math.floor(rand() * STACK_PIECES.length)];
  return {
    piece,
    cells: piece.cells,
    width: piece.width,
    height: piece.height,
    x: Math.floor((STACK_COLS - piece.width) / 2),
    y: 0,
  };
}

type StackPhase = "idle" | "playing" | "over";

export function StockroomStacker() {
  const [board, setBoard] = useState<StackBoard>(() => emptyBoard());
  const [falling, setFalling] = useState<Falling | null>(null);
  const [phase, setPhase] = useState<StackPhase>("idle");
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [best, setBest] = useStoredState<number>("lousuper:stockroom-stacker-best", 0);
  const stateRef = useRef({ board, falling, phase, lines, best });
  useEffect(() => {
    stateRef.current = { board, falling, phase, lines, best };
  });

  const lockAndSpawn = useCallback((b: StackBoard, f: Falling) => {
    const merged = mergePiece(b, f.cells, f.x, f.y, f.piece.color);
    const { board: cleared, cleared: n } = clearFullLines(merged);
    if (n > 0) {
      const newLines = stateRef.current.lines + n;
      setLines(newLines);
      setScore((s) => s + (LINE_POINTS[n] ?? 0) * stackLevel(stateRef.current.lines));
    }
    const next = spawn(Math.random);
    if (collides(cleared, next.cells, next.x, next.y)) {
      setBoard(cleared);
      setFalling(null);
      setPhase("over");
      setBest(Math.max(stateRef.current.best, score));
      return;
    }
    setBoard(cleared);
    setFalling(next);
  }, [score, setBest]);

  const stepDown = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || !s.falling) return;
    const f = s.falling;
    if (!collides(s.board, f.cells, f.x, f.y + 1)) {
      setFalling({ ...f, y: f.y + 1 });
    } else {
      lockAndSpawn(s.board, f);
    }
  }, [lockAndSpawn]);

  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(stepDown, stackTickMs(lines));
    return () => clearInterval(id);
  }, [phase, lines, stepDown]);

  const move = useCallback((dx: number) => {
    const s = stateRef.current;
    if (s.phase !== "playing" || !s.falling) return;
    const f = s.falling;
    if (!collides(s.board, f.cells, f.x + dx, f.y)) setFalling({ ...f, x: f.x + dx });
  }, []);

  const rotate = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || !s.falling) return;
    const f = s.falling;
    const r = rotateCells(f.cells, f.width, f.height);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(s.board, r.cells, f.x + kick, f.y)) {
        setFalling({ ...f, cells: r.cells, width: r.width, height: r.height, x: f.x + kick });
        return;
      }
    }
  }, []);

  const hardDrop = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || !s.falling) return;
    const f = s.falling;
    let y = f.y;
    while (!collides(s.board, f.cells, f.x, y + 1)) y += 1;
    setScore((sc) => sc + (y - f.y));
    lockAndSpawn(s.board, { ...f, y });
  }, [lockAndSpawn]);

  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowDown") { e.preventDefault(); stepDown(); }
      else if (e.key === "ArrowUp" || e.key.toLowerCase() === "x") { e.preventDefault(); rotate(); }
      else if (e.key === " ") { e.preventDefault(); hardDrop(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, move, stepDown, rotate, hardDrop]);

  function start() {
    const b = emptyBoard();
    setBoard(b);
    setScore(0);
    setLines(0);
    setFalling(spawn(Math.random));
    setPhase("playing");
  }

  const display = useMemo(() => {
    const grid = board.map((row) => [...row]);
    if (falling) {
      for (const [cx, cy] of falling.cells) {
        const x = falling.x + cx;
        const y = falling.y + cy;
        if (y >= 0 && y < STACK_ROWS && x >= 0 && x < STACK_COLS) grid[y][x] = falling.piece.color;
      }
    }
    return grid;
  }, [board, falling]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-display text-sm">
        <span className="text-zinc-300">Score <strong className="text-amber-300">{score.toLocaleString()}</strong></span>
        <span className="text-zinc-300">Shelves stocked (lines) <strong className="text-zinc-100">{lines}</strong></span>
        <span className="text-zinc-300">Level <strong className="text-zinc-100">{stackLevel(lines)}</strong></span>
        <span className="text-zinc-400">Best <strong className="text-zinc-200">{best.toLocaleString()}</strong></span>
      </div>
      <div className="flex flex-wrap gap-6">
        <div
          className="grid shrink-0 gap-[2px] rounded-lg border border-amber-300/30 bg-void p-2"
          style={{ gridTemplateColumns: `repeat(${STACK_COLS}, minmax(0,1fr))`, width: "min(320px, 80vw)" }}
          role="img" aria-label="Stockroom stacking board"
        >
          {display.flatMap((row, y) =>
            row.map((cell, x) => (
              <div key={`${x}-${y}`} className="aspect-square rounded-[3px]"
                style={{ background: cell ?? "rgba(255,255,255,0.05)", boxShadow: cell ? `inset 0 0 0 1px rgba(0,0,0,0.35)` : undefined }} />
            )),
          )}
        </div>
        <div className="min-w-52 flex-1 space-y-4">
          {phase === "idle" && (
            <div>
              <p className="max-w-sm text-sm leading-relaxed text-zinc-300">
                Freight keeps arriving and the stockroom floor is only ten pallets wide. Stack the
                warehouse shapes — crates, beams, forklifts, ramps — and complete a full row to shelve it.
                When the stack reaches the door, the shift ends.
              </p>
              <div className="mt-4"><ActionButton primary onClick={start}>Start the shift</ActionButton></div>
            </div>
          )}
          {phase === "over" && (
            <div>
              <p className="font-display text-xl font-bold text-zinc-100">Stockroom full.</p>
              <p className="mt-1 text-sm text-zinc-300">
                Score {score.toLocaleString()} — {lines} shelves stocked.
                {score >= best && score > 0 ? " A new best shift." : ` Best shift: ${best.toLocaleString()}.`}
              </p>
              <div className="mt-4"><ActionButton primary onClick={start}>Next shift</ActionButton></div>
            </div>
          )}
          {phase === "playing" && (
            <div className="space-y-3">
              <p className="text-sm text-zinc-400">← → move · ↑ rotate · ↓ nudge down · space = drop it</p>
              <div className="flex flex-wrap gap-2">
                <ActionButton onClick={() => move(-1)}>←</ActionButton>
                <ActionButton onClick={rotate}>Rotate</ActionButton>
                <ActionButton onClick={() => move(1)}>→</ActionButton>
                <ActionButton onClick={stepDown}>↓</ActionButton>
                <ActionButton onClick={hardDrop}>Drop</ActionButton>
              </div>
            </div>
          )}
          <div>
            <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">The freight</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {STACK_PIECES.map((p) => (
                <li key={p.id} className="flex items-center gap-1.5 rounded-full border border-line bg-pane px-2.5 py-1 text-xs text-zinc-300">
                  <span className="inline-block h-3 w-3 rounded-[3px]" style={{ background: p.color }} /> {p.name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        An original stacker in the falling-block lineage: our own shapes (five-block warehouse pieces and
        one honest crate), our own amber palette, our own code. Best score lives in this browser only.
      </p>
    </div>
  );
}
