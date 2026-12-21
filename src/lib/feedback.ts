// Feedback & intake plumbing — deliberately backend-free.
//
// lousuper.dev has no server-side inbox and gains none for this: a visitor's
// report travels either as a public GitHub issue in the project repo, or
// through the visitor's own email app. These pure builders compose both
// paths from the same form state so the two always carry identical content.
// The GitHub field ids below MUST match the `id`s in
// .github/ISSUE_TEMPLATE/*.yml — tests/feedback.test.ts enforces that.

import { CATEGORIES, TOOLS } from "@/lib/registry";

export const GITHUB_REPO = "lousuperdev/lousuper.dev";
export const GITHUB_ISSUES_NEW = `https://github.com/${GITHUB_REPO}/issues/new`;
export const FEEDBACK_EMAIL = "lou@lousuper.dev";

/** Extra first entry in the bug form's tool dropdown, for site-wide issues. */
export const SITE_WIDE_OPTION = "The site itself (not a specific tool)";

export interface ToolOption {
  /** Value submitted onward (goes into the GitHub field / email body). */
  value: string;
  /** What the dropdown shows. */
  label: string;
}

/** Dropdown options for "which tool?" — derived from the registry so a new
 *  tool is reportable the moment it ships. */
export function toolOptions(): ToolOption[] {
  return [
    { value: SITE_WIDE_OPTION, label: SITE_WIDE_OPTION },
    ...TOOLS.map((t) => ({ value: t.name, label: `${t.name} (${t.codename})` })),
  ];
}

/** The option value for a tool slug (used by the per-tool "Report a bug"
 *  links, which carry ?tool=<slug>), or null when the slug is unknown. */
export function toolOptionForSlug(slug: string | null): string | null {
  if (!slug) return null;
  const tool = TOOLS.find((t) => t.slug === slug);
  return tool ? tool.name : null;
}

export const SEVERITY_OPTIONS = [
  "Blocks my work completely",
  "Annoying, but I can work around it",
  "Minor or cosmetic",
] as const;

export const RATING_OPTIONS = [
  "5 — Love it",
  "4 — Good",
  "3 — Okay",
  "2 — Needs work",
  "1 — Frustrating",
] as const;

export const WORKSHOP_UNSURE = "Not sure yet";

/** Dropdown options for "which workshop?" in the idea form. */
export function workshopOptions(): string[] {
  return [...CATEGORIES.map((c) => c.name), WORKSHOP_UNSURE];
}

export interface BugReport {
  tool: string;
  happened: string;
  expected: string;
  device: string;
  severity: string;
}

export interface IdeaSubmission {
  name: string;
  workshop: string;
  why: string;
}

export interface GeneralFeedback {
  feedback: string;
  rating: string;
}

function issueUrl(template: string, title: string, fields: Record<string, string>): string {
  const params = new URLSearchParams();
  params.set("template", template);
  params.set("title", title);
  for (const [key, value] of Object.entries(fields)) {
    if (value.trim()) params.set(key, value);
  }
  return `${GITHUB_ISSUES_NEW}?${params.toString()}`;
}

function mailtoUrl(subject: string, lines: [string, string][]): string {
  const body = lines
    .filter(([, v]) => v.trim())
    .map(([label, v]) => `${label}: ${v}`)
    .join("\n");
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildBugIssueUrl(r: BugReport): string {
  return issueUrl("bug_report.yml", `[Bug] ${r.tool}`, {
    tool: r.tool,
    "what-happened": r.happened,
    "what-expected": r.expected,
    "device-browser": r.device,
    severity: r.severity,
  });
}

export function buildBugMailto(r: BugReport): string {
  return mailtoUrl(`[Bug] ${r.tool}`, [
    ["Which tool", r.tool],
    ["What happened", r.happened],
    ["What you expected", r.expected],
    ["Device / browser", r.device],
    ["Severity", r.severity],
  ]);
}

export function buildIdeaIssueUrl(i: IdeaSubmission): string {
  return issueUrl("idea.yml", `[Idea] ${i.name}`, {
    "idea-name": i.name,
    workshop: i.workshop,
    "why-it-helps": i.why,
  });
}

export function buildIdeaMailto(i: IdeaSubmission): string {
  return mailtoUrl(`[Idea] ${i.name}`, [
    ["The tool or app", i.name],
    ["Workshop", i.workshop],
    ["Why it would help", i.why],
  ]);
}

export function buildFeedbackIssueUrl(f: GeneralFeedback): string {
  return issueUrl("feedback.yml", "[Feedback] Site feedback", {
    feedback: f.feedback,
    rating: f.rating,
  });
}

export function buildFeedbackMailto(f: GeneralFeedback): string {
  return mailtoUrl("[Feedback] Site feedback", [
    ["Feedback", f.feedback],
    ["Rating", f.rating],
  ]);
}
