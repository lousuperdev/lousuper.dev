import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact — lousuper.dev",
  description:
    "Three doors, clearly labeled: hire Lou for a project, report a bug or share an idea, or just send an email. No contact form that pretends to send — this site collects nothing.",
};

const primaryLinkClass =
  "inline-block rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300";
const secondaryLinkClass =
  "inline-block rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3";

interface Door {
  heading: string;
  body: string;
  cta: string;
  href: string;
  primary?: boolean;
  external?: boolean;
}

const DOORS: Door[] = [
  {
    heading: "Hire me",
    body: "A custom tool, a website or store built and handed over, a self-hosting setup, or ongoing virtual-assistant help. The brief form takes two minutes and lands as an email in my inbox — fixed quote back, no obligation.",
    cta: "Open the brief form",
    href: "/hire",
    primary: true,
  },
  {
    heading: "Report a bug · Share an idea",
    body: "Something broken, something missing, something that should exist? The feedback page composes a public GitHub issue or a prefilled email — your words, your mail app, nothing silently submitted by this site.",
    cta: "Go to feedback",
    href: "/feedback",
  },
  {
    heading: "Everything else",
    body: "Press, partnerships, a question that fits nowhere else — email is the front door. For press materials, the press kit has the logos, colors, and facts ready to grab.",
    cta: `Email ${CONTACT_EMAIL}`,
    href: `mailto:${CONTACT_EMAIL}`,
    external: true,
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Contact</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          There is no contact form on this page, on purpose: a form would mean this site collecting
          your message, and collecting things is not what this site does. Instead, three doors —
          each one opens your own mail app or a page that composes the message with you.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {DOORS.map((door) => (
          <div key={door.heading} className="flex flex-col rounded-xl border border-line bg-pane/40 p-5">
            <h2 className="font-display text-lg font-bold text-zinc-100">{door.heading}</h2>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">{door.body}</p>
            <div className="mt-4">
              {door.external ? (
                <a href={door.href} className={secondaryLinkClass}>
                  {door.cta}
                </a>
              ) : (
                <Link href={door.href} className={door.primary ? primaryLinkClass : secondaryLinkClass}>
                  {door.cta}
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="text-sm leading-relaxed text-zinc-500">
        Security researcher? Please don&apos;t use these doors — the{" "}
        <Link
          href="/security"
          className="text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200"
        >
          security page
        </Link>{" "}
        has the disclosure path, and it goes to the front of the line.
      </p>
    </div>
  );
}
