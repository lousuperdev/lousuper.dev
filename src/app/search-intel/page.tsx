import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { digest, readStats } from "@/lib/searchStatsStore";

// Unlisted admin readout for search intelligence. NOT linked anywhere on
// the site, noindexed, and key-gated: set SEARCH_INTEL_KEY in the server
// environment and visit /search-intel?key=<that value>. With no key
// configured, this page does not exist (404) — the digest never ships
// open by default.

export const metadata: Metadata = {
  title: "Search intelligence — lousuper.dev",
  robots: { index: false, follow: false },
};


export default async function SearchIntelPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string }>;
}) {
  // connection() opts this page into per-request rendering under
  // cacheComponents (route-segment `dynamic` exports are banned there):
  // the key check must run live so a wrong/missing key is a real 404,
  // never a prerendered shell.
  await connection();
  const expected = process.env.SEARCH_INTEL_KEY;
  const { key } = await searchParams;
  if (!expected || !key || key !== expected) notFound();

  const data = await readStats();
  const d = digest(data);

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <header className="space-y-2">
        <h1 className="font-display text-2xl font-bold text-white">Search intelligence</h1>
        <p className="text-sm leading-relaxed text-zinc-400">
          Aggregate catalog-search demand — {d.totalSearches} searches across {d.days} day{d.days === 1 ? "" : "s"}.
          Counts only: no IPs, no user agents, no identifiers, no chat content. Zero-result queries are the build list.
        </p>
      </header>

      <section aria-label="Top zero-result queries">
        <h2 className="mb-3 font-display text-base font-bold text-zinc-100">
          <span className="text-emerald-400">$</span> Zero-result queries — what to build
        </h2>
        {d.zeroResults.length === 0 ? (
          <p className="text-sm text-zinc-500">Nothing has come up empty yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line font-display text-xs uppercase tracking-wider text-zinc-500">
                <th className="py-2 pr-3">Query</th>
                <th className="py-2 pr-3">Empty</th>
                <th className="py-2 pr-3">Total</th>
                <th className="py-2">Last seen</th>
              </tr>
            </thead>
            <tbody>
              {d.zeroResults.map((r) => (
                <tr key={r.query} className="border-b border-line/50 text-zinc-300">
                  <td className="py-2 pr-3 font-medium text-zinc-100">{r.query}</td>
                  <td className="py-2 pr-3">{r.zero}</td>
                  <td className="py-2 pr-3">{r.count}</td>
                  <td className="py-2">{r.lastDay}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-label="Top queries">
        <h2 className="mb-3 font-display text-base font-bold text-zinc-100">
          <span className="text-emerald-400">$</span> Top queries
        </h2>
        {d.top.length === 0 ? (
          <p className="text-sm text-zinc-500">No searches recorded yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line font-display text-xs uppercase tracking-wider text-zinc-500">
                <th className="py-2 pr-3">Query</th>
                <th className="py-2 pr-3">Searches</th>
                <th className="py-2 pr-3">Avg results</th>
                <th className="py-2">Last seen</th>
              </tr>
            </thead>
            <tbody>
              {d.top.map((r) => (
                <tr key={r.query} className="border-b border-line/50 text-zinc-300">
                  <td className="py-2 pr-3 font-medium text-zinc-100">{r.query}</td>
                  <td className="py-2 pr-3">{r.count}</td>
                  <td className="py-2 pr-3">{r.avgResults}</td>
                  <td className="py-2">{r.lastDay}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
