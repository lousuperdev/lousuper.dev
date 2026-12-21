import type { Metadata } from "next";
import { NewsletterSignup } from "@/components/NewsletterSignup";

export const metadata: Metadata = {
  title: "The Dispatch — lousuper.dev",
  description:
    "The lousuper.dev dispatch: one short email when new tools land. This is its archive — the first dispatch hasn't flown yet, and this page won't pretend otherwise.",
};

export default function DispatchPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">The Dispatch</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          One short email when new tools land — what shipped, why it&apos;s worth your minute,
          nothing else. No spam, no tracking pixels, unsubscribe any time. It runs on a mailing
          list we host ourselves (Listmonk, on our own server), because an audience is not
          something you rent from a platform that can change its mind.
        </p>
      </div>

      <NewsletterSignup />

      <section aria-label="Archive" className="space-y-3 rounded-xl border border-dashed border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">Archive</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          <span className="font-display font-semibold uppercase tracking-widest text-zinc-300">
            Honest empty state:
          </span>{" "}
          the first dispatch hasn&apos;t flown yet — the list is new, the ink is wet, and an
          archive with fake back-issues would be exactly the kind of theater this site doesn&apos;t
          do. When dispatches start flying, every one of them will be archived here, in full, in
          the open — so joining late never means missing the story, only the suspense.
        </p>
        <p className="text-sm leading-relaxed text-zinc-400">
          Until then, the{" "}
          <a
            href="/changelog"
            className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200"
          >
            changelog
          </a>{" "}
          is the same story told in real time.
        </p>
      </section>
    </div>
  );
}
