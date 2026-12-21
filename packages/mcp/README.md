# OPEN SESAME — the lousuper.dev MCP server

A minimal [Model Context Protocol](https://modelcontextprotocol.io) stdio
server for the lousuper.dev toolbox. It is implemented by hand with plain
JSON-RPC 2.0 over stdin/stdout — no MCP SDK, no runtime dependencies —
speaking protocol version `2024-11-05`.

## Tools

| Tool | What it does |
| --- | --- |
| `hash_text` | SHA-256 hex digest of a text string. |
| `generate_uuid` | One or more UUID v4 values (count 1–100). |
| `password_strength` | Simple entropy estimate (bits) plus a plain-English verdict. Passwords are processed locally and never stored or sent anywhere. |

## Build and run

```sh
npm install   # TypeScript only — there are no runtime dependencies
npm run build
npm start     # node dist/server.js
```

## Use with an MCP client

Point any MCP client at the built server over stdio, for example:

```json
{
  "mcpServers": {
    "lousuper.dev": {
      "command": "node",
      "args": ["/path/to/lousuper.dev/packages/mcp/dist/server.js"]
    }
  }
}
```

## Smoke test

```sh
printf '%s\n%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  | node dist/server.js
```

You should get back one JSON-RPC response per line: the initialize result
(with `serverInfo.name` of `lousuper.dev`) and the three-tool list.

MIT licensed.
