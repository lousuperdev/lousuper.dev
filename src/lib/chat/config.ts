// The Concierge's provider ladder — configuration only, no network code.
//
// The ladder is FREE, by house law (ROADMAP: the AI assistant runs on the
// $0 ladder; the paid rung stays locked unless Louis reopens it):
//
//   1. Groq            — free tier, OpenAI-compatible
//   2. OpenRouter      — FREE MODELS ONLY (model id must end in ":free")
//   3. Cerebras        — free tier, OpenAI-compatible
//   4. Cloudflare      — Workers AI free tier, OpenAI-compatible endpoint
//   5. Ollama          — the self-hosted floor, env-configured, off by default
//
// Two things are not "off by default" but ABSENT, and this module enforces
// their absence:
//   - There is no paid adapter (no OpenAI, no Anthropic, no Vultr
//     Serverless Inference). If a paid key shows up in the environment,
//     the gateway refuses to run at all rather than ever spend a cent.
//   - Google's free AI tier is excluded by policy because it trains on
//     inputs. A Gemini/Google key in the environment is likewise a hard
//     configuration error, never an adapter.
//
// API keys are read from server environment variables ONLY. Nothing in
// this module may ever be imported by client code.

export type ProviderId = "groq" | "openrouter" | "cerebras" | "cloudflare" | "ollama";

export interface ProviderConfig {
  id: ProviderId;
  label: string;
  /** Full chat-completions endpoint. */
  endpoint: string;
  /** Bearer token, or null for the keyless self-hosted floor. */
  apiKey: string | null;
  model: string;
}

export interface ChatConfig {
  /** Providers that are configured and policy-clean, in ladder order. */
  providers: ProviderConfig[];
  /** Human-readable configuration problems (never contain key material). */
  errors: string[];
  /** True when a paid or policy-excluded key was found in the environment.
      A blocked config serves nothing — the lock is fail-closed. */
  blocked: boolean;
}

type Env = Record<string, string | undefined>;

const clean = (v: string | undefined): string | undefined => {
  const t = v?.trim();
  return t ? t : undefined;
};

/** Env vars that must never power this gateway. Presence = hard block. */
const FORBIDDEN_ENV: { name: string; why: string }[] = [
  { name: "OPENAI_API_KEY", why: "OpenAI is a paid API — the paid rung is locked" },
  { name: "ANTHROPIC_API_KEY", why: "Anthropic is a paid API — the paid rung is locked" },
  { name: "VULTR_API_KEY", why: "Vultr Serverless Inference is the locked paid rung" },
  { name: "VULTR_INFERENCE_API_KEY", why: "Vultr Serverless Inference is the locked paid rung" },
  { name: "VULTR_SERVERLESS_API_KEY", why: "Vultr Serverless Inference is the locked paid rung" },
  { name: "CHAT_PAID_ENDPOINT", why: "a paid chat endpoint may not be configured" },
  { name: "GOOGLE_API_KEY", why: "Google's free AI tier trains on inputs — excluded by policy" },
  { name: "GEMINI_API_KEY", why: "Google's free AI tier trains on inputs — excluded by policy" },
  { name: "GOOGLE_GENERATIVE_AI_API_KEY", why: "Google's free AI tier trains on inputs — excluded by policy" },
];

/** Hosts a self-hosted URL may never point at (paid APIs in disguise). */
const FORBIDDEN_HOSTS = [
  "api.openai.com",
  "api.anthropic.com",
  "generativelanguage.googleapis.com",
  "api.vultrinference.com",
  "inference.vultr.com",
];

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Build the ladder from an environment map. Pure: pass process.env in the
 * route handler, pass a fixture in tests.
 */
export function loadChatConfig(env: Env): ChatConfig {
  const errors: string[] = [];
  let blocked = false;

  for (const { name, why } of FORBIDDEN_ENV) {
    if (clean(env[name])) {
      blocked = true;
      errors.push(`${name} is set, but ${why}. The Concierge refuses to run until it is removed.`);
    }
  }

  const providers: ProviderConfig[] = [];

  const groqKey = clean(env.GROQ_API_KEY);
  if (groqKey) {
    providers.push({
      id: "groq",
      label: "Groq",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: groqKey,
      model: clean(env.GROQ_MODEL) ?? "llama-3.3-70b-versatile",
    });
  }

  const openrouterKey = clean(env.OPENROUTER_API_KEY);
  if (openrouterKey) {
    const model = clean(env.OPENROUTER_MODEL) ?? "meta-llama/llama-3.3-70b-instruct:free";
    if (!model.endsWith(":free")) {
      errors.push(
        `OPENROUTER_MODEL "${model}" is refused: the Concierge may only use OpenRouter's free models (the id must end in ":free").`
      );
    } else {
      providers.push({
        id: "openrouter",
        label: "OpenRouter",
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: openrouterKey,
        model,
      });
    }
  }

  const cerebrasKey = clean(env.CEREBRAS_API_KEY);
  if (cerebrasKey) {
    providers.push({
      id: "cerebras",
      label: "Cerebras",
      endpoint: "https://api.cerebras.ai/v1/chat/completions",
      apiKey: cerebrasKey,
      model: clean(env.CEREBRAS_MODEL) ?? "llama-3.3-70b",
    });
  }

  const cfAccount = clean(env.CLOUDFLARE_ACCOUNT_ID);
  const cfToken = clean(env.CLOUDFLARE_API_TOKEN);
  if (cfAccount && cfToken) {
    providers.push({
      id: "cloudflare",
      label: "Cloudflare Workers AI",
      endpoint: `https://api.cloudflare.com/client/v4/accounts/${cfAccount}/ai/v1/chat/completions`,
      apiKey: cfToken,
      model: clean(env.CLOUDFLARE_MODEL) ?? "@cf/meta/llama-3.3-70b-fp8-fast",
    });
  } else if (cfAccount || cfToken) {
    errors.push(
      "Cloudflare Workers AI needs both CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN; only one is set, so that rung is skipped."
    );
  }

  const ollamaUrl = clean(env.OLLAMA_URL);
  if (ollamaUrl) {
    const host = hostOf(ollamaUrl);
    if (host === null) {
      errors.push(`OLLAMA_URL "${ollamaUrl}" is not a valid URL, so the self-hosted rung is skipped.`);
    } else if (FORBIDDEN_HOSTS.includes(host)) {
      blocked = true;
      errors.push(
        `OLLAMA_URL points at ${host}, a paid API host. The self-hosted rung may only point at your own machine — the Concierge refuses to run.`
      );
    } else {
      providers.push({
        id: "ollama",
        label: "Ollama (self-hosted)",
        endpoint: `${ollamaUrl.replace(/\/+$/, "")}/v1/chat/completions`,
        apiKey: null,
        model: clean(env.OLLAMA_MODEL) ?? "llama3.2",
      });
    }
  }

  // Fail-closed: a blocked environment serves nothing at all.
  return { providers: blocked ? [] : providers, errors, blocked };
}

/** The ladder as the running server sees it. Route handlers only. */
export function configFromEnv(): ChatConfig {
  return loadChatConfig(process.env);
}

export type ChatState = "ready" | "wiring" | "blocked";

export function chatState(config: ChatConfig): ChatState {
  if (config.blocked) return "blocked";
  return config.providers.length > 0 ? "ready" : "wiring";
}
