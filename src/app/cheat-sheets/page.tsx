import type { Metadata } from "next";
import Link from "next/link";
import { CHEAT_SHEETS, formatVerified, sheetShortcutCount, totalShortcutCount } from "@/lib/cheatsheets";
import { ShortcutFinder } from "@/components/ShortcutFinder";

export const metadata: Metadata = {
  title: "Cheat Sheets — keyboard shortcuts for the software you live in — lousuper.dev",
  description:
    "Searchable, printable keyboard-shortcut cheat sheets for Excel, Google Sheets, Word, VS Code, Windows, macOS, Chrome, Gmail, Slack, and Photoshop — every shortcut verified against the vendor's own documentation, with the version and check date stamped on each sheet.",
};

const ACCENT = "#fde047"; // Learning Arcade yellow — the shelf's workshop color

const FAQS = [
  {
    q: "Where do these shortcuts come from?",
    a: "Every key combination on every sheet was checked against the software maker's own official documentation — the source is linked on each sheet. Key combinations are facts; the descriptions are our own plain English. Anything we could not verify against the vendor's page did not make the sheet.",
  },
  {
    q: "How do the sheets stay up to date?",
    a: "Each sheet is stored as structured data stamped with the software version it covers and the date it was last verified. When a new version of an app ships, we diff its release notes and shortcut documentation against the sheet, update what changed, and re-stamp the version and date — a small, reviewable change, never a rewrite. If a sheet's stamp looks old, that is the sheet honestly telling you when it was last checked.",
  },
  {
    q: "A shortcut on a sheet doesn't work for me. Why?",
    a: "The usual reasons: your app is a different version than the one stamped on the sheet, the shortcut is one the app reserves or your operating system intercepts, or — for Gmail — keyboard shortcuts are turned off in settings. The vendor documentation linked on the sheet is the final word for your exact version.",
  },
  {
    q: "Can I print these?",
    a: "Yes — every sheet has a Print button that strips away the site and prints just the sheet, light and clean, made for pinning above a desk.",
  },
];

export default function CheatSheetsIndex() {
  const total = totalShortcutCount();
  return (
    <div className="space-y-10">
      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
          <Link href="/" className="transition hover:text-cyan-300">~</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">cheat-sheets</span>
        </nav>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Cheat Sheets
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-400">
          Keyboard shortcuts for the software people actually live in — {CHEAT_SHEETS.length} sheets, {total} shortcuts,
          every one verified against the maker&rsquo;s own documentation and stamped with the version it covers and the date
          it was checked. These are <em className="text-zinc-200 not-italic">living documents</em>: when a new version of
          an app ships, the sheet gets a small update and a fresh stamp, not a rewrite. Search them, filter them by
          platform, print them for the wall above your desk.
        </p>
      </div>

      <section aria-label="Shortcut finder" className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-white">
          <span aria-hidden className="mr-2" style={{ color: ACCENT }}>?</span>
          Shortcut Finder — type the action, get the keys
        </h2>
        <p className="mb-4 mt-1 text-sm text-zinc-400">
          You know what you want to do; the keys are the trivia. Search every sheet at once.
        </p>
        <ShortcutFinder />
      </section>

      <section aria-label="All cheat sheets">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CHEAT_SHEETS.map((sheet) => (
            <li key={sheet.slug}>
              <Link
                href={`/cheat-sheets/${sheet.slug}`}
                className="group relative block h-full rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
              >
                <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${ACCENT}, transparent)` }} />
                <h3 className="font-display text-[15px] font-bold text-zinc-50">{sheet.name} Cheat Sheet</h3>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">{sheet.blurb}</p>
                <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-display text-[11px] uppercase tracking-wider text-zinc-500">
                  <span>{sheetShortcutCount(sheet)} shortcuts</span>
                  <span aria-hidden>·</span>
                  <span>Covers {sheet.version}</span>
                  <span aria-hidden>·</span>
                  <span>Verified {formatVerified(sheet.verified)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="How these sheets stay current" className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-white">How a living sheet works</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
          <li>A new version of the software ships; we read its release notes and its official shortcut documentation.</li>
          <li>We diff them against the sheet: new shortcuts in, changed ones corrected, dead ones removed.</li>
          <li>The sheet&rsquo;s version stamp and verified date move to match — the change is small enough to review at a glance.</li>
          <li>If a sheet hasn&rsquo;t been re-checked lately, its stamp says so. A stale sheet admits it.</li>
        </ol>
      </section>

      <section aria-label="Cheat sheet questions" className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-white">Questions</h2>
        <dl className="mt-3 space-y-4">
          {FAQS.map((f) => (
            <div key={f.q}>
              <dt className="text-sm font-semibold text-zinc-100">{f.q}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-zinc-400">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Keyboard Shortcut Cheat Sheets",
            itemListElement: CHEAT_SHEETS.map((sheet, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: `${sheet.name} keyboard shortcuts cheat sheet`,
              url: `https://lousuper.dev/cheat-sheets/${sheet.slug}`,
            })),
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
    </div>
  );
}
