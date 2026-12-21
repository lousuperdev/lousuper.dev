// THE HANDOFF — meeting-point rooms for the quick signaling mode.
//
// This is the ONLY server-side piece of the Handoff tool, and it is
// deliberately tiny: it holds two small text blobs (an SDP offer and an
// SDP answer) in memory so two browsers can find each other, then it
// forgets them. It never sees a file name, a file size, or a single byte
// of any file — those travel only over the encrypted peer connection.
//
// State lives in this module instance only: rooms vanish on restart and
// are not shared across server instances. That is fine by design — a
// room lives for ten minutes at most, and the manual copy-paste mode
// exists for anyone who wants no meeting point at all.

import { generateRoomCode, normalizeRoomCode } from "@/lib/tools/handoff";

/** Rooms self-destruct this long after creation, answered or not. */
export const ROOM_TTL_MS = 10 * 60 * 1000;

/** An SDP with its ICE candidates is a few KB; this cap is generous and
    exists so the endpoint can't be used as a free text dump. */
export const MAX_SIGNAL_CHARS = 64 * 1024;

export interface HandoffRoom {
  code: string;
  createdAt: number;
  offer: string | null;
  answer: string | null;
}

const rooms = new Map<string, HandoffRoom>();

export function sweepRooms(now: number): void {
  for (const [code, room] of rooms) {
    if (now - room.createdAt >= ROOM_TTL_MS) rooms.delete(code);
  }
}

export function createRoom(
  now: number,
  random: () => number = Math.random
): HandoffRoom {
  sweepRooms(now);
  let code = generateRoomCode(random);
  // Collisions are vanishingly unlikely (31^6) but free to avoid.
  while (rooms.has(code)) code = generateRoomCode(random);
  const room: HandoffRoom = { code, createdAt: now, offer: null, answer: null };
  rooms.set(code, room);
  return room;
}

export function getRoom(rawCode: string, now: number): HandoffRoom | null {
  const code = normalizeRoomCode(rawCode);
  if (!code) return null;
  sweepRooms(now);
  return rooms.get(code) ?? null;
}

export type SetSignalResult = "ok" | "missing" | "conflict" | "too-large";

export function setSignal(
  rawCode: string,
  kind: "offer" | "answer",
  sdp: string,
  now: number
): SetSignalResult {
  if (sdp.length > MAX_SIGNAL_CHARS) return "too-large";
  const room = getRoom(rawCode, now);
  if (!room) return "missing";
  if (room[kind] !== null) return "conflict";
  room[kind] = sdp;
  return "ok";
}

export function closeRoom(rawCode: string): boolean {
  const code = normalizeRoomCode(rawCode);
  if (!code) return false;
  return rooms.delete(code);
}

/** Live room count — used by tests; also a fair health signal. */
export function roomCount(now: number): number {
  sweepRooms(now);
  return rooms.size;
}
