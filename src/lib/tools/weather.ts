// Internet Weather — public status feed definitions + normalization (pure).
// Honesty rule: a service only ever shows a state that its own public feed
// returned. Anything else is "unknown" and the UI links to the official page.

export type WeatherState = "operational" | "degraded" | "partial" | "major" | "unknown";
export interface ServiceDef { id: string; name: string; statusPageUrl: string; feedUrl?: string; kind: "statuspage" }
export interface NormalizedStatus { state: WeatherState; label: string; activeIncidents: number; incidentTitles: string[]; affectedComponents: string[] }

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
  components?: unknown;
}

const ACTIVE_INCIDENT = (i: unknown) => {
  const st = (i as { status?: unknown })?.status;
  return st !== "resolved" && st !== "postmortem" && st !== "completed";
};

export function normalizeStatus(summaryJson: unknown): NormalizedStatus {
  if (!summaryJson || typeof summaryJson !== "object") return { state: "unknown", label: "Unknown", activeIncidents: 0, incidentTitles: [], affectedComponents: [] };
  const s = summaryJson as StatuspageSummary;
  const indicator = typeof s.status?.indicator === "string" ? s.status.indicator : "";
  const description = typeof s.status?.description === "string" && s.status.description.trim() ? s.status.description.trim() : null;
  const incidents = Array.isArray(s.incidents) ? s.incidents.filter(ACTIVE_INCIDENT) : [];
  const activeIncidents = incidents.length;
  // Surface what the feed already tells us: incident titles and the
  // components they affect. A board that says "2 incidents" but not what's
  // broken is withholding the useful half of the feed.
  const incidentTitles = incidents
    .map((i) => (i as { name?: unknown })?.name)
    .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
    .slice(0, 4);
  const affectedComponents = Array.isArray(s.components)
    ? s.components
        .filter((c) => { const st = (c as { status?: unknown })?.status; return typeof st === "string" && st !== "operational"; })
        .map((c) => (c as { name?: unknown })?.name)
        .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
        .slice(0, 6)
    : [];
  switch (indicator) {
    case "none": return { state: "operational", label: description ?? "All systems operational", activeIncidents, incidentTitles, affectedComponents };
    case "minor": return { state: "degraded", label: description ?? "Minor issue / degraded performance", activeIncidents, incidentTitles, affectedComponents };
    case "major": return { state: "partial", label: description ?? "Partial outage", activeIncidents, incidentTitles, affectedComponents };
    case "critical": return { state: "major", label: description ?? "Major outage", activeIncidents, incidentTitles, affectedComponents };
    case "maintenance": return { state: "degraded", label: description ?? "Under maintenance", activeIncidents, incidentTitles, affectedComponents };
    default: return { state: "unknown", label: description ?? "Unknown", activeIncidents, incidentTitles, affectedComponents };
  }
}
