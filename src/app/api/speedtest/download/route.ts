import type { NextRequest } from "next/server";

// FULL THROTTLE download leg: stream exactly N bytes of random data.
// Sizes are clamped so the endpoint can't be turned into a firehose.
const MAX_BYTES = 100 * 1024 * 1024; // 100 MB
const CHUNK = 64 * 1024;

export async function GET(request: NextRequest) {
  const requested = Number(request.nextUrl.searchParams.get("bytes") ?? "1000000");
  const total = Number.isFinite(requested) ? Math.min(Math.max(Math.floor(requested), 0), MAX_BYTES) : 0;

  const pool = new Uint8Array(CHUNK);
  // Fill the pool once with random bytes so the payload does not compress.
  for (let offset = 0; offset < CHUNK; offset += 65536) {
    crypto.getRandomValues(pool.subarray(offset, offset + 65536));
  }

  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= total) {
        controller.close();
        return;
      }
      const n = Math.min(CHUNK, total - sent);
      controller.enqueue(n === CHUNK ? pool : pool.subarray(0, n));
      sent += n;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(total),
      "Cache-Control": "no-store",
    },
  });
}
