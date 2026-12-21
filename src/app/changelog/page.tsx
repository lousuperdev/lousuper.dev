import type { Metadata } from "next";
import Link from "next/link";
import { CHANGELOG } from "@/lib/changelog";

export const metadata: Metadata = {
  title: "Changelog — lousuper.dev",
  description:
    "The shipping highlight reel: what landed on lousuper.dev and when. New tools ship constantly — this is the receipt.",
};

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[(m ?? 1) - 1]} ${d}, ${y}`;
}

export default function ChangelogPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Changelog</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          This site ships constantly — most days, something lands. These are the highlights,
          newest first. For the plan rather than the receipts, see the{" "}
          <Link
            href="/roadmap"
            className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200"
          >
            public roadmap
          </Link>
          .
        </p>
      </div>

      <ol className="space-y-4">
        {CHANGELOG.map((entry) => (
          <li
            key={`${entry.date}-${entry.title}`}
            className="rounded-xl border border-line bg-pane/40 p-5"
          >
            <p className="font-display text-xs font-semibold uppercase tracking-widest text-cyan-300">
              {formatDate(entry.date)}
            </p>
            <h2 className="mt-1.5 font-display text-lg font-bold text-zinc-100">{entry.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{entry.body}</p>
          </li>
        ))}
      </ol>

      <p className="text-sm leading-relaxed text-zinc-500">
        Everything above launched on a single very long day — December 20, 2026 — which is either
        a record or a cry for help. The pace since is kept by a nightly build shift and a daily
        scout; entries land here as they ship.
      </p>
    </div>
  );
}
