# COMMAND DECK — the lousuper.dev CLI

The lousuper.dev toolbox on your command line. Every command runs locally
with Node's built-in crypto — no network calls, no tracking, no account.

## Usage

Run it without installing:

```sh
npx lousuper.dev hash hello
```

Or install it globally:

```sh
npm install -g lousuper.dev
lousuper.dev uuid 3
```

## Commands

```sh
# SHA digest (SHA-1, SHA-256, SHA-384, SHA-512; default SHA-256)
lousuper.dev hash hello
lousuper.dev hash hello --algo SHA-512

# Base64 encode / decode (Unicode-safe)
lousuper.dev base64 encode "hello world"
lousuper.dev base64 decode aGVsbG8gd29ybGQ=

# UUID v4 values (count clamped to 1000)
lousuper.dev uuid
lousuper.dev uuid 5

# Strong random password (default length 20)
lousuper.dev password
lousuper.dev password --length 32

# URL slug from any text
lousuper.dev slug "Hello, World! This is a Title"
# → hello-world-this-is-a-title
```

## Development

```sh
npm install
npm run build       # tsc → dist/
npm run typecheck   # tsc --noEmit
node dist/cli.js uuid 2
```

Requires Node.js 18 or newer. MIT licensed.
