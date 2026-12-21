// Action games — the state steppers for Snake, Brick Breaker, Pixel
// Paddle, and Echo live here as pure functions with fixed-step updates, so
// components only own the clock and the canvas. Physics bugs then fail in
// unit tests, not on somebody's phone.

import { randInt, type Rng } from "./rng";

// ============================================================ SNAKE

export const SNAKE_COLS = 20;
export const SNAKE_ROWS = 20;

export interface SnakeState {
  snake: number[]; // head first
  dir: number; // cell delta: -COLS, +COLS, -1, +1
  pendingDir: number;
  food: number;
  score: number;
  alive: boolean;
}

function placeFood(snake: number[], rng: Rng): number {
  const taken = new Set(snake);
  let at = randInt(rng, 0, SNAKE_COLS * SNAKE_ROWS - 1);
  let guard = 0;
  while (taken.has(at) && guard++ < 1000) at = randInt(rng, 0, SNAKE_COLS * SNAKE_ROWS - 1);
  return at;
}

export function newSnake(rng: Rng): SnakeState {
  const head = 10 * SNAKE_COLS + 10;
  const snake = [head, head - 1, head - 2];
  return { snake, dir: 1, pendingDir: 1, food: placeFood(snake, rng), score: 0, alive: true };
}

export function turnSnake(s: SnakeState, dir: number): SnakeState {
  // No 180° turns, and the pending direction is judged against the
  // direction of travel so two quick keypresses can't reverse the snake.
  if (dir === -s.dir || dir === s.pendingDir) return s;
  if (dir === s.dir && s.pendingDir === s.dir) return s;
  return { ...s, pendingDir: dir };
}

export function stepSnake(s: SnakeState, rng: Rng): SnakeState {
  if (!s.alive) return s;
  const head = s.snake[0];
  const dir = s.pendingDir;
  const row = Math.floor(head / SNAKE_COLS);
  const col = head % SNAKE_COLS;
  let nr = row;
  let nc = col;
  if (dir === -SNAKE_COLS) nr--;
  else if (dir === SNAKE_COLS) nr++;
  else if (dir === -1) nc--;
  else nc++;
  if (nr < 0 || nr >= SNAKE_ROWS || nc < 0 || nc >= SNAKE_COLS) return { ...s, alive: false };
  const nextHead = nr * SNAKE_COLS + nc;
  const eating = nextHead === s.food;
  const body = eating ? s.snake : s.snake.slice(0, -1);
  if (body.includes(nextHead)) return { ...s, alive: false };
  const snake = [nextHead, ...body];
  return {
    ...s,
    snake,
    dir,
    food: eating ? placeFood(snake, rng) : s.food,
    score: eating ? s.score + 1 : s.score,
  };
}

// ============================================================ BRICK BREAKER (breakout class)
// Logical field 480×360. Fixed-step physics at 120 steps/second.

export const BRICK_FIELD = { w: 480, h: 360 };
export const BRICK_ROWS = 5;
export const BRICK_COLS = 10;

export interface BrickState {
  ballX: number;
  ballY: number;
  vx: number;
  vy: number;
  paddleX: number; // center
  bricks: boolean[]; // ROWS × COLS
  lives: number;
  score: number;
  phase: "ready" | "playing" | "over" | "cleared";
}

export const BRICK_PADDLE_W = 76;
const BALL_R = 6;

export function newBricks(): BrickState {
  return {
    ballX: BRICK_FIELD.w / 2,
    ballY: BRICK_FIELD.h - 60,
    vx: 130,
    vy: -190,
    paddleX: BRICK_FIELD.w / 2,
    bricks: Array(BRICK_ROWS * BRICK_COLS).fill(true),
    lives: 3,
    score: 0,
    phase: "ready",
  };
}

export function launchBricks(s: BrickState): BrickState {
  return s.phase === "ready" ? { ...s, phase: "playing" } : s;
}

/** Advance the simulation by dt seconds (already time-scaled). `paddleX`
    is the player's current pointer target for the paddle center. */
export function stepBricks(s: BrickState, dt: number, paddleX: number): BrickState {
  if (s.phase !== "playing") {
    return { ...s, paddleX: clampPaddle(paddleX), ballX: clampPaddle(paddleX), ballY: BRICK_FIELD.h - 60 };
  }
  let { ballX, ballY, vx, vy, score } = s;
  const bricks = [...s.bricks];
  const px = clampPaddle(paddleX);
  ballX += vx * dt;
  ballY += vy * dt;
  if (ballX < BALL_R) {
    ballX = BALL_R;
    vx = Math.abs(vx);
  } else if (ballX > BRICK_FIELD.w - BALL_R) {
    ballX = BRICK_FIELD.w - BALL_R;
    vx = -Math.abs(vx);
  }
  if (ballY < BALL_R) {
    ballY = BALL_R;
    vy = Math.abs(vy);
  }
  // Paddle.
  const paddleTop = BRICK_FIELD.h - 24;
  if (vy > 0 && ballY + BALL_R >= paddleTop && ballY + BALL_R <= paddleTop + 14 && Math.abs(ballX - px) <= BRICK_PADDLE_W / 2 + BALL_R) {
    const offset = (ballX - px) / (BRICK_PADDLE_W / 2);
    const speed = Math.min(320, Math.hypot(vx, vy) * 1.02);
    const angle = offset * 1.05; // up to ~60°
    vx = speed * Math.sin(angle);
    vy = -speed * Math.cos(angle);
    ballY = paddleTop - BALL_R;
  }
  // Bricks: brick area starts at y=48, each brick 44×16 with 4px gaps.
  const bw = (BRICK_FIELD.w - 20) / BRICK_COLS;
  const bh = 16;
  const top = 48;
  for (let r = 0; r < BRICK_ROWS; r++) {
    for (let c = 0; c < BRICK_COLS; c++) {
      const i = r * BRICK_COLS + c;
      if (!bricks[i]) continue;
      const bx = 10 + c * bw;
      const by = top + r * (bh + 5);
      if (ballX + BALL_R > bx && ballX - BALL_R < bx + bw - 3 && ballY + BALL_R > by && ballY - BALL_R < by + bh) {
        bricks[i] = false;
        score += 10;
        vy = -vy;
        r = BRICK_ROWS; // one brick per step is plenty
        break;
      }
    }
  }
  if (bricks.every((b) => !b)) {
    return { ...s, ballX, ballY, vx, vy, paddleX: px, bricks, score, phase: "cleared" };
  }
  if (ballY - BALL_R > BRICK_FIELD.h) {
    const lives = s.lives - 1;
    if (lives <= 0) return { ...s, bricks, score, lives, phase: "over" };
    return {
      ...s,
      bricks,
      score,
      lives,
      phase: "ready",
      ballX: px,
      ballY: BRICK_FIELD.h - 60,
      vx: 130,
      vy: -190,
      paddleX: px,
    };
  }
  return { ...s, ballX, ballY, vx, vy, paddleX: px, bricks, score };
}

const clampPaddle = (x: number): number =>
  Math.max(BRICK_PADDLE_W / 2, Math.min(BRICK_FIELD.w - BRICK_PADDLE_W / 2, x));

// ============================================================ PIXEL PADDLE (pong class)

export const PONG_FIELD = { w: 480, h: 320 };
export const PONG_WIN = 7;

export interface PongState {
  ballX: number;
  ballY: number;
  vx: number;
  vy: number;
  playerY: number; // center
  aiY: number;
  playerScore: number;
  aiScore: number;
  phase: "ready" | "playing" | "over";
  winner: 0 | 1 | 2;
}

const PADDLE_H = 64;

export function newPong(serveToward: 1 | 2 = 1): PongState {
  return {
    ballX: PONG_FIELD.w / 2,
    ballY: PONG_FIELD.h / 2,
    vx: serveToward === 1 ? -190 : 190,
    vy: 90,
    playerY: PONG_FIELD.h / 2,
    aiY: PONG_FIELD.h / 2,
    playerScore: 0,
    aiScore: 0,
    phase: "ready",
    winner: 0,
  };
}

export function stepPong(s: PongState, dt: number, playerTargetY: number): PongState {
  const playerY = clampPaddleY(playerTargetY);
  if (s.phase !== "playing") return { ...s, playerY };
  let { ballX, ballY, vx, vy } = s;
  // AI tracks the ball with a capped speed and a human-ish dead zone.
  const aiSpeed = 175;
  let aiY = s.aiY;
  const diff = ballY - aiY;
  if (Math.abs(diff) > 6) aiY = clampPaddleY(aiY + Math.sign(diff) * Math.min(aiSpeed * dt, Math.abs(diff)));
  ballX += vx * dt;
  ballY += vy * dt;
  if (ballY < 6) {
    ballY = 6;
    vy = Math.abs(vy);
  } else if (ballY > PONG_FIELD.h - 6) {
    ballY = PONG_FIELD.h - 6;
    vy = -Math.abs(vy);
  }
  // Player paddle at x=14, AI at x=w-14.
  if (vx < 0 && ballX - 6 <= 20 && ballX - 6 >= 6 && Math.abs(ballY - playerY) <= PADDLE_H / 2 + 6) {
    const offset = (ballY - playerY) / (PADDLE_H / 2);
    const speed = Math.min(360, Math.hypot(vx, vy) * 1.03);
    const angle = offset * 0.9;
    vx = speed * Math.cos(angle);
    vy = speed * Math.sin(angle);
    ballX = 26;
  }
  if (vx > 0 && ballX + 6 >= PONG_FIELD.w - 20 && ballX + 6 <= PONG_FIELD.w - 6 && Math.abs(ballY - aiY) <= PADDLE_H / 2 + 6) {
    const offset = (ballY - aiY) / (PADDLE_H / 2);
    const speed = Math.min(360, Math.hypot(vx, vy) * 1.03);
    const angle = offset * 0.9;
    vx = -speed * Math.cos(angle);
    vy = speed * Math.sin(angle);
    ballX = PONG_FIELD.w - 26;
  }
  if (ballX < -12 || ballX > PONG_FIELD.w + 12) {
    const scorer: 1 | 2 = ballX < -12 ? 2 : 1;
    const playerScore = s.playerScore + (scorer === 1 ? 1 : 0);
    const aiScore = s.aiScore + (scorer === 2 ? 1 : 0);
    const won = playerScore >= PONG_WIN || aiScore >= PONG_WIN;
    const fresh = newPong(scorer === 1 ? 2 : 1);
    return {
      ...fresh,
      playerY,
      aiY,
      playerScore,
      aiScore,
      phase: won ? "over" : "ready",
      winner: won ? scorer : 0,
    };
  }
  return { ...s, ballX, ballY, vx, vy, playerY, aiY };
}

const clampPaddleY = (y: number): number => Math.max(PADDLE_H / 2, Math.min(PONG_FIELD.h - PADDLE_H / 2, y));

// ============================================================ ECHO (simon class)

export const ECHO_PADS = [
  { name: "green", freq: 329.63 },
  { name: "red", freq: 261.63 },
  { name: "amber", freq: 392.0 },
  { name: "blue", freq: 440.0 },
];

export function echoNext(sequence: number[], rng: Rng): number[] {
  return [...sequence, randInt(rng, 0, ECHO_PADS.length - 1)];
}

export function echoCheck(sequence: number[], presses: number[]): "wrong" | "round" | "continue" {
  for (let i = 0; i < presses.length; i++) {
    if (presses[i] !== sequence[i]) return "wrong";
  }
  return presses.length === sequence.length ? "round" : "continue";
}
