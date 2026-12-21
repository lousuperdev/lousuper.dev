// After Dark apps — pure logic for the five stateful apps in the workshop:
// THE NEGOTIATION (THE OVERLAP), Tip Menu Builder (TOKEN GESTURE),
// 2257 Records Assistant (FILING CABINET), After Hours Dice (LOADED DICE),
// and the 18+ Gate Kit (VELVET ROPE). Everything here is original text and
// original logic; all state lives in the visitor's browser.

import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";

// ======================================================================
// 1. THE NEGOTIATION — a yes / no / maybe boundaries checklist.
// Each partner answers privately. The compare view shows ONLY the overlap:
// items both partners want, and items worth discussing. Anything where at
// least one partner said "no" is never listed — it is only counted, so a
// "no" is respected without ever being revealed.
// ======================================================================

export type NegAnswer = "y" | "m" | "n";
export type NegAnswers = Record<string, NegAnswer>;

export interface NegItem {
  id: string;
  label: string;
}

export interface NegCategory {
  id: string;
  label: string;
  items: NegItem[];
}

export const NEGOTIATION_CATEGORIES: NegCategory[] = [
  {
    id: "affection",
    label: "Affection & Romance",
    items: [
      { id: "holding-hands", label: "Holding hands in public" },
      { id: "kissing-hello", label: "Kissing hello and goodbye" },
      { id: "cuddling", label: "Cuddling on the couch" },
      { id: "falling-asleep", label: "Falling asleep in each other's arms" },
      { id: "slow-dancing", label: "Slow dancing at home" },
      { id: "love-notes", label: "Handwritten notes for each other" },
    ],
  },
  {
    id: "sensual",
    label: "Sensual Touch",
    items: [
      { id: "back-rub", label: "Back rubs" },
      { id: "foot-rub", label: "Foot rubs" },
      { id: "hair-play", label: "Hair stroking and gentle hair play" },
      { id: "neck-kisses", label: "Kisses on the neck" },
      { id: "shower-together", label: "Showering together" },
      { id: "bath-together", label: "Sharing a bath" },
      { id: "oil-massage", label: "Massage with oils or lotion" },
    ],
  },
  {
    id: "play",
    label: "Intimacy & Play",
    items: [
      { id: "making-out", label: "Long make-out sessions" },
      { id: "undressing", label: "Undressing each other" },
      { id: "blindfold", label: "Wearing a blindfold" },
      { id: "light-spanking", label: "Light spanking" },
      { id: "gentle-hair-pull", label: "Gentle hair pulling" },
      { id: "light-biting", label: "Light biting or nibbling" },
      { id: "ice-play", label: "Ice and temperature play" },
      { id: "new-location", label: "Trying a new room or location" },
      { id: "roleplay", label: "Playful roleplay scenarios" },
      { id: "toys-together", label: "Trying a couples' toy together" },
      { id: "adult-film", label: "Watching an adult film together" },
    ],
  },
  {
    id: "lead-follow",
    label: "Lead & Follow",
    items: [
      { id: "partner-leads", label: "One partner takes the lead" },
      { id: "taking-turns", label: "Taking turns being in charge" },
      { id: "playful-orders", label: "Playful orders and instructions" },
      { id: "soft-restraints", label: "Soft restraints (silk ties or scarves)" },
      { id: "pet-names", label: "Pet names used in private" },
      { id: "pamper-night", label: "One partner pampering the other for an evening" },
    ],
  },
  {
    id: "talk",
    label: "Words & Talk",
    items: [
      { id: "compliments", label: "Compliments out loud, often" },
      { id: "asking-clearly", label: "Saying exactly what you want, in the moment" },
      { id: "mild-talk", label: "Flirty talk (mild)" },
      { id: "bold-talk", label: "Flirty talk (bold)" },
      { id: "daytime-texts", label: "Flirty texts during the day" },
      { id: "praise", label: "Praise and encouragement in the bedroom" },
    ],
  },
  {
    id: "boundaries",
    label: "Boundaries & Care",
    items: [
      { id: "safeword", label: "Agreeing on a safeword — and using it" },
      { id: "check-ins", label: "Verbal check-ins during play" },
      { id: "aftercare", label: "Aftercare: cuddles, water, and talking after" },
      { id: "no-media", label: "No photos or video, ever" },
      { id: "private-media", label: "Photos or video for our eyes only" },
      { id: "discuss-first", label: "Discussing anything new before trying it" },
      { id: "health-testing", label: "Regular health testing, together" },
      { id: "keep-private", label: "Keeping our play private from friends" },
    ],
  },
];

export const NEGOTIATION_ITEMS: NegItem[] = NEGOTIATION_CATEGORIES.flatMap((c) => c.items);

const NEG_ITEM_IDS = new Set(NEGOTIATION_ITEMS.map((i) => i.id));

export interface NegProfile {
  id: string;
  name: string;
  answers: NegAnswers;
}

// ---------- share-link encoding ----------
// The payload rides in the URL fragment (#n=...), which browsers never send
// to a server — the link itself is the only copy that travels.

interface NegPayload {
  v: 1;
  n: string;
  a: NegAnswers;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const cleaned = encoded.trim();
  if (!/^[A-Za-z0-9_-]*$/.test(cleaned)) {
    throw new Error("That link contains characters that don't belong in a Negotiation link.");
  }
  const base64 = cleaned.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error("That link isn't valid — it may have been truncated in transit.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Encode a partner's answers into the fragment payload for a share link. */
export function encodeNegotiation(name: string, answers: NegAnswers): string {
  const clean: NegAnswers = {};
  for (const [id, v] of Object.entries(answers)) {
    if (NEG_ITEM_IDS.has(id) && (v === "y" || v === "m" || v === "n")) clean[id] = v;
  }
  const payload: NegPayload = { v: 1, n: name || "Partner", a: clean };
  return bytesToBase64Url(zlibSync(strToU8(JSON.stringify(payload)), { level: 9 }));
}

/** Decode a fragment payload (or a full pasted link containing #n=). Throws a friendly Error on bad input. */
export function decodeNegotiation(input: string): { name: string; answers: NegAnswers } {
  let encoded = input.trim();
  const hashIdx = encoded.indexOf("#n=");
  if (hashIdx >= 0) encoded = encoded.slice(hashIdx + 3);
  else if (encoded.startsWith("n=")) encoded = encoded.slice(2);
  if (!encoded) throw new Error("There's no answer set in that link — the #n= part is empty.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(unzlibSync(base64UrlToBytes(encoded))));
  } catch (e) {
    if (e instanceof Error && /Negotiation link|truncated/.test(e.message)) throw e;
    throw new Error("That link couldn't be read — it may be corrupted or from a different tool.");
  }
  if (typeof parsed !== "object" || parsed === null) throw new Error("That link doesn't hold a Negotiation answer set.");
  const p = parsed as Record<string, unknown>;
  if (p.v !== 1 || typeof p.a !== "object" || p.a === null) throw new Error("That link doesn't hold a Negotiation answer set.");
  const answers: NegAnswers = {};
  for (const [id, v] of Object.entries(p.a as Record<string, unknown>)) {
    if (NEG_ITEM_IDS.has(id) && (v === "y" || v === "m" || v === "n")) answers[id] = v;
  }
  return { name: typeof p.n === "string" && p.n ? p.n : "Partner", answers };
}

/** Pull the encoded payload out of a URL fragment like "#n=abc" — null when absent. */
export function negotiationFromHash(hash: string): string | null {
  const m = /(?:^#|&)n=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? m[1] : null;
}

// ---------- the compare ----------

export interface NegComparison {
  /** Items both partners answered "yes" to — labels are safe to show. */
  bothYes: NegItem[];
  /** Items both partners are open to (yes/maybe in any mix, no "no") — labels safe to show. */
  bothMaybe: NegItem[];
  /**
   * Items answered by BOTH partners where at least one said "no".
   * Only the count is ever exposed — never which items, never whose "no".
   */
  hiddenCount: number;
  /** Items both partners answered at all (the compared universe). */
  sharedCount: number;
}

export function compareNegotiation(mine: NegAnswers, theirs: NegAnswers): NegComparison {
  const bothYes: NegItem[] = [];
  const bothMaybe: NegItem[] = [];
  let hiddenCount = 0;
  let sharedCount = 0;
  for (const item of NEGOTIATION_ITEMS) {
    const a = mine[item.id];
    const b = theirs[item.id];
    if (!a || !b) continue; // only compared when both partners answered
    sharedCount++;
    if (a === "n" || b === "n") {
      hiddenCount++; // counted, never listed — a "no" stays private by design
    } else if (a === "y" && b === "y") {
      bothYes.push(item);
    } else {
      bothMaybe.push(item);
    }
  }
  return { bothYes, bothMaybe, hiddenCount, sharedCount };
}

// ======================================================================
// 2. TIP MENU BUILDER — a priced menu for cam performers.
// ======================================================================

export interface TipMenuItem {
  id: string;
  label: string;
  price: string;
}

export interface TipMenuTheme {
  id: string;
  name: string;
  bg: string;
  bgDeep: string;
  accent: string;
  text: string;
  muted: string;
}

export const TIP_MENU_THEMES: TipMenuTheme[] = [
  { id: "velvet", name: "Velvet", bg: "#2a0d1a", bgDeep: "#12060d", accent: "#ff2d55", text: "#fdf2f5", muted: "#c9a0ae" },
  { id: "violet", name: "Violet Hour", bg: "#1d1033", bgDeep: "#0d0620", accent: "#a78bfa", text: "#f3f0ff", muted: "#a79bc9" },
  { id: "gold", name: "Gold Room", bg: "#241a08", bgDeep: "#120d04", accent: "#fbbf24", text: "#fffaf0", muted: "#c9b48a" },
  { id: "lagoon", name: "Lagoon", bg: "#082526", bgDeep: "#041214", accent: "#5eead4", text: "#effefa", muted: "#8fc4bd" },
];

export interface TipMenu {
  performer: string;
  tagline: string;
  themeId: string;
  items: TipMenuItem[];
}

export function tipMenuTheme(themeId: string): TipMenuTheme {
  return TIP_MENU_THEMES.find((t) => t.id === themeId) ?? TIP_MENU_THEMES[0];
}

export function addTipItem(items: TipMenuItem[], label: string, price: string, id: string): TipMenuItem[] {
  const cleanLabel = label.trim();
  if (!cleanLabel) return items;
  return [...items, { id, label: cleanLabel, price: price.trim() }];
}

export function removeTipItem(items: TipMenuItem[], id: string): TipMenuItem[] {
  return items.filter((i) => i.id !== id);
}

export function updateTipItem(items: TipMenuItem[], id: string, patch: Partial<Pick<TipMenuItem, "label" | "price">>): TipMenuItem[] {
  return items.map((i) => (i.id === id ? { ...i, ...patch } : i));
}

export function moveTipItem(items: TipMenuItem[], id: string, dir: -1 | 1): TipMenuItem[] {
  const idx = items.findIndex((i) => i.id === id);
  const swap = idx + dir;
  if (idx < 0 || swap < 0 || swap >= items.length) return items;
  const next = [...items];
  [next[idx], next[swap]] = [next[swap], next[idx]];
  return next;
}

export function tipMenuToText(menu: TipMenu): string {
  const lines = [menu.performer || "Tip Menu"];
  if (menu.tagline) lines.push(menu.tagline);
  lines.push("");
  for (const item of menu.items) {
    lines.push(item.price ? `${item.label} — ${item.price} tokens` : item.label);
  }
  lines.push("", "Menu built with TOKEN GESTURE on lousuper.dev");
  return lines.join("\n");
}

export interface TipMenuTemplate {
  name: string;
  items: { label: string; price: string }[];
}

export const TIP_MENU_TEMPLATES: TipMenuTemplate[] = [
  {
    name: "Classic Show Menu",
    items: [
      { label: "Shout-out by name", price: "10" },
      { label: "Song request", price: "25" },
      { label: "Q&A lightning round", price: "30" },
      { label: "Spin the prize wheel", price: "50" },
      { label: "Dance break (your song)", price: "75" },
      { label: "Countdown show", price: "100" },
      { label: "Costume change", price: "150" },
      { label: "Personalized hello video", price: "200" },
    ],
  },
  {
    name: "Game Night",
    items: [
      { label: "Trivia question", price: "15" },
      { label: "Higher or lower", price: "30" },
      { label: "Roll the dice", price: "40" },
      { label: "Two truths and a lie", price: "45" },
      { label: "Wheel of mild dares", price: "60" },
      { label: "Winner picks the playlist", price: "90" },
    ],
  },
  {
    name: "Chill Room",
    items: [
      { label: "Song request", price: "20" },
      { label: "Tell a story on request", price: "35" },
      { label: "Personalized voice note", price: "80" },
      { label: "Name on the chalkboard", price: "120" },
      { label: "Pick tonight's theme", price: "250" },
    ],
  },
];

// ======================================================================
// 3. 2257 RECORDS ASSISTANT — paperwork templates for creators.
// Generates templates only: not legal advice, not a compliance guarantee.
// ======================================================================

export interface RecordsInput {
  producerName: string;
  producerAddress: string;
  performerStageName: string;
  performerLegalName: string;
  performerDob: string;
  performerIdType: string;
  shootTitle: string;
  shootDate: string;
  shootLocation: string;
  publishedUrl: string;
  custodianName: string;
  custodianAddress: string;
}

export const EMPTY_RECORDS_INPUT: RecordsInput = {
  producerName: "",
  producerAddress: "",
  performerStageName: "",
  performerLegalName: "",
  performerDob: "",
  performerIdType: "",
  shootTitle: "",
  shootDate: "",
  shootLocation: "",
  publishedUrl: "",
  custodianName: "",
  custodianAddress: "",
};

const blank = (v: string, placeholder: string) => (v.trim() ? v.trim() : placeholder);

/** The per-shoot record checklist, personalized with whatever has been entered. */
export function buildShootChecklist(input: RecordsInput): string[] {
  const who = blank(input.performerStageName, "the performer");
  return [
    `Verify ${who}'s government-issued photo ID in person — check the photo matches and the ID is unexpired.`,
    `Record ${who}'s legal name, date of birth, and ID type/number in the shoot record below.`,
    "Photocopy or photograph the ID (front, and back if it carries details) and file the copy with this shoot's records.",
    `Confirm ${who} is 18 or older as of the shoot date (${blank(input.shootDate, "shoot date")}) — if the math is even close, stop and double-check.`,
    "Record every stage name, alias, and maiden or former name the performer is known by.",
    `Note the shoot title ("${blank(input.shootTitle, "untitled")}") and where the finished work will be published.`,
    "Have the performer sign the model release for this shoot (a separate document from this record).",
    "File this record where your custodian of records can produce it on request — same day, not someday.",
  ];
}

export function buildRecordsDocument(input: RecordsInput): string {
  const f = (v: string, p: string) => blank(v, p);
  return [
    "PERFORMER IDENTIFICATION RECORD",
    "(Template in the style of 18 U.S.C. § 2257 record-keeping)",
    "",
    `Shoot title: ${f(input.shootTitle, "[Shoot title]")}`,
    `Shoot date: ${f(input.shootDate, "[YYYY-MM-DD]")}`,
    `Shoot location: ${f(input.shootLocation, "[City / studio]")}`,
    `Published at: ${f(input.publishedUrl, "[URL where the work appears]")}`,
    "",
    "PRODUCER",
    `Name: ${f(input.producerName, "[Producer legal name]")}`,
    `Address: ${f(input.producerAddress, "[Producer address]")}`,
    "",
    "PERFORMER",
    `Stage name: ${f(input.performerStageName, "[Stage name]")}`,
    `Legal name: ${f(input.performerLegalName, "[Legal name as shown on ID]")}`,
    `Date of birth: ${f(input.performerDob, "[YYYY-MM-DD]")}`,
    `ID inspected: ${f(input.performerIdType, "[e.g. State driver's license, number on file copy]")}`,
    "Other names / aliases: [List any other names the performer has used]",
    "",
    "PRODUCER CERTIFICATION",
    "I certify that I personally inspected the performer's government-issued photo",
    "identification, that the identification appears valid and unexpired, that the",
    "photo matches the performer, and that the performer was 18 years of age or",
    "older on the shoot date above. A copy of the identification is filed with",
    "this record.",
    "",
    "Producer signature: ______________________________  Date: ____________",
    "",
    "CUSTODIAN OF RECORDS",
    `Name: ${f(input.custodianName, "[Custodian name]")}`,
    `Address: ${f(input.custodianAddress, "[Address where records are available for inspection]")}`,
    "",
    "— Generated with FILING CABINET on lousuper.dev. This is a paperwork",
    "template, not legal advice and not a compliance guarantee.",
  ].join("\n");
}

export const INSPECTION_READINESS: string[] = [
  "Every published work maps to at least one identification record — no orphans in either direction.",
  "Records are cross-referenced by performer AND by shoot title, so either lookup takes under a minute.",
  "ID copies are legible, complete, and filed with the record they belong to.",
  "The custodian-of-records name and address on your published works match the records exactly.",
  "Records are kept for the full retention period your obligations require — and backed up in a second location.",
  "A second person (or future you, six months from now) could find any given record without asking anyone.",
  "Former performers' records are retained on the same schedule — deleting early is the classic mistake.",
  "You know, in writing, who can access the records and where the keys/passwords live.",
];

// ======================================================================
// 4. AFTER HOURS DICE — a couples' dice game.
// Two dice: an action and a setting, drawn from the chosen intensity deck.
// A veto is always free — that is a mechanic, not a footnote.
// ======================================================================

export type DiceIntensity = "warm" | "hot" | "scorching";

export interface DiceDeck {
  actions: string[];
  settings: string[];
}

export const DICE_DECKS: Record<DiceIntensity, DiceDeck> = {
  warm: {
    actions: [
      "Slow-dance together",
      "Trade back rubs",
      "Feed each other something sweet",
      "Take turns giving compliments — the specific kind",
      "Hold a staring contest; the loser owes a kiss",
      "Brush each other's hair",
      "Read each other a favorite passage out loud",
      "Trade foot rubs",
    ],
    settings: [
      "in the kitchen",
      "on the couch, under one blanket",
      "by candlelight",
      "with your favorite playlist on",
      "in front of the fireplace (or a video of one)",
      "out on the porch or balcony",
      "in the bath — bubbles mandatory",
      "with both phones in another room",
    ],
  },
  hot: {
    actions: [
      "Kiss like it's the first time — for a full minute",
      "One partner describes a fantasy; the other just listens",
      "Trade massages with the good oil",
      "A slow tease: one song, one item of clothing, dealer's choice",
      "Blindfold one partner and lead a taste tour — fruit, chocolate, ice",
      "Trace words on each other's backs; guess the word",
      "Recreate your first kiss — then improve on it",
      "Whisper the plan for later into each other's ear",
    ],
    settings: [
      "in the bedroom, door locked",
      "with the lights low and the music slower",
      "in a bubble bath built for two",
      "on the good sheets",
      "in the living room, curtains drawn",
      "somewhere with a mirror nearby",
      "in the guest room — pretend it's a hotel",
      "starting exactly at midnight",
    ],
  },
  scorching: {
    actions: [
      "Open the boundaries checklist: pick a 'maybe' you share and talk it through first",
      "One partner gives the orders for the next ten minutes — within your list",
      "Finally try the thing you both marked 'yes' but haven't done yet",
      "A full slow burn: thirty minutes, no rushing, check-ins welcome",
      "Trade your boldest 'someday' ideas — no acting, just honesty",
      "Take turns being completely in charge, ten minutes each",
      "Write tonight's plan on paper, seal it, and open it after dinner",
      "End the night with aftercare on purpose: water, warmth, and words",
    ],
    settings: [
      "with the safeword agreed and the door locked",
      "after a proper date — dress up for it",
      "in a hotel room (real or roleplayed)",
      "with nothing scheduled tomorrow morning",
      "candles, playlist, phones off — the full production",
      "wherever the dice say — you rolled them",
      "with the checklist open on the nightstand",
      "for as long as it takes — no clock-watching",
    ],
  },
};

export interface DiceRoll {
  action: string;
  setting: string;
  actionIndex: number;
  settingIndex: number;
}

export function rollAfterHours(intensity: DiceIntensity, rng: () => number = Math.random): DiceRoll {
  const deck = DICE_DECKS[intensity];
  const pick = (n: number) => Math.min(n - 1, Math.max(0, Math.floor(rng() * n)));
  const actionIndex = pick(deck.actions.length);
  const settingIndex = pick(deck.settings.length);
  return { action: deck.actions[actionIndex], setting: deck.settings[settingIndex], actionIndex, settingIndex };
}

// ======================================================================
// 5. THE 18+ GATE KIT — a drop-in age gate for a creator's OWN site.
// Self-declaration is a norm and an expectation, not legal age
// verification — the generated code says so in its own comments.
// ======================================================================

export interface GateOptions {
  siteName: string;
  mode: "checkbox" | "dob";
  rememberDays: number;
  redirectUrl: string;
}

export const DEFAULT_GATE_OPTIONS: GateOptions = {
  siteName: "My Site",
  mode: "checkbox",
  rememberDays: 30,
  redirectUrl: "https://www.google.com",
};

function gateJsCore(o: GateOptions): string {
  const key = "age-gate-ok";
  const rememberMs = Math.max(0, Math.round(o.rememberDays)) * 86400000;
  if (o.mode === "checkbox") {
    return [
      `  var KEY = ${JSON.stringify(key)};`,
      `  var REMEMBER_MS = ${rememberMs};`,
      `  function isRemembered() {`,
      `    try { var t = Number(localStorage.getItem(KEY)); return t > 0 && (Date.now() - t) < REMEMBER_MS; } catch (e) { return false; }`,
      `  }`,
      `  enterBtn.addEventListener("click", function () {`,
      `    if (!confirmBox.checked) { msg.textContent = "Please confirm that you are 18 or older."; return; }`,
      `    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}`,
      `    gate.remove();`,
      `  });`,
    ].join("\n");
  }
  return [
    `  var KEY = ${JSON.stringify(key)};`,
    `  var REMEMBER_MS = ${rememberMs};`,
    `  function isRemembered() {`,
    `    try { var t = Number(localStorage.getItem(KEY)); return t > 0 && (Date.now() - t) < REMEMBER_MS; } catch (e) { return false; }`,
    `  }`,
    `  enterBtn.addEventListener("click", function () {`,
    `    if (!dobInput.value) { msg.textContent = "Please enter your date of birth."; return; }`,
    `    var dob = new Date(dobInput.value + "T00:00:00");`,
    `    var cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 18);`,
    `    if (isNaN(dob.getTime()) || dob > cutoff) { window.location.href = REDIRECT; return; }`,
    `    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}`,
    `    gate.remove();`,
    `  });`,
  ].join("\n");
}

function gateControlsHtml(o: GateOptions, indent: string): string {
  if (o.mode === "checkbox") {
    return [
      `${indent}<label style="display:block;margin:16px 0;font-size:14px;">`,
      `${indent}  <input type="checkbox" id="age-gate-confirm"> I confirm that I am 18 years of age or older.`,
      `${indent}</label>`,
    ].join("\n");
  }
  return [
    `${indent}<label style="display:block;margin:16px 0;font-size:14px;">`,
    `${indent}  Date of birth<br>`,
    `${indent}  <input type="date" id="age-gate-dob" style="margin-top:6px;padding:8px;font-size:15px;">`,
    `${indent}</label>`,
  ].join("\n");
}

/** Output 1: a standalone HTML/JS snippet — paste before </body> on any page. */
export function buildGateHtml(o: GateOptions): string {
  const name = o.siteName || "My Site";
  return [
    `<!-- 18+ age gate for ${name} — generated with VELVET ROPE on lousuper.dev.`,
    `     Self-declaration gate: it sets an expectation and keeps honest visitors`,
    `     honest. It is NOT legal age verification (that requires ID-based services). -->`,
    `<div id="age-gate" style="position:fixed;inset:0;z-index:99999;background:rgba(10,4,8,0.94);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;">`,
    `  <div style="background:#1a0a12;color:#fdf2f5;max-width:420px;width:92%;border:2px solid #ff2d55;border-radius:16px;padding:28px;text-align:center;">`,
    `    <p style="letter-spacing:0.25em;font-size:11px;color:#ff2d55;font-weight:700;">ADULTS ONLY · 18+</p>`,
    `    <h2 style="margin:10px 0;">${name} is for adults</h2>`,
    `    <p style="font-size:14px;line-height:1.5;color:#d8c3cb;">This site contains material intended for adults. Please confirm you are of legal age to enter.</p>`,
    gateControlsHtml(o, "    "),
    `    <p id="age-gate-msg" style="min-height:18px;font-size:13px;color:#ff8fab;"></p>`,
    `    <button id="age-gate-enter" type="button" style="background:#ff2d55;color:#fff;border:0;border-radius:8px;padding:12px 26px;font-size:15px;font-weight:700;cursor:pointer;">Enter</button>`,
    `    <p style="margin-top:14px;font-size:13px;"><a href="${o.redirectUrl}" style="color:#c9a0ae;">I am under 18 — take me back</a></p>`,
    `  </div>`,
    `</div>`,
    `<script>`,
    `(function () {`,
    `  var gate = document.getElementById("age-gate");`,
    `  var enterBtn = document.getElementById("age-gate-enter");`,
    `  var msg = document.getElementById("age-gate-msg");`,
    o.mode === "checkbox"
      ? `  var confirmBox = document.getElementById("age-gate-confirm");`
      : `  var dobInput = document.getElementById("age-gate-dob");`,
    `  var REDIRECT = ${JSON.stringify(o.redirectUrl)};`,
    gateJsCore(o),
    `  if (isRemembered()) gate.remove();`,
    `})();`,
    `</script>`,
  ].join("\n");
}

/** Output 2: a React component (inline styles, no CSS file needed). */
export function buildGateReact(o: GateOptions): string {
  const name = o.siteName || "My Site";
  const rememberMs = Math.max(0, Math.round(o.rememberDays)) * 86400000;
  const control =
    o.mode === "checkbox"
      ? [
          `          <label style={{ display: "block", margin: "16px 0", fontSize: 14 }}>`,
          `            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />{" "}`,
          `            I confirm that I am 18 years of age or older.`,
          `          </label>`,
        ].join("\n")
      : [
          `          <label style={{ display: "block", margin: "16px 0", fontSize: 14 }}>`,
          `            Date of birth<br />`,
          `            <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} style={{ marginTop: 6, padding: 8, fontSize: 15 }} />`,
          `          </label>`,
        ].join("\n");
  const stateLine =
    o.mode === "checkbox" ? `  const [confirmed, setConfirmed] = useState(false);` : `  const [dob, setDob] = useState("");`;
  const enterLogic =
    o.mode === "checkbox"
      ? [
          `    if (!confirmed) { setMsg("Please confirm that you are 18 or older."); return; }`,
          `    try { localStorage.setItem(KEY, String(Date.now())); } catch {}`,
          `    setOpen(false);`,
        ].join("\n")
      : [
          `    if (!dob) { setMsg("Please enter your date of birth."); return; }`,
          `    const born = new Date(dob + "T00:00:00");`,
          `    const cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 18);`,
          `    if (isNaN(born.getTime()) || born > cutoff) { window.location.href = REDIRECT; return; }`,
          `    try { localStorage.setItem(KEY, String(Date.now())); } catch {}`,
          `    setOpen(false);`,
        ].join("\n");
  return [
    `// 18+ age gate for ${name} — generated with VELVET ROPE on lousuper.dev.`,
    `// Self-declaration gate: sets an expectation, keeps honest visitors honest.`,
    `// It is NOT legal age verification (that requires ID-based services).`,
    `"use client";`,
    ``,
    `import { useState } from "react";`,
    ``,
    `const KEY = "age-gate-ok";`,
    `const REMEMBER_MS = ${rememberMs}; // ${Math.max(0, Math.round(o.rememberDays))} days`,
    `const REDIRECT = ${JSON.stringify(o.redirectUrl)};`,
    ``,
    `export function AgeGate({ children }: { children: React.ReactNode }) {`,
    `  const [open, setOpen] = useState(() => {`,
    `    try { const t = Number(localStorage.getItem(KEY)); return !(t > 0 && Date.now() - t < REMEMBER_MS); } catch { return true; }`,
    `  });`,
    stateLine,
    `  const [msg, setMsg] = useState("");`,
    ``,
    `  function enter() {`,
    enterLogic,
    `  }`,
    ``,
    `  if (!open) return <>{children}</>;`,
    `  return (`,
    `    <>`,
    `      <div style={{ position: "fixed", inset: 0, zIndex: 99999, background: "rgba(10,4,8,0.94)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui, sans-serif" }}>`,
    `        <div style={{ background: "#1a0a12", color: "#fdf2f5", maxWidth: 420, width: "92%", border: "2px solid #ff2d55", borderRadius: 16, padding: 28, textAlign: "center" }}>`,
    `          <p style={{ letterSpacing: "0.25em", fontSize: 11, color: "#ff2d55", fontWeight: 700 }}>ADULTS ONLY · 18+</p>`,
    `          <h2 style={{ margin: "10px 0" }}>${name} is for adults</h2>`,
    `          <p style={{ fontSize: 14, lineHeight: 1.5, color: "#d8c3cb" }}>This site contains material intended for adults. Please confirm you are of legal age to enter.</p>`,
    control,
    `          <p style={{ minHeight: 18, fontSize: 13, color: "#ff8fab" }}>{msg}</p>`,
    `          <button type="button" onClick={enter} style={{ background: "#ff2d55", color: "#fff", border: 0, borderRadius: 8, padding: "12px 26px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Enter</button>`,
    `          <p style={{ marginTop: 14, fontSize: 13 }}><a href={REDIRECT} style={{ color: "#c9a0ae" }}>I am under 18 — take me back</a></p>`,
    `        </div>`,
    `      </div>`,
    `      {children}`,
    `    </>`,
    `  );`,
    `}`,
  ].join("\n");
}

/** Output 3: a single vanilla JS file — zero CSS, zero HTML to paste; all styling is done from JS. */
export function buildGateScript(o: GateOptions): string {
  const name = o.siteName || "My Site";
  return [
    `// 18+ age gate for ${name} — generated with VELVET ROPE on lousuper.dev.`,
    `// Vanilla JS, zero CSS, zero HTML to paste: include with <script src="age-gate.js" defer></script>.`,
    `// Self-declaration gate: sets an expectation, keeps honest visitors honest.`,
    `// It is NOT legal age verification (that requires ID-based services).`,
    `(function () {`,
    `  var REDIRECT = ${JSON.stringify(o.redirectUrl)};`,
    `  var SITE = ${JSON.stringify(name)};`,
    `  var gate = document.createElement("div");`,
    `  gate.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(10,4,8,0.94);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;";`,
    `  var card = document.createElement("div");`,
    `  card.style.cssText = "background:#1a0a12;color:#fdf2f5;max-width:420px;width:92%;border:2px solid #ff2d55;border-radius:16px;padding:28px;text-align:center;";`,
    `  var kicker = document.createElement("p");`,
    `  kicker.textContent = "ADULTS ONLY · 18+";`,
    `  kicker.style.cssText = "letter-spacing:0.25em;font-size:11px;color:#ff2d55;font-weight:700;";`,
    `  var title = document.createElement("h2");`,
    `  title.textContent = SITE + " is for adults";`,
    `  var blurb = document.createElement("p");`,
    `  blurb.textContent = "This site contains material intended for adults. Please confirm you are of legal age to enter.";`,
    `  blurb.style.cssText = "font-size:14px;line-height:1.5;color:#d8c3cb;";`,
    o.mode === "checkbox"
      ? [
          `  var label = document.createElement("label");`,
          `  label.style.cssText = "display:block;margin:16px 0;font-size:14px;";`,
          `  var confirmBox = document.createElement("input");`,
          `  confirmBox.type = "checkbox";`,
          `  label.appendChild(confirmBox);`,
          `  label.appendChild(document.createTextNode(" I confirm that I am 18 years of age or older."));`,
        ].join("\n")
      : [
          `  var label = document.createElement("label");`,
          `  label.style.cssText = "display:block;margin:16px 0;font-size:14px;";`,
          `  label.appendChild(document.createTextNode("Date of birth"));`,
          `  label.appendChild(document.createElement("br"));`,
          `  var dobInput = document.createElement("input");`,
          `  dobInput.type = "date";`,
          `  dobInput.style.cssText = "margin-top:6px;padding:8px;font-size:15px;";`,
          `  label.appendChild(dobInput);`,
        ].join("\n"),
    `  var msg = document.createElement("p");`,
    `  msg.style.cssText = "min-height:18px;font-size:13px;color:#ff8fab;";`,
    `  var enterBtn = document.createElement("button");`,
    `  enterBtn.type = "button";`,
    `  enterBtn.textContent = "Enter";`,
    `  enterBtn.style.cssText = "background:#ff2d55;color:#fff;border:0;border-radius:8px;padding:12px 26px;font-size:15px;font-weight:700;cursor:pointer;";`,
    `  var leave = document.createElement("p");`,
    `  var leaveLink = document.createElement("a");`,
    `  leaveLink.href = REDIRECT;`,
    `  leaveLink.textContent = "I am under 18 — take me back";`,
    `  leaveLink.style.cssText = "color:#c9a0ae;font-size:13px;";`,
    `  leave.appendChild(leaveLink);`,
    `  card.append(kicker, title, blurb, label, msg, enterBtn, leave);`,
    `  gate.appendChild(card);`,
    gateJsCore(o),
    `  if (!isRemembered()) document.body.appendChild(gate);`,
    `})();`,
  ].join("\n");
}
