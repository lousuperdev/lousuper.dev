"use client";

import Link from "next/link";
import { getGuide } from "@/lib/tools/crypto-guides";

// The Crypto workshop's FIELD GUIDE track: "Crypto without the casino."
// Plain-English education pages that end at the shelf's tools — read the
// guide, then go touch the thing safely.

function GuideArticle({ slug }: { slug: string }) {
  const guide = getGuide(slug);
  if (!guide) return <p className="text-sm text-red-300">Guide not found.</p>;
  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-line bg-pane px-3 py-2 text-xs text-zinc-400">
        Education only — nothing in this guide is financial advice, a price prediction, or a recommendation. It explains how
        things work so your own judgment has something solid to stand on.
      </p>
      <p className="text-base leading-relaxed text-zinc-200">{guide.intro}</p>
      {guide.sections.map((section) => (
        <section key={section.heading} className="space-y-2">
          <h3 className="font-display text-lg font-semibold text-zinc-50">{section.heading}</h3>
          {section.paragraphs.map((p, i) => (
            <p key={i} className="text-sm leading-relaxed text-zinc-300">
              {p}
            </p>
          ))}
          {section.bullets && (
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-zinc-300">
              {section.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
          {section.tell && (
            <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
              <strong>The tell:</strong> {section.tell}
            </p>
          )}
          {section.habit && (
            <p className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
              <strong>The habit that defeats it:</strong> {section.habit}
            </p>
          )}
          {section.callout && (
            <p className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-sm text-cyan-100">{section.callout}</p>
          )}
        </section>
      ))}
      <div className="rounded-lg border border-line bg-pane p-4">
        <h3 className="font-display text-sm font-semibold text-zinc-100">Now go touch it — safely</h3>
        <ul className="mt-2 space-y-2">
          {guide.endLinks.map((link) => (
            <li key={link.slug} className="text-sm">
              <Link className="font-semibold text-cyan-300 underline" href={`/tools/${link.slug}`}>
                {link.label}
              </Link>{" "}
              <span className="text-zinc-400">— {link.blurb}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function GuideWhatACoinIs() {
  return <GuideArticle slug="what-a-coin-is" />;
}

export function GuideWhatAWalletDoes() {
  return <GuideArticle slug="what-a-wallet-does" />;
}

export function GuideTheTenScams() {
  return <GuideArticle slug="the-ten-scams" />;
}

export function GuideHowPeopleLoseMoney() {
  return <GuideArticle slug="how-people-lose-money" />;
}
