import type { NextRequest } from "next/server";
import { clientIp } from "../v1/ratelimit";
import { chatState, configFromEnv } from "@/lib/chat/config";
import {
  BlockedConfigError,
  DryWellError,
  UnconfiguredError,
  chatRateLimiter,
  noteDry,
  noteRequest,
  streamChat,
  validateMessages,
} from "@/lib/chat/gateway";

// THE CONCIERGE gateway. POST { messages } streams a plain-text answer
// from the first healthy free provider; GET reports whether the ladder
// is wired — provider NAMES only, never keys, never endpoints.
//
// Nothing about a conversation is logged or stored here: requests are
// counted, content is not. See src/lib/chat/gateway.ts.

// Reading request headers keeps this handler dynamic per-request.
export async function GET(request: NextRequest) {
  void request.headers.get("user-agent");
  const config = configFromEnv();
  return Response.json(
    {
      state: chatState(config),
      providers: config.providers.map((p) => p.label),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

function jsonError(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const limited = chatRateLimiter.check(`chat:${clientIp(request)}`);
  if (limited) {
    return jsonError(429, {
      state: "rate_limited",
      error: "Too many questions at once — give the free well a few seconds.",
      retryAfter: limited.retryAfter,
    });
  }

  const config = configFromEnv();
  if (config.blocked) {
    return jsonError(503, {
      state: "blocked",
      error: "The Concierge is switched off by a configuration policy on this server.",
    });
  }
  if (config.providers.length === 0) {
    return jsonError(503, {
      state: "wiring",
      error: "The Concierge is still being wired — no AI provider keys are configured yet.",
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, { error: "Request body must be JSON." });
  }
  const validation = validateMessages(
    (body as { messages?: unknown } | null)?.messages
  );
  if (!validation.ok) {
    return jsonError(400, { error: validation.error });
  }

  noteRequest();
  const generator = streamChat(config, validation.messages);

  // Pull the first delta BEFORE committing to a 200 stream, so a dry
  // well is an honest 503 instead of a broken half-answer.
  let first: IteratorResult<string>;
  try {
    first = await generator.next();
  } catch (err) {
    if (err instanceof DryWellError) {
      noteDry();
      return jsonError(503, {
        state: "dry",
        error:
          "The free well is dry right now — every free AI provider is busy or out of quota. It refills; try again in a bit.",
      });
    }
    if (err instanceof UnconfiguredError || err instanceof BlockedConfigError) {
      return jsonError(503, { state: "wiring", error: "The Concierge is still being wired." });
    }
    throw err;
  }
  if (first.done) {
    noteDry();
    return jsonError(503, {
      state: "dry",
      error: "The free well is dry right now — try again in a bit.",
    });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(first.value));
        for await (const delta of generator) {
          controller.enqueue(encoder.encode(delta));
        }
      } catch {
        // A mid-stream failure just ends the answer the visitor has;
        // the partial reply stays on their screen.
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
