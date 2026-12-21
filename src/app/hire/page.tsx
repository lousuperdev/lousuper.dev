"use client";

import { useState } from "react";
import Link from "next/link";
import { Field, inputClass, textareaClass } from "@/components/ui";
import { CONTACT_EMAIL, PROJECT_TYPES, buildProjectBriefMailto, type ProjectBrief } from "@/lib/site";

const primaryLinkClass =
  "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300";
const disabledLinkClass = " pointer-events-none opacity-40";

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

const OFFERINGS = [
  {
    title: "Custom tools & automations",
    body: "The thing your team does by hand every week, turned into a tool that does it in seconds. Internal utilities, data wrangling, report generators, workflow glue — scoped to one job and built to do it well. The public toolbox is the portfolio: if a tool here feels like what you need, yours gets the same treatment.",
  },
  {
    title: "Websites & stores, built and handed over",
    body: "A site or a store that ends up yours in every sense: your domain, your accounts, your code. No lock-in, no monthly ransom to keep your own shop online, and a plain-English handover so you can run it — or hand it to the next developer — without me in the loop.",
  },
  {
    title: "Self-hosting setups",
    body: "The Stacks recipes, stood up on your own server by the person who wrote them: private chat, your own cloud, media, and the rest of the catalog — running on infrastructure you own, with the setup documented as it's built.",
  },
  {
    title: "Virtual assistant",
    body: "The recurring work handed off and handled: inbox and calendar management, research with sources, data entry, document and admin operations — the small jobs that eat a week an hour at a time. One-off batches or a retainer-style arrangement, quoted up front like everything else here, with a plain summary of what got done.",
  },
];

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
    title: "It's built",
    body: "You see progress as it comes together, and you can call changes while there's still time for them to be cheap.",
  },
  {
    title: "It's yours",
    body: "Code, accounts, documentation — handed over in full. You own the thing you paid for, outright.",
  },
];

const PAYMENT_METHODS = [
  {
    name: "Bank transfer (ACH)",
    note: "The default. Invoiced, traceable, and the fees stay out of your price.",
  },
  {
    name: "Wise",
    note: "For clients outside the US — send in your currency, it lands without the usual bank toll.",
  },
  {
    name: "PayPal",
    note: "If that's how your business already pays people, it works here too.",
  },
  {
    name: "Bitcoin",
    note: "Through my own BTCPay server — a fresh invoice per payment, no processor in the middle.",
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
          toolbox is free, forever; client work is how the lights stay on. If you need something built, this page
          is the whole front door: what I make, how a project runs, and exactly how payment works, stated before
          you ever write a word.
        </p>
        <p className="mt-4">
          <a href="#brief" className={primaryLinkClass + " inline-block min-h-11 px-5 py-3"}>
            Start a project brief ↓
          </a>
        </p>
      </div>

      <Section id="what" heading="What I build for clients">
        <div className="space-y-4">
          {OFFERINGS.map((o) => (
            <div key={o.title} className="rounded-lg border border-line bg-pane2/60 p-4">
              <h3 className="font-display text-base font-semibold text-zinc-100">{o.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">{o.body}</p>
            </div>
          ))}
          <p className="text-sm leading-relaxed text-zinc-400">
            The self-hosting menu is public — browse the{" "}
            <Link href="/stacks" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200">
              Stacks recipes
            </Link>{" "}
            and point at the one you want running.
          </p>
        </div>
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
        heading="What it costs, and how you pay"
        intro="Projects are quoted fixed, after a short brief — there are no posted rates because there is no standard project, and a made-up price list would be fiction. What can be stated exactly is how payment works:"
      >
        <ul className="space-y-3">
          {PAYMENT_METHODS.map((m) => (
            <li key={m.name} className="text-sm leading-relaxed text-zinc-400">
              <strong className="font-display text-zinc-100">{m.name}.</strong> {m.note}
            </li>
          ))}
        </ul>
        <p className="text-sm leading-relaxed text-zinc-400">
          One thing this page will never ask for: <strong className="text-zinc-200">a credit card.</strong> I
          don&apos;t run a merchant account, by choice — transfers are how freelance development normally settles,
          they keep card fees out of your quote, and the paperwork stays simple on both sides.
        </p>
      </Section>

      <Section
        id="capacity"
        heading="Capacity, honestly"
        intro="One pair of hands. Projects are taken on in the order briefs arrive, and if the queue is full you'll be told the real wait up front — a project is never accepted just to sit in a pile. Small, well-described briefs move fastest."
      >
        <p className="text-sm leading-relaxed text-zinc-400">
          Prefer to look around first? The{" "}
          <Link href="/catalog" className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200">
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
