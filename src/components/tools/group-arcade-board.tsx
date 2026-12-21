"use client";

// The board room: Checkers, Reversi, Four in a Row, Mancala, and Peg
// Solitaire. You always play side 1 against a built-in opponent whose
// brain is the alpha-beta search in src/lib/arcade/board.ts.

import { useEffect, useRef, useState } from "react";
import { GameShell, useArcade } from "@/components/arcade/GameShell";
import { sfx } from "@/lib/arcade/sound";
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
  mancalaPits,
  mancalaSow,
  mancalaStore,
  pegMoves,
  pegsLeft,
  reversiMoves,
  reversiOver,
  reversiScore,
  type CheckersBoard,
  type ConnectBoard,
  type MancalaBoard,
  type PegBoard,
  type ReversiBoard,
} from "@/lib/arcade/board";

const primaryBtn =
  "min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-display text-base font-bold text-zinc-950 transition hover:bg-amber-300";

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

/** Runs `fn` after a short beat whenever `active` flips true — the AI's
    thinking pause. Clears itself on unmount or when the turn changes. */
function useAiTurn(active: boolean, fn: () => void, delay = 420) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => ref.current(), delay);
    return () => clearTimeout(t);
  }, [active, delay]);
}

// ================================================================ CHECKERS

function CheckersGame() {
  const { finish, paused } = useArcade();
  const [board, setBoard] = useState<CheckersBoard | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [halfMoves, setHalfMoves] = useState(0);
  const bankedRef = useRef(false);

  const myMoves = board ? checkersMoves(board, 1) : [];
  const winner = board ? checkersWinner(board, 1) : 0;
  const over = board !== null && (winner !== 0 || halfMoves >= 160);

  // Turn tracking: after the player's move we hand over via state.
  const [turn, setTurn] = useState<1 | 2>(1);

  useEffect(() => {
    if (!board || over || bankedRef.current) return;
    if (winner !== 0 || halfMoves >= 160) {
      bankedRef.current = true;
      const captured = 12 - board.filter((v) => v === 2 || v === 22).length;
      const kings = board.filter((v) => v === 11).length;
      finish({
        score: captured * 100 + kings * 150 + (winner === 1 ? 500 : 0),
        won: winner === 1,
      });
    }
  }, [board, over, winner, halfMoves, finish]);

  useAiTurn(turn === 2 && board !== null && !over && !paused, () => {
    if (!board) return;
    const move = bestCheckersMove(board, 2);
    if (!move) return;
    setBoard(applyCheckersMove(board, move));
    setHalfMoves((h) => h + 1);
    setTurn(1);
    setNote(move.captures.length > 0 ? "The house jumped you." : "");
    sfx("move");
  });

  const start = () => {
    setBoard(initialCheckers());
    setSelected(null);
    setTurn(1);
    setHalfMoves(0);
    setNote("");
    bankedRef.current = false;
    sfx("deal");
  };

  if (!board) {
    return (
      <StartPanel
        blurb="Full rules: captures are mandatory, jumps chain, and a man that reaches the far row is crowned — but crowning ends the jump. You play the red pieces from the bottom against a house opponent that thinks four moves deep."
        label="Set up the board"
        onStart={start}
      />
    );
  }

  const targets = new Map<number, (typeof myMoves)[number]>();
  if (selected !== null && turn === 1) {
    for (const m of myMoves) {
      if (m.path[0] === selected) targets.set(m.path[m.path.length - 1], m);
    }
  }

  const clickSquare = (at: number) => {
    if (turn !== 1 || over) return;
    const move = targets.get(at);
    if (move) {
      setBoard(applyCheckersMove(board, move));
      setHalfMoves((h) => h + 1);
      setSelected(null);
      setTurn(2);
      setNote(move.captures.length > 1 ? "Double jump — nicely done." : move.captures.length === 1 ? "Jump!" : "");
      sfx(move.captures.length > 0 ? "match" : "move");
      return;
    }
    const v = board[at];
    if (v === 1 || v === 11) {
      setSelected(at);
      sfx("click");
    }
  };

  return (
    <div className="space-y-4">
      <p role="status" className="text-base text-zinc-300">
        {over
          ? winner === 1
            ? "You cleared the house off the board — banked above."
            : winner === 2
              ? "The house took this one — banked above."
              : "A long, honorable stalemate — banked above."
          : turn === 2
            ? "House is thinking…"
            : note || "Your move. Glowing squares are legal landings; captures are mandatory."}
      </p>
      <div className="mx-auto grid w-full max-w-[440px] grid-cols-8 overflow-hidden rounded-xl border border-zinc-700" role="grid" aria-label="Checkers board">
        {board.map((v, at) => {
          const r = Math.floor(at / 8);
          const c = at % 8;
          const dark = (r + c) % 2 === 1;
          const isTarget = targets.has(at);
          return (
            <button
              key={at}
              type="button"
              role="gridcell"
              aria-label={`Row ${r + 1}, column ${c + 1}${v === 1 ? ", your man" : v === 11 ? ", your king" : v === 2 ? ", house man" : v === 22 ? ", house king" : dark ? ", empty" : ""}`}
              onClick={() => clickSquare(at)}
              className={`relative aspect-square ${dark ? "bg-emerald-900" : "bg-emerald-100"} ${isTarget ? "ring-4 ring-inset ring-amber-300" : ""} ${selected === at ? "ring-4 ring-inset ring-cyan-300" : ""}`}
            >
              {v !== 0 && (
                <span
                  aria-hidden
                  className={`absolute inset-[12%] flex items-center justify-center rounded-full border-4 text-base font-black shadow ${
                    v === 1 || v === 11
                      ? "border-red-300 bg-red-600 text-red-100"
                      : "border-zinc-400 bg-zinc-900 text-zinc-200"
                  }`}
                >
                  {v === 11 || v === 22 ? "♛" : ""}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-base text-zinc-400">
        Your pieces: {board.filter((v) => v === 1 || v === 11).length} · House pieces: {board.filter((v) => v === 2 || v === 22).length}
      </p>
    </div>
  );
}

export function Checkers() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="checkers" gameName="Checkers" onRestart={() => setRound((r) => r + 1)}>
      <CheckersGame key={round} />
    </GameShell>
  );
}

// ================================================================ REVERSI

function ReversiGame() {
  const { finish, paused } = useArcade();
  const [board, setBoard] = useState<ReversiBoard | null>(null);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [note, setNote] = useState("");
  const bankedRef = useRef(false);

  const over = board ? reversiOver(board) : false;
  const score = board ? reversiScore(board) : { one: 0, two: 0 };
  const myMoves = board && turn === 1 ? reversiMoves(board, 1) : [];

  useEffect(() => {
    if (!board || !over || bankedRef.current) return;
    bankedRef.current = true;
    const s = reversiScore(board);
    finish({ score: s.one * 10 + (s.one > s.two ? 300 : 0), won: s.one > s.two });
  }, [board, over, finish]);

  useAiTurn(turn === 2 && board !== null && !over && !paused, () => {
    if (!board) return;
    const at = bestReversiMove(board, 2);
    if (at === null) {
      setNote("The house has no legal move and passes.");
      setTurn(1);
      return;
    }
    setBoard(applyReversiMove(board, 2, at));
    setTurn(1);
    setNote("");
    sfx("move");
  });

  // Player pass: no legal moves but the game isn't over.
  const playerMustPass = board !== null && !over && turn === 1 && reversiMoves(board, 1).length === 0;
  useEffect(() => {
    if (!playerMustPass) return;
    const t = setTimeout(() => setTurn(2), 700);
    return () => clearTimeout(t);
  }, [playerMustPass]);

  const start = () => {
    setBoard(initialReversi());
    setTurn(1);
    setNote("");
    bankedRef.current = false;
    sfx("deal");
  };

  if (!board) {
    return (
      <StartPanel
        blurb="Trap the other color between two of yours and the whole line flips. Corners are gold, edges are silver, and the last few moves are worth a fortune. You play the dark discs."
        label="Set up the board"
        onStart={start}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p role="status" className="text-base text-zinc-300">
        {over
          ? score.one > score.two
            ? "You own the board — banked above."
            : score.one < score.two
              ? "The house flipped this one — banked above."
              : "Dead even — banked above."
          : turn === 2
            ? "House is thinking…"
            : playerMustPass
              ? "You have no legal move — turn passes to the house."
              : note || "Your move — dotted squares are legal."}
      </p>
      <div className="mx-auto grid w-full max-w-[440px] grid-cols-8 gap-1 rounded-xl bg-emerald-950 p-2" role="grid" aria-label="Reversi board">
        {board.map((v, at) => {
          const legal = myMoves.includes(at);
          return (
            <button
              key={at}
              type="button"
              role="gridcell"
              aria-label={`Square ${at + 1}${v === 1 ? ", your disc" : v === 2 ? ", house disc" : legal ? ", legal move" : ", empty"}`}
              disabled={turn !== 1 || !legal}
              onClick={() => {
                setBoard(applyReversiMove(board, 1, at));
                setTurn(2);
                setNote("");
                sfx("flip");
              }}
              className="relative aspect-square rounded-md bg-emerald-800"
            >
              {v !== 0 && (
                <span
                  aria-hidden
                  className={`absolute inset-[10%] rounded-full shadow ${v === 1 ? "bg-zinc-900 ring-1 ring-zinc-600" : "bg-zinc-50 ring-1 ring-zinc-300"}`}
                />
              )}
              {v === 0 && legal && <span aria-hidden className="absolute inset-[38%] rounded-full bg-emerald-300/70" />}
            </button>
          );
        })}
      </div>
      <p className="text-base text-zinc-400">
        You {score.one} · House {score.two} · Empty {64 - score.one - score.two}
      </p>
    </div>
  );
}

export function Reversi() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="reversi" gameName="Reversi" onRestart={() => setRound((r) => r + 1)}>
      <ReversiGame key={round} />
    </GameShell>
  );
}

// ================================================================ FOUR IN A ROW

function FourInARowGame() {
  const { finish, paused } = useArcade();
  const [board, setBoard] = useState<ConnectBoard | null>(null);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [myMoves, setMyMoves] = useState(0);
  const bankedRef = useRef(false);

  const winner = board ? connectWinner(board) : 0;
  const over = board !== null && (winner !== 0 || connectFull(board));

  useEffect(() => {
    if (!board || !over || bankedRef.current) return;
    bankedRef.current = true;
    finish({ score: winner === 1 ? Math.max(100, 500 - myMoves * 15) : myMoves * 10, won: winner === 1 });
  }, [board, over, winner, myMoves, finish]);

  useAiTurn(turn === 2 && board !== null && !over && !paused, () => {
    if (!board) return;
    const col = bestConnectMove(board, 2);
    if (col === null) return;
    const next = dropConnect(board, col, 2);
    if (next) setBoard(next);
    setTurn(1);
    sfx("move");
  });

  const start = () => {
    setBoard(initialConnect());
    setTurn(1);
    setMyMoves(0);
    bankedRef.current = false;
    sfx("deal");
  };

  if (!board) {
    return (
      <StartPanel
        blurb="Drop discs down the columns; first to line up four — across, down, or diagonally — takes it. The house blocks open threes and sets traps of its own. You play the red discs."
        label="Set up the grid"
        onStart={start}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p role="status" className="text-base text-zinc-300">
        {over
          ? winner === 1
            ? "Four in a row — yours. Banked above."
            : winner === 2
              ? "The house lined up four first — banked above."
              : "A full grid and no winner — banked above."
          : turn === 2
            ? "House is thinking…"
            : "Tap a column to drop your disc."}
      </p>
      <div className="mx-auto w-full max-w-[420px] rounded-xl bg-indigo-950 p-2">
        <div className="grid grid-cols-7 gap-1">
          {board.map((column, col) => (
            <button
              key={col}
              type="button"
              aria-label={`Drop in column ${col + 1}`}
              disabled={turn !== 1 || over || column.length >= 6}
              onClick={() => {
                const next = dropConnect(board, col, 1);
                if (!next) return;
                setBoard(next);
                setMyMoves((m) => m + 1);
                setTurn(2);
                sfx("pop");
              }}
              className="flex min-h-11 items-center justify-center rounded-md font-display text-lg text-indigo-200 transition hover:bg-indigo-900 disabled:opacity-50"
            >
              ↓
            </button>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: 6 }, (_, rowFromTop) => {
            const row = 5 - rowFromTop;
            return board.map((column, col) => {
              const v = column[row] ?? 0;
              return (
                <span key={`${col}-${row}`} className="flex aspect-square items-center justify-center rounded-full bg-indigo-900/70">
                  {v !== 0 && (
                    <span
                      aria-hidden
                      className={`block h-[78%] w-[78%] rounded-full shadow ${v === 1 ? "bg-red-500 ring-2 ring-red-300" : "bg-amber-400 ring-2 ring-amber-200"}`}
                    />
                  )}
                </span>
              );
            });
          })}
        </div>
      </div>
    </div>
  );
}

export function FourInARow() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="four-in-a-row" gameName="Four in a Row" onRestart={() => setRound((r) => r + 1)}>
      <FourInARowGame key={round} />
    </GameShell>
  );
}

// ================================================================ MANCALA

function MancalaGame() {
  const { finish, paused } = useArcade();
  const [board, setBoard] = useState<MancalaBoard | null>(null);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [note, setNote] = useState("");
  const bankedRef = useRef(false);

  const over = board ? mancalaMoves(board, 1).length === 0 || mancalaMoves(board, 2).length === 0 : false;

  useEffect(() => {
    if (!board || !over || bankedRef.current) return;
    bankedRef.current = true;
    const mine = board[mancalaStore(1)];
    const theirs = board[mancalaStore(2)];
    finish({ score: mine * 10 + (mine > theirs ? 200 : 0), won: mine > theirs });
  }, [board, over, finish]);

  useAiTurn(turn === 2 && board !== null && !over && !paused, () => {
    if (!board) return;
    const pit = bestMancalaMove(board, 2);
    if (pit === null) return;
    const r = mancalaSow(board, 2, pit);
    if (!r) return;
    setBoard(r.board);
    if (r.over) return;
    if (!r.extraTurn) setTurn(1);
    else setNote("The house landed in its store and sows again.");
    sfx("move");
  }, 650);

  const start = () => {
    setBoard(initialMancala());
    setTurn(1);
    setNote("");
    bankedRef.current = false;
    sfx("deal");
  };

  if (!board) {
    return (
      <StartPanel
        blurb="Kalah rules: sow a pit's stones one by one around the board. Land your last stone in your store for another turn; land it in an empty pit on your side and you capture everything opposite. Most stones in the store wins."
        label="Fill the pits"
        onStart={start}
      />
    );
  }

  const myStore = board[mancalaStore(1)];
  const aiStore = board[mancalaStore(2)];
  const aiPits = mancalaPits(2); // 7..12, rendered right-to-left below
  const myPits = mancalaPits(1);

  const pitButton = (pit: number, mine: boolean) => (
    <button
      key={pit}
      type="button"
      aria-label={`${mine ? "Your" : "House"} pit with ${board[pit]} stones`}
      disabled={!mine || turn !== 1 || over || board[pit] === 0}
      onClick={() => {
        const r = mancalaSow(board, 1, pit);
        if (!r) return;
        setBoard(r.board);
        sfx("pop");
        if (r.over) return;
        if (r.extraTurn) setNote("Last stone in your store — sow again.");
        else {
          setNote("");
          setTurn(2);
        }
      }}
      className={`flex min-h-[64px] flex-col items-center justify-center rounded-full border px-1 py-2 transition ${
        mine
          ? "border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20 disabled:hover:bg-amber-400/10"
          : "border-zinc-700 bg-zinc-900"
      }`}
    >
      <span className="font-display text-xl font-black text-white">{board[pit]}</span>
      <span aria-hidden className="mt-0.5 flex max-w-[52px] flex-wrap justify-center gap-[3px]">
        {Array.from({ length: Math.min(board[pit], 12) }, (_, i) => (
          <span key={i} className={`h-2 w-2 rounded-full ${mine ? "bg-amber-300" : "bg-zinc-400"}`} />
        ))}
      </span>
    </button>
  );

  return (
    <div className="space-y-4">
      <p role="status" className="text-base text-zinc-300">
        {over
          ? myStore > aiStore
            ? "Your store overflows — banked above."
            : myStore < aiStore
              ? "The house harvested more — banked above."
              : "Stores level — banked above."
          : turn === 2
            ? "House is sowing…"
            : note || "Tap one of your pits (bottom row) to sow it."}
      </p>
      <div className="mx-auto flex w-full max-w-[560px] items-stretch gap-2">
        <div className="flex w-16 flex-col items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 py-3" aria-label={`House store, ${aiStore} stones`}>
          <span className="text-sm text-zinc-400">House</span>
          <span className="font-display text-2xl font-black text-white">{aiStore}</span>
        </div>
        <div className="grid flex-1 grid-cols-6 gap-2">
          {[...aiPits].reverse().map((pit) => pitButton(pit, false))}
          {myPits.map((pit) => pitButton(pit, true))}
        </div>
        <div className="flex w-16 flex-col items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-400/10 py-3" aria-label={`Your store, ${myStore} stones`}>
          <span className="text-sm text-amber-200/80">You</span>
          <span className="font-display text-2xl font-black text-amber-300">{myStore}</span>
        </div>
      </div>
    </div>
  );
}

export function Mancala() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="mancala" gameName="Mancala" onRestart={() => setRound((r) => r + 1)}>
      <MancalaGame key={round} />
    </GameShell>
  );
}

// ================================================================ PEG SOLITAIRE

function PegSolitaireGame() {
  const { finish } = useArcade();
  const [board, setBoard] = useState<PegBoard | null>(null);
  const [history, setHistory] = useState<PegBoard[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const bankedRef = useRef(false);

  const moves = board ? pegMoves(board) : [];
  const stuck = board !== null && moves.length === 0;
  const left = board ? pegsLeft(board) : 0;

  useEffect(() => {
    if (!board || !stuck || bankedRef.current) return;
    bankedRef.current = true;
    finish({ score: (32 - left) * 20 + (left === 1 ? 500 : left === 2 ? 150 : 0), won: left === 1 });
  }, [board, stuck, left, finish]);

  const start = () => {
    setBoard(initialPegs());
    setHistory([]);
    setSelected(null);
    bankedRef.current = false;
    sfx("deal");
  };

  if (!board) {
    return (
      <StartPanel
        blurb="The English board: 32 pegs, one empty hole in the middle. Jump a peg over its neighbor into an empty hole to remove the jumped peg. Finish with a single peg — ideally in the center — and the board bows to you."
        label="Set the pegs"
        onStart={start}
      />
    );
  }

  const targets = selected !== null ? moves.filter((m) => m.from === selected) : [];

  const clickCell = (at: number) => {
    const target = targets.find((m) => m.to === at);
    if (target) {
      setHistory((h) => [...h.slice(-99), board]);
      setBoard(applyPegMove(board, target));
      setSelected(null);
      sfx("pop");
      return;
    }
    if (board[at] === 1 && moves.some((m) => m.from === at)) {
      setSelected(at);
      sfx("click");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Pegs left <strong className="text-white">{left}</strong></span>
        <span>Jumps available <strong className="text-white">{moves.length}</strong></span>
        <span className="flex-1" />
        <button
          type="button"
          disabled={history.length === 0 || stuck}
          onClick={() => {
            const prev = history[history.length - 1];
            if (!prev) return;
            setHistory((h) => h.slice(0, -1));
            setBoard(prev);
            setSelected(null);
            bankedRef.current = false;
          }}
          className="min-h-11 rounded-lg border border-zinc-600 px-4 py-2 font-display text-base font-semibold text-zinc-100 transition hover:border-zinc-400 disabled:opacity-40"
        >
          Undo jump
        </button>
      </div>
      <div className="mx-auto grid w-full max-w-[400px] grid-cols-7 gap-1.5" role="grid" aria-label="Peg solitaire board">
        {board.map((v, at) => {
          if (v === -1) return <span key={at} aria-hidden />;
          const isTarget = targets.some((m) => m.to === at);
          return (
            <button
              key={at}
              type="button"
              role="gridcell"
              aria-label={v === 1 ? `Peg ${at + 1}` : isTarget ? `Jump landing ${at + 1}` : `Empty hole ${at + 1}`}
              onClick={() => clickCell(at)}
              className={`flex aspect-square items-center justify-center rounded-full transition ${
                isTarget ? "bg-amber-400/30 ring-2 ring-amber-300" : selected === at ? "bg-cyan-400/20 ring-2 ring-cyan-300" : "bg-zinc-900 ring-1 ring-zinc-800"
              }`}
            >
              {v === 1 && <span aria-hidden className="block h-[62%] w-[62%] rounded-full bg-gradient-to-br from-amber-200 to-amber-500 shadow" />}
              {v === 0 && <span aria-hidden className="block h-[30%] w-[30%] rounded-full bg-zinc-800" />}
            </button>
          );
        })}
      </div>
      {stuck && (
        <p role="status" className="text-base font-semibold text-zinc-100">
          {left === 1
            ? "One peg standing — a perfect clear. Banked above."
            : left === 2
              ? "Two pegs left — so close. Banked above."
              : `No jumps remain with ${left} pegs on the board. Banked above.`}
        </p>
      )}
    </div>
  );
}

export function PegSolitaire() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="peg-solitaire" gameName="Peg Solitaire" onRestart={() => setRound((r) => r + 1)}>
      <PegSolitaireGame key={round} />
    </GameShell>
  );
}
