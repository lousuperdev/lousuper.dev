import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About — lousuper.dev",
  description:
    "lousuper.dev is one freelancer building a huge, free toolbox in the open: every tool runs in your browser, nothing is uploaded, nothing is locked, and the tip jar is the whole business model.",
};

const linkClass =
  "text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200";
const primaryLinkClass =
  "inline-block rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300";
const secondaryLinkClass =
  "inline-block rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3";

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold text-zinc-100">{heading}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-zinc-400">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">
          One person, a very large toolbox
        </h1>
        <p className="mt-3 leading-relaxed text-zinc-300">
          Hi — I&apos;m Lou, a freelance developer, and lousuper.dev is my workshop with the door
          left open. It&apos;s a growing suite of tools for developers, IT admins, creators, data
          people, and anyone who has ever typed “convert this file” into a search bar at 1 a.m.
          Every tool is free. Not free-trial free, not free-with-a-catch free — free, forever, with
          no accounts and no paid tier. This page is the whole story, because a toolbox you&apos;re
          asked to trust should tell you exactly how it works.
        </p>
      </div>

      <Section heading="Why free forever is the business model, not a promotion">
        <p>
          The tools here run entirely in your browser, on your machine. That one design decision
          deletes most of the usual costs — there is no server chewing through your files, no
          per-seat licensing, no storage bill for other people&apos;s data — and it deletes the
          usual reasons to charge. What&apos;s left is one hosting bill and one person&apos;s
          time, and those are covered the honest way: a{" "}
          <Link href="/tip" className={linkClass}>
            tip jar
          </Link>{" "}
          for people a tool saved an hour, and{" "}
          <Link href="/hire" className={linkClass}>
            freelance client work
          </Link>{" "}
          for people who want something built. Tips unlock nothing, because there is nothing
          locked. That&apos;s the deal, and it doesn&apos;t change.
        </p>
      </Section>

      <Section heading="We never see your files — and that's architecture, not a promise">
        <p>
          Most tool sites ask you to upload a file, process it on their servers, and trust a
          privacy policy that it gets deleted. Here, the processing happens in the page you&apos;re
          already looking at. Your documents, photos, spreadsheets, and secrets never leave your
          device, because the code has no way to send them anywhere. The few features that do talk
          to a server — a chat assistant, a status check, an email-health lookup — say so plainly
          on their own page, and the{" "}
          <Link href="/privacy" className={linkClass}>
            privacy page
          </Link>{" "}
          describes the one aggregate statistic we do keep: which searches found nothing, so we
          know what to build next. No accounts means no account database to leak. Privacy by
          architecture beats privacy by policy, every time.
        </p>
      </Section>

      <Section heading="The Kirkland standard">
        <p>
          Costco&apos;s Kirkland brand earned its following by being as good as — or better than —
          the name brand beside it, in a bigger box, for less. That&apos;s the bar here. Every tool
          is graded against its best-known incumbent on the core job: output quality, generosity,
          speed, and finish. The verdicts are BEATS, SOLID, or LAGS — and when a tool lags, the gap
          is named and becomes the build list. Beating an incumbent means writing a better original
          tool, never copying one: everything here is an original implementation or a
          permissively-licensed open-source component, with the{" "}
          <Link href="/licenses" className={linkClass}>
            license ledger
          </Link>{" "}
          published for anyone to audit.
        </p>
      </Section>

      <Section heading="Breadth is the strategy">
        <p>
          Zoho built fifty-plus apps, bootstrapped, one ecosystem, no venture money — proof that a
          small operation with patience can out-suit the giants. lousuper.dev plays the same game:
          not one tool, but a suite — developer tools, an office, a chat kit, a code forge, a
          creator studio, a games arcade, a crypto shelf with the casino left out — all in one
          house, all handing work to each other, all free. New tools ship constantly; the{" "}
          <Link href="/changelog" className={linkClass}>
            changelog
          </Link>{" "}
          is the receipt, and the{" "}
          <Link href="/roadmap" className={linkClass}>
            public roadmap
          </Link>{" "}
          is the plan. The sky is the limit for what a toolbox can offer — the limit we keep is
          custody: we build tools, recipes, and kits that put software in your hands, and we never
          host your apps, your content, or your money.
        </p>
      </Section>

      <Section heading="Say hello">
        <p>
          Found a bug, missing a tool, or want something built? The{" "}
          <Link href="/contact" className={linkClass}>
            contact page
          </Link>{" "}
          routes all three. If this place saved you time, the{" "}
          <Link href="/tip" className={linkClass}>
            tip jar
          </Link>{" "}
          is over there — and if you need a builder,{" "}
          <Link href="/hire" className={linkClass}>
            I&apos;m for hire
          </Link>
          .
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/catalog" className={primaryLinkClass}>
            Browse the toolbox
          </Link>
          <Link href="/hire" className={secondaryLinkClass}>
            Work with me
          </Link>
        </div>
      </Section>
    </div>
  );
}
