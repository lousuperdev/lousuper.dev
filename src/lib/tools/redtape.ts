// Red Tape workshop — Have Your Say logic for the Federal Register's
// public API (federalregister.gov). Pure parsing/shaping lives here so
// tests can run on fixture responses with no live network; the component
// does the fetch.
//
// Verified against the live API at build time (December 2026):
// - GET /api/v1/documents.json supports conditions[type][] and
//   conditions[publication_date][gte], fields[] selection, per_page up to
//   1000, and order=newest.
// - There is NO server-side filter for comments_close_on (the API rejects
//   it as "not a valid field"), so open periods are filtered client-side.
// - comment_url is a direct regulations.gov comment link when populated;
//   it is null on some open documents — those fall back to the document's
//   own Federal Register page, which carries the official comment button.
// - The API sends Access-Control-Allow-Origin: *, so the browser can call
//   it directly. Nothing is proxied and nothing is stored.

export interface FrAgency {
  name?: string;
  raw_name?: string;
}

export interface FrDocument {
  document_number?: string;
  title?: string;
  type?: string;
  abstract?: string | null;
  agencies?: FrAgency[];
  comments_close_on?: string | null;
  comment_url?: string | null;
  html_url?: string;
  publication_date?: string;
}

export interface FrApiResponse {
  count?: number;
  results?: FrDocument[];
}

export interface CommentPeriod {
  documentNumber: string;
  title: string;
  agency: string;
  type: string;
  /** ISO date (YYYY-MM-DD) the comment period closes. */
  closeDate: string;
  /** Whole days from today until closeDate (0 = closes today). */
  daysLeft: number;
  /** One-line plain-English summary derived from the abstract. */
  summary: string;
  /** Direct regulations.gov comment link when the API provides one. */
  commentUrl: string | null;
  /** The document's Federal Register page — always present in practice. */
  documentUrl: string;
}

const FR_API = "https://www.federalregister.gov/api/v1/documents.json";

const FR_FIELDS = [
  "title",
  "abstract",
  "agencies",
  "comments_close_on",
  "comment_url",
  "html_url",
  "publication_date",
  "document_number",
  "type",
];

/**
 * Build the API URL the component fetches: recent Rules, Proposed Rules,
 * and Notices (the types that carry comment periods), newest first. The
 * publication window keeps the payload sane; comment periods run 30–90+
 * days, so 200 days of publications covers everything still open.
 */
export function buildCommentPeriodsUrl(today: Date): string {
  const windowStart = new Date(today.getTime() - 200 * 24 * 60 * 60 * 1000);
  const params = new URLSearchParams();
  params.set("per_page", "1000");
  params.set("order", "newest");
  for (const t of ["PRORULE", "RULE", "NOTICE"]) {
    params.append("conditions[type][]", t);
  }
  params.set("conditions[publication_date][gte]", isoDay(windowStart));
  for (const f of FR_FIELDS) params.append("fields[]", f);
  return `${FR_API}?${params.toString()}`;
}

export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Whole days between two ISO dates (b - a), computed in UTC. */
export function daysBetween(aISO: string, bISO: string): number {
  const a = Date.parse(`${aISO}T00:00:00Z`);
  const b = Date.parse(`${bISO}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * Reduce a Federal Register abstract to one plain line: the first
 * complete sentence, capped. Abstracts are written in agency-ese; the
 * first sentence is almost always the "what is this" sentence. Falls
 * back honestly when there is no abstract.
 */
export function summarizeAbstract(abstract: string | null | undefined): string {
  const FALLBACK = "No summary was published with this document — open it to read what it proposes.";
  if (!abstract) return FALLBACK;
  const clean = abstract.replace(/\s+/g, " ").trim();
  if (!clean) return FALLBACK;
  const sentence = clean.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? clean;
  const MAX = 240;
  if (sentence.length <= MAX) return sentence;
  const cut = sentence.slice(0, MAX);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : MAX).trimEnd()}…`;
}

/**
 * Shape an API response into the open comment periods: documents whose
 * comments_close_on is today or later, closing soonest first.
 */
export function toCommentPeriods(res: FrApiResponse | null, todayISO: string): CommentPeriod[] {
  if (!res?.results) return [];
  const periods: CommentPeriod[] = [];
  for (const doc of res.results) {
    const close = doc.comments_close_on;
    if (!close) continue;
    const daysLeft = daysBetween(todayISO, close);
    if (Number.isNaN(daysLeft) || daysLeft < 0) continue;
    periods.push({
      documentNumber: doc.document_number ?? "",
      title: (doc.title ?? "Untitled document").trim(),
      agency: doc.agencies?.map((a) => a.name ?? a.raw_name ?? "").filter(Boolean).join("; ") || "Federal agency",
      type: doc.type ?? "",
      closeDate: close,
      daysLeft,
      summary: summarizeAbstract(doc.abstract),
      commentUrl: doc.comment_url || null,
      documentUrl: doc.html_url ?? "",
    });
  }
  periods.sort((a, b) => a.closeDate.localeCompare(b.closeDate) || a.title.localeCompare(b.title));
  return periods;
}

/** The 50 states, shared by the Red Tape data tables. */
export const US_STATES: { abbr: string; name: string }[] = [
  { abbr: "AL", name: "Alabama" }, { abbr: "AK", name: "Alaska" },
  { abbr: "AZ", name: "Arizona" }, { abbr: "AR", name: "Arkansas" },
  { abbr: "CA", name: "California" }, { abbr: "CO", name: "Colorado" },
  { abbr: "CT", name: "Connecticut" }, { abbr: "DE", name: "Delaware" },
  { abbr: "FL", name: "Florida" }, { abbr: "GA", name: "Georgia" },
  { abbr: "HI", name: "Hawaii" }, { abbr: "ID", name: "Idaho" },
  { abbr: "IL", name: "Illinois" }, { abbr: "IN", name: "Indiana" },
  { abbr: "IA", name: "Iowa" }, { abbr: "KS", name: "Kansas" },
  { abbr: "KY", name: "Kentucky" }, { abbr: "LA", name: "Louisiana" },
  { abbr: "ME", name: "Maine" }, { abbr: "MD", name: "Maryland" },
  { abbr: "MA", name: "Massachusetts" }, { abbr: "MI", name: "Michigan" },
  { abbr: "MN", name: "Minnesota" }, { abbr: "MS", name: "Mississippi" },
  { abbr: "MO", name: "Missouri" }, { abbr: "MT", name: "Montana" },
  { abbr: "NE", name: "Nebraska" }, { abbr: "NV", name: "Nevada" },
  { abbr: "NH", name: "New Hampshire" }, { abbr: "NJ", name: "New Jersey" },
  { abbr: "NM", name: "New Mexico" }, { abbr: "NY", name: "New York" },
  { abbr: "NC", name: "North Carolina" }, { abbr: "ND", name: "North Dakota" },
  { abbr: "OH", name: "Ohio" }, { abbr: "OK", name: "Oklahoma" },
  { abbr: "OR", name: "Oregon" }, { abbr: "PA", name: "Pennsylvania" },
  { abbr: "RI", name: "Rhode Island" }, { abbr: "SC", name: "South Carolina" },
  { abbr: "SD", name: "South Dakota" }, { abbr: "TN", name: "Tennessee" },
  { abbr: "TX", name: "Texas" }, { abbr: "UT", name: "Utah" },
  { abbr: "VT", name: "Vermont" }, { abbr: "VA", name: "Virginia" },
  { abbr: "WA", name: "Washington" }, { abbr: "WV", name: "West Virginia" },
  { abbr: "WI", name: "Wisconsin" }, { abbr: "WY", name: "Wyoming" },
];

/** Human label for the countdown: "Closes today", "1 day left", "12 days left". */
export function daysLeftLabel(daysLeft: number): string {
  if (daysLeft <= 0) return "Closes today";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
}
