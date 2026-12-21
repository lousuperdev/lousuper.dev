import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "API docs — lousuper.dev",
  description:
    "Developer documentation for OPEN KITCHEN, the lousuper.dev public API (no key, 120 requests a minute), and OPEN SESAME, the MCP server that puts the toolbox in your AI client.",
};

const linkClass =
  "text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200";

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-line bg-void p-4 font-display text-xs leading-relaxed text-zinc-200">
      {children}
    </pre>
  );
}

function Endpoint({
  method,
  path,
  codename,
  children,
}: {
  method: string;
  path: string;
  codename: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
      <h3 className="font-display text-base font-bold text-zinc-100">
        <span className="text-cyan-300">{method}</span> {path}{" "}
        <span className="ml-1 rounded-full border border-line bg-pane2 px-2 py-0.5 text-xs font-semibold uppercase tracking-widest text-zinc-400">
          {codename}
        </span>
      </h3>
      <div className="space-y-3 text-sm leading-relaxed text-zinc-400">{children}</div>
    </section>
  );
}

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">
          API docs — OPEN KITCHEN
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          OPEN KITCHEN is the lousuper.dev toolbox with the kitchen door open: a small public JSON
          API over the same utilities the site runs in your browser. No API key, no sign-up, no
          tracking — call it from curl, a script, or a Shortcut. Everything documented on this
          page exists and behaves exactly as written; if it doesn&apos;t, that&apos;s a{" "}
          <Link href="/feedback" className={linkClass}>
            bug
          </Link>
          .
        </p>
      </div>

      <section aria-label="The rules" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">The rules</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
          <li>
            <strong className="text-zinc-100">Base URL:</strong>{" "}
            <code className="font-display text-cyan-200">https://lousuper.dev/api/v1</code>
          </li>
          <li>
            <strong className="text-zinc-100">Auth:</strong> none. There is no key to get, buy, or
            leak.
          </li>
          <li>
            <strong className="text-zinc-100">Rate limit:</strong> 120 requests per minute, per IP,
            per endpoint. Over the limit you get HTTP 429 with a{" "}
            <code className="font-display text-cyan-200">Retry-After</code> header and a JSON error
            body — slow down and it just works again.
          </li>
          <li>
            <strong className="text-zinc-100">Errors:</strong> bad input returns HTTP 400 with{" "}
            <code className="font-display text-cyan-200">
              {'{ "api": "OPEN KITCHEN", "error": "…" }'}
            </code>{" "}
            and a message written for a human. Responses are never cached (
            <code className="font-display text-cyan-200">Cache-Control: no-store</code>).
          </li>
          <li>
            <strong className="text-zinc-100">Privacy:</strong> inputs are processed per-request and
            not stored or logged as content. Don&apos;t send secrets anyway — the browser tools do
            the same jobs without anything leaving your machine.
          </li>
        </ul>
      </section>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-100">Endpoints</h2>

        <Endpoint method="GET" path="/api/v1/uuid" codename="SNOWFLAKE">
          <p>Bulk UUID v4 values. Query parameter <code className="font-display text-cyan-200">count</code> — 1 to 100, default 1, clamped to range.</p>
          <Code>{`curl "https://lousuper.dev/api/v1/uuid?count=3"

{
  "api": "OPEN KITCHEN",
  "tool": "UUID Generator",
  "codename": "SNOWFLAKE",
  "count": 3,
  "uuids": ["…", "…", "…"]
}`}</Code>
        </Endpoint>

        <Endpoint method="POST" path="/api/v1/hash" codename="HASH SLINGER">
          <p>
            SHA digest of a text string, hex-encoded. Body:{" "}
            <code className="font-display text-cyan-200">text</code> (required) and{" "}
            <code className="font-display text-cyan-200">algo</code> — one of SHA-1, SHA-256,
            SHA-384, SHA-512; default SHA-256.
          </p>
          <Code>{`curl -X POST https://lousuper.dev/api/v1/hash \\
  -H "Content-Type: application/json" \\
  -d '{"text": "hello", "algo": "SHA-256"}'

{
  "api": "OPEN KITCHEN",
  "tool": "Hash Generator",
  "codename": "HASH SLINGER",
  "algo": "SHA-256",
  "digest": "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
}`}</Code>
        </Endpoint>

        <Endpoint method="POST" path="/api/v1/base64" codename="BASE JUMPER">
          <p>
            Encode or decode Base64 / Base64URL (UTF-8 aware). Body:{" "}
            <code className="font-display text-cyan-200">text</code> (required),{" "}
            <code className="font-display text-cyan-200">mode</code> —{" "}
            <code className="font-display text-cyan-200">&quot;encode&quot;</code> or{" "}
            <code className="font-display text-cyan-200">&quot;decode&quot;</code> (required), and optional{" "}
            <code className="font-display text-cyan-200">urlSafe</code> boolean. Decode validates
            the alphabet strictly — invalid input is a 400, never a silent mangling.
          </p>
          <Code>{`curl -X POST https://lousuper.dev/api/v1/base64 \\
  -H "Content-Type: application/json" \\
  -d '{"text": "lousuper.dev", "mode": "encode"}'

{
  "api": "OPEN KITCHEN",
  "tool": "Base64 Encoder / Decoder",
  "codename": "BASE JUMPER",
  "mode": "encode",
  "urlSafe": false,
  "result": "bG91c3VwZXIuZGV2"
}`}</Code>
        </Endpoint>

        <Endpoint method="POST" path="/api/v1/validate" codename="DOUBLE CHECK">
          <p>
            Validate a value&apos;s shape. Body:{" "}
            <code className="font-display text-cyan-200">kind</code> — one of{" "}
            <code className="font-display text-cyan-200">json</code>,{" "}
            <code className="font-display text-cyan-200">email</code>,{" "}
            <code className="font-display text-cyan-200">url</code>,{" "}
            <code className="font-display text-cyan-200">semver</code> — and{" "}
            <code className="font-display text-cyan-200">value</code>. Email validation checks
            format only; it does not prove a mailbox exists, and the response says so.
          </p>
          <Code>{`curl -X POST https://lousuper.dev/api/v1/validate \\
  -H "Content-Type: application/json" \\
  -d '{"kind": "semver", "value": "1.4.2-beta.1"}'

{
  "api": "OPEN KITCHEN",
  "tool": "Validator",
  "codename": "DOUBLE CHECK",
  "kind": "semver",
  "valid": true,
  "details": "Major 1, minor 4, patch 2, prerelease beta.1."
}`}</Code>
        </Endpoint>
      </div>

      <section aria-label="OPEN SESAME — the MCP server" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">OPEN SESAME — the MCP server</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          For AI clients, the toolbox also speaks{" "}
          <a href="https://modelcontextprotocol.io" target="_blank" rel="noopener noreferrer" className={linkClass}>
            Model Context Protocol
          </a>
          . OPEN SESAME is a minimal stdio MCP server — hand-rolled JSON-RPC 2.0, protocol version
          2024-11-05, zero runtime dependencies — living in the public repo at{" "}
          <code className="font-display text-cyan-200">packages/mcp</code> (package{" "}
          <code className="font-display text-cyan-200">lousuper.dev-mcp</code>, MIT). It exposes
          three tools:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
          <li>
            <code className="font-display text-cyan-200">hash_text</code> — SHA-256 hex digest of a
            text string.
          </li>
          <li>
            <code className="font-display text-cyan-200">generate_uuid</code> — one or more UUID v4
            values (count 1–100).
          </li>
          <li>
            <code className="font-display text-cyan-200">password_strength</code> — an entropy
            estimate in bits with a plain-English verdict. Passwords are processed locally by the
            server on your machine and never stored or sent anywhere.
          </li>
        </ul>
        <Code>{`# build and run (from the repo)
cd packages/mcp
npm install   # TypeScript only — no runtime dependencies
npm run build
npm start     # node dist/server.js

# point any MCP client at it over stdio:
{
  "mcpServers": {
    "lousuper.dev": {
      "command": "node",
      "args": ["/path/to/lousuper.dev/packages/mcp/dist/server.js"]
    }
  }
}`}</Code>
        <p className="text-sm leading-relaxed text-zinc-400">
          The command-line sibling, COMMAND DECK (package{" "}
          <code className="font-display text-cyan-200">lousuper.dev</code>, MIT), puts the same
          toolbox in a terminal; it lives at{" "}
          <code className="font-display text-cyan-200">packages/cli</code> in the repo.
        </p>
      </section>
    </div>
  );
}
