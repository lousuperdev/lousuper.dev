import type { Metadata } from "next";
import Link from "next/link";
import { KITS, type KitDef } from "@/lib/kits";
import { getTool } from "@/lib/registry";

export const metadata: Metadata = {
  title: "Life-Event Kits — lousuper.dev",
  description:
    "Curated kits for the big logistical moments: moving house, a wedding, tax season, a new baby, and starting a business — the right tools plus an honest checklist for each.",
};

const ACCENT = "#fb923c"; // orange — the Kits section color

function KitCodename({ kit }: { kit: KitDef }) {
  return (
    <span
      className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
      style={{ color: ACCENT, backgroundColor: `${ACCENT}1f`, boxShadow: `inset 0 0 0 1px ${ACCENT}55` }}
    >
      Codename: {kit.codename}
    </span>
  );
}

function KitCard({ kit }: { kit: KitDef }) {
  const toolCount = kit.toolSlugs.filter((s) => getTool(s)).length;
  return (
    <Link
      href={`/kits/${kit.slug}`}
      className="group relative block rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition duration-200 group-hover:opacity-100"
        style={{ border: `1px solid ${ACCENT}`, boxShadow: `0 0 28px -6px ${ACCENT}, inset 0 0 18px -12px ${ACCENT}` }}
      />
      <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${ACCENT}, transparent)` }} />
      <h3 className="font-display text-[15px] font-bold text-zinc-50">{kit.name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-zinc-400">{kit.tagline}</p>
      <p className="mt-3 flex flex-wrap items-center gap-2">
        <KitCodename kit={kit} />
        <span className="font-display text-[11px] uppercase tracking-wider text-zinc-500">
          {toolCount} tools · {kit.checklist.length} checklist steps
          {kit.generator ? " · built-in generator" : ""}
        </span>
      </p>
    </Link>
  );
}

export default function KitsPage() {
  return (
    <div className="space-y-12">
      <section className="space-y-4 pt-4 text-center sm:pt-8">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-orange-400">
          Life, but with a checklist
        </p>
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Life-Event Kits: the right tools,{" "}
          <span className="bg-gradient-to-r from-orange-400 via-rose-400 to-cyan-400 bg-clip-text text-transparent">
            packed before the chaos.
          </span>
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          {KITS.length} kits for the moments life gets logistical. Each one shelves the toolbox tools that
          actually help, adds an honest step-by-step checklist that remembers your progress, and — where it
          earns its keep — a small built-in generator.
        </p>
      </section>

      <section aria-label="All kits">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KITS.map((kit) => (
            <KitCard key={kit.slug} kit={kit} />
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-pane/60 p-5">
        <h2 className="mb-2 font-display text-base font-bold text-zinc-100">How kits work</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          A kit is not a product and nothing here costs anything — it is a shelf and a list. The tools are the
          same free, in-browser tools from the{" "}
          <Link href="/" className="text-cyan-400 underline">toolbox</Link>, gathered in the order the event
          tends to demand them. Checklist progress is saved only in your browser, and every kit page says
          plainly what it cannot do (no kit here is legal, tax, or medical advice). Facing a big move? Start
          with{" "}
          <Link href="/kits/moving-house" className="text-cyan-400 underline">THE BIG MOVE</Link>.
        </p>
      </section>
    </div>
  );
}
