// AI Crawler Control — pure logic. Builds a robots.txt that treats AI
// training crawlers, AI search crawlers, and user-triggered fetchers as
// three different decisions, because they are: blocking training does not
// have to mean disappearing from AI search answers.

export type BotKind = "training" | "ai-search" | "user-fetch" | "search";
export interface BotDef { agent: string; kind: BotKind; owner: string; note: string }
export const AI_BOTS: BotDef[] = [
  { agent: "GPTBot", kind: "training", owner: "OpenAI", note: "Collects pages to train models." },
  { agent: "ClaudeBot", kind: "training", owner: "Anthropic", note: "Collects pages to train models." },
  { agent: "Google-Extended", kind: "training", owner: "Google", note: "Training opt-out token for Gemini/Vertex; does not affect Google Search ranking." },
  { agent: "CCBot", kind: "training", owner: "Common Crawl", note: "Bulk crawl reused to train many models." },
  { agent: "Meta-ExternalAgent", kind: "training", owner: "Meta", note: "Collects pages to train Meta AI models." },
  { agent: "Bytespider", kind: "training", owner: "ByteDance", note: "Collects pages to train models." },
  { agent: "Amazonbot", kind: "training", owner: "Amazon", note: "Crawls for Alexa/model data." },
  { agent: "Applebot-Extended", kind: "training", owner: "Apple", note: "Training opt-out token for Apple Intelligence; does not affect Applebot search crawling." },
  { agent: "OAI-SearchBot", kind: "ai-search", owner: "OpenAI", note: "Finds pages so ChatGPT search can cite them." },
  { agent: "Claude-SearchBot", kind: "ai-search", owner: "Anthropic", note: "Finds pages for Claude search results." },
  { agent: "PerplexityBot", kind: "ai-search", owner: "Perplexity", note: "Indexes pages for Perplexity answers." },
  { agent: "ChatGPT-User", kind: "user-fetch", owner: "OpenAI", note: "Fetches a page a ChatGPT user asked about, in that moment." },
  { agent: "Claude-User", kind: "user-fetch", owner: "Anthropic", note: "Fetches a page a Claude user asked about, in that moment." },
  { agent: "Perplexity-User", kind: "user-fetch", owner: "Perplexity", note: "Fetches a page a Perplexity user asked about, in that moment." },
  { agent: "Googlebot", kind: "search", owner: "Google", note: "Classic search indexing. Blocking this removes you from Google Search." },
  { agent: "Bingbot", kind: "search", owner: "Microsoft", note: "Classic search indexing for Bing and partners." },
];
export type Policy = "allow" | "block";
export function buildRobotsTxt(policy: Record<string, Policy>, pathsRaw: string, sitemapRaw: string): { ok: true; text: string } | { ok: false; error: string } {
  const paths = pathsRaw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (const p of paths) if (!p.startsWith("/")) return { ok: false, error: `Every blocked path must start with / — "${p}" does not. Fix that line.` };
  if (paths.length > 50) return { ok: false, error: "That is more than 50 paths. robots.txt is a door policy, not a sitemap — keep the list short." };
  const sitemap = sitemapRaw.trim();
  if (sitemap && !/^https:\/\//i.test(sitemap)) return { ok: false, error: "The sitemap URL must be a full https:// address, or left blank." };
  const blockedPaths = paths.length ? paths : ["/"];
  const lines: string[] = ["# robots.txt built with lousuper.dev — AI Crawler Control", "# Training, AI search, and user-triggered fetches are decided separately below."];
  // Group bots by identical policy+paths to keep output readable
  for (const bot of AI_BOTS) {
    const pol = policy[bot.agent] ?? "allow";
    lines.push("", `# ${bot.owner} — ${bot.note}`, `User-agent: ${bot.agent}`);
    if (pol === "block") for (const p of blockedPaths) lines.push(`Disallow: ${p}`);
    else lines.push("Allow: /");
  }
  if (sitemap) lines.push("", `Sitemap: ${sitemap}`);
  return { ok: true, text: lines.join("\n") + "\n" };
}
export const PRESETS: Record<string, { label: string; apply: () => Record<string, Policy> }> = {
  "block-training": { label: "Block training, welcome everyone else", apply: () => Object.fromEntries(AI_BOTS.map(b => [b.agent, b.kind === "training" ? "block" as Policy : "allow" as Policy])) },
  "block-all-ai": { label: "Block all AI bots, keep classic search", apply: () => Object.fromEntries(AI_BOTS.map(b => [b.agent, b.kind === "search" ? "allow" as Policy : "block" as Policy])) },
  "allow-all": { label: "Allow everything", apply: () => Object.fromEntries(AI_BOTS.map(b => [b.agent, "allow" as Policy])) },
  "block-all": { label: "Block every bot listed", apply: () => Object.fromEntries(AI_BOTS.map(b => [b.agent, "block" as Policy])) },
};
