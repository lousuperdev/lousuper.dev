"use client";

// DEAD TOOLS MUSEUM (TIME CAPSULE) — five playable exhibits.
//
// Original code recreating generic, unprotectable mechanics and vibes
// only: a snake game, a desktop companion, a 1999 homepage parody, the
// flower-faced chat client of 1996, and a living fake IRC channel.
// No original assets, artwork, sounds, branding, or copied text from any
// dead product — everything is drawn with CSS/canvas/SVG shapes, the one
// sound is synthesized fresh in code, and all copy is fresh (the
// placards live in src/lib/museum.ts).

import { useCallback, useEffect, useRef, useState } from "react";
import { ActionButton, StatGrid, inputClass, textareaClass } from "@/components/ui";
import {
  ICQ_CONTACTS,
  ICQ_PARTNER_NICK,
  ICQ_STATUS_LABELS,
  ICQ_YOU_UIN,
  INITIAL_PET_STATE,
  IRC_CHANNEL,
  MUSEUM_EXHIBITS,
  SNAKE_COLS,
  SNAKE_ROWS,
  counterSeed,
  icqPartnerRespond,
  icqUserSend,
  initialIcqState,
  initialIrcState,
  initialSnakeState,
  ircAmbientStep,
  ircColorSegments,
  ircLagLabel,
  ircNickColor,
  ircUserSay,
  petMoodLabel,
  petReact,
  petTick,
  sanitizeGuestbookEntry,
  snakeTickMs,
  stepSnake,
  uhOhWavBytes,
  type GuestbookEntry,
  type IcqState,
  type IcqStatus,
  type IrcState,
  type MuseumExhibit,
  type PetState,
  type SnakeDirection,
  type SnakeState,
} from "@/lib/museum";

const HIGH_KEY = "lousuper:museum:snake-high";
const COUNTER_KEY = "lousuper:museum:counter";
const GUESTBOOK_KEY = "lousuper:museum:guestbook";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — the exhibit still works for this visit */
  }
}

function Placard({ exhibit }: { exhibit: MuseumExhibit }) {
  return (
    <div className="rounded-lg border border-amber-200/30 bg-amber-100/5 px-4 py-3">
      <p className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200/80">
        Museum placard · {exhibit.era}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-zinc-300">{exhibit.placard}</p>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">{exhibit.epitaph}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exhibit A — The Endless Snake
// ---------------------------------------------------------------------------

const CELL = 18;

function SnakeExhibit() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SnakeState>(initialSnakeState());
  const dirRef = useRef<SnakeDirection>("right");
  const queuedRef = useRef<SnakeDirection>("right");
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [length, setLength] = useState(3);
  const [alive, setAlive] = useState(true);
  const [high, setHigh] = useState(() => {
    if (typeof window === "undefined") return 0;
    return Number(readStorage(HIGH_KEY) ?? 0) || 0;
  });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const s = stateRef.current;
    // LCD-green field, in tribute to a thousand tiny screens.
    ctx.fillStyle = "#9cae6c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#2e3d1e";
    ctx.fillRect(s.food.x * CELL + 3, s.food.y * CELL + 3, CELL - 6, CELL - 6);
    s.snake.forEach((p, i) => {
      ctx.fillStyle = i === 0 ? "#1d2a10" : "#3c5225";
      ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2);
    });
    if (!s.alive) {
      ctx.fillStyle = "rgba(20,28,10,0.55)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#e6efc8";
      ctx.font = "bold 22px monospace";
      ctx.textAlign = "center";
      ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2);
    }
  }, []);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      dirRef.current = queuedRef.current;
      const next = stepSnake(stateRef.current, dirRef.current);
      stateRef.current = next;
      setScore(next.score);
      setLength(next.snake.length);
      setAlive(next.alive);
      if (!next.alive) {
        setRunning(false);
        setHigh((prev) => {
          const best = Math.max(prev, next.score);
          writeStorage(HIGH_KEY, String(best));
          return best;
        });
      }
      draw();
    }, snakeTickMs(stateRef.current.score));
    return () => clearInterval(id);
  }, [running, score, draw]);

  const restart = useCallback(() => {
    stateRef.current = initialSnakeState();
    dirRef.current = "right";
    queuedRef.current = "right";
    setScore(0);
    setLength(3);
    setAlive(true);
    setRunning(true);
    draw();
  }, [draw]);

  const steer = useCallback((dir: SnakeDirection) => {
    queuedRef.current = dir;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, SnakeDirection> = {
        ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
        w: "up", s: "down", a: "left", d: "right",
        W: "up", S: "down", A: "left", D: "right",
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        steer(dir);
        setRunning((r) => r || true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steer]);

  const exhibit = MUSEUM_EXHIBITS[0];
  return (
    <div className="space-y-4">
      <Placard exhibit={exhibit} />
      <div className="flex flex-col items-center gap-4">
        <div className="rounded-2xl border-4 border-zinc-600 bg-zinc-800 p-3 shadow-[inset_0_0_0_2px_rgba(0,0,0,0.5)]">
          <canvas
            ref={canvasRef}
            width={SNAKE_COLS * CELL}
            height={SNAKE_ROWS * CELL}
            className="block rounded"
            aria-label="Snake game board"
          />
          <p className="mt-2 text-center font-mono text-[11px] uppercase tracking-widest text-zinc-400">
            The Endless Snake — a tribute to every phone-keypad snake that ever lived
          </p>
        </div>
        <StatGrid
          stats={[
            { label: "Score", value: String(score) },
            { label: "High score", value: String(high) },
            { label: "Length", value: String(length) },
            { label: "Status", value: alive ? (running ? "Slithering" : "Ready") : "Game over" },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton primary onClick={restart}>
            {alive ? "Start / restart" : "Play again"}
          </ActionButton>
          <ActionButton onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Resume"}</ActionButton>
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:hidden" aria-label="On-screen controls">
          <span />
          <ActionButton onClick={() => steer("up")}>Up</ActionButton>
          <span />
          <ActionButton onClick={() => steer("left")}>Left</ActionButton>
          <ActionButton onClick={() => steer("down")}>Down</ActionButton>
          <ActionButton onClick={() => steer("right")}>Right</ActionButton>
        </div>
        <p className="text-sm text-zinc-500">Arrow keys or WASD on a keyboard; buttons on touch screens. Eat, grow, do not bite yourself.</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exhibit B — The Desktop Companion (an original blob cat)
// ---------------------------------------------------------------------------

function BlobCat({ reaction, sleeping }: { reaction: PetState["reaction"]; sleeping: boolean }) {
  return (
    <svg viewBox="0 0 120 100" className={`h-24 w-28 ${reaction === "hop" ? "museum-hop" : ""}`} role="img" aria-label="A round little blob cat, drawn for this museum">
      {/* tail */}
      <path d="M96 78 q22 -4 16 -22" fill="none" stroke="#b18cff" strokeWidth="8" strokeLinecap="round" />
      {/* body */}
      <ellipse cx="58" cy="66" rx="38" ry="28" fill="#b18cff" />
      {/* ears */}
      <path d="M30 44 l4 -16 l14 10 z" fill="#b18cff" />
      <path d="M86 44 l-4 -16 l-14 10 z" fill="#b18cff" />
      <path d="M33 40 l3 -8 l8 6 z" fill="#ffd7ec" />
      <path d="M83 40 l-3 -8 l-8 6 z" fill="#ffd7ec" />
      {/* face */}
      {sleeping ? (
        <>
          <path d="M42 62 q6 4 12 0" stroke="#2b2154" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M64 62 q6 4 12 0" stroke="#2b2154" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="48" cy="62" r="4" fill="#2b2154" />
          <circle cx="70" cy="62" r="4" fill="#2b2154" />
        </>
      )}
      <path d="M56 70 q3 3 6 0" stroke="#2b2154" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* blush */}
      <ellipse cx="36" cy="70" rx="6" ry="3.5" fill="#ff9ecb" opacity="0.8" />
      <ellipse cx="82" cy="70" rx="6" ry="3.5" fill="#ff9ecb" opacity="0.8" />
      {/* belly spot */}
      <ellipse cx="58" cy="80" rx="14" ry="9" fill="#d9c6ff" />
    </svg>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between font-display text-[11px] uppercase tracking-widest text-zinc-400">
        <span>{label}</span>
        <span>{Math.round(value)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-pane3">
        <div className="h-full rounded-full bg-fuchsia-400 transition-all duration-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function PetExhibit() {
  const [pet, setPet] = useState<PetState>(INITIAL_PET_STATE);
  const [pos, setPos] = useState(18); // % across its little desktop
  const exhibit = MUSEUM_EXHIBITS[1];

  useEffect(() => {
    const id = setInterval(() => {
      setPet((p) => petTick(p));
      setPos((x) => {
        const next = x + (Math.random() * 14 - 7);
        return Math.max(2, Math.min(78, next));
      });
    }, 2600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (pet.reaction === "idle") return;
    const id = setTimeout(() => setPet((p) => ({ ...p, reaction: "idle" })), 1600);
    return () => clearTimeout(id);
  }, [pet.reaction]);

  const sleeping = pet.reaction === "sleep";
  return (
    <div className="space-y-4">
      <Placard exhibit={exhibit} />
      <style>{`@keyframes museum-hop { 0% { transform: translateY(0); } 40% { transform: translateY(-14px); } 100% { transform: translateY(0); } } .museum-hop { animation: museum-hop 0.45s ease; } @keyframes museum-float { 0% { transform: translateY(0); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(-34px); opacity: 0; } } .museum-heart { animation: museum-float 1.4s ease-out forwards; }`}</style>
      <div className="overflow-hidden rounded-lg border border-line shadow-xl">
        {/* window chrome */}
        <div className="flex items-center gap-2 bg-pane3 px-3 py-2">
          <span className="h-3 w-3 rounded-full bg-red-400/80" />
          <span className="h-3 w-3 rounded-full bg-amber-300/80" />
          <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          <span className="ml-2 font-mono text-xs text-zinc-300">companion.exe — definitely not adware</span>
        </div>
        {/* its little desktop */}
        <div className="relative h-52 bg-gradient-to-b from-teal-700/60 via-teal-800/50 to-teal-950/70">
          <div className="absolute left-3 top-3 space-y-3 text-center font-mono text-[10px] text-teal-100/80">
            <div><div className="mx-auto mb-1 h-8 w-8 rounded bg-sky-300/70" />My Documents</div>
            <div><div className="mx-auto mb-1 h-8 w-8 rounded bg-zinc-300/70" />Recycle Bin</div>
          </div>
          <button
            type="button"
            onClick={() => setPet((p) => petReact(p, "poke"))}
            className="absolute bottom-6 transition-all duration-[2400ms] ease-in-out"
            style={{ left: `${pos}%` }}
            aria-label="Poke the desktop companion"
          >
            <span className="relative block">
              <BlobCat reaction={pet.reaction} sleeping={sleeping} />
              {pet.reaction === "hearts" && (
                <span aria-hidden className="museum-heart absolute -top-2 right-0 block h-4 w-4 rotate-45 bg-pink-400" style={{ borderRadius: "2px" }} />
              )}
              {sleeping && <span aria-hidden className="absolute -top-3 right-0 font-mono text-sm text-sky-200">z z z</span>}
            </span>
          </button>
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-pane2/90 px-3 py-1.5 font-mono text-[11px] text-zinc-300">
            <span className="rounded bg-emerald-500/80 px-2 py-0.5 font-bold text-white">Start</span>
            <span className="rounded bg-pane3 px-2 py-0.5">companion.exe</span>
            <span className="ml-auto">{petMoodLabel(pet.mood)}</span>
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Meter label="Mood" value={pet.mood} />
        <Meter label="Fed" value={pet.fed} />
        <Meter label="Played" value={pet.played} />
        <Meter label="Rested" value={pet.rested} />
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionButton onClick={() => setPet((p) => petReact(p, "feed"))}>Feed</ActionButton>
        <ActionButton onClick={() => setPet((p) => petReact(p, "play"))}>Play</ActionButton>
        <ActionButton onClick={() => setPet((p) => petReact(p, "sleep"))}>Sleep</ActionButton>
        <span className="self-center text-sm text-zinc-500">Click the cat to poke it. It wanders its desktop on its own, as is tradition.</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exhibit C — The 1999 Homepage Shrine (a parody exhibit)
// ---------------------------------------------------------------------------

function HomepageExhibit() {
  const exhibit = MUSEUM_EXHIBITS[2];
  const [count, setCount] = useState(() => {
    if (typeof window === "undefined") return 0;
    const stored = Number(readStorage(COUNTER_KEY) ?? NaN);
    const next = Number.isFinite(stored) && stored > 0 ? stored + 1 : counterSeed("lousuper-museum") + 1;
    writeStorage(COUNTER_KEY, String(next));
    return next;
  });
  const [entries, setEntries] = useState<GuestbookEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const parsed: unknown = JSON.parse(readStorage(GUESTBOOK_KEY) ?? "[]");
      return Array.isArray(parsed) ? (parsed as GuestbookEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const sign = () => {
    const entry = sanitizeGuestbookEntry(name, message);
    if (!entry) return;
    const next = [entry, ...entries].slice(0, 30);
    setEntries(next);
    writeStorage(GUESTBOOK_KEY, JSON.stringify(next));
    setName("");
    setMessage("");
  };

  const rainbow = "linear-gradient(90deg,#ff004c,#ff8a00,#ffee00,#39ff6a,#00cfff,#b26bff,#ff004c)";
  return (
    <div className="space-y-4">
      <Placard exhibit={exhibit} />
      <p className="font-display text-xs uppercase tracking-widest text-zinc-500">
        Exhibit note: the shrine below is a parody, built with modern code wearing period costume. No actual 1999 websites were harmed.
      </p>
      <style>{`@keyframes museum-marquee { from { transform: translateX(100%);} to { transform: translateX(-100%);} } .museum-marquee { animation: museum-marquee 14s linear infinite; } @keyframes museum-blink { 0%,60% {opacity:1;} 61%,100% {opacity:0.15;} } .museum-blink { animation: museum-blink 1s steps(1) infinite; } @keyframes museum-swing { 0%,100% { transform: rotate(-3deg);} 50% { transform: rotate(3deg);} } .museum-sign { animation: museum-swing 1.6s ease-in-out infinite; transform-origin: top center; }`}</style>
      <div className="overflow-hidden rounded border-4 border-double border-fuchsia-400/60 bg-[#000040] p-4 font-serif text-[#ffff66]">
        <div className="overflow-hidden whitespace-nowrap border-y border-[#ffff66]/50 py-1" aria-hidden>
          <p className="museum-marquee inline-block font-bold">*** WELCOME TO MY HOMEPAGE *** BEST VIEWED WITH A MONITOR *** SIGN THE GUESTBOOK *** YOU ARE VISITOR NUMBER {count} ***</p>
        </div>
        <h3 className="mt-4 text-center font-serif text-3xl font-bold text-[#00ffff]">~*~ Welcome to My Corner of the Web ~*~</h3>
        <div className="my-3 h-2 rounded" style={{ background: rainbow }} />
        <p className="text-center text-[#ffffff]">
          Hi!! This is my homepage. It is about my hobbies, my cat, and my opinions about things.
          It will never be finished. Thank you for visiting my homepage.
        </p>
        <div className="my-4 flex flex-col items-center gap-2">
          <div className="museum-sign inline-block rounded border-2 border-dashed border-amber-300 bg-amber-400 px-4 py-2 text-center font-sans font-bold text-black">
            UNDER CONSTRUCTION
            <span className="block text-xs font-normal">pardon our dust — since 1999</span>
          </div>
          <p className="rounded bg-black px-3 py-1 font-mono text-lg tracking-[0.3em] text-[#39ff6a]">
            {String(count).padStart(6, "0")}
          </p>
          <p className="font-sans text-xs text-[#cccccc]">proud visitors served (approximately) (okay, it is stored in your browser)</p>
          <button type="button" onClick={() => { const n = count + 1; setCount(n); writeStorage(COUNTER_KEY, String(n)); }} className="museum-blink font-sans text-xs text-[#00ffff] underline">
            [ click here to feel counted ]
          </button>
        </div>
        <div className="my-3 h-2 rounded" style={{ background: rainbow }} />
        <h4 className="text-center font-serif text-xl font-bold text-[#ff9ecb]">.: Sign My Guestbook :.</h4>
        <div className="mx-auto mt-3 grid max-w-md gap-2">
          <input className={inputClass + " font-sans"} placeholder="Your name / cool handle" value={name} onChange={(e) => setName(e.target.value)} aria-label="Guestbook name" />
          <textarea className={textareaClass + " font-sans"} rows={2} placeholder="Say something nice for the next 25 years of visitors" value={message} onChange={(e) => setMessage(e.target.value)} aria-label="Guestbook message" />
          <button type="button" onClick={sign} className="rounded border-2 border-[#ffff66] bg-[#333399] px-4 py-2 font-sans font-bold text-white hover:bg-[#4444bb]">
            SIGN THE GUESTBOOK
          </button>
        </div>
        {entries.length > 0 && (
          <table className="mx-auto mt-4 w-full max-w-lg border-collapse font-sans text-sm text-white" border={1} cellPadding={6}>
            <thead>
              <tr className="bg-[#333399]"><th className="text-left">Name</th><th className="text-left">Message</th><th className="text-left">Date</th></tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={i} className="border-t border-[#ffff66]/40">
                  <td>{e.name}</td><td>{e.message}</td><td>{e.when.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 font-sans text-xs">
          <span className="rounded border border-[#00ffff] px-2 py-1 text-[#00ffff]">BEST VIEWED AT 800 × 600</span>
          <span className="rounded border border-[#ff9ecb] px-2 py-1 text-[#ff9ecb]">MADE WITH A TEXT EDITOR AND HOPE</span>
          <span className="rounded border border-[#39ff6a] px-2 py-1 text-[#39ff6a]">100% TABLE LAYOUT</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exhibit D — The Little Flower (the 1996 chat client, recreated)
// ---------------------------------------------------------------------------

/** An original little flower, drawn fresh: eight petals that take the
    color of a contact's status, the way the original bloomed green or red. */
function Flower({ status, size = 16 }: { status: IcqStatus; size?: number }) {
  const petal: Record<IcqStatus, string> = {
    online: "#3ddc5a",
    ffc: "#22b8f0",
    away: "#ffc93d",
    occupied: "#ff8a3d",
    dnd: "#ff4d4d",
    offline: "#7d838d",
  };
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      {Array.from({ length: 8 }).map((_, i) => (
        <ellipse key={i} cx="20" cy="10.5" rx="5" ry="9.5" fill={petal[status]} transform={`rotate(${i * 45} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="5.5" fill="#f7d154" stroke="#b8931f" strokeWidth="1" />
    </svg>
  );
}

const ICQ_OWN_STATUSES: IcqStatus[] = ["online", "ffc", "away", "occupied", "dnd"];

function IcqExhibit() {
  const exhibit = MUSEUM_EXHIBITS[3];
  const [state, setState] = useState<IcqState>(initialIcqState);
  const [draft, setDraft] = useState("");
  const [ownStatus, setOwnStatus] = useState<IcqStatus>("online");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);

  // The uh-oh: synthesized WAV bytes through an <audio> element — the
  // media channel, which the iOS Silent switch does not mute (the same
  // pattern, and the same reason, as the speaker-test tones). It only
  // ever plays in response to your taps.
  const playUhOh = useCallback(() => {
    try {
      if (!urlRef.current) {
        urlRef.current = URL.createObjectURL(new Blob([uhOhWavBytes().buffer as ArrayBuffer], { type: "audio/wav" }));
      }
      const a = audioRef.current ?? new Audio();
      audioRef.current = a;
      a.src = urlRef.current;
      a.currentTime = 0;
      void a.play().catch(() => {
        /* interrupted — the next message retries */
      });
    } catch {
      /* no audio available — the flower still blooms */
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state.messages, typing]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  const send = () => {
    const next = icqUserSend(state, draft);
    if (next === state) return;
    setState(next);
    setDraft("");
    setTyping(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setState((s) => icqPartnerRespond(s));
      setTyping(false);
      playUhOh();
    }, 900);
  };

  return (
    <div className="space-y-4">
      <Placard exhibit={exhibit} />
      <p className="font-display text-xs uppercase tracking-widest text-zinc-500">
        Exhibit note: a recreation, drawn and written from scratch. The flower is an original drawing, the
        uh-oh is a new two-tone chime synthesized in code — not the original recording — and {ICQ_PARTNER_NICK}{" "}
        is a script. She answers entirely inside your browser.
      </p>
      <div className="overflow-hidden rounded-lg border border-line shadow-xl">
        {/* window chrome */}
        <div className="flex items-center gap-2 bg-pane3 px-3 py-2">
          <Flower status={ownStatus} size={18} />
          <span className="font-mono text-xs text-zinc-300">icq.exe — a loving recreation</span>
          <span className="ml-auto font-mono text-[11px] text-zinc-500">You · UIN {ICQ_YOU_UIN}</span>
        </div>
        <div className="flex flex-col sm:flex-row">
          {/* contact list */}
          <div className="border-b border-line bg-[#f4f1e6] sm:w-60 sm:shrink-0 sm:border-b-0 sm:border-r">
            <ul className="max-h-44 divide-y divide-zinc-900/5 overflow-y-auto sm:max-h-none">
              {ICQ_CONTACTS.map((c) => {
                const status = c.nick === ICQ_PARTNER_NICK ? state.partnerStatus : c.status;
                const isPartner = c.nick === ICQ_PARTNER_NICK;
                return (
                  <li key={c.uin} className={`flex items-start gap-2 px-3 py-2 ${isPartner ? "bg-amber-200/50" : ""}`}>
                    <span className="mt-0.5">
                      <Flower status={status} size={17} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-sm font-semibold text-zinc-800">
                        {c.nick}
                        <span className="ml-1.5 font-mono text-[10px] font-normal text-zinc-500">{c.uin}</span>
                      </span>
                      <span className="block text-[11px] leading-snug text-zinc-500">
                        {ICQ_STATUS_LABELS[status]} — {c.blurb}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-zinc-900/10 px-3 py-2">
              <p className="font-display text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Your status</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {ICQ_OWN_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOwnStatus(s)}
                    aria-pressed={ownStatus === s}
                    className={
                      ownStatus === s
                        ? "rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-white"
                        : "rounded-full border border-zinc-400/50 px-2 py-0.5 text-[11px] text-zinc-600 transition hover:bg-zinc-900/5"
                    }
                  >
                    {ICQ_STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-zinc-500">
                Only {ICQ_PARTNER_NICK} still answers. The rest are away in every sense.
              </p>
            </div>
          </div>
          {/* chat window */}
          <div className="flex min-w-0 flex-1 flex-col bg-[#fdfcf7]">
            <div className="flex items-center gap-2 border-b border-zinc-900/10 px-3 py-2">
              <Flower status={state.partnerStatus} size={18} />
              <span className="font-display text-sm font-semibold text-zinc-800">{ICQ_PARTNER_NICK}</span>
              <span className="font-mono text-[11px] text-zinc-500">{ICQ_STATUS_LABELS[state.partnerStatus]}</span>
              <button type="button" onClick={playUhOh} className="ml-auto font-mono text-[11px] text-sky-700 underline">
                [ hear the uh-oh ]
              </button>
            </div>
            <div ref={scrollRef} className="h-64 overflow-y-auto px-3 py-2 sm:h-72" aria-live="polite">
              {state.messages.map((m, i) =>
                m.from === "system" ? (
                  <p key={i} className="my-1.5 text-center font-mono text-[11px] italic text-zinc-400">
                    — {m.text} —
                  </p>
                ) : (
                  <p key={i} className="my-1 text-sm leading-relaxed [overflow-wrap:anywhere]">
                    <span className={`font-bold ${m.from === "you" ? "text-red-800" : "text-blue-800"}`}>
                      {m.from === "you" ? "You" : ICQ_PARTNER_NICK}:
                    </span>{" "}
                    <span className="text-zinc-800">{m.text}</span>
                  </p>
                )
              )}
              {typing && <p className="my-1 font-mono text-[11px] italic text-zinc-400">{ICQ_PARTNER_NICK} is typing…</p>}
            </div>
            <form
              className="flex gap-2 border-t border-zinc-900/10 p-2"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <input
                className={inputClass + " min-w-0 flex-1"}
                placeholder={`Message ${ICQ_PARTNER_NICK}…`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label={`Message ${ICQ_PARTNER_NICK}`}
              />
              <ActionButton primary onClick={send}>
                Send
              </ActionButton>
            </form>
          </div>
        </div>
      </div>
      <p className="text-sm text-zinc-500">
        Try the era&apos;s magic words — a/s/l, brb, downloads — and wait for the moment her mom needs the phone.
        Low UINs were there first; that was the whole hierarchy.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exhibit E — The Endless Channel (a living fake IRC channel)
// ---------------------------------------------------------------------------

function IrcSegments({ text }: { text: string }) {
  return (
    <>
      {ircColorSegments(text).map((s, i) => (
        <span
          key={i}
          style={{
            color: s.color,
            backgroundColor: s.bg,
            fontWeight: s.bold ? 700 : undefined,
            fontStyle: s.italic ? "italic" : undefined,
            textDecoration: s.underline ? "underline" : undefined,
          }}
        >
          {s.text}
        </span>
      ))}
    </>
  );
}

function IrcLineView({ line }: { line: IrcState["lines"][number] }) {
  if (line.kind === "chat") {
    return (
      <p className="leading-relaxed [overflow-wrap:anywhere]">
        <span style={{ color: ircNickColor(line.nick ?? "") }} className="font-bold">
          &lt;{line.nick}&gt;
        </span>{" "}
        <span className="text-zinc-200">
          <IrcSegments text={line.text} />
        </span>
      </p>
    );
  }
  if (line.kind === "action") {
    return (
      <p className="leading-relaxed text-violet-300 [overflow-wrap:anywhere]">
        * {line.nick} <IrcSegments text={line.text} />
      </p>
    );
  }
  if (line.kind === "notice") {
    return (
      <p className="leading-relaxed text-amber-300 [overflow-wrap:anywhere]">
        -{line.nick}- <IrcSegments text={line.text} />
      </p>
    );
  }
  if (line.kind === "join") return <p className="leading-relaxed text-emerald-400/90">{line.text}</p>;
  if (line.kind === "part" || line.kind === "quit") return <p className="leading-relaxed text-zinc-500">{line.text}</p>;
  return <p className="leading-relaxed italic text-zinc-400">{line.text}</p>;
}

function IrcExhibit() {
  const exhibit = MUSEUM_EXHIBITS[4];
  const [state, setState] = useState<IrcState>(initialIrcState);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // The channel lives on its own clock: joins, parts, bot offers, and the
  // occasional netsplit arrive whether or not you say anything.
  useEffect(() => {
    const id = setInterval(() => setState((s) => ircAmbientStep(s)), 3400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state.lines]);

  const say = () => {
    const next = ircUserSay(state, draft);
    if (next === state) return;
    setState(next);
    setDraft("");
  };

  return (
    <div className="space-y-4">
      <Placard exhibit={exhibit} />
      <p className="font-display text-xs uppercase tracking-widest text-zinc-500">
        Exhibit note: this channel connects to nothing. Every other person in it is a script running in your
        browser — no network, no strangers, perfectly safe to touch. Real IRC is still out there, being itself.
      </p>
      <div className="overflow-hidden rounded-lg border border-line bg-[#0d0d12] shadow-xl">
        {/* window chrome */}
        <div className="flex items-center gap-2 bg-pane3 px-3 py-2">
          <span className="h-3 w-3 rounded-full bg-red-400/80" />
          <span className="h-3 w-3 rounded-full bg-amber-300/80" />
          <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          <span className="ml-2 truncate font-mono text-xs text-zinc-300">mirc.exe — a loving recreation · not connected</span>
        </div>
        <div className="flex items-center gap-3 border-b border-line bg-pane2/60 px-3 py-1.5 font-mono text-[11px] text-zinc-400">
          <span className="font-bold text-zinc-200">{IRC_CHANNEL}</span>
          <span>{state.nicks.length} souls</span>
          <span className="ml-auto">
            Lag: <span className="text-amber-300">{ircLagLabel(state.tick)}</span>
          </span>
        </div>
        <div className="flex">
          {/* scrollback */}
          <div ref={scrollRef} className="h-72 min-w-0 flex-1 overflow-y-auto px-3 py-2 font-mono text-xs sm:text-[13px]" aria-live="polite">
            {state.lines.map((line, i) => (
              <IrcLineView key={i} line={line} />
            ))}
          </div>
          {/* nick list */}
          <div className="w-24 shrink-0 overflow-y-auto border-l border-line bg-pane2/40 px-2 py-2 font-mono text-[11px] sm:w-36 sm:text-xs" aria-label="Channel members">
            {state.nicks.map((nick) => (
              <p key={nick.name} className="truncate leading-relaxed" style={{ color: ircNickColor(nick.name) }}>
                {nick.mode}
                {nick.name}
                {nick.name === "Guest1999" ? " (you)" : ""}
              </p>
            ))}
          </div>
        </div>
        <form
          className="flex gap-2 border-t border-line p-2"
          onSubmit={(e) => {
            e.preventDefault();
            say();
          }}
        >
          <span className="hidden items-center font-mono text-xs text-zinc-500 sm:flex">Guest1999:</span>
          <input
            className={inputClass + " min-w-0 flex-1 font-mono"}
            placeholder="Say something to 1998…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Say something in the channel"
          />
          <ActionButton primary onClick={say}>
            Say
          </ActionButton>
        </form>
      </div>
      <p className="text-sm text-zinc-500">
        Try: <span className="font-mono text-zinc-300">hello</span>, <span className="font-mono text-zinc-300">!list</span>,{" "}
        <span className="font-mono text-zinc-300">a/s/l</span>, <span className="font-mono text-zinc-300">lag</span>,{" "}
        <span className="font-mono text-zinc-300">/me waves</span> — and whatever you do, don&apos;t say{" "}
        <span className="font-mono text-zinc-300">netsplit</span>. Wait around long enough and the network will
        tear in half on its own; it always does.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The museum itself
// ---------------------------------------------------------------------------

const TABS: { id: MuseumExhibit["id"]; label: string }[] = [
  { id: "snake", label: "Exhibit A · The Endless Snake" },
  { id: "pet", label: "Exhibit B · The Desktop Companion" },
  { id: "homepage", label: "Exhibit C · The 1999 Homepage" },
  { id: "icq", label: "Exhibit D · The Little Flower" },
  { id: "irc", label: "Exhibit E · The Endless Channel" },
];

export function DeadToolsMuseum() {
  const [tab, setTab] = useState<MuseumExhibit["id"]>("snake");
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-line bg-pane/60 p-4 text-center">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-amber-200">Time Capsule · Admission free · Please touch the exhibits</p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Five exhibits from the internet&apos;s loud, handmade years — four extinct, one cheerfully undead —
          rebuilt from memory, from scratch, with original code. Nothing here is an original asset; these are the
          mechanics and the feelings, which belong to everyone who was there.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Museum exhibits">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? "rounded-md bg-amber-300 px-4 py-2 font-display text-sm font-semibold text-zinc-900"
                : "rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "snake" && <SnakeExhibit />}
      {tab === "pet" && <PetExhibit />}
      {tab === "homepage" && <HomepageExhibit />}
      {tab === "icq" && <IcqExhibit />}
      {tab === "irc" && <IrcExhibit />}
    </div>
  );
}
