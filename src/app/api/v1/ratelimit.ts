import type { NextRequest } from "next/server";

// OPEN KITCHEN shared rate limiter: in-memory, per IP per endpoint.
// 120 requests per minute. State lives in this module instance only —
// it resets on restart and is not shared across server instances,
// which is fine for a small same-origin utility API.

const LIMIT = 120;
const WINDOW_MS = 60_000;

interface Bucket {
  count: number;
  windowStart: number;
}

const buckets = new Map<string, Bucket>();

export function clientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  return (
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Returns a 429 Response when the caller is over the limit for this
 * endpoint, or null when the request may proceed.
 */
export function rateLimit(
  request: NextRequest,
  endpoint: string
): Response | null {
  const key = `${clientIp(request)}:${endpoint}`;
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now - bucket.windowStart >= WINDOW_MS) {
    buckets.set(key, { count: 1, windowStart: now });
    return null;
  }

  bucket.count += 1;
  if (bucket.count <= LIMIT) return null;

  const retryAfter = Math.max(
    1,
    Math.ceil((bucket.windowStart + WINDOW_MS - now) / 1000)
  );
  return Response.json(
    {
      api: "OPEN KITCHEN",
      error: `Rate limit exceeded: ${LIMIT} requests per minute per IP per endpoint.`,
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(retryAfter),
      },
    }
  );
}

export function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function badRequest(error: string): Response {
  return json({ api: "OPEN KITCHEN", error }, 400);
}

export async function readJsonBody(
  request: NextRequest
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}
