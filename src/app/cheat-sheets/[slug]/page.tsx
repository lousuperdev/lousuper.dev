import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { CHEAT_SHEETS, formatVerified, getCheatSheet, sheetShortcutCount, type CheatSheet } from "@/lib/cheatsheets";
import { CheatSheetTable } from "@/components/CheatSheetTable";

const ACCENT = "#fde047"; // Learning Arcade yellow

export function generateStaticParams() {
  return CHEAT_SHEETS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const sheet = getCheatSheet(slug);
  if (!sheet) return { title: "Cheat sheet not found — lousuper.dev" };
  const count = sheetShortcutCount(sheet);
  return {
    title: `${sheet.name} Keyboard Shortcuts — Cheat Sheet — lousuper.dev`,
    description: `${count} ${sheet.name} keyboard shortcuts for Windows and Mac, verified against ${sheet.vendor}'s official documentation (${sheet.version}; last verified ${formatVerified(sheet.verified)}). Searchable and printable.`,
  };
}

function sheetHowTo(sheet: CheatSheet): string[] {
  return [
    `Find your action: type what you want to do in the search box above the sheet, or browse by category — the list filters as you type.`,
    `Read the column for your platform, or use the Windows / Mac filter to see only your keys.`,
    `Try the shortcut in ${sheet.name}. Nearly all of them are safe to test — the worst case is a menu opens that you can close.`,
    `Print the sheet (button above the table) and pin it where you'll see it — a week of glancing beats a month of meaning to learn.`,
  ];
}

function sheetFaqs(sheet: CheatSheet) {
  return [
    {
      q: `Which version of ${sheet.name} does this sheet cover?`,
      a: `This sheet covers ${sheet.version}. It was last verified on ${formatVerified(sheet.verified)} against ${sheet.vendor}'s official documentation, linked at the top of the sheet. When a new version changes the shortcuts, the sheet is updated and both stamps move.`,
    },
    {
      q: "Where do these shortcuts come from?",
      a: `Every key combination was checked against ${sheet.vendor}'s own documentation before it earned a row — key combinations are facts, and we only print the ones we could verify. The descriptions are original plain English written for this site.`,
    },
    {
      q: "A shortcut here does something different on my machine. Why?",
      a: `Most often your ${sheet.name} is a different version than the one stamped on this sheet, your operating system intercepts the combo first (system shortcuts win over app shortcuts), or the app has a setting that changes it. The vendor documentation linked above is the final word for your exact setup.`,
    },
    {
      q: "Can I suggest a shortcut that's missing?",
      a: "Yes — use the feedback page and name the app and the action. Additions go through the same rule as everything on the sheet: verified against the vendor's documentation first, or they don't ship.",
    },
  ];
}

export default async function CheatSheetRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sheet = getCheatSheet(slug);
  if (!sheet) notFound();
  const count = sheetShortcutCount(sheet);
  const howTo = sheetHowTo(sheet);
  const faqs = sheetFaqs(sheet);

  return (
    <div className="cheat-sheet-print space-y-8">
      {/* Print: strip the site chrome and print the sheet dark-on-white. */}
      <style>{`
        @media print {
          header, footer { display: none !important; }
          body { background: #fff !important; }
          .cheat-sheet-print, .cheat-sheet-print section, .cheat-sheet-print td, .cheat-sheet-print th,
          .cheat-sheet-print h1, .cheat-sheet-print h2, .cheat-sheet-print h3, .cheat-sheet-print p,
          .cheat-sheet-print li, .cheat-sheet-print dt, .cheat-sheet-print dd, .cheat-sheet-print span {
            background: transparent !important; color: #111 !important; box-shadow: none !important;
          }
          .cheat-sheet-print kbd { border-color: #666 !important; background: #f2f2f2 !important; color: #111 !important; }
          .cheat-sheet-print section, .cheat-sheet-print table { border-color: #bbb !important; }
        }
      `}</style>

      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500 print:hidden">
          <Link href="/cheat-sheets" className="transition hover:text-cyan-300">~/cheat-sheets</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">{sheet.slug}</span>
        </nav>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {sheet.name} Keyboard Shortcuts
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">{sheet.blurb}</p>
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-display text-xs text-zinc-400">
          <div className="flex gap-1.5">
            <dt className="uppercase tracking-wider text-zinc-500">Covers</dt>
            <dd className="text-zinc-200">{sheet.version}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="uppercase tracking-wider text-zinc-500">Shortcuts</dt>
            <dd className="text-zinc-200">{count}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="uppercase tracking-wider text-zinc-500">Verified</dt>
            <dd className="text-zinc-200">{formatVerified(sheet.verified)}</dd>
          </div>
          <div className="flex gap-1.5 print:hidden">
            <dt className="uppercase tracking-wider text-zinc-500">Source</dt>
            <dd>
              <a href={sheet.source} target="_blank" rel="noreferrer" className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-2 transition hover:text-cyan-200">
                {sheet.vendor}&rsquo;s official documentation
              </a>
            </dd>
          </div>
        </dl>
        {sheet.note && (
          <p className="mt-4 max-w-3xl rounded-lg border border-line bg-pane/60 p-3 text-sm leading-relaxed text-zinc-300">
            <span className="font-display font-semibold" style={{ color: ACCENT }}>Worth knowing: </span>
            {sheet.note}
          </p>
        )}
      </div>

      <CheatSheetTable sheet={sheet} accent={ACCENT} />

      <section aria-label={`How to use the ${sheet.name} cheat sheet`} className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6 print:hidden">
        <h2 className="font-display text-base font-bold text-white">How to use this sheet</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
          {howTo.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </section>

      <section aria-label={`${sheet.name} shortcut questions`} className="rounded-xl border border-line bg-pane/50 p-4 sm:p-6 print:hidden">
        <h2 className="font-display text-base font-bold text-white">Questions</h2>
        <dl className="mt-3 space-y-4">
          {faqs.map((f) => (
            <div key={f.q}>
              <dt className="text-sm font-semibold text-zinc-100">{f.q}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-zinc-400">{f.a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-zinc-500">
          Spot an error or a missing shortcut?{" "}
          <Link href="/feedback" className="text-cyan-300 underline decoration-cyan-400/40 underline-offset-2 transition hover:text-cyan-200">
            Tell us on the feedback page
          </Link>{" "}
          — corrections get verified against the vendor&rsquo;s docs and the stamp moves.
        </p>
      </section>

      <p className="font-display text-xs text-zinc-600 print:hidden">
        More sheets:{" "}
        <Link href="/cheat-sheets" className="text-cyan-300 transition hover:text-cyan-200">the whole Cheat Sheets shelf</Link>
        {" "}· Looking for a shortcut by what it does?{" "}
        <Link href="/tools/shortcut-finder" className="text-cyan-300 transition hover:text-cyan-200">Shortcut Finder</Link>
      </p>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "HowTo",
            name: `How to use the ${sheet.name} keyboard shortcuts cheat sheet`,
            step: howTo.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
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
