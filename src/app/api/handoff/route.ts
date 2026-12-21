import type { NextRequest } from "next/server";
import { rateLimit } from "../v1/ratelimit";
import { createRoom, ROOM_TTL_MS } from "./rooms";

// THE HANDOFF meeting point: POST creates a signaling room and returns
// its code. The room holds nothing but two SDP text blobs (see
// ./[code]/route.ts) and self-destructs after ROOM_TTL_MS. File bytes,
// file names, and file sizes never come anywhere near this endpoint —
// they travel only over the encrypted peer connection it introduces.

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, "handoff-create");
  if (limited) return limited;

  const now = Date.now();
  const room = createRoom(now);
  return Response.json(
    { code: room.code, expiresAt: now + ROOM_TTL_MS },
    { headers: { "Cache-Control": "no-store" } }
  );
}
