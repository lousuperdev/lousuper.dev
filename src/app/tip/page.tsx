import type { Metadata } from "next";
import Link from "next/link";
import { BTCPAY_TIP_URL, GITHUB_SPONSORS_URL, KOFI_URL } from "@/lib/site";
import { TipJarVisual } from "@/components/TipJar";

export const metadata: Metadata = {
  title: "Tip jar — lousuper.dev",
  description:
    "lousuper.dev is free forever, with no accounts and no paid tier. If a tool saved you time, the tip jar is how you can chip in toward the hosting bill.",
};

const primaryLinkClass =
  "inline-block rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300";
const secondaryLinkClass =
  "inline-block rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3";

interface Rail {
  name: string;
  blurb: string;
  /** Outbound URL, or "" while the rail isn't live yet. */
  url: string;
  cta: string;
  /** Shown instead of a button while url is "". */
  pending: string;
}

const RAILS: Rail[] = [
  {
    name: "Ko-fi",
    blurb:
      "The classic tip jar. One-off tips, no account needed on your side — Ko-fi handles the payment, which is exactly how this site stays out of the card business.",
    url: KOFI_URL,
    cta: "Tip on Ko-fi",
    pending: "The Ko-fi page is being set up — this card becomes a button the moment the account is live.",
  },
  {
    name: "GitHub Sponsors",
    blurb:
      "If you live on GitHub anyway, sponsor from there. One-off or monthly, straight from the account you already have.",
    url: GITHUB_SPONSORS_URL,
    cta: "Sponsor on GitHub",
    pending: "Sponsors is being enabled on the project account — this card becomes a button the moment it clears.",
  },
  {
    name: "Bitcoin",
    blurb:
      "Tips in Bitcoin, served by my own BTCPay server on my own hardware — no payment processor in the middle, a fresh invoice per tip, and no wallet address published anywhere.",
    url: BTCPAY_TIP_URL,
    cta: "Tip in Bitcoin",
    pending: "Arriving with the BTCPay deployment — the rail is planned and roadmapped, and it goes live here the day the server does.",
  },
];

function RailCard({ rail }: { rail: Rail }) {
  return (
    <div className="flex flex-col rounded-xl border border-line bg-pane/40 p-5">
      <h2 className="font-display text-xl font-bold text-zinc-100">{rail.name}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">{rail.blurb}</p>
      <div className="mt-4">
        {rail.url ? (
          <a href={rail.url} target="_blank" rel="noopener noreferrer" className={rail.name === "Ko-fi" ? primaryLinkClass : secondaryLinkClass}>
            {rail.cta}
          </a>
        ) : (
          <p className="rounded-md border border-dashed border-line bg-pane2/50 px-3 py-2 text-xs leading-relaxed text-zinc-500">
            <span className="font-display font-semibold uppercase tracking-widest text-zinc-400">Coming soon.</span>{" "}
            {rail.pending}
          </p>
        )}
      </div>
    </div>
  );
}

export default function TipPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        <TipJarVisual className="h-24 w-24 shrink-0 sm:h-28 sm:w-28" />
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">The tip jar</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Every tool on lousuper.dev is free — no accounts, no subscriptions, no paid tier, and that doesn&apos;t
          change whether you tip or not. Tips are gifts, never purchases: they unlock nothing, because there is
          nothing locked. If a tool saved you an hour, this page is simply where a thank-you can land.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {RAILS.map((r) => (
          <RailCard key={r.name} rail={r} />
        ))}
      </div>

      <section aria-label="Where tips go" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5">
        <h2 className="font-display text-xl font-bold text-zinc-100">Where tips go</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          First, the hosting bill — the server this site runs on, paid before anything else. After that, tips buy
          the only other ingredient the toolbox consumes: time to build more tools. They never buy features for
          tippers, because the deal of this place is that everything ships free for everyone.
        </p>
        <p className="text-sm leading-relaxed text-zinc-400">
          Notice what&apos;s missing from the rails above: a card form. There isn&apos;t one, anywhere on this
          site — the platforms above are the merchant for their own rails, and the Bitcoin rail runs on my own
          server. lousuper.dev never touches your card number, because it never asks for it.
        </p>
      </section>

      <section aria-label="The other way to support this" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5">
        <h2 className="font-display text-xl font-bold text-zinc-100">The other way to support this</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          Tips keep the server warm; client work is the actual living. If you need a tool, a site, or a
          self-hosting setup built,{" "}
          <Link href="/hire" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200">
            the Work with me page
          </Link>{" "}
          is the front door — and every project there funds more free tools here.
        </p>
      </section>
    </div>
  );
}
