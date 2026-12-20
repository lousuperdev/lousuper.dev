# lousuper.dev — the toolbox for people who build

**lousuper.dev** (lousuper.dev) is a large, free, multi-discipline toolbox for developers,
IT admins, DevOps/SRE engineers, web builders, data professionals, QA testers,
and security practitioners. Every tool runs entirely in the visitor's browser —
no accounts, no uploads, no tracking of tool data.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

## Commands

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Development server with hot reload            |
| `npm run build`     | Production build (all tool pages prerendered) |
| `npm run start`     | Serve the production build                    |
| `npm test`          | Vitest unit tests for the tool logic          |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`)             |
| `npm run lint`      | ESLint                                        |

The acceptance bar for any change: **tests, typecheck, lint, and build all pass.**

## Architecture

```
src/
  app/
    page.tsx              Homepage: search, favorites, recents, workshops
    tools/[slug]/page.tsx One route for every tool (statically generated)
    request/page.tsx      Tool request board (browser-local in phase 1)
    layout.tsx            Header, footer, Command-K palette mount
  components/
    CommandPalette.tsx    Ctrl/⌘-K tool launcher
    ToolPage.tsx          Per-tool page shell (favorite toggle, recents)
    ui.tsx                Shared primitives (buttons, fields, stat grids)
    tools/                One component per tool, grouped in group-a…e.tsx
  lib/
    registry.ts           THE catalog: every tool as data (slug, name,
                          category, description, keywords)
    useLocalTools.ts      localStorage-backed state (favorites, recents,
                          requests) via useSyncExternalStore
    tools/                Pure, testable logic per tool family:
      json.ts             format/validate, JSON↔CSV, JSON→TypeScript
      text.ts             Base64/URL, text stats, lorem, line diff
      generators.ts       UUID, passwords, hashing, hash ID, strength
      web.ts              JWT, cron, semver, color math
      network.ts          IPv4 subnet math
      sql.ts              SQL formatter
      gitignore.ts        .gitignore template library
      security.ts         Email header analysis, IOC extraction, CSP
tests/
  tools.test.ts           Unit tests for the logic above + catalog integrity
```

### Design principles

- **Logic is separate from UI.** Tool behavior lives in pure functions under
  `src/lib/tools/` so it can be unit-tested without a browser.
- **The registry is plain serializable data.** In phase 2 it moves behind a
  database/API (accounts, ratings, submissions) without reshaping — nothing in
  the current design blocks that.
- **Client-side by default.** Tools process data locally; the site works with
  JavaScript-driven interactivity but ships static HTML for every tool page.
- **Privacy is a feature.** Nothing a visitor types into a tool leaves their
  machine. This is stated on every tool page and must stay true.

## Adding a tool

1. Write the logic as pure functions in `src/lib/tools/` (or reuse existing ones).
2. Add unit tests in `tests/tools.test.ts`.
3. Build the UI component in the appropriate `src/components/tools/group-*.tsx`
   file (or a new group file) using the shared primitives in `components/ui.tsx`.
4. Register the component in `src/components/tools/index.ts`.
5. Add the catalog entry to `TOOLS` in `src/lib/registry.ts` with a category,
   a one-line description, and search keywords.
6. Run `npm test && npm run typecheck && npm run lint && npm run build`.

The catalog-integrity test fails if a registry slug has no component, so a
half-registered tool cannot slip through.

## Workshops

Tools are grouped into workshops by audience: Developers, IT Admins,
DevOps & SRE, Web, Data, QA & Testing, Security Lab, AI & ML,
Mobile/Game/IoT, and Creators. See `ROADMAP.md` for the expansion plan
toward 250+ tools and the staged community plan.

## License

MIT — see `LICENSE`.
