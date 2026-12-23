"use client";

import { useState } from "react";
import Link from "next/link";
import { Field, StatGrid, inputClass, textareaClass } from "@/components/ui";
import {
  CONTACT_EMAIL,
  PACKAGES,
  PACKAGE_PRICE_PLACEHOLDER,
  PROJECT_TYPES,
  STATUS_URL,
  buildProjectBriefMailto,
  type ProjectBrief,
} from "@/lib/site";
import { TOOLS, liveCategories } from "@/lib/registry";

const primaryLinkClass =
  "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300";
const disabledLinkClass = " pointer-events-none opacity-40";
const inlineLinkClass =
  "text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200";

function Section({
  id,
  heading,
  intro,
  children,
}: {
  id: string;
  heading: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-label={heading} className="scroll-mt-20 space-y-4 rounded-xl border border-line bg-pane/40 p-5">
      <div>
        <h2 className="font-display text-xl font-bold text-zinc-100">{heading}</h2>
        {intro && <p className="mt-1 text-sm leading-relaxed text-zinc-400">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

const STEPS = [
  {
    title: "You describe it",
    body: "Use the brief below — a few sentences about what you need is enough. It opens in your own email app; nothing is collected by this site.",
  },
  {
    title: "You get a fixed quote",
    body: "After a short back-and-forth to pin the scope down, you get one number for the whole project. No hourly meter running, no surprise line items — if the scope changes, we re-quote before any work happens, not after.",
  },
  {
    title: "A deposit starts the build",
    body: "Accept the quote and you get a deposit invoice (see Payment, below). The moment it settles, work begins — and you see progress as it comes together, while changes are still cheap.",
  },
  {
    title: "It's yours",
    body: "The balance invoice settles at handover, and then code, accounts, and documentation are yours in full. You own the thing you paid for, outright — and for two weeks (14 days) after handover, fixes are included: if anything delivered doesn't do what the scope promised, it gets repaired free.",
  },
];

const PAYMENT_RAILS = [
  {
    name: "Digital dollars (USDC & USDT)",
    note: "Stablecoins pegged one-to-one to the US dollar — the money of this practice. A quote in dollars settles in dollars: no exchange-rate roulette between the quote and the payment, and no coin speculation anywhere in the deal.",
  },
  {
    name: "Bitcoin",
    note: "If you'd rather pay in bitcoin, quotes are still in dollars and the invoice converts at its own rate — over Lightning or on-chain, through my own BTCPay server.",
  },
  {
    name: "Deposit to start",
    note: "Every project runs the same way: quote agreed, deposit invoice issued for half the quoted price, work starts when the deposit settles, and the balance invoice is due at handover before the final delivery changes hands. Half up front, half on delivery — nothing is ever owed beyond the quoted number.",
  },
];

export default function HirePage() {
  const [type, setType] = useState<string>(PROJECT_TYPES[0]);
  const [details, setDetails] = useState("");
  const [name, setName] = useState("");
  const [extra, setExtra] = useState("");
  const brief: ProjectBrief = { type, details, name, extra };
  const valid = details.trim().length > 0;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Work with me</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          lousuper.dev is one freelancer — Lou — building tools for people who build things. Everything in the
          toolbox is free, forever; client work is how the lights stay on. This page is the whole front door:
          fixed-scope packages with the scope written out in full, the proof of work one click away, and exactly
          how payment works — crypto only, deposit to start — stated before you ever write a word.
        </p>
        <p className="mt-4">
          <a href="#brief" className={primaryLinkClass + " inline-block min-h-11 px-5 py-3"}>
            Start a project brief ↓
          </a>
        </p>
      </div>

      <Section
        id="proof"
        heading="The proof is public"
        intro="Don't take a freelancer's word for the work — the work is sitting right here, free, and it is the portfolio. These numbers are counted live from this site's own catalog:"
      >
        <StatGrid
          stats={[
            { label: "Free tools, live now", value: String(TOOLS.length) },
            { label: "Workshops of tools", value: String(liveCategories().length) },
            { label: "Live properties run", value: "2" },
            { label: "Uploads of your files", value: "0" },
          ]}
        />
        <p className="text-sm leading-relaxed text-zinc-400">
          The second property is the{" "}
          <a href="https://lousuper.com" className={inlineLinkClass}>
            lousuper.com sports desk
          </a>{" "}
          — live scores, standings, and a cast of writers, run on the same one-person model. Every tool here is an
          original implementation or openly licensed, listed in full on the{" "}
          <Link href="/licenses" className={inlineLinkClass}>
            licenses page
          </Link>
          , and the whole catalog is the{" "}
          <Link href="/catalog" className={inlineLinkClass}>
            catalog
          </Link>{" "}
          — judge it before you spend anything.
        </p>
        {STATUS_URL ? (
          <p className="text-sm leading-relaxed text-zinc-400">
            Uptime is published, not promised: the{" "}
            <a href={STATUS_URL} className={inlineLinkClass}>
              live status page
            </a>{" "}
            shows the same numbers I see.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-zinc-400">
            The public status board is being stood up on my own server; until it opens, the{" "}
            <Link href="/status" className={inlineLinkClass}>
              status page
            </Link>{" "}
            states the uptime commitment plainly instead of faking a live feed.
          </p>
        )}
      </Section>

      <Section
        id="packages"
        heading="Fixed-scope packages"
        intro="Four packages, each with its scope and deliverables written out in full — what a fixed price has to mean before anyone agrees to one. The price on each card is the starting price for the scope exactly as written; if your project runs past it, you get a free fixed quote before any work begins, which is how projects have always started here."
      >
        <div className="space-y-4">
          {PACKAGES.map((p) => (
            <article key={p.id} className="rounded-lg border border-line bg-pane2/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-zinc-100">{p.name}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-zinc-400">{p.tagline}</p>
                </div>
                {p.price ? (
                  <span className="rounded-md border border-cyan-400/50 bg-cyan-400/10 px-2.5 py-1 font-display text-sm font-bold text-cyan-300">
                    {p.price}
                  </span>
                ) : (
                  <span className="rounded-md border border-dashed border-amber-400/60 bg-amber-400/5 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-widest text-amber-300">
                    {PACKAGE_PRICE_PLACEHOLDER}
                  </span>
                )}
              </div>
              <h4 className="mt-4 font-display text-xs font-semibold uppercase tracking-widest text-zinc-500">
                What&apos;s included
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-zinc-400">
                {p.includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <h4 className="mt-4 font-display text-xs font-semibold uppercase tracking-widest text-zinc-500">
                What you end up holding
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-zinc-400">
                {p.deliverables.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <h4 className="mt-4 font-display text-xs font-semibold uppercase tracking-widest text-zinc-500">
                Not included
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-zinc-400">
                {p.notIncluded.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="mt-4">
                <a
                  href="#brief"
                  onClick={() => setType(p.briefType)}
                  className={inlineLinkClass + " font-display text-sm font-semibold"}
                >
                  Start a brief for this package ↓
                </a>
              </p>
            </article>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-zinc-400">
          The self-hosting menu is public — browse the{" "}
          <Link href="/stacks" className={inlineLinkClass}>
            Stacks recipes
          </Link>{" "}
          and point at the one you want running. Need ongoing help instead of a package? Virtual-assistant work is
          quoted by the brief, not packaged — pick it in the form below.
        </p>
      </Section>

      <Section id="how" heading="How a project runs">
        <ol className="space-y-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-400/50 bg-cyan-400/10 font-display text-sm font-bold text-cyan-300"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-zinc-100">{s.title}</h3>
                <p className="mt-0.5 text-sm leading-relaxed text-zinc-400">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="pay"
        heading="How payment works — crypto only"
        intro="This practice settles in crypto, end to end. No cards, no processors, no bank wires — by design, not by accident: crypto settles finally, in full, without a middleman taking a percentage of a freelancer's invoice or holding a veto over it being paid. What can be stated exactly is the machinery:"
      >
        <ul className="space-y-3">
          {PAYMENT_RAILS.map((m) => (
            <li key={m.name} className="text-sm leading-relaxed text-zinc-400">
              <strong className="font-display text-zinc-100">{m.name}.</strong> {m.note}
            </li>
          ))}
        </ul>
        <p className="rounded-lg border border-dashed border-line bg-pane2/40 p-4 text-sm leading-relaxed text-zinc-400">
          <strong className="font-display text-zinc-100">Honest status:</strong> the payment node — my own BTCPay
          Server for bitcoin and Bitcart for stablecoins — is in setup right now. Until it opens, deposits are
          arranged inside the project email thread, with a fresh payment address issued per project and never a
          published one. There is deliberately no payment button on this page: a button that doesn&apos;t settle
          anywhere real would be theater.
        </p>
      </Section>

      <Section
        id="capacity"
        heading="Capacity, honestly"
        intro="One pair of hands. Projects are taken on in the order briefs arrive, and if the queue is full you'll be told the real wait up front — a project is never accepted just to sit in a pile. Small, well-described briefs move fastest."
      >
        <p className="text-sm leading-relaxed text-zinc-400">
          Prefer to look around first? The{" "}
          <Link href="/catalog" className={inlineLinkClass}>
            catalog
          </Link>{" "}
          is the work, public and free — judge it before you spend anything.
        </p>
      </Section>

      <Section
        id="brief"
        heading="Start a project brief"
        intro="Fill in what you can — only the middle box is required. The button opens the brief in your own email app, addressed and ready to send; this page sends nothing anywhere by itself."
      >
        <Field label="What kind of project?">
          <select className={inputClass} value={type} onChange={(e) => setType(e.target.value)}>
            {PROJECT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What should it do?">
          <textarea
            className={textareaClass}
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Every Monday I copy numbers out of three spreadsheets into a report by hand. I want a tool that does it in one click…"
          />
        </Field>
        <Field label="Your name (optional)">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="So the reply knows what to call you" />
        </Field>
        <Field label="Anything else (optional)">
          <textarea
            className={textareaClass}
            rows={2}
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            placeholder="Timeline, budget range, links to examples — whatever helps."
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href={buildProjectBriefMailto(brief)}
            aria-disabled={!valid}
            className={primaryLinkClass + (valid ? "" : disabledLinkClass)}
          >
            Open this brief in your email app
          </a>
          <p className="text-xs text-zinc-500">
            Or write directly:{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-cyan-300 transition hover:text-cyan-200">
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </Section>
    </div>
  );
}
