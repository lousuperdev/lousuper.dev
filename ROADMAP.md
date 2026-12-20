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

## Phase 2 — accounts + catalog growth to ~120 tools

- Accounts (email + OAuth), synced favorites and workspaces.
- Registry served from a database; tool pages generated from it.
- Ratings per tool (feeds the Community Stage A board below).
- New tools, by workshop:

**Developers** — YAML↔JSON, TOML converter, HTML entity encoder, string case
converter, line sorter/deduper, slug generator, code screenshot tool, HTTP
status code reference, chmod calculator, environment variable linter,
API mock server (ephemeral), WebSocket tester, GraphQL formatter.

**IT Admins** — DNS lookup, WHOIS lookup, port reference, MAC address lookup,
user-agent parser, SSL/TLS certificate checker, HTTP header checker, ping/traceroute
visualizers (server-assisted), password policy generator, Active Directory
timestamp converter, file permissions calculator, log tail/search.

**DevOps & SRE** — Docker Compose generator/validator, Kubernetes manifest
snippets, systemd unit generator, nginx config generator, .env validator,
uptime/SLA calculator, status page (self-hosted), Terraform snippet library,
GitHub Actions workflow generator, backup retention calculator.

**Web** — CSS gradient/shadow generators, flexbox/grid playgrounds, SVG
optimizer, image compressor/converter, favicon generator, Open Graph preview,
meta tag generator, robots.txt generator, sitemap generator, accessibility
contrast checker, viewport/responsive tester, font pairing explorer.

**Data** — SQL query builder, CSV cleaner/deduper, Excel formula helper,
JSON path tester, data anonymizer, chart builder, unit converter suite,
number base converter, date calculator, statistics calculator.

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

## Retention — reasons to come back daily

A catalog alone is a directory; people return to a *workbench*. Built
into every phase, not bolted on:

- **Personal workbench:** accounts with saved workspaces per project —
  saved configs, generated outputs, snippet library, tool history that
  syncs across devices. Your stuff is here, so you come back here.
- **A reason every week:** a visible shipping cadence — new tools and
  one flagship per quarter, a public changelog, and the request board
  showing top-voted tools actually being built.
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

First flagship candidate — **private chat builder kit**: a Matrix-based
starter for launching your own private messaging server/app, with
- a branded chat-app starter template (accounts, group chat, media),
- self-hosting blueprints (single VPS → scaled deployment),
- an honest cost calculator (100 / 10,000 / 1M users),
- a plain-English guide to end-to-end encryption options and limits.

lousuper.dev does not operate a public messenger: no user messages ever flow
through lousuper.dev's servers. The kit teaches and equips; the buyer runs it.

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
