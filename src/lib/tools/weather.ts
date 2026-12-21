// Internet Weather — public status feed definitions + normalization (pure).
// Honesty rule: a service only ever shows a state that its own public feed
// returned. Anything else is "unknown" and the UI links to the official page.

export type WeatherState = "operational" | "degraded" | "partial" | "major" | "unknown";
export interface ServiceDef { id: string; name: string; statusPageUrl: string; feedUrl?: string; kind: "statuspage" }
export interface NormalizedStatus { state: WeatherState; label: string; activeIncidents: number }

// Feed URLs verified 2026-12-20: every feedUrl below answered HTTP 200 with
// JSON at https://<host>/api/v2/summary.json. Slack's summary.json returned a
// redirect (301) to its custom status system, so Slack is link-only, as are
// AWS and Google Cloud, which do not run Statuspage at all.
export const SERVICES: ServiceDef[] = [
  { id: "github", name: "GitHub", statusPageUrl: "https://www.githubstatus.com", feedUrl: "https://www.githubstatus.com/api/v2/summary.json", kind: "statuspage" },
  { id: "npm", name: "npm", statusPageUrl: "https://status.npmjs.org", feedUrl: "https://status.npmjs.org/api/v2/summary.json", kind: "statuspage" },
  { id: "cloudflare", name: "Cloudflare", statusPageUrl: "https://www.cloudflarestatus.com", feedUrl: "https://www.cloudflarestatus.com/api/v2/summary.json", kind: "statuspage" },
  { id: "discord", name: "Discord", statusPageUrl: "https://discordstatus.com", feedUrl: "https://discordstatus.com/api/v2/summary.json", kind: "statuspage" },
  { id: "vercel", name: "Vercel", statusPageUrl: "https://www.vercel-status.com", feedUrl: "https://www.vercel-status.com/api/v2/summary.json", kind: "statuspage" },
  { id: "netlify", name: "Netlify", statusPageUrl: "https://www.netlifystatus.com", feedUrl: "https://www.netlifystatus.com/api/v2/summary.json", kind: "statuspage" },
  { id: "pypi", name: "PyPI", statusPageUrl: "https://status.python.org", feedUrl: "https://status.python.org/api/v2/summary.json", kind: "statuspage" },
  { id: "docker", name: "Docker", statusPageUrl: "https://www.dockerstatus.com", feedUrl: "https://www.dockerstatus.com/api/v2/summary.json", kind: "statuspage" },
  { id: "openai", name: "OpenAI", statusPageUrl: "https://status.openai.com", feedUrl: "https://status.openai.com/api/v2/summary.json", kind: "statuspage" },
  { id: "slack", name: "Slack", statusPageUrl: "https://status.slack.com", kind: "statuspage" },
  { id: "aws", name: "AWS", statusPageUrl: "https://health.aws.amazon.com/health/status", kind: "statuspage" },
  { id: "google-cloud", name: "Google Cloud", statusPageUrl: "https://status.cloud.google.com", kind: "statuspage" },
];

interface StatuspageSummary {
  status?: { indicator?: unknown; description?: unknown };
  incidents?: unknown;
}

export function normalizeStatus(summaryJson: unknown): NormalizedStatus {
  if (!summaryJson || typeof summaryJson !== "object") return { state: "unknown", label: "Unknown", activeIncidents: 0 };
  const s = summaryJson as StatuspageSummary;
  const indicator = typeof s.status?.indicator === "string" ? s.status.indicator : "";
  const description = typeof s.status?.description === "string" && s.status.description.trim() ? s.status.description.trim() : null;
  const activeIncidents = Array.isArray(s.incidents)
    ? s.incidents.filter((i) => { const st = (i as { status?: unknown })?.status; return st !== "resolved" && st !== "postmortem" && st !== "completed"; }).length
    : 0;
  switch (indicator) {
    case "none": return { state: "operational", label: description ?? "All systems operational", activeIncidents };
    case "minor": return { state: "degraded", label: description ?? "Minor issue / degraded performance", activeIncidents };
    case "major": return { state: "partial", label: description ?? "Partial outage", activeIncidents };
    case "critical": return { state: "major", label: description ?? "Major outage", activeIncidents };
    case "maintenance": return { state: "degraded", label: description ?? "Under maintenance", activeIncidents };
    default: return { state: "unknown", label: description ?? "Unknown", activeIncidents };
  }
}
