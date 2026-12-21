"use client";

// The word room: Hangman, Anagram Scramble, and Word Search, all fed
// by the original common-word list in src/lib/arcade/words.ts.

import { useEffect, useRef, useState } from "react";
import { GameShell, useArcade } from "@/components/arcade/GameShell";
import { mulberry32, type Rng } from "@/lib/arcade/rng";
import { sfx } from "@/lib/arcade/sound";
import {
  anagramsOf,
  generateWordSearch,
  hangmanGuess,
  hangmanMask,
  hangmanStatus,
  hangmanWrong,
  lineCells,
  matchSelection,
  pickWord,
  scrambleWord,
  HANGMAN_MAX_WRONG,
  type HangmanState,
  type WordSearchPuzzle,
} from "@/lib/arcade/words";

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

// ================================================================ HANGMAN

function Gallows({ wrong }: { wrong: number }) {
  // An original line-drawing gallows; parts appear in order.
  const parts = [
    <line key="post" x1="20" y1="140" x2="20" y2="16" />,
    <line key="beam" x1="20" y1="16" x2="84" y2="16" />,
    <line key="rope" x1="84" y1="16" x2="84" y2="36" />,
    <circle key="head" cx="84" cy="48" r="12" fill="none" />,
    <line key="body" x1="84" y1="60" x2="84" y2="96" />,
    <path key="arms" d="M84 70 L66 84 M84 70 L102 84" fill="none" />,
    <path key="legs" d="M84 96 L68 118 M84 96 L100 118" fill="none" />,
  ];
  return (
    <svg viewBox="0 0 120 148" className="h-44 w-36" role="img" aria-label={`Gallows with ${wrong} of ${HANGMAN_MAX_WRONG} parts drawn`}>
      <line x1="4" y1="140" x2="116" y2="140" className="stroke-zinc-500" strokeWidth="3" />
      <g className="stroke-amber-200" strokeWidth="3.5" strokeLinecap="round">
        {parts.slice(0, Math.min(wrong + 2, 3))}
      </g>
      <g className="stroke-zinc-100" strokeWidth="3.5" strokeLinecap="round">
        {wrong >= 1 ? parts[3] : null}
        {wrong >= 2 ? parts[4] : null}
        {wrong >= 3 ? parts[5] : null}
        {wrong >= 4 ? parts[6] : null}
        {wrong >= 5 ? <circle key="eye1" cx="79" cy="46" r="1.6" className="fill-zinc-100" /> : null}
        {wrong >= 6 ? <circle key="eye2" cx="89" cy="46" r="1.6" className="fill-zinc-100" /> : null}
      </g>
    </svg>
  );
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

function HangmanGame() {
  const { finish } = useArcade();
  const [state, setState] = useState<HangmanState | null>(null);
  const bankedRef = useRef(false);
  const status = state ? hangmanStatus(state) : "playing";
  const wrong = state ? hangmanWrong(state) : 0;

  useEffect(() => {
    if (!state || status === "playing" || bankedRef.current) return;
    bankedRef.current = true;
    const revealed = new Set(state.word.split("").filter((l) => state.guessed.includes(l))).size;
    finish({
      score: status === "won" ? 100 + (HANGMAN_MAX_WRONG - wrong) * 20 : revealed * 8,
      won: status === "won",
    });
  }, [state, status, wrong, finish]);

  const start = () => {
    setState({ word: pickWord(freshRng(), 5, 9), guessed: [] });
    bankedRef.current = false;
    sfx("deal");
  };

  if (!state) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          Guess the word letter by letter. Six wrong guesses complete the drawing — vowels first is
          the classic opening, but the word list has opinions of its own.
        </p>
        <button type="button" className={`${primaryBtn} mt-5`} onClick={start}>
          Pick a word
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-5">
        <Gallows wrong={wrong} />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="font-display text-3xl font-black tracking-[0.2em] text-white sm:text-4xl" aria-label={`Word: ${hangmanMask(state)}`}>
            {hangmanMask(state)}
          </p>
          <p role="status" className="text-base text-zinc-300">
            {status === "won"
              ? "You got it — banked above."
              : status === "lost"
                ? `Out of guesses. The word was ${state.word.toUpperCase()}. Banked above.`
                : `${HANGMAN_MAX_WRONG - wrong} wrong ${HANGMAN_MAX_WRONG - wrong === 1 ? "guess" : "guesses"} left.`}
          </p>
          {state.guessed.length > 0 && (
            <p className="text-base text-zinc-400">
              Guessed: {state.guessed.map((l) => l.toUpperCase()).join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Letter guesses">
        {LETTERS.map((letter) => {
          const used = state.guessed.includes(letter);
          const inWord = state.word.includes(letter);
          return (
            <button
              key={letter}
              type="button"
              disabled={used || status !== "playing"}
              aria-label={`Guess ${letter.toUpperCase()}`}
              onClick={() => {
                setState(hangmanGuess(state, letter));
                sfx(inWord ? "pop" : "click");
              }}
              className={`min-h-11 min-w-11 rounded-lg font-display text-lg font-bold transition ${
                used
                  ? inWord
                    ? "bg-emerald-400/20 text-emerald-300"
                    : "bg-zinc-800 text-zinc-600"
                  : "border border-zinc-600 text-zinc-100 hover:border-amber-300 hover:text-amber-200"
              }`}
            >
              {letter.toUpperCase()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Hangman() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="hangman" gameName="Hangman" onRestart={() => setRound((r) => r + 1)}>
      <HangmanGame key={round} />
    </GameShell>
  );
}

// ================================================================ ANAGRAM SCRAMBLE

const ANAGRAM_ROUNDS = 5;

interface AnagramRound {
  word: string;
  scrambled: string;
}

function AnagramScrambleGame() {
  const { finish } = useArcade();
  const rngRef = useRef<Rng>(freshRng());
  const [round, setRound] = useState(0); // 0 = idle, 1..5 playing, 6 = done
  const [current, setCurrent] = useState<AnagramRound | null>(null);
  const [guess, setGuess] = useState("");
  const [score, setScore] = useState(0);
  const [note, setNote] = useState("");
  const [hintUsed, setHintUsed] = useState(false);
  const bankedRef = useRef(false);

  const nextRound = (from: number, runningScore: number) => {
    if (from > ANAGRAM_ROUNDS) {
      if (!bankedRef.current) {
        bankedRef.current = true;
        finish({ score: runningScore, won: runningScore >= 250 });
      }
      return;
    }
    const word = pickWord(rngRef.current, 5, 8);
    setCurrent({ word, scrambled: scrambleWord(word, rngRef.current) });
    setGuess("");
    setHintUsed(false);
  };

  const start = () => {
    rngRef.current = freshRng();
    bankedRef.current = false;
    setScore(0);
    setRound(1);
    setNote("");
    nextRound(1, 0);
    sfx("deal");
  };

  const check = () => {
    if (!current) return;
    const g = guess.trim().toLowerCase();
    if (g === current.word) {
      const earned = current.word.length * 10 + (hintUsed ? 0 : 25);
      const running = score + earned;
      setScore(running);
      setNote(
        `Solved for ${earned} points. Fun fact: those letters hide ${anagramsOf(current.word).length} word(s) from the arcade list.`
      );
      sfx("match");
      const next = round + 1;
      setRound(next);
      nextRound(next, running);
    } else if (anagramsOf(g).includes(g) && [...g].sort().join("") === [...current.word].sort().join("") && g.length === current.word.length) {
      setNote("That's a real anagram of the letters — but not the word on the card. Keep digging.");
      sfx("click");
    } else {
      setNote("Not the word. The letters above are all you get — rearrange harder.");
      sfx("lose");
    }
  };

  const skip = () => {
    if (!current) return;
    setNote(`That one was ${current.word.toUpperCase()}. No points, no mercy.`);
    const next = round + 1;
    setRound(next);
    nextRound(next, score);
  };

  if (round === 0) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          Five scrambled words, one at a time. Unscramble each for its length in points plus a
          no-hint bonus; 250 across the set counts as a win.
        </p>
        <button type="button" className={`${primaryBtn} mt-5`} onClick={start}>
          Scramble me
        </button>
      </div>
    );
  }

  if (round > ANAGRAM_ROUNDS) {
    return (
      <p role="status" className="text-base font-semibold text-zinc-100">
        Set complete: {score} points {score >= 250 ? "— a win, banked above." : "— short of 250 this time. Banked above."}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Round <strong className="text-white">{round} of {ANAGRAM_ROUNDS}</strong></span>
        <span>Score <strong className="text-amber-300">{score}</strong></span>
      </div>
      {current && (
        <>
          <p className="font-display text-4xl font-black uppercase tracking-[0.25em] text-white" aria-label={`Scrambled word: ${current.scrambled}`}>
            {current.scrambled}
          </p>
          <p className="text-base text-zinc-400">
            {current.word.length} letters.
            {hintUsed ? ` Starts with ${current.word[0].toUpperCase()}.` : ""}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              check();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <label className="sr-only" htmlFor="anagram-guess">
              Your unscrambled guess
            </label>
            <input
              id="anagram-guess"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-11 w-56 rounded-lg border border-zinc-600 bg-zinc-900 px-3 text-base text-white outline-none focus:border-amber-300"
              placeholder="Your answer"
            />
            <button type="submit" className={primaryBtn} disabled={guess.trim().length === 0}>
              Check
            </button>
            {!hintUsed && (
              <button
                type="button"
                className={ghostBtn}
                onClick={() => {
                  setHintUsed(true);
                  setNote("Hint spent: the no-hint bonus is gone, but the first letter is showing.");
                }}
              >
                Hint (−25)
              </button>
            )}
            <button type="button" className={ghostBtn} onClick={skip}>
              Skip word
            </button>
          </form>
        </>
      )}
      {note && <p role="status" className="text-base text-zinc-300">{note}</p>}
    </div>
  );
}

export function AnagramScramble() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="anagram-scramble" gameName="Anagram Scramble" onRestart={() => setRound((r) => r + 1)}>
      <AnagramScrambleGame key={round} />
    </GameShell>
  );
}

// ================================================================ WORD SEARCH

const SEARCH_WORDS = ["candle", "rocket", "garden", "bridge", "planet", "saddle", "velvet", "harbor", "meadow", "quartz"];

function WordSearchGame() {
  const { finish } = useArcade();
  const [puzzle, setPuzzle] = useState<WordSearchPuzzle | null>(null);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const bankedRef = useRef(false);
  const allFound = puzzle !== null && found.size === puzzle.placed.length;
  const seconds = useSeconds(puzzle !== null && !allFound);

  useEffect(() => {
    if (puzzle && allFound && !bankedRef.current) {
      bankedRef.current = true;
      finish({ score: Math.max(100, 800 - seconds * 2), won: true });
    }
  }, [puzzle, allFound, seconds, finish]);

  const start = () => {
    const rng = freshRng();
    const picks = [...SEARCH_WORDS].sort(() => rng() - 0.5).slice(0, 8);
    setPuzzle(generateWordSearch(rng, picks, 10));
    setFound(new Set());
    setAnchor(null);
    setNote("");
    bankedRef.current = false;
    sfx("deal");
  };

  if (!puzzle) {
    return (
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-5 py-8 text-center">
        <p className="mx-auto max-w-md text-base text-zinc-300">
          Eight words hide in the grid — across, down, or diagonal, forwards or backwards. Tap the
          first letter, then the last letter, and the word checks itself.
        </p>
        <button type="button" className={`${primaryBtn} mt-5`} onClick={start}>
          Hide the words
        </button>
      </div>
    );
  }

  const foundCells = new Set<number>();
  for (const p of puzzle.placed) {
    if (found.has(p.word)) p.cells.forEach((c) => foundCells.add(c));
  }

  const clickCell = (at: number) => {
    if (allFound) return;
    if (anchor === null) {
      setAnchor(at);
      setNote("");
      sfx("click");
      return;
    }
    if (at === anchor) {
      setAnchor(null);
      return;
    }
    const cells = lineCells(anchor, at, puzzle.size);
    const hit = cells ? matchSelection(puzzle, cells) : null;
    if (hit && !found.has(hit.word)) {
      setFound((prev) => new Set([...prev, hit.word]));
      setNote(`${hit.word.toUpperCase()} — found.`);
      sfx("match");
    } else if (hit) {
      setNote("Already found that one.");
    } else {
      setNote("No word runs between those two letters. Try another end point.");
      sfx("click");
    }
    setAnchor(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-base text-zinc-300">
        <span>Found <strong className="text-white">{found.size} of {puzzle.placed.length}</strong></span>
        <span>Time <strong className="text-white">{fmtTime(seconds)}</strong></span>
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <div
          className="grid w-full max-w-[400px] grid-cols-10 gap-[3px]"
          role="grid"
          aria-label="Word search grid"
        >
          {puzzle.grid.map((letter, at) => (
            <button
              key={at}
              type="button"
              role="gridcell"
              aria-label={`Letter ${letter}${foundCells.has(at) ? ", part of a found word" : ""}`}
              onClick={() => clickCell(at)}
              className={`flex aspect-square items-center justify-center rounded font-display text-base font-bold sm:text-lg ${
                foundCells.has(at)
                  ? "bg-emerald-400/25 text-emerald-200"
                  : anchor === at
                    ? "bg-amber-400 text-zinc-950"
                    : "bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
        <div className="min-w-40 flex-1">
          <h3 className="text-base font-bold text-white">Find these words</h3>
          <ul className="mt-2 space-y-1 text-base">
            {puzzle.placed.map((p) => (
              <li
                key={p.word}
                className={found.has(p.word) ? "text-emerald-300 line-through" : "text-zinc-200"}
              >
                {p.word.toUpperCase()}
              </li>
            ))}
          </ul>
          {note && <p role="status" className="mt-3 text-base text-zinc-300">{note}</p>}
          {allFound && <p className="mt-3 text-base font-semibold text-emerald-300">Every word found — banked above.</p>}
        </div>
      </div>
    </div>
  );
}

export function WordSearch() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="word-search" gameName="Word Search" onRestart={() => setRound((r) => r + 1)}>
      <WordSearchGame key={round} />
    </GameShell>
  );
}
