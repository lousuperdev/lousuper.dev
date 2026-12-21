import type { MetadataRoute } from "next";

// Everything public is crawlable — the site's growth strategy IS search.
// The only disallowed path is the unlisted admin readout, which is also
// key-gated and noindexed; this is belt and suspenders, not the lock.

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/search-intel", "/api/"] }],
    sitemap: "https://lousuper.dev/sitemap.xml",
  };
}
