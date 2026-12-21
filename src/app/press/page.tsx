import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { TOOLS, CATEGORIES, toolsByCategory } from "@/lib/registry";
import { STACKS } from "@/lib/stacks";
import { KITS } from "@/lib/kits";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Press — lousuper.dev",
  description:
    "The lousuper.dev press kit: the lou. wordmark, brand colors, a boilerplate paragraph, and the key facts — a huge free toolbox, built by one freelancer, running entirely in the browser.",
};

const linkClass =
  "text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200";

// The Neon Arcade palette, from the design tokens in globals.css and the
// workshop registry. Hex values are the brand facts; keep them in sync
// with --color-* tokens when the design system changes.
const PALETTE: { name: string; hex: string; role: string }[] = [
  { name: "Void", hex: "#0b0620", role: "Page background — deep indigo midnight" },
  { name: "Abyss", hex: "#0d0a26", role: "Header and footer ground" },
  { name: "Field", hex: "#120b2e", role: "Form fields and wells" },
  { name: "Pane", hex: "#171233", role: "Cards and panels" },
  { name: "Pane 2", hex: "#1f1850", role: "Raised surfaces, buttons" },
  { name: "Pane 3", hex: "#2a2060", role: "Hover and emphasis" },
  { name: "Line", hex: "#2b2154", role: "Borders and dividers" },
  { name: "Signal Cyan", hex: "#22d3ee", role: "Primary accent — the dot in lou." },
  { name: "Neon Magenta", hex: "#ff00ff", role: "Security Lab accent, used sparingly" },
];

const LOGO_FILES: { label: string; href: string; note: string }[] = [
  { label: "App icon (PNG)", href: "/icon.png", note: "The lou. mark as served by the site" },
  { label: "Apple touch icon (PNG)", href: "/apple-icon.png", note: "Home-screen icon, 180px class" },
  { label: "Social image (PNG)", href: "/opengraph-image.png", note: "The Open Graph / link-preview card" },
];

export default function PressPage() {
  const liveWorkshops = CATEGORIES.filter((c) => toolsByCategory(c.id).length > 0).length;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Press kit</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Everything a story, a podcast, or a link roundup needs — grab and go, no permission
          required for editorial use. Questions:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>

      <section aria-label="The logo" className="space-y-4 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">The mark</h2>
        <div className="flex items-center justify-center rounded-lg border border-line bg-void py-8">
          <Logo size="lg" />
        </div>
        <p className="text-sm leading-relaxed text-zinc-400">
          The wordmark is lowercase <strong className="text-zinc-200">lou</strong>, a cyan dot, and
          a live terminal cursor that blinks — the site is always mid-sentence, because it ships
          every day. In print and static images the cursor rests as a solid bar. Please don&apos;t
          recolor the dot, stretch the mark, or set it in another typeface; the display face is
          JetBrains Mono.
        </p>
        <ul className="space-y-2">
          {LOGO_FILES.map((f) => (
            <li key={f.href} className="flex flex-wrap items-baseline gap-x-3 text-sm">
              <a href={f.href} className={linkClass} download>
                {f.label}
              </a>
              <span className="text-zinc-500">{f.note}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Brand colors" className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-100">Brand colors</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {PALETTE.map((c) => (
            <div key={c.hex} className="overflow-hidden rounded-xl border border-line bg-pane/40">
              <div className="h-14" style={{ backgroundColor: c.hex }} aria-hidden />
              <div className="p-3.5">
                <p className="font-display text-sm font-bold text-zinc-100">{c.name}</p>
                <p className="font-display text-xs text-cyan-300">{c.hex}</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">{c.role}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-zinc-500">
          Each workshop also carries its own neon accent — cyan for Developers, Bitcoin orange for
          Crypto, crimson for After Dark — visible on the{" "}
          <Link href="/workshops" className={linkClass}>
            workshops page
          </Link>
          .
        </p>
      </section>

      <section aria-label="Boilerplate" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">Boilerplate</h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          lousuper.dev is a large, free toolbox for developers, IT admins, creators, and everyone
          who builds — built and run by one freelance developer, Lou Super. Every tool runs
          entirely in the visitor&apos;s browser: no accounts, no uploads, no paid tier, free
          forever, supported by a voluntary tip jar and freelance client work. Alongside the tools
          sit Stacks — deploy-it-yourself recipes for open-source software — a growing games
          arcade, an AI concierge, and a public API, all held to a “Kirkland standard” of matching
          or beating the best-known incumbent at every job.
        </p>
      </section>

      <section aria-label="Key facts" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">Key facts</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
          <li>
            {TOOLS.length} tools across {liveWorkshops} workshops, {STACKS.length} self-hosting
            recipes (Stacks), and {KITS.length} guided kits — counted live from the catalog, so
            this page is never out of date.
          </li>
          <li>Free forever: no accounts, no sign-up, no paid tier, no card form anywhere on the site.</li>
          <li>Privacy by architecture: tools process files in the visitor&apos;s browser; there is no upload to receive them.</li>
          <li>Open book: the code is public (MIT) and every dependency&apos;s license is listed on the licenses page.</li>
          <li>Launched December 20, 2026 — the entire first catalog shipped in a single day, and a nightly build shift keeps it growing.</li>
          <li>Run from a single server the operator owns; the site&apos;s own chat, office, and stats are dogfooded from its published recipes.</li>
        </ul>
      </section>
    </div>
  );
}
