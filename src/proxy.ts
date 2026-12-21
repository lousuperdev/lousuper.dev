import { NextResponse, type NextRequest } from "next/server";

/**
 * Hard gate for the unlisted search-intelligence readout. Under Partial
 * Prerendering, a notFound() inside the page streams the 404 UI inside a
 * 200 shell — the status code can't change once the shell has flushed.
 * This proxy runs BEFORE rendering, so a missing/wrong key (or no key
 * configured at all) is a true HTTP 404 and the digest never renders.
 * The page repeats the same check as defense in depth.
 */
export function proxy(req: NextRequest) {
  const expected = process.env.SEARCH_INTEL_KEY;
  const key = req.nextUrl.searchParams.get("key");
  if (!expected || !key || key !== expected) {
    return new NextResponse("404: This page could not be found.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/search-intel"] };
