import type { NextRequest } from "next/server";

// MIRROR MIRROR backend: report what this server sees in the request.
// Reading request headers keeps this handler dynamic per-request.
export async function GET(request: NextRequest) {
  const headers = request.headers;
  const forwardedFor = headers.get("x-forwarded-for");
  const ip =
    forwardedFor?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    "not visible (no forwarding headers — likely a direct/local connection)";

  const interesting = [
    "user-agent",
    "accept",
    "accept-language",
    "accept-encoding",
    "referer",
    "sec-ch-ua",
    "sec-ch-ua-platform",
    "sec-ch-ua-mobile",
    "dnt",
  ];
  const seen: Record<string, string> = {};
  for (const name of interesting) {
    const value = headers.get(name);
    if (value) seen[name] = value;
  }

  return Response.json(
    {
      ip,
      forwardedFor: forwardedFor ?? undefined,
      method: request.method,
      headers: seen,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
