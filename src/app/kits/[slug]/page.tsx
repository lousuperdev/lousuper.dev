import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { KITS, getKit } from "@/lib/kits";
import { getCategory, getTool } from "@/lib/registry";
import { KitChecklist } from "@/components/KitChecklist";
import { MovingBoxLabelMaker, WeddingBudgetSplitter } from "@/components/KitGenerators";

const ACCENT = "#fb923c";

export function generateStaticParams() {
  return KITS.map((k) => ({ slug: k.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const kit = getKit(slug);
  if (!kit) return { title: "Kit not found — lousuper.dev" };
  return {
    title: `${kit.name} (${kit.codename}) — Life-Event Kits — lousuper.dev`,
    description: kit.tagline,
  };
}

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="font-display text-lg font-bold text-zinc-100">
      <span aria-hidden className="mr-2 text-orange-400">$</span>
      {children}
    </h2>
  );
}

export default async function KitRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const kit = getKit(slug);
  if (!kit) notFound();
  const tools = kit.toolSlugs.map((s) => getTool(s)).filter((t) => t !== undefined);

  return (
    <div className="space-y-10">
      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
          <Link href="/kits" className="transition hover:text-cyan-300">~/kits</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">{kit.slug}</span>
        </nav>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{kit.name}</h1>
        </div>
        <p className="mt-2">
          <span
            className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: ACCENT, backgroundColor: `${ACCENT}1f`, boxShadow: `inset 0 0 0 1px ${ACCENT}55` }}
          >
            Codename: {kit.codename}
          </span>
        </p>
        <p className="mt-3 font-display text-lg text-cyan-200">{kit.tagline}</p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">{kit.intro}</p>
      </div>

      <section aria-label="Tools in this kit" className="space-y-3">
        <SectionHeading>The tools on the shelf</SectionHeading>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => {
            const cat = getCategory(tool.category);
            return (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                className="group relative block rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
              >
                <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${cat.color}, transparent)` }} />
                <h3 className="font-display text-[15px] font-bold text-zinc-50">{tool.name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">{tool.description}</p>
                <p className="mt-3">
                  <span
                    className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: cat.color, backgroundColor: `${cat.color}1f`, boxShadow: `inset 0 0 0 1px ${cat.color}55` }}
                  >
                    Codename: {tool.codename}
                  </span>
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {kit.generator && (
        <section aria-label="Kit generator" className="space-y-3">
          <SectionHeading>{kit.generator === "moving-box-label" ? "Built-in: box label maker" : "Built-in: budget splitter"}</SectionHeading>
          <div className="rounded-xl border border-line bg-pane/40 p-4">
            {kit.generator === "moving-box-label" ? <MovingBoxLabelMaker /> : <WeddingBudgetSplitter />}
          </div>
        </section>
      )}

      <section aria-label="Checklist" className="space-y-3">
        <SectionHeading>The checklist</SectionHeading>
        <KitChecklist kitSlug={kit.slug} items={kit.checklist} />
      </section>

      <p>
        <Link href="/kits" className="font-display text-sm text-cyan-400 underline">
          ← All kits
        </Link>
      </p>
    </div>
  );
}
