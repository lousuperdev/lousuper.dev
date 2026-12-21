import { NextResponse } from "next/server";
import { recordSearchServer } from "@/lib/searchStatsStore";

// Search intelligence intake (see src/lib/searchStats.ts for the privacy
// contract). Accepts ONLY { q, n }: the normalized query text and its
// result count. Anything else in the body is ignored — no IP, user agent,
// or identifier is read from the request or stored, ever.

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const data = (await request.json().catch(() => null)) as { q?: unknown; n?: unknown } | null;
    if (!data || typeof data.q !== "string") {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const n = typeof data.n === "number" ? data.n : 0;
    await recordSearchServer(data.q, n);
    return NextResponse.json({ ok: true });
  } catch {
    // Recording is best-effort; a stats failure must never surface as a
    // site error.
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
