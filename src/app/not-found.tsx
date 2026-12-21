import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { TOOLS } from "@/lib/registry";

export const metadata: Metadata = {
  title: "Not found — lousuper.dev",
  description: "That page isn't in the toolbox. Search the catalog, open the app drawer, or ask the Concierge.",
};

// The designed 404. Kept a Server Component with plain links on purpose:
// the framework loads whatever not-found imports on every page of the
// app, so the interactive pieces live one tap away instead of inlined —
// the app drawer is in the header above, Command-K works from here, and
// the prompt box below is the Concierge's front door, linked, with the
// same honest note the homepage carries while its providers are wired.

const POPULAR = TOOLS.slice(0, 6);

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 py-6 text-center">
      <div className="space-y-3">
        <p className="flex justify-center">
          <Logo size="lg" />
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white">
          404 — this shelf is empty
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-zinc-400">
          The page you asked for isn&apos;t in the toolbox — it may have been renamed, moved, or
          never built. If it should exist, that&apos;s a build order: the tools below, the search,
          and the Concierge are all one tap away.
        </p>
      </div>

      <div className="rounded-xl border border-line bg-pane/40 p-5 text-left">
        <p className="font-display text-sm font-bold text-zinc-100">Ask the Concierge</p>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">
          Tell BELLHOP what you were trying to do and it will point you at the right tool. It lives
          on the homepage prompt and at{" "}
          <Link href="/tools/concierge" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200">
            /tools/concierge
          </Link>{" "}
          — while its free providers are being wired, it says so honestly rather than faking a
          conversation.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-block rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
          >
            Go to the homepage prompt
          </Link>
          <Link
            href="/catalog"
            className="inline-block rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
          >
            Search the full catalog
          </Link>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-zinc-500">
          Tip: press <span className="font-display font-semibold text-zinc-300">Ctrl/⌘ K</span> anywhere
          on the site to search every tool by name — or by the name of the thing you&apos;d normally
          pay for (“excel” finds the spreadsheet).
        </p>
      </div>

      <div>
        <h2 className="font-display text-sm font-bold uppercase tracking-widest text-zinc-400">
          Popular tools
        </h2>
        <ul className="mt-3 flex flex-wrap justify-center gap-2">
          {POPULAR.map((tool) => (
            <li key={tool.slug}>
              <Link
                href={`/tools/${tool.slug}`}
                className="inline-block rounded-full border border-line bg-pane2 px-3.5 py-2 font-display text-sm text-zinc-200 transition hover:bg-pane3 hover:text-cyan-200"
              >
                {tool.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm leading-relaxed text-zinc-500">
        Think this page should exist?{" "}
        <Link href="/request" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200">
          Request it
        </Link>{" "}
        — the request board is a real build list, and empty searches are how half the catalog got
        here.
      </p>
    </div>
  );
}
