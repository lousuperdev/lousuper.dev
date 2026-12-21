// Site-wide money plumbing — the constants and builders behind /hire and
// /tip, the two pages that turn the free-forever model on.
//
// The model, on purpose: lousuper.dev sells nothing and holds no merchant
// account, so there is no card acceptance anywhere. Tips travel through
// platforms that are themselves the merchant (Ko-fi, GitHub Sponsors), and
// freelance client work is invoiced to bank transfer, Wise, PayPal, or
// Bitcoin. This file is the single source for those outbound links.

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
