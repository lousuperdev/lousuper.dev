// Site-wide money plumbing — the constants and builders behind /hire and
// /tip, the two pages that turn the free-forever model on.
//
// The model, on purpose: lousuper.dev holds no merchant account, so there
// is no card acceptance anywhere. Tips travel through platforms that are
// themselves the merchant (Ko-fi, GitHub Sponsors). Freelance client work
// settles in crypto only — dollar stablecoins (USDC/USDT) as the money,
// plus Bitcoin — through Louis's own BTCPay/Bitcart node, deposit-to-start,
// never through a card processor. This file is the single source for those
// outbound links and for the /hire package data.

/** Where project briefs and site mail land. */
export const CONTACT_EMAIL = "lou@lousuper.dev";

/**
 * Ko-fi page URL — EMPTY until the Ko-fi account exists.
 * /tip checks this before rendering a link and shows an honest "being set
 * up" card while it is empty. When the account is live, set this one line
 * to the real page URL. Never put a guessed or look-alike URL here.
 */
export const KOFI_URL = "";

/**
 * GitHub Sponsors profile URL — EMPTY until Sponsors is enabled on the
 * GitHub account. Same rule as KOFI_URL: /tip renders no link until this
 * holds the real URL.
 */
export const GITHUB_SPONSORS_URL = "";

/**
 * Bitcoin tip link — EMPTY until Louis's own BTCPay Server is deployed
 * (see ROADMAP: "Louis's own BTCPay — live demo + tip rail"). When it
 * lands, this holds the BTCPay tip page URL from that deployment.
 * It must never hold a raw wallet address: tips go through BTCPay, which
 * issues a fresh invoice per tip, so no address is ever published here.
 */
export const BTCPAY_TIP_URL = "";

/**
 * Newsletter (the lousuper.dev dispatch) signup endpoint — EMPTY until
 * Louis's own Listmonk instance is deployed (dogfood line). While empty,
 * the signup form runs in mailto mode: it composes a "Sign me up" email
 * to CONTACT_EMAIL and says so plainly. When the Listmonk public
 * subscription form endpoint exists, this holds its URL and the same
 * form becomes a real double-opt-in list signup with no redesign.
 * Never invent a URL here (tests/money.test.ts guards the shape).
 */
export const LISTMONK_FORM_URL = "";

/**
 * Public status page URL — EMPTY until Louis's own Uptime Kuma instance
 * is deployed (NIGHT WATCHMAN recipe in Stacks; the deployment waits on
 * its DNS record). While empty, /status presents the uptime commitment
 * and the monitoring approach without faking live data. When the
 * instance is live, this holds its public status-page URL (on a
 * lousuper.dev subdomain) and /status links straight to it.
 */
export const STATUS_URL = "";

/** The kinds of client work the /hire brief form offers. */
export const PROJECT_TYPES = [
  "A custom tool or automation",
  "A website or store, built and handed over",
  "A self-hosting setup (from the Stacks recipes)",
  "Virtual assistant — ongoing help",
  "Something else",
] as const;

/**
 * The fixed-scope packages sold on /hire. Scope and deliverables are fully
 * written, and the starting prices are Louis's own, set 2026-12-22 —
 * never invent a number here: a made-up price on a live page is a quote
 * Louis never gave. /hire renders PACKAGE_PRICE_PLACEHOLDER wherever a
 * price would go, so a package with `price: null` never shows a figure.
 */
export const PACKAGE_PRICE_PLACEHOLDER = "Price to be set";

export interface ServicePackage {
  id: string;
  name: string;
  /** One line: what it produces and who it is for. */
  tagline: string;
  /** The fixed scope — what the one fixed price covers. */
  includes: string[];
  /** The concrete artifacts the client ends up holding. */
  deliverables: string[];
  /** The boundary — what the package is not, stated before anyone pays. */
  notIncluded: string[];
  /** The matching entry in PROJECT_TYPES, so a package card can pre-fill
   *  the brief form. */
  briefType: (typeof PROJECT_TYPES)[number];
  /** Starting price in USD as posted, or null to show the placeholder. */
  price: string | null;
}

export const PACKAGES: ServicePackage[] = [
  {
    id: "custom-tool",
    name: "The Custom Tool",
    tagline: "One job you currently do by hand, turned into a tool that does it in seconds.",
    includes: [
      "A scoping exchange that pins the job to one page: inputs, outputs, and the edge cases that matter",
      "One focused tool, built for the way you already work — not a platform, not a suite",
      "Built to run where you need it: in the browser, as a script on your machine, or on your own server",
      "Two revision rounds on the delivered tool, for fit and finish",
    ],
    deliverables: [
      "The working tool, live or installable",
      "Full source code — yours, outright",
      "A plain-English usage guide written for the person who will actually run it",
      "A handover note: how it works, and how to get it changed later",
    ],
    notIncluded: [
      "Hosting on my servers — the tool runs on yours",
      "Ongoing operation or monitoring — that is a separate conversation",
    ],
    briefType: "A custom tool or automation",
    price: "From $400",
  },
  {
    id: "automation",
    name: "The Automation",
    tagline: "The recurring process your team runs by hand, running itself.",
    includes: [
      "A map of the current process, step by step, agreed before anything is built",
      "The automation itself — scheduled, triggered, or on demand, matched to the process",
      "Failure alerts that reach a human when the automation cannot complete a run",
      "Set up under your accounts and credentials, on your infrastructure",
    ],
    deliverables: [
      "The running automation, in production on your setup",
      "Source code and configuration, in full",
      "A runbook: what it does, how to check it, how to stop it",
      "A plain-English handover note",
    ],
    notIncluded: [
      "Accounts or subscriptions in my name — everything runs under yours",
      "Hand work in disguise — if a step genuinely needs a human, the scope says so up front",
    ],
    briefType: "A custom tool or automation",
    price: "From $750",
  },
  {
    id: "website",
    name: "The Website",
    tagline: "A site or a store that ends up yours in every sense — domain, code, accounts.",
    includes: [
      "Look and structure agreed from examples before the build starts",
      "Pages, navigation, and the plumbing a working site needs — contact paths, metadata, the basics done properly",
      "For a store: checkout wired to your own payment account, so customers pay you, never me",
      "Deployed to your hosting, on your domain, with a guided handover",
    ],
    deliverables: [
      "The live site, on your domain",
      "The complete project — source code and content, exportable at any time",
      "An owner's guide: logins, updates, and how anything gets changed",
      "Every account created for the project, transferred to you",
    ],
    notIncluded: [
      "Hosting on my infrastructure — your site lives on yours",
      "A monthly ransom to keep your own site online — there isn't one",
    ],
    briefType: "A website or store, built and handed over",
    price: "From $1,200",
  },
  {
    id: "self-host-setup",
    name: "The Self-Host Setup",
    tagline: "A Stacks recipe stood up on your own server, by the person who wrote it.",
    includes: [
      "One recipe from the public Stacks catalog, installed on your VPS or home server",
      "Your domain and HTTPS wired up properly",
      "The guided setup, verified at each step — it demonstrably works before the job is done",
      "Admin credentials created by you, in your hands only, at the moment they are needed",
    ],
    deliverables: [
      "The running service, on your infrastructure",
      "A setup record: what was installed, where, and how it updates",
      "Backup steps for the service, written down",
      "Notes on your setup that are yours alone — the recipe itself stays public",
    ],
    notIncluded: [
      "Your passwords or recovery keys — those are created by you and never pass through me",
      "Ongoing server management — available as its own conversation",
    ],
    briefType: "A self-hosting setup (from the Stacks recipes)",
    price: "From $600",
  },
];

export interface ProjectBrief {
  type: string;
  /** What the thing should do — the only required field. */
  details: string;
  name: string;
  /** Timeline, budget, links — anything else the client wants to add. */
  extra: string;
}

function mailtoUrl(subject: string, lines: [string, string][]): string {
  const body = lines
    .filter(([, v]) => v.trim())
    .map(([label, v]) => `${label}: ${v}`)
    .join("\n");
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Compose the /hire brief as an email in the visitor's own mail app —
 *  the same backend-free pattern as /feedback: this site collects nothing. */
export function buildProjectBriefMailto(b: ProjectBrief): string {
  return mailtoUrl(`[Project] ${b.type}`, [
    ["Project type", b.type],
    ["What it should do", b.details],
    ["Name", b.name],
    ["Anything else (timeline, budget, links)", b.extra],
  ]);
}
