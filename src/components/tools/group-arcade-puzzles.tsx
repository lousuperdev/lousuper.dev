"use client";

// The puzzle room: Sudoku, Minefield, Dark Room, Codebreaker, Memory
// Match, and Tile Merge. Logic lives in src/lib/arcade/puzzles.ts.

import { useEffect, useMemo, useRef, useState } from "react";
import { GameShell, useArcade } from "@/components/arcade/GameShell";
import { mulberry32, type Rng } from "@/lib/arcade/rng";
import { sfx } from "@/lib/arcade/sound";
import {
  flagsUsed,
  generateLights,
  generateSudoku,
  lightsSolved,
  makeCode,
  memoryDeck,
  moveTiles,
  newMinefield,
  pressLight,
  revealMine,
  scoreGuess,
  spawnTile,
  sudokuConflicts,
  tilesCanMove,
  tilesWon,
  toggleFlag,
  CODE_LENGTH,
  CODE_MAX_GUESSES,
  type LightsGrid,
  type MinefieldState,
  type SudokuDifficulty,
  type SudokuGrid,
  type TileGrid,
} from "@/lib/arcade/puzzles";

const freshRng = (): Rng => mulberry32((Date.now() % 2147483646) + 1);
const primaryBtn =
  "min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-display text-base font-bold text-zinc-950 transition hover:bg-amber-300";
const ghostBtn =
  "min-h-11 rounded-lg border border-zinc-600 px-4 py-2 font-display text-base font-semibold text-zinc-100 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-40";
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function useSeconds(active: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  return seconds;
}

// ================================================================ SUDOKU

const SUDOKU_BASE: Record<SudokuDifficulty, number> = { easy: 300, medium: 500, hard: 800 };

function SudokuGame() {
  const { finish } = useArcade();
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("easy");
  const [game, setGame] = useState<{ puzzle: SudokuGrid; solution: SudokuGrid } | null>(null);
  const [grid, setGrid] = useState<SudokuGrid>([]);
  const [notes, setNotes] = useState<Record<number, number[]>>({});
  const [notesMode, setNotesMode] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const bankedRef = useRef(false);
  const solved = game !== null && grid.length === 81 && grid.every((v, i) => v === game.solution[i]);
  const seconds = useSeconds(game !== null && !solved);
  const conflicts = useMemo(() => sudokuConflicts(grid.length === 81 ? grid : Array(81).fill(0)), [grid]);

  useEffect(() => {
    if (solved && game && !bankedRef.current) {
      bankedRef.current = true;
      const score = Math.max(50, SUDOKU_BASE[difficulty] - seconds - mistakes * 25);
      finish({ score, won: true });
    }
  }, [solved, game, difficulty, seconds, mistakes, finish]);

  const start = (d: SudokuDifficulty) => {
    const g = generateSudoku(freshRng(), d);
    setGame(g);
    setGrid([...g.puzzle]);
    setNotes({});
    setSelected(null);
    setMistakes(0);
    bankedRef.current = false;
    sfx("deal");
  };

  if (!game) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          Every puzzle here is generated with exactly one solution — no guessing required, ever.
          Wrong entries count as mistakes and show in red; pencil notes are on the pad.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {(Object.keys(SUDOKU_BASE) as SudokuDifficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => { setDifficulty(d); start(d); }}
              className={d === "easy" ? primaryBtn : ghostBtn}
            >
              {d[0].toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const enter = (n: number) => {
    if (selected === null || solved) return;
    if (game.puzzle[selected] !== 0) return; // a given
    if (notesMode && n !== 0) {
      setNotes((prev) => {
        const cur = prev[selected] ?? [];
        const next = cur.includes(n) ? cur.filter((v) => v !== n) : [...cur, n].sort();
        return { ...prev, [selected]: next };
      });
      return;
    }
    const next = [...grid];
    next[selected] = n;
    setGrid(next);
    if (n !== 0 && n !== game.solution[selected]) {
      setMistakes((m) => m + 1);
      sfx("lose");
    } else if (n !== 0) {
      sfx("pop");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span className="capitalize">{difficulty}</span>
        <span>Time <strong className="text-white">{fmtTime(seconds)}</strong></span>
        <span>Mistakes <strong className={mistakes > 0 ? "text-red-300" : "text-white"}>{mistakes}</strong></span>
        <span className="flex-1" />
        <button type="button" className={ghostBtn} aria-pressed={notesMode} onClick={() => setNotesMode((v) => !v)}>
          Notes: {notesMode ? "on" : "off"}
        </button>
        <button type="button" className={ghostBtn} onClick={() => start(difficulty)}>
          New puzzle
        </button>
      </div>

      <div className="mx-auto grid w-full max-w-[440px] grid-cols-9 overflow-hidden rounded-lg border-2 border-zinc-500" role="grid" aria-label="Sudoku grid">
        {grid.map((v, i) => {
          const r = Math.floor(i / 9);
          const c = i % 9;
          const given = game.puzzle[i] !== 0;
          const isSel = selected === i;
          const sameUnit = selected !== null && (Math.floor(selected / 9) === r || selected % 9 === c || (Math.floor(Math.floor(selected / 9) / 3) === Math.floor(r / 3) && Math.floor((selected % 9) / 3) === Math.floor(c / 3)));
          const conflict = conflicts.has(i);
          const wrong = v !== 0 && v !== game.solution[i];
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={`Row ${r + 1}, column ${c + 1}${given ? `, given ${v}` : v ? `, ${v}` : ", empty"}`}
              onClick={() => setSelected(i)}
              className={`flex aspect-square items-center justify-center border-zinc-700 font-display text-lg sm:text-xl ${
                c % 3 === 2 && c !== 8 ? "border-r-2 border-r-zinc-500" : "border-r"
              } ${r % 3 === 2 && r !== 8 ? "border-b-2 border-b-zinc-500" : "border-b"} ${
                isSel ? "bg-amber-400/30" : sameUnit ? "bg-zinc-800" : "bg-zinc-900"
              } ${given ? "font-black text-white" : wrong || conflict ? "font-bold text-red-400" : "font-bold text-cyan-300"}`}
            >
              {v !== 0 ? (
                v
              ) : notes[i]?.length ? (
                <span className="grid grid-cols-3 text-[8px] leading-tight text-zinc-400 sm:text-[9px]">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                    <span key={n} className="flex h-2.5 w-2.5 items-center justify-center sm:h-3 sm:w-3">
                      {notes[i].includes(n) ? n : ""}
                    </span>
                  ))}
                </span>
              ) : (
                ""
              )}
            </button>
          );
        })}
      </div>

      <div className="mx-auto flex w-full max-w-[440px] flex-wrap justify-center gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`Enter ${n}`}
            onClick={() => enter(n)}
            className="min-h-11 min-w-11 rounded-lg border border-zinc-600 font-display text-lg font-bold text-zinc-100 transition hover:border-cyan-300 hover:text-cyan-200"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          aria-label="Erase cell"
          onClick={() => enter(0)}
          className="min-h-11 min-w-11 rounded-lg border border-zinc-600 font-display text-lg font-bold text-zinc-100 transition hover:border-red-300 hover:text-red-200"
        >
          ⌫
        </button>
      </div>
      {solved && <p className="text-center text-base font-semibold text-emerald-300">Solved, with a unique solution as promised — banked above.</p>}
    </div>
  );
}

export function Sudoku() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="sudoku" gameName="Sudoku" onRestart={() => setRound((r) => r + 1)}>
      <SudokuGame key={round} />
    </GameShell>
  );
}

// ================================================================ MINEFIELD

const MINE_LEVELS = [
  { id: "beginner", label: "Beginner · 9×9 · 10 mines", rows: 9, cols: 9, mines: 10, base: 300 },
  { id: "intermediate", label: "Intermediate · 16×16 · 40 mines", rows: 16, cols: 16, mines: 40, base: 900 },
] as const;

const NUMBER_COLORS = ["", "text-sky-400", "text-emerald-400", "text-red-400", "text-indigo-300", "text-amber-400", "text-teal-300", "text-fuchsia-300", "text-zinc-300"];

function MinefieldGame() {
  const { finish } = useArcade();
  const [level, setLevel] = useState<(typeof MINE_LEVELS)[number]>(MINE_LEVELS[0]);
  const [state, setState] = useState<MinefieldState | null>(null);
  const [flagMode, setFlagMode] = useState(false);
  const rngRef = useRef<Rng>(freshRng());
  const bankedRef = useRef(false);
  const started = state !== null && state.board !== null;
  const seconds = useSeconds(started && state !== null && !state.over);

  useEffect(() => {
    if (!state || !state.over || bankedRef.current) return;
    bankedRef.current = true;
    if (state.won) {
      finish({ score: Math.max(60, level.base - seconds * 2), won: true });
    } else {
      finish({ score: state.revealed.filter(Boolean).length, won: false });
    }
  }, [state, level, seconds, finish]);

  const start = (lv: (typeof MINE_LEVELS)[number]) => {
    setLevel(lv);
    setState(newMinefield(lv.rows, lv.cols, lv.mines));
    rngRef.current = freshRng();
    bankedRef.current = false;
    sfx("deal");
  };

  if (!state) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          The mines are placed only after your first click — and never under it or its neighbors, so
          every game opens with breathing room. Numbers count the mines touching that square.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {MINE_LEVELS.map((lv) => (
            <button key={lv.id} type="button" className={ghostBtn} onClick={() => start(lv)}>
              {lv.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const clickCell = (at: number) => {
    if (state.over) return;
    if (flagMode) {
      setState(toggleFlag(state, at));
      sfx("click");
      return;
    }
    const next = revealMine(state, at, rngRef.current);
    if (next !== state) sfx(next.over && !next.won ? "lose" : "pop");
    setState(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Mines left <strong className="text-white">{state.mines - flagsUsed(state)}</strong></span>
        <span>Time <strong className="text-white">{fmtTime(seconds)}</strong></span>
        <span className="flex-1" />
        <button type="button" className={ghostBtn} aria-pressed={flagMode} onClick={() => setFlagMode((v) => !v)}>
          Mode: {flagMode ? "🚩 flag" : "⛏ dig"}
        </button>
        <button type="button" className={ghostBtn} onClick={() => start(level)}>
          New field
        </button>
      </div>
      <p className="text-base text-zinc-400">Right-click a square to flag it without switching modes.</p>
      <div className="overflow-x-auto pb-2">
        <div
          className="mx-auto grid w-fit gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
          role="grid"
          aria-label="Minefield"
        >
          {Array.from({ length: state.rows * state.cols }, (_, at) => {
            const revealed = state.revealed[at];
            const flagged = state.flagged[at];
            const value = state.board?.[at] ?? 0;
            return (
              <button
                key={at}
                type="button"
                role="gridcell"
                aria-label={
                  revealed
                    ? value === -1
                      ? "Mine"
                      : value === 0
                        ? "Clear"
                        : `${value} neighboring mines`
                    : flagged
                      ? "Flagged"
                      : "Covered square"
                }
                onClick={() => clickCell(at)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (!state.over) {
                    setState(toggleFlag(state, at));
                    sfx("click");
                  }
                }}
                className={`flex h-8 w-8 items-center justify-center rounded font-display text-base font-bold sm:h-9 sm:w-9 ${
                  revealed
                    ? value === -1
                      ? "bg-red-500 text-white"
                      : `bg-zinc-800 ${NUMBER_COLORS[value]}`
                    : "bg-zinc-700 hover:bg-zinc-600"
                }`}
              >
                {revealed ? (value === -1 ? "✸" : value === 0 ? "" : value) : flagged ? "🚩" : ""}
              </button>
            );
          })}
        </div>
      </div>
      {state.over && (
        <p role="status" className="text-base font-semibold text-zinc-100">
          {state.won ? "Every safe square uncovered — the field is yours. Banked above." : "Boom. That square was mined — banked above."}
        </p>
      )}
    </div>
  );
}

export function Minefield() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="minefield" gameName="Minefield" onRestart={() => setRound((r) => r + 1)}>
      <MinefieldGame key={round} />
    </GameShell>
  );
}

// ================================================================ DARK ROOM

const DARK_LEVELS = [
  { label: "Lamplighter · par 8", presses: 8 },
  { label: "Electrician · par 14", presses: 14 },
  { label: "Grid master · par 20", presses: 20 },
] as const;

function DarkRoomGame() {
  const { finish } = useArcade();
  const [game, setGame] = useState<{ grid: LightsGrid; par: number } | null>(null);
  const [moves, setMoves] = useState(0);
  const bankedRef = useRef(false);
  const solvedNow = game ? lightsSolved(game.grid) && moves > 0 : false;

  useEffect(() => {
    if (game && solvedNow && !bankedRef.current) {
      bankedRef.current = true;
      finish({ score: Math.max(20, 300 - Math.max(0, moves - game.par) * 15), won: true });
    }
  }, [game, solvedNow, moves, finish]);

  const start = (presses: number) => {
    setGame(generateLights(freshRng(), presses));
    setMoves(0);
    bankedRef.current = false;
    sfx("deal");
  };

  if (!game) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          A 5×5 room of lights, all wired together: pressing one toggles it and its four neighbors.
          Every board here is built by pressing switches on a dark room, so a solution always exists.
          Put every light out to win.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {DARK_LEVELS.map((lv) => (
            <button key={lv.label} type="button" className={ghostBtn} onClick={() => start(lv.presses)}>
              {lv.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Presses <strong className="text-white">{moves}</strong></span>
        <span>Par <strong className="text-white">{game.par}</strong></span>
        <span>Lights on <strong className="text-amber-300">{game.grid.filter(Boolean).length}</strong></span>
        <span className="flex-1" />
        <button type="button" className={ghostBtn} onClick={() => start(game.par)}>
          New room
        </button>
      </div>
      <div className="mx-auto grid w-full max-w-[380px] grid-cols-5 gap-2" role="grid" aria-label="Light grid">
        {game.grid.map((lit, at) => (
          <button
            key={at}
            type="button"
            role="gridcell"
            aria-label={`Light ${at + 1}, ${lit ? "on" : "off"}`}
            disabled={solvedNow}
            onClick={() => {
              setGame({ ...game, grid: pressLight(game.grid, at) });
              setMoves((m) => m + 1);
              sfx("pop");
            }}
            className={`aspect-square rounded-xl transition ${
              lit
                ? "bg-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.55)]"
                : "bg-zinc-800 ring-1 ring-zinc-700 hover:bg-zinc-700"
            }`}
          >
            <span aria-hidden className={`block text-xl ${lit ? "text-amber-700" : "text-zinc-600"}`}>●</span>
          </button>
        ))}
      </div>
      {solvedNow && <p className="text-center text-base font-semibold text-emerald-300">Total darkness, achieved in {moves} presses. Banked above.</p>}
    </div>
  );
}

export function DarkRoom() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="dark-room" gameName="Dark Room" onRestart={() => setRound((r) => r + 1)}>
      <DarkRoomGame key={round} />
    </GameShell>
  );
}

// ================================================================ CODEBREAKER

const CODE_PALETTE = [
  { name: "red", cls: "bg-red-500" },
  { name: "amber", cls: "bg-amber-400" },
  { name: "green", cls: "bg-emerald-500" },
  { name: "sky", cls: "bg-sky-500" },
  { name: "violet", cls: "bg-violet-500" },
  { name: "pink", cls: "bg-pink-400" },
] as const;

interface GuessRow {
  guess: number[];
  exact: number;
  partial: number;
}

function CodebreakerGame() {
  const { finish } = useArcade();
  const [code, setCode] = useState<number[] | null>(null);
  const [draft, setDraft] = useState<number[]>([]);
  const [rows, setRows] = useState<GuessRow[]>([]);
  const bankedRef = useRef(false);

  const won = rows.length > 0 && rows[rows.length - 1].exact === CODE_LENGTH;
  const lost = code !== null && !won && rows.length >= CODE_MAX_GUESSES;
  const over = won || lost;

  useEffect(() => {
    if (!code || !over || bankedRef.current) return;
    bankedRef.current = true;
    finish({
      score: won ? (CODE_MAX_GUESSES + 1 - rows.length) * 100 : rows.length * 10,
      won,
    });
  }, [code, over, won, rows, finish]);

  const start = () => {
    setCode(makeCode(freshRng()));
    setDraft([]);
    setRows([]);
    bankedRef.current = false;
    sfx("deal");
  };

  if (!code) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          A secret code of four pegs in six colors — repeats allowed. Each guess earns black pegs
          (right color, right place) and white pegs (right color, wrong place). Crack it in ten
          guesses or fewer.
        </p>
        <button type="button" className={`${primaryBtn} mt-5`} onClick={start}>
          Set the code
        </button>
      </div>
    );
  }

  const check = () => {
    if (draft.length !== CODE_LENGTH || over) return;
    const { exact, partial } = scoreGuess(code, draft);
    setRows((r) => [...r, { guess: draft, exact, partial }]);
    setDraft([]);
    sfx(exact === CODE_LENGTH ? "win" : "move");
  };

  const peg = (v: number, key: string, size = "h-9 w-9") => (
    <span key={key} aria-hidden className={`inline-block rounded-full ring-2 ring-white/25 ${CODE_PALETTE[v].cls} ${size}`} />
  );

  return (
    <div className="space-y-5">
      <p role="status" className="text-base text-zinc-300">
        {won
          ? `Cracked in ${rows.length} ${rows.length === 1 ? "guess" : "guesses"} — banked above.`
          : lost
            ? "Out of guesses — the code was:"
            : `Guess ${rows.length + 1} of ${CODE_MAX_GUESSES}. Build a row of four, then Check.`}
      </p>
      {lost && (
        <div className="flex items-center gap-2" aria-label="The secret code">
          {code.map((v, i) => peg(v, `code-${i}`))}
        </div>
      )}

      {rows.length > 0 && (
        <ol className="space-y-2" aria-label="Previous guesses">
          {[...rows].reverse().map((row, ri) => (
            <li key={ri} className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2">
              <span className="flex gap-1.5">{row.guess.map((v, i) => peg(v, `${ri}-${i}`, "h-7 w-7"))}</span>
              <span className="flex items-center gap-1" aria-label={`${row.exact} exact, ${row.partial} partial`}>
                {Array.from({ length: row.exact }, (_, i) => (
                  <span key={`b${i}`} aria-hidden className="h-3.5 w-3.5 rounded-full bg-zinc-100 ring-1 ring-zinc-400" />
                ))}
                {Array.from({ length: row.partial }, (_, i) => (
                  <span key={`w${i}`} aria-hidden className="h-3.5 w-3.5 rounded-full bg-zinc-600 ring-1 ring-zinc-400" />
                ))}
                <span className="ml-2 text-base text-zinc-300">
                  {row.exact} exact · {row.partial} right color, wrong place
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {!over && (
        <div className="space-y-3">
          <div className="flex items-center gap-2" aria-label="Your current guess">
            {Array.from({ length: CODE_LENGTH }, (_, i) =>
              draft[i] !== undefined ? (
                peg(draft[i], `draft-${i}`)
              ) : (
                <span key={i} aria-hidden className="inline-block h-9 w-9 rounded-full border-2 border-dashed border-zinc-600" />
              )
            )}
            <button
              type="button"
              className={ghostBtn}
              disabled={draft.length === 0}
              onClick={() => setDraft((d) => d.slice(0, -1))}
            >
              Delete
            </button>
            <button type="button" className={primaryBtn} disabled={draft.length !== CODE_LENGTH} onClick={check}>
              Check
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {CODE_PALETTE.map((c, v) => (
              <button
                key={c.name}
                type="button"
                aria-label={`Add ${c.name} peg`}
                disabled={draft.length >= CODE_LENGTH}
                onClick={() => { setDraft((d) => [...d, v]); sfx("click"); }}
                className={`h-11 w-11 rounded-full ring-2 ring-white/25 transition hover:scale-105 disabled:opacity-40 ${c.cls}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Codebreaker() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="codebreaker" gameName="Codebreaker" onRestart={() => setRound((r) => r + 1)}>
      <CodebreakerGame key={round} />
    </GameShell>
  );
}

// ================================================================ MEMORY MATCH

function MemoryMatchGame() {
  const { finish, paused } = useArcade();
  const [deck, setDeck] = useState<string[] | null>(null);
  const [faceUp, setFaceUp] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [lock, setLock] = useState(false);
  const bankedRef = useRef(false);
  const done = deck !== null && matched.size === deck.length;
  const seconds = useSeconds(deck !== null && !done);

  useEffect(() => {
    if (done && deck && !bankedRef.current) {
      bankedRef.current = true;
      finish({ score: Math.max(50, 500 - moves * 8 - seconds), won: true });
    }
  }, [done, deck, moves, seconds, finish]);

  const start = () => {
    setDeck(memoryDeck(freshRng(), 8));
    setFaceUp([]);
    setMatched(new Set());
    setMoves(0);
    setLock(false);
    bankedRef.current = false;
    sfx("deal");
  };

  if (!deck) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          Sixteen cards, eight pairs, all face-down. Flip two at a time and trust your memory —
          fewer flips and a faster clock both pay.
        </p>
        <button type="button" className={`${primaryBtn} mt-5`} onClick={start}>
          Shuffle the deck
        </button>
      </div>
    );
  }

  const flip = (at: number) => {
    if (lock || paused || faceUp.includes(at) || matched.has(at)) return;
    const next = [...faceUp, at];
    setFaceUp(next);
    sfx("flip");
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = next;
      if (deck[a] === deck[b]) {
        setMatched((prev) => new Set([...prev, a, b]));
        setFaceUp([]);
        sfx("match");
      } else {
        setLock(true);
        setTimeout(() => {
          setFaceUp([]);
          setLock(false);
        }, 750);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Pairs <strong className="text-white">{matched.size / 2} / 8</strong></span>
        <span>Flips <strong className="text-white">{moves}</strong></span>
        <span>Time <strong className="text-white">{fmtTime(seconds)}</strong></span>
      </div>
      <div className="mx-auto grid w-full max-w-[400px] grid-cols-4 gap-2" role="grid" aria-label="Memory cards">
        {deck.map((glyph, at) => {
          const shown = faceUp.includes(at) || matched.has(at);
          return (
            <button
              key={at}
              type="button"
              role="gridcell"
              aria-label={shown ? `Card showing ${glyph}` : "Face-down card"}
              onClick={() => flip(at)}
              className={`flex aspect-square items-center justify-center rounded-xl text-3xl transition ${
                matched.has(at)
                  ? "bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-400/50"
                  : shown
                    ? "bg-zinc-100 text-zinc-900"
                    : "bg-indigo-900 ring-1 ring-indigo-300/40 hover:bg-indigo-800"
              }`}
            >
              {shown ? glyph : <span aria-hidden className="text-lg text-indigo-300">✦</span>}
            </button>
          );
        })}
      </div>
      {done && <p className="text-center text-base font-semibold text-emerald-300">All eight pairs found in {moves} flips — banked above.</p>}
    </div>
  );
}

export function MemoryMatch() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="memory-match" gameName="Memory Match" onRestart={() => setRound((r) => r + 1)}>
      <MemoryMatchGame key={round} />
    </GameShell>
  );
}

// ================================================================ TILE MERGE

const TILE_STYLES: Record<number, string> = {
  2: "bg-zinc-700 text-zinc-100",
  4: "bg-zinc-600 text-zinc-50",
  8: "bg-orange-400 text-zinc-950",
  16: "bg-orange-500 text-white",
  32: "bg-red-400 text-zinc-950",
  64: "bg-red-500 text-white",
  128: "bg-yellow-300 text-zinc-950",
  256: "bg-yellow-400 text-zinc-950",
  512: "bg-emerald-400 text-zinc-950",
  1024: "bg-emerald-500 text-white",
  2048: "bg-amber-300 text-zinc-950 shadow-[0_0_22px_rgba(252,211,77,0.6)]",
};

function tileStyle(v: number): string {
  if (v === 0) return "bg-zinc-800/70 text-transparent";
  return TILE_STYLES[v] ?? "bg-fuchsia-500 text-white";
}

function TileMergeGame() {
  const { finish } = useArcade();
  const rngRef = useRef<Rng>(freshRng());
  const [grid, setGrid] = useState<TileGrid | null>(null);
  const [score, setScore] = useState(0);
  const bankedRef = useRef(false);
  const over = grid !== null && !tilesCanMove(grid);
  const wonAt2048 = grid !== null && tilesWon(grid);

  useEffect(() => {
    if (grid && over && !bankedRef.current) {
      bankedRef.current = true;
      finish({ score, won: wonAt2048 });
    }
  }, [grid, over, score, wonAt2048, finish]);

  const start = () => {
    rngRef.current = freshRng();
    let g: TileGrid = Array(16).fill(0);
    g = spawnTile(g, rngRef.current);
    g = spawnTile(g, rngRef.current);
    setGrid(g);
    setScore(0);
    bankedRef.current = false;
    sfx("deal");
  };

  const move = (dir: "up" | "down" | "left" | "right") => {
    if (!grid || over) return;
    const r = moveTiles(grid, dir);
    if (!r.moved) return;
    setScore((s) => s + r.gained);
    setGrid(spawnTile(r.grid, rngRef.current));
    sfx(r.gained > 0 ? "match" : "move");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, "up" | "down" | "left" | "right"> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        move(dir);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const touchRef = useRef<{ x: number; y: number } | null>(null);

  if (!grid) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          Slide the tiles; matching numbers merge and double. Reach the 2048 tile to win — the
          board banks your score when no moves remain. Arrow keys, the pad below, or a swipe all
          steer.
        </p>
        <button type="button" className={`${primaryBtn} mt-5`} onClick={start}>
          Start sliding
        </button>
      </div>
    );
  }

  const best = Math.max(...grid);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Score <strong className="text-white">{score}</strong></span>
        <span>Biggest tile <strong className="text-amber-300">{best}</strong></span>
        {wonAt2048 && !over && <span className="font-semibold text-emerald-300">2048 reached — keep going for score, or play it out.</span>}
        {over && <span className="font-semibold text-zinc-100">{wonAt2048 ? "Board locked after a win — banked above." : "Board locked — banked above."}</span>}
      </div>
      <div
        className="mx-auto grid w-full max-w-[400px] grid-cols-4 gap-2 rounded-xl bg-zinc-900 p-2 ring-1 ring-zinc-800"
        role="grid"
        aria-label="Tile grid"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchRef.current;
          touchRef.current = null;
          if (!start) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        }}
      >
        {grid.map((v, i) => (
          <span
            key={i}
            role="gridcell"
            aria-label={v === 0 ? "Empty" : `Tile ${v}`}
            className={`flex aspect-square items-center justify-center rounded-lg font-display font-black ${v >= 1024 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"} ${tileStyle(v)}`}
          >
            {v === 0 ? "·" : v}
          </span>
        ))}
      </div>
      <div className="mx-auto grid w-fit grid-cols-3 gap-1.5" aria-label="Direction pad">
        <span />
        <button type="button" aria-label="Slide up" onClick={() => move("up")} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">↑</button>
        <span />
        <button type="button" aria-label="Slide left" onClick={() => move("left")} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">←</button>
        <button type="button" aria-label="Slide down" onClick={() => move("down")} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">↓</button>
        <button type="button" aria-label="Slide right" onClick={() => move("right")} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">→</button>
      </div>
    </div>
  );
}

export function TileMerge() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="tile-merge" gameName="Tile Merge" onRestart={() => setRound((r) => r + 1)}>
      <TileMergeGame key={round} />
    </GameShell>
  );
}
