import type { NextRequest } from "next/server";
import { badRequest, json, rateLimit, readJsonBody } from "../ratelimit";

// OPEN KITCHEN: POST /api/v1/base64 — encode or decode Base64 / Base64URL.
export async function POST(request: NextRequest) {
  const limited = rateLimit(request, "base64");
  if (limited) return limited;

  const body = await readJsonBody(request);
  if (!body) return badRequest("Request body must be a JSON object.");

  const { text, mode, urlSafe } = body;
  if (typeof text !== "string") {
    return badRequest('Field "text" is required and must be a string.');
  }
  if (mode !== "encode" && mode !== "decode") {
    return badRequest('Field "mode" must be "encode" or "decode".');
  }
  if (urlSafe !== undefined && typeof urlSafe !== "boolean") {
    return badRequest('Field "urlSafe" must be a boolean when provided.');
  }
  const safe = urlSafe === true;

  let result: string;
  if (mode === "encode") {
    result = Buffer.from(text, "utf8").toString(safe ? "base64url" : "base64");
  } else {
    // Reject characters outside the relevant alphabet before decoding,
    // since Buffer.from(..., "base64") silently ignores invalid input.
    const alphabet = safe
      ? /^[A-Za-z0-9_-]+={0,2}$/
      : /^[A-Za-z0-9+/]+={0,2}$/;
    const trimmed = text.trim();
    if (!trimmed || !alphabet.test(trimmed)) {
      return badRequest(
        safe
          ? "Input is not valid Base64URL text."
          : "Input is not valid Base64 text."
      );
    }
    try {
      result = Buffer.from(trimmed, safe ? "base64url" : "base64").toString(
        "utf8"
      );
    } catch {
      return badRequest("Input could not be decoded.");
    }
  }

  return json({
    api: "OPEN KITCHEN",
    tool: "Base64 Encoder / Decoder",
    codename: "BASE JUMPER",
    mode,
    urlSafe: safe,
    result,
  });
}
