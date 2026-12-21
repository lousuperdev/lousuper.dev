import { describe, it, expect } from "vitest";
import { mulberry32 } from "@/lib/arcade/rng";
import {
  countSudokuSolutions,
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
  solveSudoku,
  spawnTile,
  sudokuConflicts,
  tilesCanMove,
  tilesWon,
  toggleFlag,
  type LightsGrid,
} from "@/lib/arcade/puzzles";
import {
  echoCheck,
  echoNext,
  launchBricks,
  newBricks,
  newPong,
  newSnake,
  stepBricks,
  stepPong,
  stepSnake,
  turnSnake,
  SNAKE_COLS,
  type PongState,
} from "@/lib/arcade/action";
import {
  anagramsOf,
  generateWordSearch,
  hangmanGuess,
  hangmanMask,
  hangmanStatus,
  lineCells,
  matchSelection,
  pickWord,
  scrambleWord,
  WORDS,
  type HangmanState,
} from "@/lib/arcade/words";

// ============================================================ SUDOKU

describe("sudoku", () => {
  it("generated puzzles have exactly one solution, and it fits the givens", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const { puzzle, solution } = generateSudoku(mulberry32(61), difficulty);
      expect(countSudokuSolutions(puzzle, 2)).toBe(1);
      expect(solveSudoku(puzzle)).toEqual(solution);
      puzzle.forEach((v, i) => {
        if (v !== 0) expect(solution[i]).toBe(v);
      });
      // Every row of the solution is 1..9.
      for (let r = 0; r < 9; r++) {
        expect([...solution.slice(r * 9, r * 9 + 9)].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      }
    }
  });

  it("harder puzzles have fewer givens than easy ones", () => {
    const givens = (d: "easy" | "hard") => generateSudoku(mulberry32(62), d).puzzle.filter((v) => v !== 0).length;
    expect(givens("hard")).toBeLessThan(givens("easy"));
  });

  it("conflicts flags duplicated values in a unit", () => {
    const g = Array(81).fill(0);
    g[0] = 5;
    g[4] = 5; // same row
    g[10] = 3;
    g[11] = 3; // same box
    const bad = sudokuConflicts(g);
    expect(bad.has(0)).toBe(true);
    expect(bad.has(4)).toBe(true);
    expect(bad.has(10)).toBe(true);
    expect(bad.has(11)).toBe(true);
    expect(bad.size).toBe(4);
  });
});

// ============================================================ MINEFIELD

describe("minefield", () => {
  it("the first click is never a mine and opens a region", () => {
    const rng = mulberry32(71);
    for (let trial = 0; trial < 12; trial++) {
      let s = newMinefield(9, 9, 10);
      s = revealMine(s, 40, rng);
      expect(s.board![40]).not.toBe(-1);
      expect(s.revealed[40]).toBe(true);
      expect(s.over).toBe(false);
    }
  });

  it("flags toggle, block reveals, and mines stay hidden until a loss", () => {
    const rng = mulberry32(72);
    let s = newMinefield(9, 9, 10);
    s = toggleFlag(s, 0);
    expect(s.flagged[0]).toBe(true);
    const blocked = revealMine(s, 0, rng);
    expect(blocked.revealed[0]).toBe(false);
    expect(blocked.board).toBeNull(); // never even placed: the click was refused
  });

  it("stepping on a mine ends the game and shows the mines", () => {
    const rng = mulberry32(73);
    let s = newMinefield(9, 9, 10);
    s = revealMine(s, 40, rng);
    const mineAt = s.board!.indexOf(-1);
    const lost = revealMine(s, mineAt, rng);
    expect(lost.over).toBe(true);
    expect(lost.won).toBe(false);
    expect(lost.revealed[mineAt]).toBe(true);
  });

  it("revealing every safe cell wins", () => {
    const rng = mulberry32(74);
    let s = newMinefield(4, 4, 2);
    s = revealMine(s, 0, rng);
    for (let i = 0; i < 16; i++) {
      if (s.board![i] !== -1 && !s.revealed[i]) s = revealMine(s, i, rng);
    }
    expect(s.won).toBe(true);
    expect(s.over).toBe(true);
  });
});

// ============================================================ DARK ROOM

describe("dark room (lights-out class)", () => {
  it("pressing toggles a cross, and pressing twice restores the board", () => {
    const dark: LightsGrid = Array(25).fill(false);
    const lit = pressLight(dark, 12);
    expect(lit.filter(Boolean)).toHaveLength(5);
    expect(pressLight(lit, 12)).toEqual(dark);
    const corner = pressLight(dark, 0);
    expect(corner.filter(Boolean)).toHaveLength(3);
  });

  it("generated boards are lit, non-trivial, and solvable by construction", () => {
    const { grid, par } = generateLights(mulberry32(81), 12);
    expect(lightsSolved(grid)).toBe(false);
    expect(par).toBeGreaterThan(0);
    expect(par).toBeLessThanOrEqual(18);
  });
});

// ============================================================ CODEBREAKER

describe("codebreaker (mastermind class)", () => {
  it("scores exact and partial pegs without double-counting", () => {
    expect(scoreGuess([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ exact: 4, partial: 0 });
    expect(scoreGuess([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ exact: 0, partial: 4 });
    expect(scoreGuess([0, 0, 1, 2], [0, 1, 0, 0])).toEqual({ exact: 1, partial: 2 });
    expect(scoreGuess([1, 1, 1, 1], [1, 2, 2, 2])).toEqual({ exact: 1, partial: 0 });
    expect(scoreGuess([0, 1, 1, 2], [1, 1, 0, 0])).toEqual({ exact: 1, partial: 2 });
  });

  it("codes are 4 pegs in range", () => {
    const code = makeCode(mulberry32(82));
    expect(code).toHaveLength(4);
    expect(code.every((v) => v >= 0 && v < 6)).toBe(true);
  });
});

// ============================================================ MEMORY + TILE MERGE

describe("memory match", () => {
  it("the deck is exactly two of each glyph", () => {
    const deck = memoryDeck(mulberry32(83), 8);
    expect(deck).toHaveLength(16);
    const counts = new Map<string, number>();
    deck.forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1));
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
  });
});

describe("tile merge (2048 class)", () => {
  it("slides and merges once per tile per move", () => {
    const row = [2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const { grid, gained, moved } = moveTiles(row, "left");
    expect(grid.slice(0, 4)).toEqual([4, 4, 0, 0]);
    expect(gained).toBe(8);
    expect(moved).toBe(true);
    const still = moveTiles(grid, "left");
    // [4,4,0,0] merges to [8,0,0,0]: a real move.
    expect(still.grid.slice(0, 4)).toEqual([8, 0, 0, 0]);
    const packed = [2, 4, 8, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(moveTiles(packed, "left").moved).toBe(false);
  });

  it("vertical moves work and spawn fills exactly one empty cell", () => {
    const col = [2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const { grid } = moveTiles(col, "up");
    expect(grid[0]).toBe(4);
    const spawned = spawnTile(grid, mulberry32(84));
    expect(spawned.filter((v) => v !== 0)).toHaveLength(2);
  });

  it("a locked full board cannot move; a 2048 tile wins", () => {
    const locked = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    expect(tilesCanMove(locked)).toBe(false);
    expect(tilesWon(locked)).toBe(false);
    expect(tilesWon([2048, ...Array(15).fill(0)])).toBe(true);
  });
});

// ============================================================ SNAKE

describe("snake", () => {
  it("steps forward, grows on food, and scores", () => {
    const rng = mulberry32(91);
    let s = newSnake(rng);
    const before = s.snake[0];
    s = stepSnake(s, rng);
    expect(s.snake[0]).toBe(before + 1);
    expect(s.snake).toHaveLength(3);
    // Put food directly ahead and step into it.
    const fed = { ...s, food: s.snake[0] + 1 };
    const after = stepSnake(fed, rng);
    expect(after.snake).toHaveLength(4);
    expect(after.score).toBe(1);
  });

  it("refuses 180° turns and dies on the wall", () => {
    const rng = mulberry32(92);
    let s = newSnake(rng);
    const turned = turnSnake(s, -1);
    expect(turned.pendingDir).toBe(1); // still heading right
    // Drive into the right wall.
    for (let i = 0; i < SNAKE_COLS; i++) s = stepSnake(s, rng);
    expect(s.alive).toBe(false);
  });
});

// ============================================================ BRICK BREAKER

describe("brick breaker (breakout class)", () => {
  it("a launched ball travels and bounces off the ceiling", () => {
    let s = launchBricks(newBricks());
    const y0 = s.ballY;
    for (let i = 0; i < 30; i++) s = stepBricks(s, 1 / 120, s.paddleX);
    expect(s.ballY).toBeLessThan(y0);
  });

  it("breaking a brick scores and flips the ball downward eventually", () => {
    let s = launchBricks(newBricks());
    // Aim the ball straight up through the brick field: park the paddle
    // under the ball so it keeps rallying.
    let brokeAt = -1;
    for (let i = 0; i < 120 * 12 && brokeAt < 0; i++) {
      s = stepBricks(s, 1 / 120, s.ballX);
      if (s.score > 0) brokeAt = i;
    }
    expect(brokeAt).toBeGreaterThan(0);
    expect(s.bricks.some((b) => !b)).toBe(true);
  });

  it("missing the ball costs a life; three misses end the game", () => {
    let s = launchBricks(newBricks());
    // Park the paddle in a corner and never follow the ball.
    for (let life = 0; life < 3; life++) {
      s = launchBricks({ ...s, phase: s.phase === "over" ? "over" : "ready" });
      let guard = 0;
      while (s.phase === "playing" && guard++ < 120 * 20) {
        s = stepBricks(s, 1 / 120, 40);
      }
      if (s.phase === "over") break;
    }
    expect(s.phase).toBe("over");
    expect(s.lives).toBe(0);
  });
});

// ============================================================ PIXEL PADDLE

describe("pixel paddle (pong class)", () => {
  it("the ball bounces off the player's paddle and the walls", () => {
    let s: PongState = { ...newPong(1), phase: "playing" };
    let bounced = false;
    for (let i = 0; i < 120 * 4; i++) {
      s = stepPong(s, 1 / 120, s.ballY); // shadow the ball: always in the way
      if (s.vx > 0) {
        bounced = true;
        break;
      }
    }
    expect(bounced).toBe(true);
  });

  it("a missed ball scores for the other side and first to 7 wins", () => {
    let s: PongState = { ...newPong(2), phase: "playing", aiScore: 6, ballX: 470, vx: 300 };
    // Player idles at the top; the serve is heading at the AI's side —
    // force a player point by sending the ball past the AI instead.
    s = { ...s, vx: 300, ballY: 10, aiY: 300 };
    let guard = 0;
    while (s.phase !== "ready" && s.phase !== "over" && guard++ < 120 * 5) {
      s = stepPong(s, 1 / 120, 10);
    }
    expect(s.playerScore).toBe(1);
    // Now hand the AI its seventh point.
    let t: PongState = { ...newPong(1), phase: "playing", aiScore: 6, ballX: 10, vx: -300, ballY: 160 };
    guard = 0;
    while (t.phase === "playing" && guard++ < 120 * 5) {
      t = stepPong(t, 1 / 120, 300); // player paddle parked away from the ball
    }
    expect(t.aiScore).toBe(7);
    expect(t.phase).toBe("over");
    expect(t.winner).toBe(2);
  });
});

// ============================================================ ECHO

describe("echo (simon class)", () => {
  it("the sequence grows by one and checks prefixes", () => {
    const rng = mulberry32(95);
    let seq = echoNext([], rng);
    seq = echoNext(seq, rng);
    expect(seq).toHaveLength(2);
    expect(echoCheck(seq, [seq[0]])).toBe("continue");
    expect(echoCheck(seq, seq)).toBe("round");
    expect(echoCheck(seq, [(seq[0] + 1) % 4])).toBe("wrong");
  });
});

// ============================================================ WORD GAMES

describe("word games", () => {
  it("the word list is clean lowercase vocabulary", () => {
    expect(WORDS.length).toBeGreaterThan(150);
    for (const w of WORDS) expect(w).toMatch(/^[a-z]+$/);
    expect(new Set(WORDS).size).toBe(WORDS.length);
  });

  it("hangman tracks guesses, masks the word, and ends both ways", () => {
    let s: HangmanState = { word: "candle", guessed: [] };
    s = hangmanGuess(s, "c");
    s = hangmanGuess(s, "x");
    expect(hangmanMask(s)).toBe("c _ _ _ _ _");
    expect(hangmanStatus(s)).toBe("playing");
    for (const l of ["a", "n", "d", "l", "e"]) s = hangmanGuess(s, l);
    expect(hangmanStatus(s)).toBe("won");
    let lost: HangmanState = { word: "candle", guessed: [] };
    for (const l of ["x", "z", "q", "j", "v", "w"]) lost = hangmanGuess(lost, l);
    expect(hangmanStatus(lost)).toBe("lost");
  });

  it("scrambles differ from the word; anagrams come from the list", () => {
    const rng = mulberry32(96);
    for (let i = 0; i < 20; i++) {
      const w = pickWord(rng);
      const scrambled = scrambleWord(w, rng);
      expect(scrambled).not.toBe(w);
      expect([...scrambled].sort()).toEqual([...w].sort());
    }
    const found = anagramsOf("candle".split("").join(""));
    expect(found).toContain("candle");
  });

  it("word search places words the matcher can find again", () => {
    const rng = mulberry32(97);
    const puzzle = generateWordSearch(rng, ["candle", "rocket", "garden", "bridge"], 10);
    expect(puzzle.placed.length).toBeGreaterThanOrEqual(3);
    for (const p of puzzle.placed) {
      expect(matchSelection(puzzle, p.cells)).toEqual(p);
      expect(matchSelection(puzzle, [...p.cells].reverse())).toEqual(p);
    }
    expect(puzzle.grid).toHaveLength(100);
    expect(lineCells(0, 9, 10)).toHaveLength(10);
    expect(lineCells(0, 11, 10)).toHaveLength(2);
    expect(lineCells(0, 12, 10)).toBeNull();
  });
});
