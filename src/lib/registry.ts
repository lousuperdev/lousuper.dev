// Tool registry — the single source of truth for the catalog.
// Adding a tool = add an entry here + a component in src/components/tools
// and register it in src/components/tools/index.ts.
// The registry is plain serializable data on purpose: in phase 2 it moves
// behind a database/API (accounts, ratings, submissions) without reshaping.

export type CategoryId =
  | "developers"
  | "it-admins"
  | "devops"
  | "web"
  | "data"
  | "qa"
  | "security"
  | "ai-ml"
  | "mobile-iot"
  | "creators";

export interface Category {
  id: CategoryId;
  name: string;
  tagline: string;
}

export const CATEGORIES: Category[] = [
  { id: "developers", name: "Developers", tagline: "Code, debug, convert, and generate" },
  { id: "it-admins", name: "IT Admins", tagline: "Networks, systems, and diagnostics" },
  { id: "devops", name: "DevOps & SRE", tagline: "Ship, schedule, and keep it running" },
  { id: "web", name: "Web", tagline: "Build and polish for the browser" },
  { id: "data", name: "Data", tagline: "Query, clean, and convert data" },
  { id: "qa", name: "QA & Testing", tagline: "Test data, checks, and reports" },
  { id: "security", name: "Security Lab", tagline: "Defensive analysis and hardening tools" },
  { id: "ai-ml", name: "AI & ML", tagline: "Models, prompts, and datasets" },
  { id: "mobile-iot", name: "Mobile, Game & IoT", tagline: "Apps, assets, and devices" },
  { id: "creators", name: "Creators", tagline: "Write, format, and publish" },
];

export interface ToolDef {
  slug: string;
  name: string;
  category: CategoryId;
  description: string;
  keywords: string[];
}

export const TOOLS: ToolDef[] = [
  { slug: "json-formatter", name: "JSON Formatter & Validator", category: "developers", description: "Format, minify, and validate JSON with clear error messages.", keywords: ["json", "format", "prettify", "validate", "lint", "beautify"] },
  { slug: "json-to-typescript", name: "JSON → TypeScript", category: "developers", description: "Generate TypeScript interfaces from a JSON sample.", keywords: ["typescript", "interface", "types", "json", "generate"] },
  { slug: "jwt-decoder", name: "JWT Decoder", category: "developers", description: "Decode JWT header and payload, inspect claims and expiry.", keywords: ["jwt", "token", "decode", "auth", "bearer"] },
  { slug: "regex-tester", name: "Regex Tester", category: "developers", description: "Test regular expressions with live match highlighting and groups.", keywords: ["regex", "regexp", "match", "pattern", "test"] },
  { slug: "base64", name: "Base64 Encoder / Decoder", category: "developers", description: "Encode and decode Base64 and Base64URL, Unicode-safe.", keywords: ["base64", "encode", "decode", "base64url"] },
  { slug: "uuid-generator", name: "UUID Generator", category: "developers", description: "Generate bulk UUID v4 values in several formats.", keywords: ["uuid", "guid", "generate", "id", "v4"] },
  { slug: "timestamp-converter", name: "Timestamp Converter", category: "developers", description: "Convert between Unix timestamps and human-readable dates.", keywords: ["timestamp", "unix", "epoch", "date", "time", "iso"] },
  { slug: "text-diff", name: "Text Diff Checker", category: "developers", description: "Compare two texts line by line and highlight the changes.", keywords: ["diff", "compare", "text", "changes"] },
  { slug: "gitignore-generator", name: ".gitignore Generator", category: "developers", description: "Build a .gitignore from templates for popular stacks.", keywords: ["gitignore", "git", "templates", "ignore"] },
  { slug: "semver-checker", name: "Semver Checker", category: "developers", description: "Validate, compare, and bump semantic versions; explain ranges.", keywords: ["semver", "version", "npm", "compare", "bump"] },

  { slug: "subnet-calculator", name: "Subnet Calculator", category: "it-admins", description: "Network, broadcast, host range, and mask details for any IPv4 CIDR.", keywords: ["subnet", "ip", "cidr", "netmask", "network", "ipv4"] },

  { slug: "cron-builder", name: "Cron Builder & Explainer", category: "devops", description: "Build cron expressions visually and translate them to plain English.", keywords: ["cron", "schedule", "crontab", "job", "timer"] },

  { slug: "url-encoder", name: "URL Encoder / Decoder", category: "web", description: "Percent-encode and decode URLs and query components.", keywords: ["url", "encode", "decode", "percent", "uri"] },
  { slug: "color-converter", name: "Color Converter", category: "web", description: "Convert colors between HEX, RGB, and HSL with a live preview.", keywords: ["color", "hex", "rgb", "hsl", "css", "palette"] },
  { slug: "lorem-ipsum", name: "Lorem Ipsum Generator", category: "web", description: "Generate placeholder text by paragraph, sentence, or word.", keywords: ["lorem", "ipsum", "placeholder", "dummy", "text"] },
  { slug: "csp-generator", name: "CSP Generator", category: "security", description: "Build a Content Security Policy header with security warnings.", keywords: ["csp", "content security policy", "headers", "security", "xss"] },

  { slug: "json-csv-converter", name: "JSON ↔ CSV Converter", category: "data", description: "Convert JSON arrays to CSV and CSV back to JSON.", keywords: ["csv", "json", "convert", "spreadsheet", "export"] },
  { slug: "sql-formatter", name: "SQL Formatter", category: "data", description: "Format SQL queries with keyword casing and clause layout.", keywords: ["sql", "format", "query", "beautify", "database"] },

  { slug: "password-generator", name: "Password Generator", category: "security", description: "Generate strong random passwords with configurable rules.", keywords: ["password", "generate", "random", "secure"] },
  { slug: "password-strength", name: "Password Strength Analyzer", category: "security", description: "Estimate entropy, crack time, and policy compliance for a password.", keywords: ["password", "strength", "entropy", "zxcvbn", "policy", "checker"] },
  { slug: "hash-generator", name: "Hash Generator", category: "security", description: "Compute SHA-1, SHA-256, SHA-384, and SHA-512 digests.", keywords: ["hash", "sha", "sha256", "digest", "checksum"] },
  { slug: "hash-identifier", name: "Hash Identifier", category: "security", description: "Identify likely hash algorithms from a digest's format.", keywords: ["hash", "identify", "md5", "sha", "bcrypt", "argon2", "detect"] },
  { slug: "email-header-analyzer", name: "Email Header Analyzer", category: "security", description: "Parse raw email headers: hops, SPF/DKIM/DMARC, and red flags.", keywords: ["email", "header", "spf", "dkim", "dmarc", "phishing", "trace"] },
  { slug: "ioc-extractor", name: "IOC Extractor", category: "security", description: "Pull IPs, domains, URLs, hashes, and CVEs out of logs and reports.", keywords: ["ioc", "indicator", "extract", "threat", "log", "defang", "refang"] },

  { slug: "markdown-editor", name: "Markdown Editor", category: "creators", description: "Write Markdown with a live rendered preview.", keywords: ["markdown", "editor", "preview", "md", "write"] },
  { slug: "word-counter", name: "Word & Character Counter", category: "creators", description: "Count words, characters, sentences, and reading time.", keywords: ["word", "count", "character", "counter", "reading time"] },
  { slug: "qr-generator", name: "QR Code Generator", category: "creators", description: "Create downloadable QR codes for links, text, and Wi-Fi.", keywords: ["qr", "code", "generate", "barcode", "wifi"] },
];

export function getTool(slug: string): ToolDef | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function getCategory(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function toolsByCategory(id: CategoryId): ToolDef[] {
  return TOOLS.filter((t) => t.category === id);
}

export function searchTools(query: string): ToolDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return TOOLS;
  return TOOLS.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.keywords.some((k) => k.includes(q))
  );
}
