// DEAD TOOLS MUSEUM (TIME CAPSULE) — pure logic + exhibit copy.
//
// A loving, original-code tribute to three extinct species of software:
// the phone-keypad snake game, the desktop pet, and the 1999 personal
// homepage. Everything here recreates generic, unprotectable mechanics
// and vibes only — no original assets, artwork, sounds, branding, or
// copied text from any dead product. All copy was written fresh.
//
// This module is pure (no I/O, no globals) so it is safe to import
// anywhere; the interactive exhibits live in group-museum.tsx.

export interface MuseumExhibit {
  id: "snake" | "pet" | "homepage";
  title: string;
  era: string;
  /** The placard: what the era felt like. */
  placard: string;
  /** The placard, second half: why it died. */
  epitaph: string;
}

export const MUSEUM_EXHIBITS: MuseumExhibit[] = [
  {
    id: "snake",
    title: "The Endless Snake",
    era: "c. 1997–2007 · the phone-keypad years",
    placard:
      "Before phones had app stores, they had one game, and it came free in the box. You steered a growing line of pixels with your thumb on a rubber keypad, on a greenish screen the size of a postage stamp, usually on a bus, usually with the battery at one bar. There were no accounts, no updates, no ads — just you, the snake, and the terrible knowledge that the tail always wins eventually.",
    epitaph:
      "Why it died: the touchscreen arrived and took the keypad with it. A thousand polished snake clones flooded the app stores, and somehow none of them felt like the original — because the original was never really the game. It was the boredom it rescued you from, and modern phones killed the boredom first.",
  },
  {
    id: "pet",
    title: "The Desktop Companion",
    era: "c. 1996–2005 · the shareware desktop years",
    placard:
      "Once, your computer desktop was not a workspace — it was a little apartment, and things lived in it. A small creature would wander across your windows, nap on your taskbar, and demand to be fed between spreadsheets. It served no purpose whatsoever, which was precisely the point: software could still be a pet instead of a platform.",
    epitaph:
      "Why it died: the genre curdled. A few famous companions turned out to be adware in a cute costume, operating systems locked down what programs could do on your screen, and the web moved into the browser tab, where nothing is allowed to wander. The innocent ones were buried with the guilty.",
  },
  {
    id: "homepage",
    title: "The Personal Homepage",
    era: "c. 1995–2003 · the hand-built web years",
    placard:
      "Everyone's first website looked like this, because everyone built it the same way: by hand, at midnight, out of table layouts, rainbow divider bars, and pure enthusiasm. It had a guestbook nobody signed, a visitor counter nobody believed, a page for the cat, and a solemn promise that it was UNDER CONSTRUCTION — a promise kept forever, because it always was.",
    epitaph:
      "Why it died: social media offered the same self-expression with none of the HTML. Profiles were easier, prettier, and came with an audience built in. What we traded away was the weirdness — a million hand-made pages that looked like nobody else's, replaced by a million identical profiles that look like everybody's.",
  },
];

// ---------------------------------------------------------------------------
// Snake — pure game logic (the component owns the clock and the canvas).
// ---------------------------------------------------------------------------

export interface SnakePoint {
  x: number;
  y: number;
}

export type SnakeDirection = "up" | "down" | "left" | "right";

export const SNAKE_COLS = 20;
export const SNAKE_ROWS = 20;

export const SNAKE_DELTAS: Record<SnakeDirection, SnakePoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const SNAKE_OPPOSITES: Record<SnakeDirection, SnakeDirection> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export interface SnakeState {
  snake: SnakePoint[];
  food: SnakePoint;
  direction: SnakeDirection;
  score: number;
  alive: boolean;
}

/** Place food on a random cell the snake does not occupy. */
export function placeFood(snake: SnakePoint[], random: () => number = Math.random): SnakePoint {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: SnakePoint[] = [];
  for (let y = 0; y < SNAKE_ROWS; y++) {
    for (let x = 0; x < SNAKE_COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: -1, y: -1 };
  return free[Math.floor(random() * free.length)];
}

export function initialSnakeState(random: () => number = Math.random): SnakeState {
  const snake: SnakePoint[] = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
  return { snake, food: placeFood(snake, random), direction: "right", score: 0, alive: true };
}

/**
 * Advance the game one tick in the given direction.
 * Returns a new state; the input is not mutated. Hitting a wall or the
 * snake's own body ends the game (alive: false).
 */
export function stepSnake(state: SnakeState, direction: SnakeDirection, random: () => number = Math.random): SnakeState {
  if (!state.alive) return state;
  // No 180° turns — the classic rule.
  const dir = direction === SNAKE_OPPOSITES[state.direction] && state.snake.length > 1 ? state.direction : direction;
  const delta = SNAKE_DELTAS[dir];
  const head: SnakePoint = { x: state.snake[0].x + delta.x, y: state.snake[0].y + delta.y };
  if (head.x < 0 || head.y < 0 || head.x >= SNAKE_COLS || head.y >= SNAKE_ROWS) {
    return { ...state, direction: dir, alive: false };
  }
  const eats = head.x === state.food.x && head.y === state.food.y;
  const bodyToCheck = eats ? state.snake : state.snake.slice(0, -1);
  if (bodyToCheck.some((p) => p.x === head.x && p.y === head.y)) {
    return { ...state, direction: dir, alive: false };
  }
  const snake = [head, ...state.snake];
  if (!eats) {
    snake.pop();
    return { ...state, snake, direction: dir };
  }
  return { ...state, snake, direction: dir, score: state.score + 1, food: placeFood(snake, random) };
}

/** Milliseconds per tick at a given score — the snake hurries as it grows. */
export function snakeTickMs(score: number): number {
  return Math.max(70, 160 - score * 4);
}

// ---------------------------------------------------------------------------
// Desktop pet — pure mood logic.
// ---------------------------------------------------------------------------

export interface PetState {
  /** 0–100. Fed, played with, and rested pets are happier. */
  mood: number;
  fed: number;
  played: number;
  rested: number;
  /** Transient reaction shown after a click or care action. */
  reaction: "idle" | "hop" | "hearts" | "sleep";
}

export const INITIAL_PET_STATE: PetState = { mood: 60, fed: 50, played: 50, rested: 50, reaction: "idle" };

export type PetAction = "feed" | "play" | "sleep" | "poke";

export function petReact(state: PetState, action: PetAction): PetState {
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  switch (action) {
    case "feed": {
      const fed = clamp(state.fed + 30);
      return { ...state, fed, mood: clamp(state.mood + 12), reaction: "hearts" };
    }
    case "play": {
      const played = clamp(state.played + 30);
      return { ...state, played, mood: clamp(state.mood + 15), rested: clamp(state.rested - 8), reaction: "hop" };
    }
    case "sleep": {
      const rested = clamp(state.rested + 35);
      return { ...state, rested, mood: clamp(state.mood + 8), reaction: "sleep" };
    }
    case "poke":
      return { ...state, mood: clamp(state.mood + 4), reaction: "hop" };
  }
}

/** One wander tick: needs decay a little, and mood drifts toward their average. */
export function petTick(state: PetState): PetState {
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const fed = clamp(state.fed - 2);
  const played = clamp(state.played - 2);
  const rested = clamp(state.rested - 2);
  const average = (fed + played + rested) / 3;
  const mood = clamp(state.mood + Math.sign(average - state.mood) * Math.min(3, Math.abs(average - state.mood)));
  return { ...state, fed, played, rested, mood, reaction: state.reaction === "sleep" ? "sleep" : "idle" };
}

export function petMoodLabel(mood: number): string {
  if (mood >= 80) return "Thriving";
  if (mood >= 60) return "Content";
  if (mood >= 40) return "A little wistful";
  if (mood >= 20) return "Neglected, dramatically";
  return "Writing a tiny memoir about you";
}

// ---------------------------------------------------------------------------
// 1999 homepage — guestbook entries (storage lives in the component).
// ---------------------------------------------------------------------------

export interface GuestbookEntry {
  name: string;
  message: string;
  /** ISO date string. */
  when: string;
}

export function sanitizeGuestbookEntry(name: string, message: string): GuestbookEntry | null {
  const n = name.trim().slice(0, 40);
  const m = message.trim().slice(0, 280);
  if (!n || !m) return null;
  return { name: n, message: m, when: new Date().toISOString() };
}

/** A plausible-feeling starting count for the visitor counter, stable per seed. */
export function counterSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return 10000 + (hash % 89999);
}
