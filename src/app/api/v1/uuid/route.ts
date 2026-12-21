import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { badRequest, json, rateLimit } from "../ratelimit";

// OPEN KITCHEN: GET /api/v1/uuid?count=n — bulk UUID v4 values (1..100).
export async function GET(request: NextRequest) {
  const limited = rateLimit(request, "uuid");
  if (limited) return limited;

  const raw = request.nextUrl.searchParams.get("count");
  let count = 1;
  if (raw !== null) {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return badRequest('Query parameter "count" must be a number.');
    }
    count = Math.min(100, Math.max(1, Math.floor(parsed)));
  }

  return json({
    api: "OPEN KITCHEN",
    tool: "UUID Generator",
    codename: "SNOWFLAKE",
    count,
    uuids: Array.from({ length: count }, () => randomUUID()),
  });
}
