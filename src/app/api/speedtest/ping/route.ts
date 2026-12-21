// FULL THROTTLE latency probe: answer as fast and as small as possible.
export async function GET() {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
