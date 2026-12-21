// Matrix client discovery — served at /.well-known/matrix/client.
// Tells Matrix clients where the homeserver API lives for
// @…:lousuper.dev accounts. CORS is required: web clients fetch this
// cross-origin during sign-in.
export function GET() {
  return Response.json(
    { "m.homeserver": { base_url: "https://matrix.lousuper.dev" } },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  );
}
