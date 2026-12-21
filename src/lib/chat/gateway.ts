// The Concierge gateway: input guardrails, a per-IP rate limiter, and the
// provider ladder itself — ordered fallback across the free providers,
// streaming the first healthy rung's answer back as plain text.
//
// Privacy by construction: this module keeps COUNTERS ONLY (how many
// requests, which rung answered). Message content is never logged,
// stored, or written anywhere — it flows from the visitor's request to
// the answering provider and back, and then it is gone.

import type { ChatConfig, ProviderConfig } from "./config";
import { buildSystemPrompt } from "./prompt";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export const MAX_MESSAGE_CHARS = 4_000;
export const MAX_HISTORY_MESSAGES = 20;
export const MAX_TOTAL_CHARS = 24_000;
export const PROVIDER_TIMEOUT_MS = 20_000;
const MAX_TOKENS = 1_024;

/* ------------------------------------------------------------------ */
/* Input validation                                                    */
/* ------------------------------------------------------------------ */

export type Validation =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; error: string };

/**
 * Validate and window an incoming conversation. Only "user" and
 * "assistant" roles are accepted from the wire — the system prompt is
 * ours alone, and a client-supplied one is refused, not ignored.
 */
export function validateMessages(input: unknown): Validation {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: "messages must be a non-empty array." };
  }
  const messages: ChatMessage[] = [];
  for (const item of input) {
    if (typeof item !== "object" || item === null) {
      return { ok: false, error: "each message must be an object." };
    }
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") {
      return { ok: false, error: 'message roles may only be "user" or "assistant".' };
    }
    if (typeof content !== "string" || content.trim().length === 0) {
      return { ok: false, error: "each message needs non-empty text." };
    }
    if (content.length > MAX_MESSAGE_CHARS) {
      return {
        ok: false,
        error: `a single message may be at most ${MAX_MESSAGE_CHARS} characters.`,
      };
    }
    messages.push({ role, content });
  }
  if (messages[messages.length - 1].role !== "user") {
    return { ok: false, error: "the last message must be from the user." };
  }
  // Window: newest MAX_HISTORY_MESSAGES, then trim oldest turns until the
  // total fits — the newest user message always survives.
  let windowed = messages.slice(-MAX_HISTORY_MESSAGES);
  let total = windowed.reduce((n, m) => n + m.content.length, 0);
  while (total > MAX_TOTAL_CHARS && windowed.length > 1) {
    total -= windowed[0].content.length;
    windowed = windowed.slice(1);
  }
  return { ok: true, messages: windowed };
}

/* ------------------------------------------------------------------ */
/* Rate limiting (the house pattern: in-memory, per IP, fixed window)  */
/* ------------------------------------------------------------------ */

export interface RateLimiter {
  /** Returns null when the request may proceed, else seconds to wait. */
  check(key: string, now?: number): { retryAfter: number } | null;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, { count: number; windowStart: number }>();
  return {
    check(key: string, now = Date.now()) {
      const bucket = buckets.get(key);
      if (!bucket || now - bucket.windowStart >= windowMs) {
        buckets.set(key, { count: 1, windowStart: now });
        return null;
      }
      bucket.count += 1;
      if (bucket.count <= limit) return null;
      return {
        retryAfter: Math.max(1, Math.ceil((bucket.windowStart + windowMs - now) / 1000)),
      };
    },
  };
}

/** Chat is precious free-tier quota: 20 completions a minute per IP. */
export const chatRateLimiter = createRateLimiter(20, 60_000);

/* ------------------------------------------------------------------ */
/* Counters — the only telemetry. Counts, never content.               */
/* ------------------------------------------------------------------ */

const counters = { requests: 0, answered: 0, dry: 0, byProvider: {} as Record<string, number> };

export function noteRequest(): void {
  counters.requests += 1;
}
export function noteAnswered(providerId: string): void {
  counters.answered += 1;
  counters.byProvider[providerId] = (counters.byProvider[providerId] ?? 0) + 1;
}
export function noteDry(): void {
  counters.dry += 1;
}
export function getChatCounters(): Readonly<typeof counters> {
  return counters;
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

/** Every rung failed or refused: the free well is dry for now. */
export class DryWellError extends Error {
  readonly code = "dry_well";
  constructor() {
    super("All free AI providers are unavailable right now.");
    this.name = "DryWellError";
  }
}

/** No provider is configured yet — the keys have not landed. */
export class UnconfiguredError extends Error {
  readonly code = "unconfigured";
  constructor() {
    super("No AI provider is configured yet.");
    this.name = "UnconfiguredError";
  }
}

/** A paid or policy-excluded key is present: the gateway will not run. */
export class BlockedConfigError extends Error {
  readonly code = "blocked_config";
  constructor() {
    super("The gateway is disabled by a configuration policy block.");
    this.name = "BlockedConfigError";
  }
}

/* ------------------------------------------------------------------ */
/* OpenAI-compatible SSE → text deltas                                 */
/* ------------------------------------------------------------------ */

/**
 * Stateful parser for an OpenAI-compatible streaming response: feed it
 * raw text chunks, get back the content deltas they complete. Partial
 * lines are buffered; "data: [DONE]" and keep-alive lines are ignored;
 * an event carrying an error makes the parse throw, so the ladder can
 * fall through when nothing has been yielded yet.
 */
export class SseDeltaParser {
  private buffer = "";

  push(chunk: string): string[] {
    this.buffer += chunk;
    const deltas: string[] = [];
    let idx: number;
    while ((idx = this.buffer.indexOf("\n")) >= 0) {
      const line = this.buffer.slice(0, idx).trim();
      this.buffer = this.buffer.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(payload);
      } catch {
        continue; // a torn line is not fatal; the next chunk may heal it
      }
      const obj = parsed as {
        error?: { message?: string };
        choices?: { delta?: { content?: unknown } }[];
      };
      if (obj.error) {
        throw new Error(obj.error.message ?? "provider stream error");
      }
      const content = obj.choices?.[0]?.delta?.content;
      if (typeof content === "string" && content.length > 0) deltas.push(content);
    }
    return deltas;
  }
}

/* ------------------------------------------------------------------ */
/* The ladder                                                          */
/* ------------------------------------------------------------------ */

export interface StreamChatOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Test seam: replace the registry-built system prompt. */
  systemPrompt?: string;
}

function providerHeaders(provider: ProviderConfig): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;
  if (provider.id === "openrouter") {
    // OpenRouter asks apps to identify themselves; harmless elsewhere.
    headers["HTTP-Referer"] = "https://lousuper.dev";
    headers["X-Title"] = "lousuper.dev Concierge";
  }
  return headers;
}

/** Reject if `promise` does not settle within `timeoutMs`; also aborts
    the provider request so a hung rung frees its socket. */
async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  controller: AbortController,
  what: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`${what} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Stream a completion, falling down the ladder until a rung answers.
 * A rung "fails" when its fetch throws, times out, returns a non-2xx
 * (quota is a 429), or its stream errors before producing any text —
 * in every such case the next rung is tried. Once text has flowed, the
 * stream is committed: a later hiccup simply ends it. If no rung
 * produces anything, DryWellError is thrown.
 */
export async function* streamChat(
  config: ChatConfig,
  messages: ChatMessage[],
  opts: StreamChatOptions = {}
): AsyncGenerator<string> {
  if (config.blocked) throw new BlockedConfigError();
  if (config.providers.length === 0) throw new UnconfiguredError();

  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? PROVIDER_TIMEOUT_MS;
  const wire = [
    { role: "system" as const, content: opts.systemPrompt ?? buildSystemPrompt() },
    ...messages,
  ];

  for (const provider of config.providers) {
    const controller = new AbortController();
    let yielded = false;
    try {
      const res = await withTimeout(
        fetchImpl(provider.endpoint, {
          method: "POST",
          headers: providerHeaders(provider),
          body: JSON.stringify({
            model: provider.model,
            messages: wire,
            stream: true,
            max_tokens: MAX_TOKENS,
            temperature: 0.4,
          }),
          signal: controller.signal,
        }),
        timeoutMs,
        controller,
        `provider ${provider.id} connect`
      );
      if (!res.ok || !res.body) {
        throw new Error(`provider ${provider.id} answered HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const parser = new SseDeltaParser();
      for (;;) {
        const { done, value } = await withTimeout(
          reader.read(),
          timeoutMs,
          controller,
          `provider ${provider.id} stream`
        );
        if (done) break;
        for (const d of parser.push(decoder.decode(value, { stream: true }))) {
          yielded = true;
          yield d;
        }
      }
      for (const d of parser.push(decoder.decode())) {
        yielded = true;
        yield d;
      }
      if (!yielded) {
        // A 200 with no text in it is a failure wearing a success costume.
        throw new Error(`provider ${provider.id} produced an empty completion`);
      }
      noteAnswered(provider.id);
      return;
    } catch (err) {
      if (yielded) {
        // Committed stream: never re-answer from a second rung mid-reply.
        return;
      }
      // Fall through to the next rung. Nothing about the failure — and
      // nothing about the conversation — is logged or stored.
      void err;
      continue;
    }
  }
  throw new DryWellError();
}
