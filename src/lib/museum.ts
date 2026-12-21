// DEAD TOOLS MUSEUM (TIME CAPSULE) — pure logic + exhibit copy.
//
// A loving, original-code tribute to five species of software from the
// internet's loud, handmade years: the phone-keypad snake game, the
// desktop pet, the 1999 personal homepage, the flower-faced chat client
// of 1996, and the chat-protocol channel that never actually died.
// Everything here recreates generic, unprotectable mechanics and vibes
// only — no original assets, artwork, sounds, branding, or copied text
// from any dead product. All copy was written fresh, and the history on
// the placards is told in our own words.
//
// This module is pure (no I/O, no globals) so it is safe to import
// anywhere; the interactive exhibits live in group-museum.tsx.

export interface MuseumExhibit {
  id: "snake" | "pet" | "homepage" | "icq" | "irc";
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
  {
    id: "icq",
    title: "The Little Flower",
    era: "1996–2024 · the dial-up messenger years",
    placard:
      "In November 1996, four young programmers at an Israeli company called Mirabilis released a small program with a pun for a name — ICQ, \"I seek you\" — and the internet learned to knock. You were not a username; you were a number, a UIN, and a low one was a birthright: it meant you were there before everyone. A little flower in the corner of the screen bloomed green when a friend came online, statuses ran from Online to a theatrical Do Not Disturb, and the two-tone uh-oh that announced a message could be heard through apartment walls. It was the first place most people ever had a presence, an away message, and an audience of exactly the people they chose.",
    epitaph:
      "Why it died: AOL bought Mirabilis in 1998 for a fortune, and then the crowd drifted anyway — to AIM, to MSN, to text messages, to feeds. ICQ outlived nearly all of its rivals, passing to new owners and shrinking quietly for two more decades, until the lights went off for good in June 2024 — twenty-eight years after the first uh-oh. The flower is gone. The knock it invented now lives in every pocket on Earth.",
  },
  {
    id: "irc",
    title: "The Endless Channel",
    era: "1988–forever · the chat-protocol years",
    placard:
      "IRC is older than the web. Jarkko Oikarinen wrote it in Finland in 1988, and for years the living internet was not pages but channels: rivers of scrolling text where channel operators wore an @ like a sheriff's badge, the trusted wore a +, file-serving bots dispensed downloads and grudges in equal measure, and the network itself would periodically tear in half — a netsplit — then sew itself back together mid-conversation as if nothing had happened. For most of the world, the door in was mIRC, Khaled Mardam-Bey's friendly little client, first released in 1995 and polished for decades after.",
    epitaph:
      "Why it never died: everything since has been IRC with better lighting. Slack, Discord, and every chat app since re-invented its channels, its regulars, its moderators, and its drama. But the original never actually closed — the networks still hum, the channels still scroll, and mIRC is still sold today. This exhibit is the museum's one living fossil, so its plaque is a welcome sign, not a tombstone.",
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

// ---------------------------------------------------------------------------
// The Little Flower — the 1996 chat client, recreated (Exhibit D).
//
// Pure conversation logic: a contact list with flower statuses and UINs,
// and one old friend who still answers. The script, the nicknames, and
// every line of small talk were written fresh for this museum.
// ---------------------------------------------------------------------------

export type IcqStatus = "online" | "ffc" | "away" | "occupied" | "dnd" | "offline";

export const ICQ_STATUS_LABELS: Record<IcqStatus, string> = {
  online: "Online",
  ffc: "Free for Chat",
  away: "Away",
  occupied: "Occupied",
  dnd: "Do Not Disturb",
  offline: "Offline",
};

export interface IcqContact {
  nick: string;
  /** The identity number. Low numbers were there first — that was the flex. */
  uin: number;
  status: IcqStatus;
  /** One line of era flavor shown under the nick. */
  blurb: string;
}

/** Your own UIN. Enormous, because you registered late. Everyone did. */
export const ICQ_YOU_UIN = 31415926;

export const ICQ_PARTNER_NICK = "ModemQueen";

export const ICQ_CONTACTS: IcqContact[] = [
  { nick: "LowUinLarry", uin: 100214, status: "dnd", blurb: "here since before your modem had a speaker" },
  { nick: "ModemQueen", uin: 104822, status: "online", blurb: "answers before the second uh-oh" },
  { nick: "DialToneDan", uin: 882310, status: "away", blurb: "away: gone to untangle the phone cord" },
  { nick: "PacketRat", uin: 1290455, status: "ffc", blurb: "free for chat. always. suspiciously always" },
  { nick: "NightOwlNina", uin: 6642019, status: "occupied", blurb: "downloading something enormous since tuesday" },
  { nick: "CableKid", uin: 22104557, status: "offline", blurb: "got broadband. we don't talk about it" },
];

export interface IcqMessage {
  from: "you" | "them" | "system";
  text: string;
}

export interface IcqState {
  messages: IcqMessage[];
  /** Index into the scripted conversation beats. */
  step: number;
  partnerStatus: IcqStatus;
}

export function initialIcqState(): IcqState {
  return {
    step: 0,
    partnerStatus: "online",
    messages: [
      { from: "system", text: `${ICQ_PARTNER_NICK} (UIN 104822) is Online` },
      { from: "them", text: "heyyy. uh-oh — you actually came" },
      { from: "them", text: "nobody writes anymore, it's all just... feeds. talk to me like it's 1999" },
    ],
  };
}

interface IcqBeat {
  reply: string;
  /** The partner's status after this beat, when it changes. */
  status?: IcqStatus;
  /** A status-change system line shown before the reply. */
  system?: string;
}

const ICQ_BEATS: IcqBeat[] = [
  { reply: "ok first things first. a/s/l? ...kidding. unless you were gonna answer" },
  { reply: "i'm downloading a song right now. 4 hours remaining. it said that yesterday too" },
  { reply: "if the phone rings this whole thing dies, so type like you mean it" },
  {
    system: `${ICQ_PARTNER_NICK} is now Away`,
    status: "away",
    reply: "~*~ away message ~*~ brb, mom needs the phone ~*~ (i am absolutely still sitting right here)",
  },
  {
    system: `${ICQ_PARTNER_NICK} is back Online`,
    status: "online",
    reply: "BACK. it was a wrong number. a wrong number almost ended us",
  },
  { reply: "have you done your info page yet? mine is just song lyrics and one (1) quiz result" },
  { reply: "when i grow up i want a connection that doesn't scream at the phone line first" },
  { reply: "ok i have to go soon, dinner. but this — this little window — this was the whole internet to me" },
];

const ICQ_FALLBACKS: string[] = [
  "lol. anyway the download says 3 hours 58 minutes now. progress",
  "exactlyyy. say more, i have nowhere to be until the song lands",
  "brb in spirit. i'm not going anywhere, the cord doesn't reach the kitchen",
  "you type like someone who never had to share one phone line with a whole family",
];

/** Lines the partner reaches for when you say the era's magic words.
    Keyword beats answer the moment without consuming the script. */
const ICQ_KEYWORD_BEATS: { match: RegExp; reply: string }[] = [
  { match: /a\/?s\/?l/i, reply: "19/f/a bedroom with a door that locks now. pure luxury. your turn" },
  { match: /\bbrb\b/i, reply: "ok but if you don't come back i'm telling the entire contact list" },
  { match: /\b(bye|g2g|gtg)\b/i, reply: "fine. go. i'll just be here, blooming at the screen" },
  { match: /song|download|mp3/i, reply: "the song is at 41%. i have aged. the song has not" },
  { match: /mom|mother|phone/i, reply: "the phone is a shared resource and my sister is a tyrant about it" },
];

/** Append the visitor's message. Empty or whitespace-only text is a no-op
    and returns the same state object. */
export function icqUserSend(state: IcqState, rawText: string): IcqState {
  const text = rawText.trim().slice(0, 300);
  if (!text) return state;
  return { ...state, messages: [...state.messages, { from: "you", text }] };
}

/**
 * Append the partner's next message. She answers the last thing you said:
 * the era's keywords get their own lines, otherwise the scripted beats
 * play in order — including the great Away interlude — and when the
 * script runs out she settles into fallback small talk, forever.
 */
export function icqPartnerRespond(state: IcqState): IcqState {
  const lastYou = [...state.messages].reverse().find((m) => m.from === "you");
  if (lastYou) {
    const keyword = ICQ_KEYWORD_BEATS.find((k) => k.match.test(lastYou.text));
    if (keyword) {
      return { ...state, messages: [...state.messages, { from: "them", text: keyword.reply }] };
    }
  }
  const beat: IcqBeat =
    state.step < ICQ_BEATS.length
      ? ICQ_BEATS[state.step]
      : { reply: ICQ_FALLBACKS[(state.step - ICQ_BEATS.length) % ICQ_FALLBACKS.length] };
  const additions: IcqMessage[] = [];
  if (beat.system) additions.push({ from: "system", text: beat.system });
  additions.push({ from: "them", text: beat.reply });
  return {
    step: state.step + 1,
    partnerStatus: beat.status ?? state.partnerStatus,
    messages: [...state.messages, ...additions],
  };
}

// ---------------------------------------------------------------------------
// The uh-oh — a brand-new two-tone doorbell, synthesized sample by sample.
//
// NOT the original recording and not a copy of it: two fresh sine tones
// (a high chirp, then a lower answer — "uh-oh" in doorbell form) with
// soft edges, encoded as a mono WAV so it can play through an <audio>
// element on the media channel, where the iOS Silent switch can't mute
// it. Same trick as the speaker-test tones, same reason.
// ---------------------------------------------------------------------------

export const UHOH_SAMPLE_RATE = 22050;

/** The chime's two tones: frequency (Hz), start (s), duration (s). */
export const UHOH_TONES: { freq: number; start: number; dur: number }[] = [
  { freq: 784, start: 0, dur: 0.13 },
  { freq: 587, start: 0.17, dur: 0.21 },
];

const UHOH_PEAK = 0.35;
const UHOH_FADE_SEC = 0.01;

/** Encode the chime as 16-bit mono WAV bytes. Pure and deterministic. */
export function uhOhWavBytes(sampleRate: number = UHOH_SAMPLE_RATE): Uint8Array {
  const totalSec = Math.max(...UHOH_TONES.map((t) => t.start + t.dur));
  const frames = Math.ceil(totalSec * sampleRate);
  const dataBytes = frames * 2; // mono × 16-bit
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);
  const fade = Math.max(1, Math.floor(UHOH_FADE_SEC * sampleRate));
  let off = 44;
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    let sample = 0;
    for (const tone of UHOH_TONES) {
      const local = Math.floor((t - tone.start) * sampleRate);
      const toneFrames = Math.round(tone.dur * sampleRate);
      if (local < 0 || local >= toneFrames) continue;
      let env = 1;
      if (local < fade) env = local / fade;
      else if (local > toneFrames - fade) env = Math.max(0, (toneFrames - local) / fade);
      sample += Math.sin(2 * Math.PI * tone.freq * (local / sampleRate)) * UHOH_PEAK * env;
    }
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(off, Math.round(clamped * 32767), true);
    off += 2;
  }
  return new Uint8Array(buffer);
}

// ---------------------------------------------------------------------------
// The Endless Channel — a living fake IRC channel (Exhibit E).
//
// Pure script engine: ambient steps (joins, parts, an XDCC bot, a CTCP
// VERSION inquiry, a netsplit that empties half the room and heals) and
// scripted reactions to whatever the visitor types. Every other person
// in the channel is canned text running locally — this IRC connects to
// nothing, which the exhibit says out loud, because that is what makes
// it safe to touch. All lines were written fresh for this museum.
// ---------------------------------------------------------------------------

export const IRC_CHANNEL = "#the-lounge";
export const IRC_YOU = "Guest1999";

export type IrcLineKind = "chat" | "join" | "part" | "quit" | "action" | "notice" | "system";

export interface IrcLine {
  kind: IrcLineKind;
  /** Speaker, for chat / action / notice lines. Event lines carry their
      full text (including the nick) in `text`. */
  nick?: string;
  text: string;
}

export interface IrcNick {
  name: string;
  /** "@" runs the room, "+" is a trusted voice, "" is everyone else. */
  mode: "@" | "+" | "";
}

export interface IrcState {
  lines: IrcLine[];
  nicks: IrcNick[];
  tick: number;
}

const IRC_MAX_LINES = 80;

function ircCap(lines: IrcLine[]): IrcLine[] {
  return lines.slice(-IRC_MAX_LINES);
}

const n = (name: string, mode: IrcNick["mode"] = ""): IrcNick => ({ name, mode });

const IRC_ROOM_FULL: IrcNick[] = [
  n("ChanKeeper", "@"),
  n("FileFerret", "+"),
  n("LagMonster", "+"),
  n("ModemMaggie"),
  n("NetsplitNina"),
  n("DialUpDuke"),
  n("LurkerPrime"),
  n(IRC_YOU),
];

/** The half of the room that stays on "this side" of the netsplit. */
const IRC_ROOM_SPLIT: IrcNick[] = [
  n("ChanKeeper", "@"),
  n("FileFerret", "+"),
  n("LagMonster", "+"),
  n("ModemMaggie"),
  n(IRC_YOU),
];

const IRC_ROOM_PLUS_GUEST: IrcNick[] = [...IRC_ROOM_FULL, n("Guest7302")];
const IRC_ROOM_VOICED: IrcNick[] = IRC_ROOM_FULL.map((nick) =>
  nick.name === "LurkerPrime" ? n("LurkerPrime", "+") : nick
);

export function initialIrcState(): IrcState {
  return {
    tick: 0,
    nicks: IRC_ROOM_FULL,
    lines: [
      { kind: "system", text: `*** Now talking in ${IRC_CHANNEL}` },
      { kind: "system", text: "*** Topic: 'no flooding, no bots (except the one we all pretend isn't one)'" },
      { kind: "chat", nick: "ModemMaggie", text: "oh good, a fresh guest. the channel was down to just us fossils" },
      {
        kind: "chat",
        nick: "FileFerret",
        text: "XDCC: 12 packs available!! type !list — everything is \x034FREE\x03 (nothing is free)",
      },
    ],
  };
}

interface IrcStep {
  lines: IrcLine[];
  /** The room's membership after this step, when it changes. */
  nicks?: IrcNick[];
}

const IRC_SPLIT_QUITS: IrcLine[] = ["NetsplitNina", "DialUpDuke", "LurkerPrime", "Guest7302"].map((nick) => ({
  kind: "quit" as const,
  text: `*** ${nick} has quit (irc.north.net irc.south.net)`,
}));

const IRC_SPLIT_JOINS: IrcLine[] = ["NetsplitNina", "DialUpDuke", "LurkerPrime", "Guest7302"].map((nick) => ({
  kind: "join" as const,
  text: `*** ${nick} has joined ${IRC_CHANNEL}`,
}));

const IRC_STEPS: IrcStep[] = [
  {
    lines: [
      { kind: "chat", nick: "DialUpDuke", text: "my ping is four seconds. i am typing from the past. hello, future people" },
    ],
  },
  {
    lines: [{ kind: "action", nick: "LagMonster", text: "waves at everyone, individually, alphabetically" }],
  },
  {
    lines: [
      { kind: "join", text: `*** Guest7302 (guest7302@pool-44.dialup.example) has joined ${IRC_CHANNEL}` },
      { kind: "chat", nick: "ModemMaggie", text: "another one! the lounge provides" },
    ],
    nicks: IRC_ROOM_PLUS_GUEST,
  },
  {
    lines: [
      { kind: "system", text: "*** CTCP VERSION from LagMonster — reply: mIRC v6.03, the one with the script editor nobody admitted to using" },
    ],
  },
  {
    lines: [
      {
        kind: "chat",
        nick: "FileFerret",
        text: "pack #3 just dropped: \x034FREE\x03 dial-up accelerator (it is a text file that says 'patience')",
      },
    ],
  },
  {
    lines: [
      { kind: "chat", nick: "NetsplitNina", text: "careful. every time someone says the channel is quiet, the network hears it" },
    ],
  },
  {
    lines: [
      { kind: "system", text: "*** Netsplit: irc.north.net <-> irc.south.net — the network just tore in half" },
      ...IRC_SPLIT_QUITS,
      { kind: "chat", nick: "ModemMaggie", text: "and there they go. half the room, gone mid-sentence" },
    ],
    nicks: IRC_ROOM_SPLIT,
  },
  {
    lines: [
      { kind: "chat", nick: "ChanKeeper", text: "hold positions. they always drift back. they have nowhere else to go" },
    ],
  },
  {
    lines: [
      ...IRC_SPLIT_JOINS,
      { kind: "system", text: "*** Netsplit healed — the channel is whole again" },
      { kind: "chat", nick: "NetsplitNina", text: "did i miss anything. did the channel survive my forty seconds away" },
    ],
    nicks: IRC_ROOM_PLUS_GUEST,
  },
  {
    lines: [
      { kind: "part", text: `*** Guest7302 has left ${IRC_CHANNEL} (gone to feed the modem)` },
      { kind: "chat", nick: "DialUpDuke", text: "a noble reason. the noblest reason" },
    ],
    nicks: IRC_ROOM_FULL,
  },
  {
    lines: [
      { kind: "system", text: "*** ChanKeeper sets mode: +v LurkerPrime — a voice, after four years of silence" },
      { kind: "chat", nick: "LurkerPrime", text: "...thank you. that is all. that is the message" },
    ],
    nicks: IRC_ROOM_VOICED,
  },
  {
    lines: [
      {
        kind: "chat",
        nick: "DialUpDuke",
        text: "behold my \x034r\x037a\x038i\x039n\x0311b\x0312o\x036w\x03 signature. an hour in the script editor. worth every second",
      },
    ],
  },
  {
    lines: [
      { kind: "chat", nick: "ModemMaggie", text: "someday someone's grandkids will find our scrollback and think we were wizards" },
    ],
  },
];

/** Play the next ambient beat of channel life. Cycles forever. */
export function ircAmbientStep(state: IrcState): IrcState {
  const stepDef = IRC_STEPS[state.tick % IRC_STEPS.length];
  return {
    tick: state.tick + 1,
    nicks: stepDef.nicks ?? state.nicks,
    lines: ircCap([...state.lines, ...stepDef.lines]),
  };
}

const IRC_GENERIC_REACTIONS: IrcLine[][] = [
  [{ kind: "chat", nick: "ModemMaggie", text: "mm. noted in the scrollback, which is forever" }],
  [{ kind: "chat", nick: "DialUpDuke", text: "agreed, from four seconds in the past" }],
  [{ kind: "chat", nick: "ChanKeeper", text: "the channel hears you, guest. it hears everything" }],
];

/** Scripted answers to the visitor's lines — the room has opinions. */
export function ircReactionsFor(text: string, tick: number): IrcLine[] {
  if (/xdcc|!list/i.test(text)) {
    return [
      {
        kind: "notice",
        nick: "FileFerret",
        text: "XDCC SEND queued... the file is a readme. the readme says: never accept files from strangers. this is the whole lesson",
      },
      { kind: "chat", nick: "ModemMaggie", text: "do NOT take files from the ferret. that's how 1999 ended for several computers" },
    ];
  }
  if (/\b(hi|hello|hey)\b/i.test(text)) {
    return [
      { kind: "chat", nick: "NetsplitNina", text: "hello, guest. mind the lag — it's load-bearing" },
      { kind: "chat", nick: "DialUpDuke", text: "hi from four seconds ago" },
    ];
  }
  if (/a\/?s\/?l/i.test(text)) {
    return [
      { kind: "chat", nick: "ChanKeeper", text: "we don't do that here anymore. growth" },
      { kind: "chat", nick: "ModemMaggie", text: "the entire channel just groaned in unison" },
    ];
  }
  if (/netsplit/i.test(text)) {
    return [{ kind: "chat", nick: "NetsplitNina", text: "DON'T say the word. you'll summon one" }];
  }
  if (/lag/i.test(text)) {
    return [
      { kind: "action", nick: "LagMonster", text: "stands up slowly, like a loading bar" },
      { kind: "chat", nick: "LagMonster", text: "did someone say my name four seconds ago" },
    ];
  }
  return IRC_GENERIC_REACTIONS[tick % IRC_GENERIC_REACTIONS.length];
}

/**
 * The visitor speaks. Plain text is chat; a leading "/me " becomes an
 * action, as it has since the beginning of time. The room answers.
 */
export function ircUserSay(state: IrcState, rawText: string): IrcState {
  const text = rawText.trim().slice(0, 300);
  if (!text) return state;
  const mine: IrcLine = text.toLowerCase().startsWith("/me ")
    ? { kind: "action", nick: IRC_YOU, text: text.slice(4).trim() || "waves" }
    : { kind: "chat", nick: IRC_YOU, text };
  const reactions = ircReactionsFor(text, state.tick);
  return {
    ...state,
    tick: state.tick + 1,
    lines: ircCap([...state.lines, mine, ...reactions]),
  };
}

// ---------------------------------------------------------------------------
// mIRC color codes — the little control characters that dressed up text.
// ---------------------------------------------------------------------------

/** The classic 16-color palette, index = the number after the code. */
export const IRC_COLORS: string[] = [
  "#ffffff", "#000000", "#00007f", "#009300",
  "#ff0000", "#7f0000", "#9c009c", "#fc7f00",
  "#ffff00", "#00fc00", "#009393", "#00ffff",
  "#0000fc", "#ff00ff", "#7f7f7f", "#d2d2d2",
];

export interface IrcSegment {
  text: string;
  color?: string;
  bg?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

/**
 * Parse a line of mIRC-flavored text into styled segments.
 * Supports \x03 (color, optionally \x03fg,bg), \x02 bold, \x1d italic,
 * \x1f underline, and \x0f reset. Unknown control bytes are dropped.
 */
export function ircColorSegments(text: string): IrcSegment[] {
  const segments: IrcSegment[] = [];
  let current: IrcSegment = { text: "" };
  const push = () => {
    if (current.text) segments.push(current);
  };
  const sameStyle = (a: IrcSegment, b: IrcSegment) =>
    a.color === b.color && a.bg === b.bg && a.bold === b.bold && a.italic === b.italic && a.underline === b.underline;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\x03") {
      const m = /^(\d{1,2})(?:,(\d{1,2}))?/.exec(text.slice(i + 1));
      const next: IrcSegment = { ...current, text: "" };
      if (m) {
        next.color = IRC_COLORS[Number(m[1]) % 16];
        next.bg = m[2] !== undefined ? IRC_COLORS[Number(m[2]) % 16] : current.bg;
        i += 1 + m[0].length;
      } else {
        next.color = undefined;
        next.bg = undefined;
        i += 1;
      }
      if (!sameStyle(next, current)) push();
      current = next;
      continue;
    }
    if (ch === "\x02" || ch === "\x1d" || ch === "\x1f") {
      const key = ch === "\x02" ? "bold" : ch === "\x1d" ? "italic" : "underline";
      const next: IrcSegment = { ...current, text: "", [key]: !current[key] };
      if (!sameStyle(next, current)) push();
      current = next;
      i += 1;
      continue;
    }
    if (ch === "\x0f") {
      const next: IrcSegment = { text: "" };
      if (!sameStyle(next, current)) push();
      current = next;
      i += 1;
      continue;
    }
    if (ch < "\x20" && ch !== "\t") {
      i += 1; // stray control byte — era clients swallowed these too
      continue;
    }
    current.text += ch;
    i += 1;
  }
  push();
  return segments.length ? segments : [{ text: "" }];
}

const IRC_NICK_COLORS: string[] = [
  "#f472b6", "#22d3ee", "#a3e635", "#fbbf24", "#a78bfa",
  "#fb923c", "#34d399", "#60a5fa", "#f87171", "#e879f9",
];

/** A stable color per nick, the way clients colored the room by name. */
export function ircNickColor(nick: string): string {
  let hash = 0;
  for (let i = 0; i < nick.length; i++) hash = (hash * 31 + nick.charCodeAt(i)) >>> 0;
  return IRC_NICK_COLORS[hash % IRC_NICK_COLORS.length];
}

const IRC_LAG_VALUES: number[] = [42, 87, 120, 260, 480, 900, 2400, 47000];

/** The lag meter's reading at a given tick — deterministic, occasionally geological. */
export function ircLagLabel(tick: number): string {
  const ms = IRC_LAG_VALUES[(tick * 7) % IRC_LAG_VALUES.length];
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s (dial-up hours)`;
}
