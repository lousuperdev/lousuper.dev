import type { NextRequest } from "next/server";

// FULL THROTTLE upload leg: swallow the request body and report how
// many bytes arrived. The data is throwaway test payload — it is
// counted, never stored.
const MAX_BYTES = 100 * 1024 * 1024; // 100 MB

export async function POST(request: NextRequest) {
  const body = request.body;
  if (!body) return Response.json({ received: 0 });
  const reader = body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return Response.json({ error: "Payload too large for a speed test." }, { status: 413 });
    }
  }
  return Response.json({ received }, { headers: { "Cache-Control": "no-store" } });
}
