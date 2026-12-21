import type { NextRequest } from "next/server";
import { badRequest, json, rateLimit, readJsonBody } from "../ratelimit";

const KINDS = ["json", "email", "url", "semver"] as const;
type Kind = (typeof KINDS)[number];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SEMVER_RE =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

// OPEN KITCHEN: POST /api/v1/validate — validate JSON, email, URL, or semver.
export async function POST(request: NextRequest) {
  const limited = rateLimit(request, "validate");
  if (limited) return limited;

  const body = await readJsonBody(request);
  if (!body) return badRequest("Request body must be a JSON object.");

  const { kind, value } = body;
  if (!KINDS.includes(kind as Kind)) {
    return badRequest(`Field "kind" must be one of: ${KINDS.join(", ")}.`);
  }
  if (typeof value !== "string") {
    return badRequest('Field "value" is required and must be a string.');
  }

  let valid = false;
  let details: string | undefined;

  switch (kind as Kind) {
    case "json": {
      try {
        JSON.parse(value);
        valid = true;
        details = "Parses as valid JSON.";
      } catch (err) {
        details = err instanceof Error ? err.message : "Invalid JSON.";
      }
      break;
    }
    case "email": {
      valid = EMAIL_RE.test(value.trim());
      details = valid
        ? "Matches the standard email address shape. This checks format only — it does not prove the mailbox exists."
        : "Does not match the standard email address shape (local@domain.tld).";
      break;
    }
    case "url": {
      try {
        const parsed = new URL(value);
        valid = parsed.protocol === "http:" || parsed.protocol === "https:";
        details = valid
          ? `Parses as a ${parsed.protocol.replace(":", "").toUpperCase()} URL with host ${parsed.host}.`
          : `Parses as a URL, but the protocol is ${parsed.protocol} — only http and https count here.`;
      } catch {
        details = "Does not parse as a URL. Include a scheme such as https://.";
      }
      break;
    }
    case "semver": {
      const match = SEMVER_RE.test(value.trim());
      valid = match;
      if (match) {
        const m = SEMVER_RE.exec(value.trim());
        details = `Major ${m?.[1]}, minor ${m?.[2]}, patch ${m?.[3]}${
          m?.[4] ? `, prerelease ${m[4]}` : ""
        }${m?.[5] ? `, build ${m[5]}` : ""}.`;
      } else {
        details =
          "Does not match MAJOR.MINOR.PATCH with optional -prerelease and +build metadata.";
      }
      break;
    }
  }

  return json({
    api: "OPEN KITCHEN",
    tool: "Validator",
    codename: "DOUBLE CHECK",
    kind,
    valid,
    ...(details ? { details } : {}),
  });
}
