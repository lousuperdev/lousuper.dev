import type { NextRequest } from "next/server";
import { rateLimit } from "../../v1/ratelimit";
import { closeRoom, getRoom, setSignal, MAX_SIGNAL_CHARS } from "../rooms";

// THE HANDOFF meeting point, per-room:
//   GET    — both browsers poll this: has the offer/answer landed yet?
//   POST   — { kind: "offer" | "answer", sdp } deposits one signal blob.
//   DELETE — either side tears the room down once connected (or done).
//
// Trust surface, stated plainly: this endpoint can see the two SDP
// blobs, which include the browsers' network addresses (that is what an
// SDP is FOR), plus the request IPs and timing any web server sees.
// Blobs live in memory only, are capped at MAX_SIGNAL_CHARS, are never
// logged or persisted, and die with the room after ten minutes. Nothing
// about any file — name, size, or content — ever passes through here.

const NO_STORE = { "Cache-Control": "no-store" } as const;

function notFound() {
  return Response.json(
    { error: "No such room — it may have expired (rooms live ten minutes) or the code is mistyped." },
    { status: 404, headers: NO_STORE }
  );
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const limited = rateLimit(request, "handoff-poll");
  if (limited) return limited;

  const { code } = await params;
  const room = getRoom(code, Date.now());
  if (!room) return notFound();

  return Response.json(
    {
      status: room.answer ? "answered" : room.offer ? "offered" : "waiting",
      offer: room.offer,
      answer: room.answer,
    },
    { headers: NO_STORE }
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const limited = rateLimit(request, "handoff-signal");
  if (limited) return limited;

  const { code } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be JSON." },
      { status: 400, headers: NO_STORE }
    );
  }
  const { kind, sdp } = (body ?? {}) as { kind?: unknown; sdp?: unknown };
  if (kind !== "offer" && kind !== "answer") {
    return Response.json(
      { error: 'Field "kind" must be "offer" or "answer".' },
      { status: 400, headers: NO_STORE }
    );
  }
  if (typeof sdp !== "string" || !sdp.startsWith("v=0")) {
    return Response.json(
      { error: 'Field "sdp" must be an SDP string.' },
      { status: 400, headers: NO_STORE }
    );
  }
  if (sdp.length > MAX_SIGNAL_CHARS) {
    return Response.json(
      { error: "Signal is too large." },
      { status: 413, headers: NO_STORE }
    );
  }

  const result = setSignal(code, kind, sdp, Date.now());
  if (result === "missing") return notFound();
  if (result === "conflict") {
    return Response.json(
      { error: `This room already has its ${kind}. Start a new handoff for a new connection.` },
      { status: 409, headers: NO_STORE }
    );
  }
  return Response.json({ ok: true }, { headers: NO_STORE });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  closeRoom(code);
  return Response.json({ ok: true }, { headers: NO_STORE });
}
