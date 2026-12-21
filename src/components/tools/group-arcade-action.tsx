"use client";

// The action room: Snake, Brick Breaker, Pixel Paddle, and Echo.
// The real-time games simulate in refs (60 fps without re-rendering),
// draw to canvas, and mirror only HUD state into React. All physics
// live in src/lib/arcade/action.ts and step on fixed timesteps.

import { useEffect, useRef, useState } from "react";
import { GameShell, useArcade } from "@/components/arcade/GameShell";
import { mulberry32, type Rng } from "@/lib/arcade/rng";
import { renderWav } from "@/lib/arcade/sound";
import { sfx } from "@/lib/arcade/sound";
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
  BRICK_FIELD,
  ECHO_PADS,
  PONG_FIELD,
  PONG_WIN,
  SNAKE_COLS,
  type BrickState,
  type PongState,
  type SnakeState,
} from "@/lib/arcade/action";

const freshRng = (): Rng => mulberry32((Date.now() % 2147483646) + 1);
const primaryBtn =
  "min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-display text-base font-bold text-zinc-950 transition hover:bg-amber-300";

// ================================================================ SNAKE

function SnakeGame() {
  const { finish, paused } = useArcade();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SnakeState | null>(null);
  const rngRef = useRef<Rng>(freshRng());
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const bankedRef = useRef(false);
  const [hud, setHud] = useState<{ score: number; alive: boolean; started: boolean }>({ score: 0, alive: true, started: false });

  const draw = () => {
    const canvas = canvasRef.current;
    const s = stateRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cell = canvas.width / SNAKE_COLS;
    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    for (let i = 1; i < SNAKE_COLS; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(canvas.width, i * cell);
      ctx.stroke();
    }
    if (!s) return;
    // Food
    const fx = s.food % SNAKE_COLS;
    const fy = Math.floor(s.food / SNAKE_COLS);
    ctx.fillStyle = "#f87171";
    ctx.beginPath();
    ctx.arc(fx * cell + cell / 2, fy * cell + cell / 2, cell * 0.36, 0, Math.PI * 2);
    ctx.fill();
    // Snake
    s.snake.forEach((at, i) => {
      const x = at % SNAKE_COLS;
      const y = Math.floor(at / SNAKE_COLS);
      ctx.fillStyle = i === 0 ? "#a3e635" : "#65a30d";
      const pad = i === 0 ? 1 : 2;
      ctx.fillRect(x * cell + pad, y * cell + pad, cell - pad * 2, cell - pad * 2);
    });
  };

  useEffect(() => {
    draw();
    const t = setInterval(() => {
      const s = stateRef.current;
      if (!s || !s.alive || pausedRef.current) return;
      const speed = Math.max(80, 140 - s.score * 3);
      void speed;
      const next = stepSnake(s, rngRef.current);
      stateRef.current = next;
      if (next.score !== s.score) sfx("pop");
      setHud({ score: next.score, alive: next.alive, started: true });
      draw();
      if (!next.alive && !bankedRef.current) {
        bankedRef.current = true;
        finish({ score: next.score * 10 + next.snake.length, won: next.score >= 10 });
      }
    }, 125);
    return () => clearInterval(t);
  }, [finish]);

  const start = () => {
    rngRef.current = freshRng();
    stateRef.current = newSnake(rngRef.current);
    bankedRef.current = false;
    setHud({ score: 0, alive: true, started: true });
    draw();
    sfx("deal");
  };

  const turn = (dir: number) => {
    const s = stateRef.current;
    if (s && s.alive) stateRef.current = turnSnake(s, dir);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, number> = {
        ArrowUp: -SNAKE_COLS,
        ArrowDown: SNAKE_COLS,
        ArrowLeft: -1,
        ArrowRight: 1,
        w: -SNAKE_COLS,
        s: SNAKE_COLS,
        a: -1,
        d: 1,
      };
      const dir = map[e.key];
      if (dir !== undefined && stateRef.current) {
        e.preventDefault();
        turn(dir);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const touchRef = useRef<{ x: number; y: number } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Apples <strong className="text-white">{hud.score}</strong></span>
        <span>Score if it ends now <strong className="text-amber-300">{hud.score * 10}</strong></span>
        <span className="flex-1" />
        {!hud.started && (
          <button type="button" className={primaryBtn} onClick={start}>
            Start slithering
          </button>
        )}
        {hud.started && !hud.alive && (
          <span className="font-semibold text-zinc-100">Crashed — banked above. Restart for another run.</span>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={400}
        height={400}
        aria-label="Snake field. Use arrow keys, WASD, the pad, or swipe to steer."
        className="mx-auto block w-full max-w-[440px] touch-none rounded-xl ring-1 ring-zinc-800"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const st = touchRef.current;
          touchRef.current = null;
          if (!st) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - st.x;
          const dy = t.clientY - st.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
          turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : dy > 0 ? SNAKE_COLS : -SNAKE_COLS);
        }}
      />
      <div className="mx-auto grid w-fit grid-cols-3 gap-1.5" aria-label="Steering pad">
        <span />
        <button type="button" aria-label="Turn up" onClick={() => turn(-SNAKE_COLS)} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">↑</button>
        <span />
        <button type="button" aria-label="Turn left" onClick={() => turn(-1)} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">←</button>
        <button type="button" aria-label="Turn down" onClick={() => turn(SNAKE_COLS)} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">↓</button>
        <button type="button" aria-label="Turn right" onClick={() => turn(1)} className="min-h-11 min-w-11 rounded-lg border border-zinc-600 text-lg text-zinc-100 hover:border-zinc-400">→</button>
      </div>
      <p className="text-base text-zinc-400">
        Ten apples counts as a win. The snake speeds up as it eats — plan your turns early.
      </p>
    </div>
  );
}

export function Snake() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="snake" gameName="Snake" onRestart={() => setRound((r) => r + 1)}>
      <SnakeGame key={round} />
    </GameShell>
  );
}

// ================================================================ BRICK BREAKER

const BRICK_COLORS = ["#f87171", "#fb923c", "#facc15", "#4ade80", "#38bdf8"];

function BrickBreakerGame() {
  const { finish, paused } = useArcade();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<BrickState>(newBricks());
  const paddleTargetRef = useRef(BRICK_FIELD.w / 2);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const bankedRef = useRef(false);
  const [hud, setHud] = useState({ score: 0, lives: 3, bricks: 50, phase: "ready" as BrickState["phase"] });

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtMs = Math.min(100, now - last);
      last = now;
      if (!pausedRef.current) {
        acc += dtMs / 1000;
        const step = 1 / 120;
        let s = stateRef.current;
        while (acc >= step) {
          s = stepBricks(s, step, paddleTargetRef.current);
          acc -= step;
        }
        stateRef.current = s;
        const bricksLeft = s.bricks.filter(Boolean).length;
        if (s.phase !== hud.phase || s.score !== hud.score || s.lives !== hud.lives || bricksLeft !== hud.bricks) {
          setHud({ score: s.score, lives: s.lives, bricks: bricksLeft, phase: s.phase });
        }
        if ((s.phase === "over" || s.phase === "cleared") && !bankedRef.current) {
          bankedRef.current = true;
          finish({ score: s.score, won: s.phase === "cleared" || s.score >= 300 });
        }
      }
      // Draw
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const s = stateRef.current;
        ctx.fillStyle = "#09090b";
        ctx.fillRect(0, 0, BRICK_FIELD.w, BRICK_FIELD.h);
        const bw = BRICK_FIELD.w / 10;
        s.bricks.forEach((alive, i) => {
          if (!alive) return;
          const r = Math.floor(i / 10);
          const c = i % 10;
          ctx.fillStyle = BRICK_COLORS[r % BRICK_COLORS.length];
          ctx.fillRect(c * bw + 2, 48 + r * 21 + 2, bw - 4, 17);
        });
        ctx.fillStyle = "#e4e4e7";
        ctx.fillRect(s.paddleX - 38, BRICK_FIELD.h - 18, 76, 10);
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, 6, 0, Math.PI * 2);
        ctx.fill();
        if (s.phase === "ready") {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.font = "bold 16px system-ui";
          ctx.textAlign = "center";
          ctx.fillText("Click or tap to launch", BRICK_FIELD.w / 2, BRICK_FIELD.h - 48);
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [finish, hud.phase, hud.score, hud.lives, hud.bricks]);

  const setPaddleFromClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    paddleTargetRef.current = ((clientX - rect.left) / rect.width) * BRICK_FIELD.w;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Score <strong className="text-white">{hud.score}</strong></span>
        <span>Lives <strong className="text-white">{"●".repeat(Math.max(0, hud.lives)) || "—"}</strong></span>
        <span>Bricks left <strong className="text-white">{hud.bricks}</strong></span>
        {hud.phase === "over" && <span className="font-semibold text-zinc-100">Out of lives — banked above.</span>}
        {hud.phase === "cleared" && <span className="font-semibold text-emerald-300">Wall cleared — banked above.</span>}
      </div>
      <canvas
        ref={canvasRef}
        width={BRICK_FIELD.w}
        height={BRICK_FIELD.h}
        aria-label="Brick breaker field. Move with the mouse, touch, or arrow keys; click to launch the ball."
        className="mx-auto block w-full max-w-[560px] touch-none rounded-xl ring-1 ring-zinc-800"
        onPointerMove={(e) => setPaddleFromClientX(e.clientX)}
        onPointerDown={(e) => {
          setPaddleFromClientX(e.clientX);
          if (stateRef.current.phase === "ready") {
            stateRef.current = launchBricks(stateRef.current);
            sfx("deal");
          }
        }}
      />
      <p className="text-base text-zinc-400">
        The paddle&apos;s edge steers the ball wide; the middle sends it straight back. Clear the
        wall or reach 300 points for the win.
      </p>
    </div>
  );
}

export function BrickBreaker() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="brick-breaker" gameName="Brick Breaker" onRestart={() => setRound((r) => r + 1)}>
      <BrickBreakerGame key={round} />
    </GameShell>
  );
}

// ================================================================ PIXEL PADDLE

function PixelPaddleGame() {
  const { finish, paused } = useArcade();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<PongState>(newPong(1));
  const targetRef = useRef(PONG_FIELD.h / 2);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const bankedRef = useRef(false);
  const [hud, setHud] = useState({ player: 0, ai: 0, winner: 0 as 0 | 1 | 2, phase: "ready" as PongState["phase"] });

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtMs = Math.min(100, now - last);
      last = now;
      if (!pausedRef.current) {
        acc += dtMs / 1000;
        const step = 1 / 120;
        let s = stateRef.current;
        while (acc >= step) {
          s = stepPong(s, step, targetRef.current);
          acc -= step;
        }
        stateRef.current = s;
        if (s.playerScore !== hud.player || s.aiScore !== hud.ai || s.phase !== hud.phase || s.winner !== hud.winner) {
          setHud({ player: s.playerScore, ai: s.aiScore, winner: s.winner, phase: s.phase });
          if (s.phase === "ready") sfx("pop");
        }
        if (s.phase === "over" && !bankedRef.current) {
          bankedRef.current = true;
          finish({ score: s.playerScore * 100 + (s.winner === 1 ? 250 : 0), won: s.winner === 1 });
        }
      }
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        const s = stateRef.current;
        ctx.fillStyle = "#09090b";
        ctx.fillRect(0, 0, PONG_FIELD.w, PONG_FIELD.h);
        ctx.strokeStyle = "rgba(255,255,255,0.25)";
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(PONG_FIELD.w / 2, 0);
        ctx.lineTo(PONG_FIELD.w / 2, PONG_FIELD.h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#e4e4e7";
        ctx.fillRect(8, s.playerY - 34, 10, 68);
        ctx.fillStyle = "#f87171";
        ctx.fillRect(PONG_FIELD.w - 18, s.aiY - 34, 10, 68);
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "bold 28px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(String(s.playerScore), PONG_FIELD.w / 2 - 40, 40);
        ctx.fillText(String(s.aiScore), PONG_FIELD.w / 2 + 40, 40);
        if (s.phase === "ready") {
          ctx.font = "bold 15px system-ui";
          ctx.fillText("Click or tap to serve", PONG_FIELD.w / 2, PONG_FIELD.h - 24);
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [finish, hud.player, hud.ai, hud.phase, hud.winner]);

  const setTargetFromClientY = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    targetRef.current = ((clientY - rect.top) / rect.height) * PONG_FIELD.h;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>You <strong className="text-white">{hud.player}</strong></span>
        <span>House <strong className="text-white">{hud.ai}</strong></span>
        <span>First to {PONG_WIN}</span>
        {hud.phase === "over" && (
          <span className="font-semibold text-zinc-100">
            {hud.winner === 1 ? "Match to you — banked above." : "Match to the house — banked above."}
          </span>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={PONG_FIELD.w}
        height={PONG_FIELD.h}
        aria-label="Pixel paddle field. Your paddle follows your mouse or finger; click to serve."
        className="mx-auto block w-full max-w-[560px] touch-none rounded-xl ring-1 ring-zinc-800"
        onPointerMove={(e) => setTargetFromClientY(e.clientY)}
        onPointerDown={(e) => {
          setTargetFromClientY(e.clientY);
          const s = stateRef.current;
          if (s.phase === "ready") {
            stateRef.current = { ...s, phase: "playing" };
            sfx("deal");
          }
        }}
      />
      <p className="text-base text-zinc-400">
        Your paddle is the white one on the left. The house paddle is quick but not perfect — aim
        for the far corners.
      </p>
    </div>
  );
}

export function PixelPaddle() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="pixel-paddle" gameName="Pixel Paddle" onRestart={() => setRound((r) => r + 1)}>
      <PixelPaddleGame key={round} />
    </GameShell>
  );
}

// ================================================================ ECHO

const ECHO_STYLES = [
  { name: "Green", idle: "bg-emerald-700", lit: "bg-emerald-300 shadow-[0_0_28px_rgba(110,231,183,0.8)]" },
  { name: "Red", idle: "bg-red-700", lit: "bg-red-300 shadow-[0_0_28px_rgba(252,165,165,0.8)]" },
  { name: "Amber", idle: "bg-amber-600", lit: "bg-amber-200 shadow-[0_0_28px_rgba(253,230,138,0.8)]" },
  { name: "Blue", idle: "bg-sky-700", lit: "bg-sky-300 shadow-[0_0_28px_rgba(125,211,252,0.8)]" },
];

function EchoGame() {
  const { finish, paused } = useArcade();
  const [sequence, setSequence] = useState<number[] | null>(null);
  const [presses, setPresses] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "showing" | "input" | "over">("idle");
  const [note, setNote] = useState("");
  const rngRef = useRef<Rng>(freshRng());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bankedRef = useRef(false);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const tone = (pad: number) => {
    try {
      const wav = renderWav([{ freq: ECHO_PADS[pad].freq, at: 0, dur: 0.32 }]);
      const blob = new Blob([wav as BlobPart], { type: "audio/wav" });
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.src = URL.createObjectURL(blob);
      void audioRef.current.play().catch(() => {});
    } catch {
      // Sound is a garnish.
    }
  };

  const flash = (pad: number, ms = 380) =>
    new Promise<void>((resolve) => {
      setLit(pad);
      tone(pad);
      setTimeout(() => {
        setLit(null);
        setTimeout(resolve, 130);
      }, ms);
    });

  const showSequence = async (seq: number[]) => {
    setPhase("showing");
    setPresses([]);
    setNote("Watch…");
    await new Promise((r) => setTimeout(r, 550));
    for (const pad of seq) {
      if (pausedRef.current) await new Promise((r) => setTimeout(r, 400));
      await flash(pad, Math.max(240, 420 - seq.length * 8));
    }
    setPhase("input");
    setNote("Your turn — repeat it back.");
  };

  const start = () => {
    rngRef.current = freshRng();
    bankedRef.current = false;
    const seq = echoNext([], rngRef.current);
    setSequence(seq);
    void showSequence(seq);
    sfx("deal");
  };

  const press = (pad: number) => {
    if (phase !== "input" || !sequence) return;
    void flash(pad, 260);
    const next = [...presses, pad];
    setPresses(next);
    const verdict = echoCheck(sequence, next);
    if (verdict === "wrong") {
      setPhase("over");
      const rounds = sequence.length - 1;
      setNote(`Wrong pad — the run ends at round ${rounds}.`);
      if (!bankedRef.current) {
        bankedRef.current = true;
        finish({ score: rounds * 50 + next.length * 5, won: rounds >= 8 });
      }
    } else if (verdict === "round") {
      const grown = echoNext(sequence, rngRef.current);
      setSequence(grown);
      setNote(`Round ${sequence.length} cleared. One more joins the pattern…`);
      void showSequence(grown);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-zinc-300">
        <span>Round <strong className="text-white">{sequence ? sequence.length : 0}</strong></span>
        <span>Reach round 8 to win</span>
        <span className="flex-1" />
        {phase === "idle" && (
          <button type="button" className={primaryBtn} onClick={start}>
            Start listening
          </button>
        )}
      </div>
      <p role="status" className="text-base text-zinc-300">
        {phase === "idle"
          ? "Echo plays a growing pattern of lights and tones. Repeat it exactly, one pad longer every round."
          : note}
      </p>
      <div className="mx-auto grid w-full max-w-[360px] grid-cols-2 gap-3">
        {ECHO_STYLES.map((style, pad) => (
          <button
            key={style.name}
            type="button"
            aria-label={`${style.name} pad`}
            disabled={phase !== "input"}
            onClick={() => press(pad)}
            className={`aspect-square rounded-3xl transition-all duration-150 ${lit === pad ? style.lit : style.idle} disabled:cursor-default`}
          />
        ))}
      </div>
      {phase === "over" && <p className="text-base font-semibold text-zinc-100">Banked above — Restart deals a fresh pattern.</p>}
    </div>
  );
}

export function Echo() {
  const [round, setRound] = useState(0);
  return (
    <GameShell slug="echo" gameName="Echo" onRestart={() => setRound((r) => r + 1)}>
      <EchoGame key={round} />
    </GameShell>
  );
}
