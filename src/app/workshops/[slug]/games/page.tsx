import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, getCategoryBySlug, toolsByCategory } from "@/lib/registry";
import { CategoryIconTile } from "@/components/icons";

// A workshop's arcade cabinet: the games that live on its shelf, presented
// as one machine whose faceplate carries the workshop's own name. Generic
// by design — any workshop whose registry entries carry `game: true` gets
// a cabinet; workshops without games 404 here.
export function generateStaticParams() {
  return CATEGORIES.filter((c) => toolsByCategory(c.id).some((t) => t.game)).map((c) => ({ slug: c.id }));
}

export const ensureStatic = "navigation";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: "Cabinet not found — lousuper.dev" };
  return {
    title: `${category.name} arcade cabinet — lousuper.dev`,
    description: `The games in the ${category.name} workshop at lousuper.dev — free, in your browser, best scores kept locally.`,
  };
}

export default async function WorkshopGamesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) notFound();
  const games = toolsByCategory(category.id).filter((t) => t.game);
  if (games.length === 0) notFound();

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
        <Link href="/workshops" className="transition hover:text-cyan-300">~/workshops</Link>
        <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
        <Link href={`/workshops/${category.id}`} className="transition hover:text-cyan-300">{category.id}</Link>
        <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
        <span className="text-zinc-300">games</span>
      </nav>

      {/* The machine. The faceplate (bezel) carries this workshop's name —
          stamped from the registry, never hardcoded per workshop. */}
      <div className="overflow-hidden rounded-2xl border border-line bg-pane shadow-[0_0_60px_-18px_rgba(0,0,0,0.9)]">
        <div
          className="border-b border-line px-5 py-4 text-center"
          style={{ background: `linear-gradient(180deg, ${category.color}30, ${category.color}0d)` }}
        >
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.35em] text-zinc-400">
            lousuper.dev arcade cabinet
          </p>
          <p
            className="mt-1 font-display text-2xl font-black uppercase tracking-wide sm:text-3xl"
            style={{ color: category.color, textShadow: `0 0 22px ${category.color}88` }}
          >
            {category.name}
          </p>
          <div className="mt-3 flex items-center justify-center gap-3" aria-hidden>
            <CategoryIconTile categoryId={category.id} color={category.color} size="sm" />
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: category.color }} />
            <span className="font-display text-xs uppercase tracking-[0.25em] text-zinc-400">
              {games.length} game{games.length === 1 ? "" : "s"} on this shelf
            </span>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: category.color }} />
            <CategoryIconTile categoryId={category.id} color={category.color} size="sm" />
          </div>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {games.map((g) => (
            <Link
              key={g.slug}
              href={`/tools/${g.slug}`}
              className="group rounded-xl border border-line bg-void/60 p-5 transition hover:bg-void"
              style={{ boxShadow: `inset 0 0 0 1px transparent` }}
            >
              <p className="font-display text-[11px] font-semibold uppercase tracking-[0.3em]" style={{ color: category.color }}>
                {g.codename}
              </p>
              <h2 className="mt-1.5 font-display text-xl font-bold text-zinc-50 transition group-hover:text-white">
                {g.name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{g.description}</p>
              <p className="mt-4 font-display text-sm font-semibold" style={{ color: category.color }}>
                Play →
              </p>
            </Link>
          ))}
        </div>

        <p className="border-t border-line px-5 py-3 text-center text-xs text-zinc-500">
          Free play, always — no tokens, no accounts. Best scores are kept in your browser only.
        </p>
      </div>

      <nav aria-label="Keep browsing" className="flex flex-wrap gap-x-5 gap-y-2 font-display text-sm">
        <Link href={`/workshops/${category.id}`} className="text-cyan-300 transition hover:text-cyan-200">← Back to the {category.name} workshop</Link>
        <Link href="/catalog" className="text-cyan-300 transition hover:text-cyan-200">Browse the full catalog →</Link>
      </nav>
    </div>
  );
}
