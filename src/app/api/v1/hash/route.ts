import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { badRequest, json, rateLimit, readJsonBody } from "../ratelimit";

const ALGOS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;
type Algo = (typeof ALGOS)[number];

// OPEN KITCHEN: POST /api/v1/hash — SHA digest of a text string.
export async function POST(request: NextRequest) {
  const limited = rateLimit(request, "hash");
  if (limited) return limited;

  const body = await readJsonBody(request);
  if (!body) return badRequest("Request body must be a JSON object.");

  const { text, algo } = body;
  if (typeof text !== "string") {
    return badRequest('Field "text" is required and must be a string.');
  }
  const chosen: Algo = algo === undefined ? "SHA-256" : (algo as Algo);
  if (!ALGOS.includes(chosen)) {
    return badRequest(
      `Field "algo" must be one of: ${ALGOS.join(", ")}.`
    );
  }

  const digest = createHash(chosen.toLowerCase().replace("-", ""))
    .update(text, "utf8")
    .digest("hex");

  return json({
    api: "OPEN KITCHEN",
    tool: "Hash Generator",
    codename: "HASH SLINGER",
    algo: chosen,
    digest,
  });
}
