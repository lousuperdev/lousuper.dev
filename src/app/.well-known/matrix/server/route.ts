// Matrix server discovery — served at /.well-known/matrix/server.
// Delegates federation for the lousuper.dev server name (identities like
// @louis:lousuper.dev) to the homeserver host on the standard HTTPS port.
export function GET() {
  return Response.json({ "m.server": "matrix.lousuper.dev:443" });
}
