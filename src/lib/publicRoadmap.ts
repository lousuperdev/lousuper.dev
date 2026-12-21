// The PUBLIC roadmap — the curated narrative behind /roadmap.
//
// This is deliberately NOT the internal ROADMAP.md (which carries build
// notes and sequencing detail). Everything here is written for visitors,
// and every status is the plain truth as of the date in LAST_REVIEWED:
// if a flagship is roadmapped rather than built, it says roadmapped.
// Future crews: update statuses here in the same commit that changes
// them in fact, and bump LAST_REVIEWED.

export const ROADMAP_LAST_REVIEWED = "2026-12-20";

export type BuildStatus = "Live" | "Building" | "Roadmapped" | "Staged" | "Queued";

export interface Doctrine {
  name: string;
  body: string;
}

export const DOCTRINES: Doctrine[] = [
  {
    name: "Free forever",
    body: "Every tool is free, with no accounts, no paid tier, and no paywall — permanently. The site is supported by a voluntary tip jar and by freelance client work, never by locking a feature.",
  },
  {
    name: "Privacy by architecture",
    body: "Tools run in your browser, on your device. Your files are never uploaded to us, because the design makes uploading impossible — privacy here is a property of the code, not a promise in a policy.",
  },
  {
    name: "No custody, ever",
    body: "We build tools, recipes, and kits that put software in your hands on your infrastructure. We never host your apps, your content, your customers, or your money.",
  },
  {
    name: "The Kirkland standard",
    body: "Every tool is graded against its best-known incumbent on the core job — output quality, generosity, speed, finish — and published as BEATS, SOLID, or LAGS with the gap named. Solid is the floor; the gaps are the build list.",
  },
  {
    name: "Breadth is the strategy",
    body: "The Zoho lesson: a suite, not a site. One house with a shelf for every job — tools, office, chat, code, money, media, games — compounding a little every day.",
  },
  {
    name: "Original or open, always",
    body: "Every line is an original implementation or a permissively-licensed open-source component, with the license ledger published on the site. Nothing proprietary, nothing lifted.",
  },
];

export interface Flagship {
  name: string;
  codename: string;
  status: BuildStatus;
  body: string;
}

export const FLAGSHIPS: Flagship[] = [
  {
    name: "Private chat builder kit",
    codename: "PARTY LINE",
    status: "Live",
    body: "A Matrix-based starter for running your own private chat server. The blueprint is published in Stacks, and our own chat server runs it in production — @lou:lousuper.dev is a real address on it.",
  },
  {
    name: "The compression moonshot",
    codename: "SQUEEZE PLAY",
    status: "Building",
    body: "Act 1 — the Compression Lab, an in-browser arena where codecs compete on public corpora — is live. Act 2, an open niche neural compressor with published, reproducible benchmarks, is the research act. No fictional algorithms, no cherry-picked numbers.",
  },
  {
    name: "The AI website & store builder",
    codename: "OPEN HOUSE",
    status: "Roadmapped",
    body: "Chat-built sites and stores that deploy in one click to your own infrastructure — your GitHub, your Coolify, your Stripe — with a portable project file and total export, always. lousuper.dev never hosts your site. Flagship #3, a phased campaign.",
  },
  {
    name: "The dating/social starter kit",
    codename: "VELVET ROPE",
    status: "Roadmapped",
    body: "A web-first dating/social starter that operators deploy and run themselves — profiles, discovery, matching, chat — each instance an island with its own door policy, safety machinery built in, and federation (Mastodon-style, doubly opt-in) designed in from day one. Sequenced after OPEN HOUSE.",
  },
  {
    name: "The Arcade",
    codename: "THE ARCADE",
    status: "Building",
    body: "A games collection climbing toward 100+ original titles — classic mechanics, original names and art, tokens and badges stored on the player's own device. The Pogo loop, minus the subscription. Its own flagships follow the classics: a real first-person shooter first, then a complete story RPG.",
  },
  {
    name: "The AI concierge",
    codename: "BELLHOP",
    status: "Live",
    body: "A chat assistant on the homepage and in the AI & ML workshop that recommends from the live catalog and answers in plain language. It runs on a ladder of free inference providers — the paid rung is absent by construction, and conversations are never logged or stored.",
  },
];

export interface DogfoodItem {
  name: string;
  status: BuildStatus;
  body: string;
}

export const DOGFOOD_LINE: DogfoodItem[] = [
  {
    name: "Chat — Matrix (PARTY LINE)",
    status: "Live",
    body: "Our own private chat server at matrix.lousuper.dev, deployed from the published recipe. Registration closed; federation on.",
  },
  {
    name: "Office — Nextcloud + OnlyOffice (THE OFFICE)",
    status: "Live",
    body: "Our own web office at office.lousuper.dev — files, calendar, contacts, tasks, and in-browser document editing, deployed from the published recipe.",
  },
  {
    name: "Stats — Umami",
    status: "Staged",
    body: "Privacy-first analytics (no cookies, no personal data), staged on the server. It lights up the moment its single DNS record lands.",
  },
  {
    name: "Status — Uptime Kuma (NIGHT WATCHMAN)",
    status: "Staged",
    body: "The monitoring recipe is published in Stacks; our own status deployment is ready and waiting on its DNS record, after which /status links straight to it.",
  },
  {
    name: "Tip rail — BTCPay Server (THE TILL)",
    status: "Queued",
    body: "Bitcoin tips served by our own BTCPay — a fresh invoice per tip, no published address, no processor in the middle. Wallet creation is an owner's-hands-only step, by design.",
  },
  {
    name: "Code forge — Forgejo (THE MIRROR)",
    status: "Queued",
    body: "Our own GitHub mirror at git.lousuper.dev — a living backup of the public repos on our own iron, deployed from the published recipe.",
  },
];
