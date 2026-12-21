import type { Metadata } from "next";
import Link from "next/link";
import {
  DOCTRINES,
  DOGFOOD_LINE,
  FLAGSHIPS,
  ROADMAP_LAST_REVIEWED,
  type BuildStatus,
} from "@/lib/publicRoadmap";

export const metadata: Metadata = {
  title: "Roadmap — lousuper.dev",
  description:
    "Where lousuper.dev is going: the doctrines it builds by, the flagship fleet and its honest statuses, and the dogfood line — our own chat, office, stats, and status, all run from the published recipes.",
};

const STATUS_STYLES: Record<BuildStatus, string> = {
  Live: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  Building: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
  Staged: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  Queued: "border-violet-400/40 bg-violet-400/10 text-violet-300",
  Roadmapped: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
};

function StatusChip({ status }: { status: BuildStatus }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-1 font-display text-xs font-semibold uppercase tracking-widest ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[(m ?? 1) - 1]} ${d}, ${y}`;
}

export default function RoadmapPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">
          The public roadmap
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          The plan, in public, with honest statuses — reviewed {formatDate(ROADMAP_LAST_REVIEWED)}.
          “Roadmapped” means designed and written down, not built; “Live” means you can use it
          today. For what has actually shipped, the{" "}
          <Link
            href="/changelog"
            className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200"
          >
            changelog
          </Link>{" "}
          is the receipt.
        </p>
      </div>

      <section aria-label="The doctrines" className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-100">How we build</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {DOCTRINES.map((d) => (
            <div key={d.name} className="rounded-xl border border-line bg-pane/40 p-5">
              <h3 className="font-display text-base font-bold text-zinc-100">{d.name}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{d.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="The flagship fleet" className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-100">The flagship fleet</h2>
        <div className="space-y-4">
          {FLAGSHIPS.map((f) => (
            <article key={f.codename} className="rounded-xl border border-line bg-pane/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-zinc-100">
                  {f.codename}{" "}
                  <span className="text-sm font-medium text-zinc-400">— {f.name}</span>
                </h3>
                <StatusChip status={f.status} />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-label="The dogfood line" className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-100">The dogfood line</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          Every recipe we publish gets run on our own server first — if it isn&apos;t good enough
          for our chat, office, and stats, it isn&apos;t published for yours. This is the fleet,
          in the order it lights up:
        </p>
        <div className="space-y-4">
          {DOGFOOD_LINE.map((item) => (
            <article key={item.name} className="rounded-xl border border-line bg-pane/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-zinc-100">{item.name}</h3>
                <StatusChip status={item.status} />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-label="How the build list is chosen" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">How the build list is chosen</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          Three feeds decide what gets built next: a daily scout that sweeps the web for what
          people are asking for; the site&apos;s own search intelligence — the anonymous,
          aggregate list of searches that found nothing, which is a build list written by visitors
          themselves; and the Kirkland gap list, where tools that grade LAGS against their
          incumbent wait for their upgrade. A nightly build shift works the list while the
          workshop sleeps. Your move, if you want one:{" "}
          <Link
            href="/request"
            className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200"
          >
            request a tool
          </Link>{" "}
          — requests are read, counted, and shipped from.
        </p>
      </section>
    </div>
  );
}
