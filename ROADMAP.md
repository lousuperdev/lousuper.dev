# lousuper.dev — Roadmap

Deployment (decided): a dedicated Vultr instance running Coolify
(self-hosted, open source) — git-push deploys, preview builds, free
Let's Encrypt certificates, fixed monthly cost. Not Vercel: its free
tier is non-commercial only and Pro pricing floats with usage.
The site never runs on the owner's private estate server.

Domain (decided): the primary domain is **lousuper.dev** (registered
at Porkbun, Dec 2026). lousuper.com — also owned — redirects to it at
deployment, and email stays on lousuper.com via ImprovMX (free tier
covers one domain; lousuper.dev@lousuper.com is already the account address
of record). The public brand/handle is written "lousuper.dev";
platforms that forbid dots in usernames (GitHub, X) use "lousuperdev",
and platforms that allow them (Bluesky — where the domain itself can
be the handle — Instagram, TikTok, YouTube) use "lousuper.dev".

Phase 1 (shipped): the platform — registry-driven catalog, instant search,
Command-K launcher, favorites/recents, request board (browser-local) — plus
27 flagship tools. Everything below builds on that foundation without
reshaping it: the registry is plain data today and becomes a database-backed
API in phase 2.

## Design language — Neon Arcade

The site's look is **Neon Arcade**: the neon editor aesthetic (Synthwave /
Tokyo Night school) — a code editor that wandered into an arcade at midnight.
It is defined in `src/app/globals.css` and the registry's category colors,
and every new surface is built in this language:

- **Palette:** deep indigo-midnight backgrounds (`#0b0620` void, `#0d0a26`
  abyss, indigo panes and hairlines) lit by neon accents — cyan `#22d3ee`,
  magenta `#ff00ff`, violet, green `#34d399`, amber `#fbbf24`. Text contrast
  stays WCAG-safe; neon is for accents, badges, glows, and headers, never
  for body copy.
- **Type:** JetBrains Mono is the display voice — headings, labels, badges,
  numbers — with a clean sans for body text. The interface speaks in code.
- **Texture:** a faint blueprint grid over the page shell, cards built as
  editor "panes" with soft neon glows on hover, gradient washes in section
  headers.
- **Workshop colors:** every workshop owns one neon color, used consistently
  on its cards, badges, and headers — Developers cyan, IT Admins green,
  DevOps & SRE orange, Web pink, Data blue, QA & Testing lime, Security Lab
  magenta, AI & ML coral, Mobile/Game & IoT violet, Creators amber.
- **Terminal touches:** `$` prompts on search, `~/tools/<slug>` breadcrumbs,
  a blinking cursor in the header wordmark.
- **Mobile-first:** the arcade fits in a pocket — fully responsive layouts,
  sane touch targets, no horizontal scroll, verified at phone widths.

## Codename registry

Every app on lousuper.dev gets a fun codename at birth — punchy, playful,
a little mischievous, never corporate. Codenames ship in the product: they
appear as badges on tool cards and tool pages, they are searchable, and
launch posts use them. The best names are saved for the quarterly
flagships. Rule: **no tool ships without a codename, and codenames are
never reused.** New tools are named when their registry entry is created.

| Tool | Codename |
| --- | --- |
| JSON Formatter & Validator | NEAT FREAK |
| JSON → TypeScript | SHAPE SHIFTER |
| JWT Decoder | TOKEN TIGER |
| Regex Tester | WILD CARD |
| Base64 Encoder / Decoder | BASE JUMPER |
| UUID Generator | SNOWFLAKE |
| Timestamp Converter | EPOCH EXPRESS |
| Text Diff Checker | DIFF DETECTIVE |
| .gitignore Generator | THE BOUNCER |
| Semver Checker | VERSION VERDICT |
| Subnet Calculator | NET WEAVER |
| Cron Builder & Explainer | TIME BANDIT |
| URL Encoder / Decoder | ESCAPE ARTIST |
| Color Converter | HUE JOKER |
| Lorem Ipsum Generator | LATIN LOVER |
| CSP Generator | GATEKEEPER |
| JSON ↔ CSV Converter | TABLE TURNER |
| SQL Formatter | CAPS LOCK |
| Password Generator | VAULT VIPER |
| Password Strength Analyzer | MUSCLE METER |
| Hash Generator | HASH SLINGER |
| Hash Identifier | THE LINEUP |
| Email Header Analyzer | MAIL TRAIL |
| IOC Extractor | NEEDLE FINDER |
| Markdown Editor | ROUGH DRAFT |
| Word & Character Counter | WORD HERDER |
| QR Code Generator | QUICK FOX |

Flagship codenames:

| Flagship | Codename |
| --- | --- |
| Private chat builder kit | PARTY LINE |
| Homelab-in-a-Box blueprint kit | BASE CAMP |
| Roast My README | THE HOT SEAT |

Named at birth — committed in the roadmap, shipping in Phase 2/3:

| Tool / product | Workshop / line | Codename |
| --- | --- | --- |
| Error Decoder | Developers (first priority) | PANIC BUTTON |
| API Client | Developers | KNOCK KNOCK |
| CSV Explorer | Data | GRID RUNNER |
| Internet Speed Test | IT Admins | FULL THROTTLE |
| What's My IP | IT Admins | MIRROR MIRROR |
| Palette Generator | Design Lab | RAINBOW FACTORY |
| Contrast Checker | Design Lab | EYE EXAM |
| Gradient Maker | Design Lab | SUNSET MACHINE |
| Favicon Generator | Design Lab | SHRINK RAY |
| Social-Card Maker | Design Lab | CARD SHARK |
| Visual Git Simulator | Learning Arcade | BRANCH MANAGER |
| Regex Adventure | Learning Arcade | PATTERN QUEST |
| Linux Command Trainer | Learning Arcade | SHELL SCHOOL |
| Code-Typing Race | Learning Arcade | KEYBOARD DERBY |
| Browser extension | Distribution | POCKET KNIFE |
| CLI (npm: `lousuper.dev`) | Distribution | COMMAND DECK |
| Free public API | Distribution | OPEN KITCHEN |
| Weekly Ship Log | Retention | CAPTAIN'S LOG |
| MCP server | Distribution | OPEN SESAME |
| Embeddable tools | Distribution | STICKER PACK |
| Desktop app (Tauri) | Distribution | TOOLBELT |
| Deploy-your-own kit | Distribution | SEED PACKET |
| Public status page | Robustness | PULSE CHECK |
| Off-box encrypted backups | Robustness | LIFEBOAT |
| Guru Guides | Content engine | FIELD GUIDE |
| Interactive role roadmaps | Content engine | QUEST MAP |
| 24 Days of Tools | Events | THE COUNTDOWN |
| Monthly build challenges | Events | THE GAUNTLET |

## Phase 2 — accounts + catalog growth to ~120 tools

- Accounts (email + OAuth), synced favorites and workspaces.
- Registry served from a database; tool pages generated from it.
- Ratings per tool (feeds the Community Stage A board below).
- New tools, by workshop. First build of the phase is the **Error Decoder**
  (codename: PANIC BUTTON) — paste a stack trace or error message, get a
  plain-English explanation of what broke, why, and the likely fix. It is
  the single most-requested shape of help in developer life, so it jumps
  the queue ahead of everything else in this phase.

**Developers** — Error Decoder (first priority, above), in-browser API
client, YAML↔JSON, TOML converter, HTML entity encoder, string case
converter, line sorter/deduper, slug generator, code screenshot tool, HTTP
status code reference, chmod calculator, environment variable linter,
API mock server (ephemeral), WebSocket tester, GraphQL formatter.

**IT Admins** — Internet speed test, What's My IP, DNS lookup, WHOIS lookup,
port reference, MAC address lookup, user-agent parser, SSL/TLS certificate
checker, HTTP header checker, ping/traceroute visualizers (server-assisted),
password policy generator, Active Directory timestamp converter, file
permissions calculator, log tail/search.

**DevOps & SRE** — Docker Compose generator/validator, Kubernetes manifest
snippets, systemd unit generator, nginx config generator, .env validator,
uptime/SLA calculator, status page (self-hosted), Terraform snippet library,
GitHub Actions workflow generator, backup retention calculator.

**Web** — Flexbox/grid playgrounds, SVG optimizer, image
compressor/converter, Open Graph preview, meta tag generator, robots.txt
generator, sitemap generator, viewport/responsive tester, font pairing
explorer. (The design-flavored tools that used to sit here — gradients,
favicons, contrast — moved to the Design Lab workshop below, where they
belong.)

**Design Lab** — A workshop of its own for the visual side of shipping:
palette generator, contrast checker, gradient maker, favicon generator,
social-card maker. Every output is exportable (CSS variables, SVG, PNG)
and every tool teaches the rule it is applying while you use it.

**Learning Arcade** — Tools that teach by playing: a visual Git simulator
(watch branches merge, rebase, and occasionally catch fire — safely),
a regex adventure game, a Linux command trainer with progressive drills,
and a code-typing race. Finishing a track earns a badge on your profile
(Stage B) and, more importantly, the skill.

**Data** — CSV Explorer (open a CSV like a spreadsheet: sort, filter,
search, and chart it in place), SQL query builder, CSV cleaner/deduper,
Excel formula helper, JSON path tester, data anonymizer, chart builder,
unit converter suite, number base converter, date calculator, statistics
calculator.

**QA & Testing** — Test data generator (names, addresses, payments-safe test
cards), test case template builder, bug report builder, screenshot diff,
load-test planner, browser/device matrix reference, checklist library.

**Security Lab (defensive only)** — TLS configuration checker, security
headers analyzer, password policy auditor, phishing URL analyzer (static
heuristics), log anomaly highlighter, CVE lookup, secure config checklists
(CIS-style), file hash lookup links, encryption playground (AES-GCM in
browser). No offensive tooling: no exploitation, credential attacks,
brute force, phishing kits, or target scanning — ever.

**AI & ML** — Token counter, prompt library, model comparison sheets,
dataset format converters (JSONL/CSV), embedding visualizer, local-model
setup guides, cost calculators.

**Mobile, Game & IoT** — App icon generator, deep-link builder, device
resolution reference, game math calculators (probability, XP curves),
MQTT topic tester, sensor unit converters, release checklist library.

**Creators** — Social image resizer, subtitle (SRT/VTT) converter, podcast
chapter formatter, color palette exporter, headline analyzer, UTM builder,
link-in-bio page generator.

**Freelancers & Indie** — Invoice generator, hourly/project rate
calculator, proposal builder, contract & SOW template library, late-fee
calculator, expense tracker, client intake form builder, portfolio page
generator, testimonial collector.

**Gamers & Streamers** — Mouse sensitivity converter (cross-game),
FOV calculator, aim trainer, PC build planner with compatibility
checks and shareable build links, per-game build/loadout planners
with publishable build pages, stream overlay & panel generator,
emote/Badge resizer, stream schedule planner (timezone-aware),
clip timestamp formatter, chat command library, "going live" post
generator. Saved and published builds live in the user's workbench —
a build page under your name is a reason to return and to share.

## Code Lab — real coding sessions in the browser

lousuper.dev embeds coding, it does not host it. Sessions run on the visitor's
own machine or in their own cloud accounts:

- **In-browser runtimes (client-side, zero server cost):** Monaco
  editor everywhere; WebContainers (StackBlitz tech) for real
  Node.js/TypeScript projects running entirely in the tab; Pyodide
  for Python in the browser; the existing client-side testers
  (regex, SQL, JWT) follow the same pattern.
- **One-click handoffs:** "Open in CodeSandbox / StackBlitz /
  GitHub Codespaces" buttons on code tools, blueprints, and flagship
  kits — the user's session continues in their own account there.
- **Embeds where licenses allow:** official playgrounds and docs
  embedded in guide pages rather than rebuilt.

Deliberately NOT offered: per-user hosted code servers (code-server /
JupyterHub) on lousuper.dev's infrastructure. Executing strangers' arbitrary
code is a mining/abuse magnet, a real compute bill, and custody of
user work — all three against the model. For pros who want it, the
answer is a flagship blueprint: "run your own browser IDE" kit they
deploy themselves.

**Code Lab Phase 2 — the campus (decided 2026-12-20, next pass after the
current build):** the studio grows into platform genres, all still
client-side and custody-free:
- **The School** — guided tracks (JavaScript, Python, SQL, Git) with
  auto-graded in-browser exercises; Learning Arcade graduates into real
  curricula with local progress.
- **The Arena** — challenge problems judged by hidden tests in the
  visitor's sandbox, difficulty ladders, timed mode, code golf; home
  turf for THE GAUNTLET events.
- **The Notebook** — Jupyter-style cells on Pyodide (NumPy/pandas/
  matplotlib inline), notebooks saved as local files and shareable.
- **The Config Foundry** — visual Docker Compose builder, GitHub
  Actions workflow builder, nginx/systemd/Kubernetes generators.
- **The Web Lab** — DNS-over-HTTPS lookups, HTTP explorer, WebSocket
  client, CORS tester-explainer.
- **The Game Studio** — a lightweight MIT game engine kit, pixel-art
  sprite editor, tilemap painter.
- **The Whiteboard** — embedded open-source diagramming (Excalidraw,
  MIT) with image export.
- **The Wild One** — a v86-powered "real Linux in a tab" demo,
  flagship-grade spectacle; scheduled only when its weight earns it.

## Distribution — meet people where they already work

The website is home base, but tools should live one keystroke from the
work. Three more front doors, all free, all pointing back to the catalog:

- **Browser extension** (codename: POCKET KNIFE) — the top tools in a
  toolbar popup, plus right-click actions on any page or selection:
  decode this JWT, format this JSON, hash this text, explain this error.
  Chrome and Firefox, built from the same registry.
- **The CLI** (codename: COMMAND DECK) — published on npm as the package
  **`lousuper.dev`**, run as `npx lousuper.dev`. The name is the full
  name everywhere, never a shortened form. The terminal crowd gets the
  catalog without leaving the terminal: format, convert, hash, decode,
  calculate — same tools, same codenames, scriptable.
- **Free public API** (codename: OPEN KITCHEN) — the stateless tools as
  simple HTTP endpoints (hash, encode/decode, convert, validate), free
  with generous rate limits and an API key only for higher tiers of
  traffic. Every endpoint response names the tool and its codename, so
  the API advertises the site it came from.
- **MCP server** (codename: OPEN SESAME) — the catalog exposed over the
  Model Context Protocol, so AI assistants and agents can call the tools
  directly: ask your assistant to decode a JWT or calculate a subnet and
  it reaches for lousuper.dev. Same registry, same defensive-only rules
  for the Security Lab tools.
- **Embeddable tools** (codename: STICKER PACK) — every tool gets a
  one-line embed snippet, so bloggers, docs sites, and READMEs can drop a
  working subnet calculator or regex tester straight into a page. The
  embed carries the tool's name and codename; every embedded tool is a
  billboard that works for a living.
- **Desktop app** (codename: TOOLBELT) — the toolbox as a Tauri app for
  Windows, macOS, and Linux: tiny footprint, offline by default, the
  whole catalog without opening a browser. Same code, same registry —
  Tauri wraps the web app rather than forking it.
- **Deploy your own** (codename: SEED PACKET) — a one-click path from
  the public repo to your own running instance (Coolify template plus
  the provider-neutral Compose file). lousuper.dev practices what the
  Open Source Directory preaches: if you like it, you can run it.

## Robustness — boring on purpose

A free toolbox people rely on has to be *there*. Platform-grade plumbing,
in place before the traffic that needs it:

- **Public status page** at status.lousuper.dev (codename: PULSE CHECK) —
  uptime, incidents, and maintenance notes in the open, run on the
  self-hosted stack (Uptime Kuma) rather than a rented status service.
- **Off-box encrypted backups** (codename: LIFEBOAT) — the database,
  registry, and configuration backed up encrypted to storage *outside*
  Vultr, so a provider-level disaster is an inconvenience, not an
  ending. Restores are rehearsed, not assumed.
- **security.txt + responsible disclosure** — a published
  `/.well-known/security.txt`, a disclosure policy with a real human
  on the other end, and credit for good-faith reporters. A site that
  ships security tools takes security reports seriously.
- **Accessibility commitment, in public** — full keyboard navigation,
  screen-reader sanity passes on every tool, focus states you can
  actually see, and contrast held to WCAG AA even inside the Neon
  Arcade palette. The commitment is published on the site and treated
  as a bug tracker category, not a slogan.

## Retention — reasons to come back daily

A catalog alone is a directory; people return to a *workbench*. Built
into every phase, not bolted on:

- **Personal workbench:** accounts with saved workspaces per project —
  saved configs, generated outputs, snippet library, tool history that
  syncs across devices. Your stuff is here, so you come back here.
- **A reason every week:** a visible shipping cadence — new tools and
  one flagship per quarter, a public changelog, and the request board
  showing top-voted tools actually being built. This ships as the
  **Ship Log** (codename: CAPTAIN'S LOG): a weekly changelog on the site
  plus a newsletter edition, where every entry names the tool and its
  codename and traces back to the request-board votes that caused it —
  "you voted, we shipped" as a running public record.
- **Daily-driver utilities:** tools people keep open in a tab — status
  monitors, log watchers, the AI assistant, a customizable start page
  for admins and devs (links, monitors, quick tools in one screen).
- **Muscle memory:** keyboard-first everywhere (Command-K for
  everything), installable PWA that works offline, deep links to every
  tool state so results are shareable and bookmarkable.
- **Professional identity:** contributor profiles and badges (Stage B),
  public tool collections people can publish under their name.
- **No dark patterns:** no nag walls, no fake urgency, no email spam.
  Retention comes from usefulness and saved work, not tricks — that is
  the brand.

Audiences served, in their own terms: IT admins, web developers,
freelancers, ethical hackers (defensive tooling only — see Security
Lab), software engineers, and open-source developers. Every workshop
maps to one of these audiences' daily work.

## Code provenance — original or open, always (standing rule)

Every tool on lousuper.dev is an original implementation written for this project, or built on open-source libraries whose licenses permit the use (MIT / Apache-2.0 / OFL, and LGPL/GPL components only where their obligations — notices, source links, build configuration — are fully honored). No proprietary code, no copied or decompiled implementations, no scraped assets, ever. The public /licenses page is generated from the project's actual dependency tree, and no new dependency ships without a license check first. The Phase 1 catalog passed a full IP/license audit on 2026-12-20; every future wave is held to the same gate.

## Liability posture — minimum by design, never zero

lousuper.dev is structured so liability stays as low as a real business can
make it, in layers:

- **Products, not custody:** tools run in the visitor's browser or on
  infrastructure the buyer controls. lousuper.dev never holds user money,
  stores, messages, or other people's content as a service.
- **No sales, so no payment liability:** the only money in is
  voluntary tips (see Revenue), which create no contract, warranty,
  refund, or sales-tax duties. If selling is ever introduced later,
  it goes through a merchant of record — not before, and not quietly.
- **Paper shields, published before launch:** Terms of Use with an
  as-is/no-warranty clause and limitation of liability, a Privacy
  Policy, an acceptable-use rule for the Security Lab (defensive use
  only), and open-source license compliance for everything shipped.
- **Community stages add duties, in order:** before any user content
  is hosted, a DMCA agent registration and takedown process, a
  published moderation policy, and the federal reporting flow for
  illegal content. No stage opens before its shield exists.
- **Structure note:** selling as a sole proprietor means business
  claims reach personal assets — disclaimers do not change that. When
  revenue starts, a separate LLC for lousuper.dev (not the existing company)
  plus a one-time attorney review of the Terms is the planned step.
  Until then: no payments, no hosted user content, no custody —
  the exposure surface stays near zero by construction.

## Phase 3 — toward 250+ tools and depth

- Learning paths and cheat-sheet library per workshop.
- The Open Source Directory (below) with comparisons and setup guides.

## Content engine — the guides feed the tools

Tools answer questions; guides are how people find them. Every piece of
content ends inside the matching tool, so reading turns into doing:

- **Guru Guides** (codename: FIELD GUIDE) — search-first tutorials
  written around real tasks ("read a JWT without a website you don't
  trust", "subnet a /16 for three branch offices"), each one ending in
  the tool that does the job, with the worked example already loaded.
- **Comparison pages** in the Open Source Directory — dedicated
  head-to-head pages (this vs. the category leader) with the honest
  verdict, the migration path, and both deploy blueprints. Comparisons
  are where self-hosters actually decide; the Directory intends to be
  the page they decide on.
- **Interactive role roadmaps** (codename: QUEST MAP) — pick a role
  (IT admin, web developer, freelancer, aspiring pentester-defender)
  and get a visual path through the workshops: skills in order, guides
  to read, tools to master, challenges to pass — with progress tracked
  in your workbench as you go.

## Open Source Directory & deploy blueprints

A curated, ever-growing directory of open-source web applications and
builders — the goal is completeness by category, not a top-10 list.
Every entry carries: what it does, its license, self-host difficulty,
an honest comparison against the category leader, and a tested
deploy blueprint, so "include" means "you can be running this
today," not just reading about it. **Blueprints are provider-neutral
by rule:** every one ships as a plain Docker Compose file first
(works anywhere Docker runs — any VPS provider, a home server, a
Raspberry Pi), with a Coolify one-click version on top and notes for
other platforms where they exist. Vultr is lousuper.dev's own
choice and its worked example, never a requirement; a blueprint
that only works on one provider is treated as a bug. Categories at launch of the directory:

- **Website builders & CMS** — WordPress, Ghost, Hugo, Astro,
  Webstudio, GrapesJS, Silex, Penpot (design).
- **App builders (low-code)** — Appsmith, Budibase, ToolJet,
  NocoBase, Windmill.
- **Backends & data** — Directus, Strapi, Supabase, Appwrite,
  PocketBase, NocoDB.
- **Automation** — n8n, Activepieces, Huginn.
- **Site infrastructure** — Umami/Plausible (analytics), Uptime Kuma,
  Coolify itself, Forgejo, MinIO, Meilisearch.
- **Commerce & community** — Medusa, Bagisto, Discourse, Flarum,
  Ghost (memberships).

Directory rules: genuinely open-source licenses only (OSI-approved);
open-core products are labeled as such, never passed off as fully
open; abandoned projects get marked, not silently kept. Community
submissions arrive through Stage B review. lousuper.dev does not
host these apps for visitors — it curates, compares, embeds official
demos where licenses allow, and ships the blueprint so each visitor
runs their own.
- Project blueprints ("build a booking app" → stack, checklist, tools).
- Accounts stay free at every level: cloud sync, batch processing,
  larger files, templates and starter kits included. See Revenue below.
- Internationalization of the UI shell.

## Flagship apps & builder kits

Micro-tools bring traffic; flagship apps build the reputation. Alongside
the catalog, lousuper.dev ships a small number of larger, genuinely innovative
apps — roughly one flagship launch per quarter — each launched with a
write-up, demo, and community announcement. Flagships are products lousuper.dev
gives away as starters, never services lousuper.dev operates on other
people's data.

First flagship candidate — **private chat builder kit** (codename:
**PARTY LINE**): a Matrix-based starter for launching your own private
messaging server/app, with
- a branded chat-app starter template (accounts, group chat, media),
- self-hosting blueprints (single VPS → scaled deployment),
- an honest cost calculator (100 / 10,000 / 1M users),
- a plain-English guide to end-to-end encryption options and limits.

lousuper.dev does not operate a public messenger: no user messages ever flow
through lousuper.dev's servers. The kit teaches and equips; the buyer runs it.

Next in the flagship queue, after PARTY LINE:

- **Homelab-in-a-Box** (codename: BASE CAMP) — a blueprint kit that takes
  a spare machine or a cheap VPS from bare metal to a running homelab:
  the Open Source Directory's greatest hits (media, files, photos,
  password vault, monitoring) as tested, provider-neutral Compose stacks
  with a setup wizard, a hardware picker, and honest running costs.
- **Roast My README** (codename: THE HOT SEAT) — paste a GitHub profile
  or README and get a shareable report card: graded sections, specific
  fixes, and a before/after score worth bragging about. Playful on the
  surface, genuinely useful underneath — and every shared report card
  carries the lousuper.dev name into exactly the feeds we want to be in.

## Guided everything — the hand-holding standard (Louis, 2026-12-20)

A platform-wide design law, not a feature: every install, deploy, connection, and setup on lousuper.dev is interactive and guided in natural language, written for a smart person who has never done this before. Concretely:

- **Wizards, not forms.** Every flow is steps in plain language: what this step is, why it matters, what happens when you click, and what it costs (whose bill, how much, what stays free) — stated BEFORE the click, never after.
- **Verify, then advance.** Each step checks itself live where the tech allows (DNS propagation via DoH, service health, port reachability, a real request to the thing just installed) and shows the proof. A step that can't verify says what to look for instead. "It worked" is demonstrated, never asserted.
- **Jargon is translated on contact.** Every technical term carries a one-tap plain-English gloss the first time it appears ("DNS — the phone book that turns your domain into your server's address"). No step may require knowledge the flow hasn't taught.
- **Errors speak English.** When something fails, the flow names the likely cause and the fix in the PANIC BUTTON pattern — never a raw error string alone. The AI assistant (the $0 ladder + on-device model) is present inside flows for "what does this mean?" and "it says X, now what?" questions.
- **Reversibility is stated.** Before anything hard to undo: what it does, how it's undone, in one breath. Progress is remembered (locally), so an interrupted setup resumes where it stopped instead of starting over.
- **How-tos are interactive.** Guides run alongside the task as live checklists with verification hooks, not articles to alt-tab against. FIELD GUIDE content and product flows share this format — the guide IS the installer, narrated.

This standard applies retroactively: Stacks one-click installs, OPEN HOUSE's publish and domain wizards, Code Lab's Save Anywhere connections, and every future flow are all built — and reviewed — against it.

## Send-to-my-own-storage in the media tools (Louis, 2026-12-20)

Save Anywhere (built for the Code Lab) extends to every tool that produces a file worth keeping: VELVET CRUSH, ENCORE, QUICK CHANGE, GOODIE BAG, LITTLE BLACK BOOK, and the Everyday/Studio media shelf (image compressor, recorders, meme maker, poster tiler). After processing, alongside Download sits **Send to my storage**: the visitor's own S3-compatible bucket, WebDAV share, local folder (File System Access API), or their own DEAD DROP stack as a named target. The creator workflow this completes: compress in the tab, deliver from the tab — no download/re-upload round trip.

**Cloud drives too (Louis, 2026-12-20):** alongside S3/WebDAV/local/DEAD DROP, the same Send button offers **Google Drive, Dropbox, and OneDrive** — connected by the visitor's own OAuth sign-in (PKCE flow, in the browser), tokens stored only in their browser, files flowing browser → their cloud directly. iCloud Drive is excluded: Apple offers no web API for it — stated honestly on the destination picker rather than faked. One-time setup on our side: registering the lousuper.dev OAuth apps with each provider (free), plus Google's scope verification for Drive access — Louis's only involvement is any identity confirmation those registrations demand. Cloud drives phase in after the S3/WebDAV/local targets, same invariant.

The architecture invariant does not bend: every transfer runs browser → the visitor's own destination directly; lousuper.dev's server never receives, relays, or stores the file or the credentials; keys live only in the visitor's browser with a one-click forget. Guided-everything standard applies — a CORS refusal gets the PANIC BUTTON treatment (likely cause, exact server setting, in plain English). This is also the honest answer to "how does a creator share what she compressed here": she shares it from her own infrastructure, and this makes that feel like one product instead of two errands. Phase: the pass after the Music workshop lands.

## Flagship #4 — VELVET ROPE, the dating/social kit (Louis, 2026-12-20)

Louis asked repeatedly for a dating/social app, Sniffies-class. Operating one is custody — accounts, photos, messages, live location — and stays OUT (it would be a separate venture or nothing). What ships instead is the lousuper.dev shape of the same ambition: **a complete dating/social app that operators deploy and run themselves.** The Sniffies lesson is built into the design: **web-first** (installable PWA, no app-store gatekeepers for any operator) — distribution freedom for everyone, custody for the operator alone.

- **The kit:** profiles, discovery grid, matching, chat (riding the PARTY LINE/Matrix foundation), location features present but OFF by default (the operator makes that call, with the handbook spelling out what it means), theming/white-label so a venue, promoter, or community runs it under their own name and domain.
- **Safety machinery is part of the product, not an extra:** 18+ gate, blocking, reporting, and moderation tooling ship IN the kit — an operator handbook (guided-everything format) teaches the duties that come with running it: age verification, moderation, data protection. We do not ship a kit that makes it easy to run an unsafe service.
- **Demo:** a click-through demo with clearly synthetic profiles is allowed; lousuper.dev never operates a live instance or hosts a real user.
- **Federation — Mastodon-style (Louis confirmed this is his model, 2026-12-20):** instances are islands in phase 1, but the data model is designed from day one so federation can switch on: the social layer federates via ActivityPub (the open standard behind Mastodon), and chat already federates natively through Matrix. Federation is **default OFF and doubly opt-in** — the operator enables it, AND each member chooses whether their profile is visible beyond their home instance. Dating is not microblogging: a member who joined one small trusted scene never wakes up discoverable across the whole network by surprise. Instance blocklists and shared safety lists are kit features, because a federated network's worst instance becomes everyone's problem (the defederation lesson Mastodon already learned in public).
- **Phasing:** (1) Stacks blueprint + reference starter (islands, door modes); (2) guided installer + operator handbook; (3) federation switch-on (ActivityPub social layer, granular consent, blocklist tooling); (4) niche packs (venue scenes, community networks, event socials). Flagship-class, sequenced after OPEN HOUSE phases begin.

## The Arcade — the games collection (decided 2026-12-20)

Louis asked for Pogo, rebuilt the lousuper.dev way: a web/mobile games collection in its own workshop, **The Arcade**, with a catalog target of **100+ games** shipped in waves. The classics come first — cards, board, puzzle, arcade, and word games, all original implementations of classic mechanics under original names (mechanics belong to everyone; trademarked titles, art, and assets are never touched). The Pogo retention loop ships with it, minus the Pogo business model: **tokens for playing, badges for achievements, a trophy shelf — all stored in the visitor's own browser.** No Club-Pogo-style subscription, no ads, no accounts, no server-side scores or leaderboards. Kirkland bar applies to games exactly as to tools: a flimsy game does not ship to reach a number — solid beats count, every wave.

Two flagships crown the collection. They are sequenced **after the classics waves** — the shelves get stocked first — in this order:

### Arcade Flagship #1 — the FPS (roadmapped 2026-12-20)

A real first-person shooter that runs in a browser tab, built on **Three.js (MIT)** — an original engine-room-up build, not an embed of anyone's game. Pointer-lock mouse-look and WASD on desktop; twin-stick touch controls on mobile, stated plainly as the second-class-but-playable citizen it is. Designed levels (not a tech-demo room), enemy AI with actual behavior, a weapon set, and a **short campaign with a beginning, an escalation, and an ending** — a finished game, not an endless arena. Art direction: neon low-poly, the house palette in 3D, which keeps it fast, light, and unmistakably ours. It plugs into the Arcade framework like every other game: tokens, badges, and a trophy-shelf score.

**Honest scale note:** this is the best FPS that loads instantly in a browser tab, free, with no install — it is not a AAA production and does not pretend to compete with one. No app store, no launcher, no 80 GB download: click, play, done. That trade — immediacy over spectacle budgets — is the product.

### Arcade Flagship #2 — the RPG (roadmapped 2026-12-20)

A complete story RPG in the browser: stats and leveling, an inventory that matters, quests with real choices, **branching dialogue**, towns and a world to walk, and a full combat system (turn-based or real-time — the call gets made at build time, on feel). The design law is **completeness over graphics**: a finished **2–4 hour adventure** with an arc, an ending, and reasons to replay — not a vertical slice, not a demo world with three NPCs and a promise. Original world, original characters, original writing; save games live in the player's browser like everything else in the Arcade. Presentation stays in the house's reach (crisp 2D, the neon palette used with restraint) so the budget goes into story, systems, and polish instead of rendering.

**Honest scale note:** the best RPG that loads instantly in a browser tab, free with no install — measured against that bar, not against hundred-hour console epics. A small world finished completely beats a big one abandoned halfway, and the roadmap says so before anyone builds anything.

## Platform Prep presets (Louis, 2026-12-20)

Every destination platform has its own appetite — file-size ceilings, dimensions, formats, clip lengths — and creators currently have to know them by heart. **Platform Prep** closes that: inside VELVET CRUSH, ENCORE, and QUICK CHANGE, the creator picks the destination (Redgifs, Pornhub, OnlyFans, X, Reddit, and the mainstream set for the non-adult tools) and the tool dials in that platform's current constraints automatically — target size, dimensions, format, duration — with a pre-export check that flags anything still out of spec. The spec table is maintained data, verified against each platform's published uploader rules the way Error Code Universe entries are verified, and dated — a stale spec says when it was last checked. The boundary stands: we prep files; creators post them through the platforms' own uploaders. No posting automation, no account credentials, ever.

## The creator wedge — virality by design (Louis, 2026-12-20)

Louis's growth thesis: go viral for apps that help influencers and creators. Creator tools are the one category whose output advertises the tool — a tip menu, media kit, comp card, or link hub is PUBLISHED by its user in front of exactly the audience that needs the same tools. The wedge, as standing design:

- **Brand-credit system:** every export surface (tip menus, media kits, comp cards, packaged sets, link hubs) carries a tasteful "made with lousuper.dev" credit — on by default, one tap to remove, styled to be worth keeping. Credit spreads because it's classy, never because it's forced (the Canva/Linktree lesson). No hostage watermarks on anyone's work, ever.
- **Spearhead tools:** the Media Kit Generator (PRESS KIT — the one-page stats-and-rates sheet creators send brands) and a mainstream influencer rate calculator beside RATE CARD. Pain tools lead the marketing: TAKEDOWN ARTIST and GHOST MODE solve problems creators post about publicly.
- **Creators workshop is the marketing spearhead:** After Dark and Studio feed it; the daily scout sweeps creator-economy signals; FIELD GUIDE creator how-tos ("compress video for OnlyFans without losing quality") are the search front of the same program.

## Louis's own BTCPay — live demo + tip rail (planned 2026-12-20)

Louis approved planning his own BTCPay Server deployment: the flagship crypto recipe, dogfooded. Shape and sequence:

- **Where:** his personal Vultr instance (the lousuper.dev box), as a separate Coolify deployment from the recipe itself — the recipe is only "verified" once this deployment stands up FROM the recipe's own steps, by the Stacks rule.
- **Name/domain:** a subdomain (tips.lousuper.dev or pay.lousuper.dev — Louis picks at build time; the DNS record needs his per-record approval as always).
- **The wallet step is Louis's alone:** he creates the wallet inside BTCPay's own UI and vaults the seed in 1Password himself. Muse never sees, holds, or types a seed or key — the same rule the whole shelf runs on.
- **The rail:** the site's tip jar gains a Bitcoin option served by his BTCPay (alongside Ko-fi/GitHub Sponsors); the recipe page carries a "this stack runs our tip jar" live-demo note. Crypto received is business income at receipt value — records kept from day one (the Tax-Lot Helper dogfoods too).
- **Sequence:** after the crypto build's BTCPay recipe verifies in the sandbox pass; deployment is its own approved step, not a rider on a site push.

## Louis's own forge — THE MIRROR, dogfooded (planned 2026-12-20)

Louis approved queuing his own Forgejo forge: the Stacks recipe (THE MIRROR) deployed for real on his own infrastructure, so his code's second home is his — a living mirror of his GitHub, not another platform promise. Shape and sequence:

- **Where:** his personal Vultr instance (the lousuper.dev box), deployed FROM the published THE MIRROR recipe itself — the recipe is only "verified" once this deployment stands up from the recipe's own steps, by the Stacks rule.
- **Name/domain:** git.lousuper.dev; the DNS record (A git → his server) needs his per-record approval at staging time, as always.
- **The mirror set:** github.com/lousuperdev — the lousuper.dev repo first, then the rest of the account as pull mirrors on the recipe's schedule (8-hour default), with the recipe's restore drill run as part of the deployment's acceptance.
- **The token step is Louis's alone:** the fine-grained, read-only GitHub token (Contents: Read-only, selected repos only) is created by him in his own GitHub settings and entered by him into his forge. Muse never sees, holds, or types it — the same rule the whole estate runs on.
- **Sequence:** after THE OFFICE ignition and the BTCPay deployment in the dogfood line. Staging is its own approved step when its turn comes — this entry queues it; nothing is staged yet.

## Louis's own analytics — THE SCOREBOARD (Umami), dogfooded (approved 2026-12-20)

Louis asked "can we track our stats" and approved Umami as the NEXT dogfood deployment, ahead of the BTCPay and Forgejo stagings: the Stacks recipe (THE SCOREBOARD) deployed for real on his own infrastructure, so lousuper.dev's stats are counted by software he owns, under the same privacy rules the site preaches — no cookies, no personal data, aggregate numbers only. Shape and sequence:

- **Where:** his personal Vultr instance (the lousuper.dev box), deployed FROM the published THE SCOREBOARD recipe itself — the recipe is only "verified" once this deployment stands up from the recipe's own steps, by the Stacks rule.
- **Name/domain:** stats.lousuper.dev; the DNS record (A stats → his server) needs his per-record approval at staging time, as always.
- **The wiring:** once the dashboard exists, a follow-up site commit adds the Umami tracker script (with the issued website ID) to the site's root layout and a plain-English disclosure on the Privacy page — stats turn on for real only when that commit ships.
- **The admin step is Louis's alone:** the factory login (admin / umami — public knowledge) is used exactly once at ignition to create his `lou` admin with a generated password written only to a root-only file on the server for his retrieval; the factory credentials never survive ignition.
- **Sequence:** Phase 1 staging (fit-check + staged compose at /opt/umami, zero containers) is done under this approval; ignition is Phase 2, after Louis adds the DNS record — the same two-phase rhythm as PARTY LINE and THE OFFICE.

## The search program — be the answer (decided 2026-12-20)

North star (Louis): when anyone googles a how-to or a tool need, lousuper.dev is the site that comes up. The wedge against the incumbents (iLovePDF, Smallpdf, RapidTables) is structural: they upload your files and paywall the answer; we do neither, and they cannot copy that without breaking their own model. Every page leans on it: no uploads, no sign-up, no paywall, free forever.

1. **Every tool page is a complete search asset.** The tool sits at the top, instant and unwalled. Below it: how-to steps, a plain-English explanation, and an FAQ — wrapped in HowTo / FAQPage / SoftwareApplication structured data so pages qualify for rich results and AI overviews. New tools are born in this template; existing pages get retrofitted.
2. **Programmatic long tail.** Engines generate exact-match pages per query family: every converter pair (kg to lbs, PNG to JPG), every calculator variant, comparison pages. Hundreds of precise pages beat one vague one.
3. **The how-to engine.** FIELD GUIDE guides are a production line, not a side feature: each guide targets a "how to…" query and ends at the tool that does it. Hub and spoke, internal links both ways.
4. **The AI front.** Search is splitting in two; assistants are the other half. The MCP server (OPEN SESAME) and the public API (OPEN KITCHEN) exist so that when someone asks an AI how to do something, lousuper.dev is the tool it reaches for. Structured data and clean, factual page copy serve both fronts at once.
5. **The striking-distance grind.** Search Console connected (DNS verification, Louis-approved record) plus a standing review cycle: find queries ranking 8–20, improve those pages, re-measure. Umami for behavior. This loop never ends; it is the siege engine.

Honest expectations, on the record: incumbents hold decade-long backlink leads, so head terms are a siege measured in months, not a launch-week win. The long tail — specific, underserved, privacy-flavored queries — falls first, and the territory widens from there. Weekly shipping is the strategy's fuel: every new tool is new surface for search to find.

## Flagship #2 — SQUEEZE PLAY, the compression moonshot (decided 2026-12-20)

Flagship #1 is PARTY LINE (private chat kit). Flagship #2 is compression — pursued honestly: no fictional algorithms, no cherry-picked numbers. Two acts:

1. **The Compression Lab arena.** An in-browser benchmarking workshop: zstd, Brotli, LZ4 and peers (WASM) compete on the standard public corpora and on files visitors drop in, scored by a playful house metric (an unofficial homage, never HBO branding) with public leaderboards. Ship this first — it makes lousuper.dev the referee of the sport.
2. **The research bet.** An open-source niche neural compressor: a small predictor model driving an arithmetic coder, tuned for one domain where specialists beat generalists — text and log data. Runs in the browser and as a CLI. Benchmarks are public and reproducible, published win or lose; the claim, if it ever earns one, is "beats zstd's best on this domain, verify it yourself."

Guardrails: no Pied Piper name, marks, or branding anywhere; homage stays a wink. Benchmark integrity is the whole asset — the day the numbers are massaged, the story and the project die together.

## Flagship #3 — OPEN HOUSE, the build-&-hand-over site builder (decided 2026-12-20)

Louis asked for a 10Web/Wix-class AI website builder with hosting. The hosted version is Model 2, which stays shelved — custody is custody even behind a chatbot. What was adopted instead, as flagship #3: **build & hand over** — the full builder experience with the hosting engineered out.

- **Chat-first building.** The user describes their business in natural language; the AI assembles a complete site from a component/template system (pages, copy, styling), then keeps editing by chat or in a visual editor. Stores included: product pages, cart, and checkout wired to the user's OWN Stripe account.
- **Go live = deploy to theirs.** One click pushes the project to the user's own GitHub and their own host — their Coolify (stood up by our Stacks recipe), their Vercel/Netlify, their VPS — and they connect their domain there. From the user's chair it feels like Wix; legally and operationally, nothing of theirs ever lives with us.
- **The project file is the admin panel.** A site is one portable project (open format): reopen it in the builder anywhere to manage it; export is total — code, content, data — as a zip or repo, any time, no ransom. "Leave whenever you want, take everything" is the marketing line the incumbents can't say.
- **AI economics.** Generation runs on the $0 ladder (free tiers, per-user rate limits, queue) with the on-device model handling small edits; the paid rung stays locked off unless Louis reopens it.
- **Phasing (campaign-scale, the biggest build on the board):** 1) static-site builder MVP + project format + zip/GitHub export; 2) deploy integrations (Coolify recipe path first — it's ours); 3) the store variant on an open-source commerce stack the user self-hosts.
- **The integration fabric (Louis, 2026-12-20 — "tie it all in so it's seamless"):** one Connections hub in the builder: the user connects their accounts once (GitHub, Cloudflare, and the rest, Save Anywhere pattern — tokens in their browser only), and every publish after that is one click. Per-target adapters generate whatever each platform needs (build settings, redirect files, config) automatically. Domain connection is a wizard, not homework: step-by-step records for their registrar plus live propagation checks from the browser (DNS-over-HTTPS, the Web Lab's tech) that watch each record land and say so.
- **Store engines are a choice too (Louis, 2026-12-20 — "What about PrestaShop, Medusa etc"):** the store variant does not bet on one engine. **Headless engines** are the builder-native fit — OPEN HOUSE generates the storefront and the engine runs the back office on the user's infrastructure: Medusa (MIT, the flagship fit), Saleor (BSD), Vendure (MIT), Sylius (MIT). **Full platforms** are recipe-class — the platform is the site and the admin, so they ship as Stacks recipes plus a setup wizard: PrestaShop (OSL), WooCommerce (GPL), Bagisto (MIT — and Louis already holds a Bagisto hosting plan from the Bay Shore Relics store work), Magento Open Source (OSL, heavy, enterprise shelf), OpenCart (GPL). Every engine: user's server, user's Stripe, user's customers. Engines are menu items; custody is never on the menu.
- **Other builders welcome (Louis, 2026-12-20 — "include other open source builders and let them choose"):** the OPEN HOUSE project format is the hub, and other builders plug into it three ways, each subject to the license gate: (1) **embeds** where the license is clean — GrapesJS (BSD) as an alternate visual canvas is the prime candidate; (2) **export adapters** — the project converts out to other ecosystems (Astro/Hugo static projects, a WordPress stack) so choosing a different builder never means starting over; (3) **self-host recipes** — AGPL or server-side builders (Webstudio, Silex) are NOT embedded (the gate forbids it) but belong in the Stacks catalog and the Open Source Directory, where the user runs them on their own infrastructure and OPEN HOUSE projects can be handed to them via export. One project, many doors — the same philosophy as the deploy targets.
- **Deploy targets (Louis, 2026-12-20 — Cloudflare named explicitly, the rest added on his "and others you can think of"):** Tier 1, git-push deploys (no extra machinery — the project lands in the user's repo and the platform builds it): their Coolify, Cloudflare Pages, Vercel, Netlify, GitHub Pages, GitLab Pages. Tier 2, direct API deploys with the user's own token, browser → provider, Save Anywhere pattern (credentials never touch our server): Cloudflare Pages direct upload, Netlify and Vercel deploy APIs, Firebase Hosting, S3 + CloudFront. Tier 3, their own iron: any VPS or Docker host via a one-time deploy script + git-pull webhook we generate for them. Every target is the user's account, user's domain, user's bill (usually $0) — the list can grow without the custody ever changing.

Hard line, restated in the flagship's own section so it can't drift: lousuper.dev never hosts user sites or stores. If that ever changes, it changes as Model 2 — a separate venture with its own apparatus — never as a feature of this platform.

## Stacks — the recipe collection (Model 3, decided 2026-12-20)

lousuper.dev does not host other people's apps. Three models were considered: (1) a bring-your-own-server managed-Coolify concierge, (2) true multi-tenant hosting, (3) recipes only. **Model 3 was chosen.** The others are not adopted; Model 2 stays shelved unless it is ever reopened as its own separate venture.

The Stacks section is SEED PACKET grown up: a catalog of one-click, tested deployment recipes (Docker Compose first, Coolify one-click template on top) that people run on their OWN infrastructure. Provider-neutral by rule — Vultr is our worked example, never a requirement. Every recipe is deployed fresh and verified before listing, and its page carries honest resource numbers (RAM, disk, typical monthly cost on any VPS). We publish recipes; we never hold custody of anyone's server, content, or data.

First collections: creator stacks (see After Dark), homelab stacks (BASE CAMP territory), indie/dev stacks. A recipe that stops working gets fixed or delisted — the catalog's trust is the product.

**One-click, Softaculous-style (Louis, 2026-12-20):** Louis named the experience he wants — the one-click app installers on hosting panels (Softaculous is the famous one; ScalaHosting was his example of a host that offers it). The self-hosted equivalent is the target: Stacks recipes become TRUE one-click installs against the user's own Coolify — pick an app (WordPress, PrestaShop, Medusa, Nextcloud…), connect their instance once (token, Save Anywhere pattern), and lousuper.dev calls THEIR Coolify's API to spin the service up, pre-configured. Coolify's own service-template catalog does the heavy lifting; our catalog is the curated front door plus the honest numbers. Where a user's platform is YunoHost or Cloudron (the other Softaculous-for-self-hosting catalogs), recipes cross-link rather than compete. One click, their server, their apps — the installer experience without the hosting company.

## After Dark — the creator workshop (decided 2026-12-20)

One house, many niches: the adult-creator toolkit lives inside lousuper.dev as its own workshop — no separate brand, no second domain. An 18+ acknowledgment gate guards that workshop's door only; the rest of the site is ungated.

**Art direction (Louis, 2026-12-20):** deliberately risqué — a soft-glamour, boudoir-neon edge (Vegas lounge / perfume-ad register: suggestive styling, innuendo-laced copy and codenames) that signals "built for adult entertainers" on sight. Artwork is generated in-house with clearly adult, fictional models — no stock-licensing traps, no real people's likenesses. The hard line: the *look* is risqué, the *content* is never explicit — no nudity or erotic material is hosted or displayed. That keeps the section outside age-verification-law territory and Vultr-safe, at the accepted cost of a higher tip-jar adjacency risk and throttled social promotion for that section.

Nothing explicit is hosted, ever: every tool is client-side and non-explicit by design (privacy and business tooling for adult-industry professionals), and files processed by these tools never leave the visitor's device — the operator cannot see them, which is the point.

- Safety & privacy cluster: metadata scrubber (EXIF/location), watermarker, blur & redact studio
- Business cluster: pricing calculator, content calendar, DMCA takedown generator
- File cluster: in-browser video compressor/converter (FFmpeg in WASM), GIF maker, batch image resizer/converter, set packager (zip + cover sheet), per-buyer unique-watermark variants with a private, browser-local recipient log
- Stacks collection: private file delivery with expiring links; creator backup stack (3-2-1)

Codenames are assigned at build time, like every workshop.

## Revenue — free forever, tip the dev (decided)

Everything on lousuper.dev is free, permanently: every tool, every flagship,
accounts, sync, starter kits. There is no Pro tier and no paywall,
and that promise is itself part of the brand.

The only direct revenue is a **tip jar**: Ko-fi plus GitHub Sponsors,
linked site-wide and offered once at the moment of value — after a
tool succeeds ("This tool is free and always will be. If it saved you
time, you can tip the dev."). Tips are voluntary, buy nothing, and
carry no obligations. Realistic expectation: tips cover the running
costs (~$29/mo hosting) and grow with traffic; they are not the
payoff. The payoff is indirect and larger — the reputation that
brings client work, sponsorships, and options to lousuper.dev's owner.

Consequences already reflected above: the AI gateway's paid rung
stays locked (no Pro tier to serve), and the liability posture needs
no payment machinery.

## Events — the calendar is a growth channel

- **24 Days of Tools** (codename: THE COUNTDOWN) — a December advent
  launch event: one new tool unwrapped every day for 24 days, each with
  its codename, a mini guide, and the request-board thread it came from.
  The year's shipping, turned into a season people subscribe to.
- **Monthly build challenges** (codename: THE GAUNTLET) — a themed
  challenge every month (cleanest subnet plan, fastest typing-race time,
  best README glow-up), announced and judged in the Ship Log, with
  winners earning profile badges (Stage B) and a permanent spot in the
  challenge archive.

## Community (staged, moderation-first)

Community arrives in stages, only when the stage before it is healthy.
No half-built forum, no fake backend.

**Stage A — Requests & ratings.** The request board becomes shared:
accounts required to post or vote, tool ratings on every tool page,
a public roadmap view of top requests. (Phase 1 already ships the
browser-local version of this board; Stage A gives it a real backend.)

**Stage B — Curated contributions.** Members can submit snippets,
templates, and guides — every submission is reviewed before it is
published. Contributor profiles and badges recognize sustained,
high-quality contributions. No public file uploads; code and text only,
rendered safely.

**Stage C — Forum.** Once traffic justifies it, add a self-hosted
open-source forum (Flarum or Discourse) under the same accounts.
Discussion belongs in a forum built for it, not bolted onto tool pages.

**Moderation rules from day one of any stage:** accounts required to
post anything; report/queue tooling ships *before* open posting does;
rate limits on new accounts; no public file uploads; a published
code of conduct and a named human review path for appeals.

## The Recreation Map — famous tools, rebuilt without the landlord (decided 2026-12-20)

The doctrine: a famous tool company is three things — **the tool** (recreate it in the browser), **the suite** (recreate it as a deploy-it-yourself recipe), and **the platform** (recreate it as a kit the user operates). Two of the three never required hosting anyone. lousuper.dev recreates the tool and skips the landlord business entirely: no custody of other people's accounts, content, money, or data — ever. This map is the hunting list the daily scout and the builders work from; every entry is built to the Kirkland standard against the named incumbent.

**Already raided:** Google/Microsoft office (Nextcloud + OnlyOffice — THE OFFICE), Slack (Matrix — PARTY LINE), GitHub (Forgejo — THE MIRROR), WeTransfer (THE HANDOFF + SPECIAL DELIVERY), Spotify/Netflix-for-your-own-files (Navidrome/THE JUKEBOX, Jellyfin), Linktree (NAME IN LIGHTS), ChatGPT (the Concierge, BELLHOP), Pogo (THE ARCADE).

**The hunting list:**
- **Adobe** — PDF shelf (owned); document signing (DocuSeal recipe); Express-class quick design in the Studio
- **Canva** — design-lite in the browser: social graphics, layouts, templates
- **Notion** — notes/workspace recipes (AppFlowy/AFFiNE class) + light in-browser docs
- **Airtable** — spreadsheet-database recipes (NocoDB/Baserow) + a lite grid tool
- **Zapier** — automation recipe (n8n, labeled honestly as source-available, not OSI open source)
- **HubSpot/Salesforce** — CRM recipes (Twenty, ERPNext) + pipeline tools
- **Mailchimp** — Listmonk/Mautic recipes + email design and health tools (POSTMASTER is the beachhead)
- **Calendly** — Cal.com recipe + availability tools
- **Typeform/SurveyMonkey** — Formbricks recipe + a form builder in the OPEN HOUSE family
- **Trello/Asana** — Plane/Vikunja recipes + kanban tools
- **QuickBooks** — Firefly III/Akaunting recipes + the invoicing shelf
- **LastPass/1Password** — Vaultwarden recipe (keys live in the app, always — the seed-phrase rule applies)
- **Grammarly** — LanguageTool recipe + writing tools
- **Shopify/Wix/Webflow** — OPEN HOUSE and its store engines (flagship #3)
- **Substack/Patreon** — Ghost recipe + the creator shelf

**The boundary of the map (never recreated, because they cannot exist without custody):** true social networks, marketplaces, payment processing itself, hosted email as a service, anyone's cloud storage. Those stay on the far side of the line, permanently — they are Model 2 ventures or nothing.

- **Cheat Sheets — living documents (added 2026-12-20):** keyboard-shortcut sheets for the ten highest-demand apps (Excel, Google Sheets, Word, VS Code, Windows 11, macOS, Chrome, Gmail, Slack, Photoshop) live at `/cheat-sheets` as structured data (`src/lib/cheatsheets.ts`), each stamped with the version covered + last-verified date + the vendor source it was checked against. Update procedure for the nightly build shift: when a covered app ships a new version, diff its release notes and official shortcut documentation against the sheet, land the changed shortcuts as a small diff, bump `version`, and re-stamp `verified` — never let a sheet silently go stale; the stamp is the honesty mechanism. New sheets join by the same rule: vendor-verified shortcuts only, original descriptions only.

## Sellers & Small Business — the seller's workbench (built 2026-12-20)

Louis ordered the e-commerce wave directly ("apps and tools for e-commerce stores and sites like Etsy, eBay, etc. along with small business tools"), then expanded it the same night: a full shipping shelf, and two games in the workshop's own arcade cabinet. **The house boundary, printed on the shelf: tools work on what the seller pastes, types, or exports as files — processed locally. Nothing connects to a seller's store account, asks for marketplace credentials, or touches their sales or money. We build the workbench, not a selling channel.**

**The shelf (14 tools):** THE CUT (Marketplace Fee Calculator — Etsy, eBay, Amazon referral, Poshmark, Mercari, Depop; every schedule encoded from the platform's official fee pages, itemized, with a "fees verified December 20, 2026" stamp and source on the calculator), BOTTOM LINE (True Profit & Pricing — profit at a price, and solvers for the price a target profit/margin needs, walking the real fee math including fixed per-order fees), TAG TEAM (Etsy Title & Tag Builder — real limits: 140-char title, 13 tags × 20 chars; the "55 characters" figure is the shop-title limit and the page corrects it), RELIST (Listing CSV Mapper — eBay/Etsy/Shopify/WooCommerce shapes, auto-map + manual mapping, plain-English missing-field flags; a mapping aid, not a migration guarantee), ZERO LINE (Break-Even, math shown), BALLPARK (Quote & Estimate Builder), GRACIOUS HOST (Review Response Composer — original templates, labeled drafts, not AI), IN THE BOX (Packing Slip Generator — deliberately price-free).

**The shipping shelf (6 tools):** TRAIL HOUND (Tracking Detective — format rules with honest confidence, official tracking links, queries/stores nothing), RATE LEDGER (USPS Price Lookup — Ground Advantage + Priority Mail from Notice 123, in force Oct 4, 2026–Jan 16, 2027 and stamped as such; uncaptured cells return "we don't have it" instead of an estimate; Flat Rate excluded — not verifiable from an official source at build time), DIM WIT (dimensional weight, ÷139, USPS's 1 ft³ rule), CLASS ACT (Freight Class Estimator — the current 13-step NMFC density scale, July 19, 2025, plus the carrier-reweighs warning), DECLARED (Customs Helper — CN22/CN23 prep summary, not a filing), PONY EXPRESS (Transit-Time Estimator — published service standards, carrier's map named as the authority). **Explicitly OUT, with the reason printed on the shelf: live rate-shopping APIs** (they need carrier accounts and customer addresses flowing through a server — neither belongs here).

**The cabinet:** the workshop has its own arcade cabinet at `/workshops/sellers/games` (generic cabinet route — the bezel/faceplate stamps the workshop's own name from the registry), holding MARGIN PANIC (accept/reject offers against the clock; both taking a loss and waving off real profit cost a life) and STOCKROOM STACKER (an original falling-block stacker — own five-block warehouse piece set + crate, amber palette, original code). Games also list as normal tools, per house pattern.

**Kirkland frame:** the incumbents are subscription SEO/fee tools (eRank/Marmalead class, $10–20/mo) and ad-choked calculators; ours are free, exact, dated, and the seller's numbers never leave their browser. Fee-data integrity is the trust crux: anything not verifiable from an official page is left out and reported, never estimated. Maintenance: fee schedules and the USPS table are re-verified against official pages on the nightly pass when platforms announce changes — the stamps are the honesty mechanism, same as Red Tape.
