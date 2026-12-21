import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, getCategoryBySlug, toolsByCategory } from "@/lib/registry";
import { KITS } from "@/lib/kits";
import { WorkshopTools } from "@/components/WorkshopTools";
import { CategoryIconTile } from "@/components/icons";

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.id }));
}

// The workshop set is fully known at build time. Under Cache Components
// (dynamicParams is unavailable there), ensureStatic 'navigation' pins
// the route to its prerendered output — a slug outside
// generateStaticParams has no static page and 404s.
export const ensureStatic = "navigation";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: "Workshop not found — lousuper.dev" };
  const count = toolsByCategory(category.id).length;
  return {
    title: `${category.name} workshop — lousuper.dev`,
    description: `${category.tagline}. ${count} free ${category.name} tools that run entirely in your browser — no sign-up, no uploads.`,
  };
}

export default async function WorkshopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) notFound();

  const tools = toolsByCategory(category.id);
  const games = tools.filter((t) => t.game);
  const toolSlugs = new Set(tools.map((t) => t.slug));
  const guides = tools.filter((t) => t.howTo && t.howTo.length > 0);
  const kits = KITS.filter((k) => k.toolSlugs.some((s) => toolSlugs.has(s)));

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${category.name} — lousuper.dev workshop`,
    description: category.tagline,
    numberOfItems: tools.length,
    itemListElement: tools.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "SoftwareApplication",
        name: `${t.name} (${t.codename})`,
        description: t.description,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any (browser)",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
    })),
  };

  return (
    <div className="space-y-8">
      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
          <Link href="/workshops" className="transition hover:text-cyan-300">~/workshops</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">{category.id}</span>
        </nav>
        <div
          className="mt-4 rounded-xl border border-line px-4 py-4 sm:px-5"
          style={{ background: `linear-gradient(100deg, ${category.color}24, transparent 62%)` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-center gap-3.5">
              <CategoryIconTile categoryId={category.id} color={category.color} size="lg" />
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: category.color }}>
                {category.name}
              </h1>
            </div>
            <span className="font-display text-sm font-semibold text-zinc-300">
              {tools.length} tool{tools.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-300">{category.tagline}</p>
          <span aria-hidden className="mt-3 block h-0.5 w-full rounded-full" style={{ background: `linear-gradient(90deg, ${category.color}, transparent 55%)` }} />
        </div>
      </div>

      <WorkshopTools tools={tools} />

      {games.length > 0 && (
        <section aria-label={`Games in the ${category.name} workshop`} className="rounded-xl border border-line bg-pane/50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-zinc-100">In this workshop&apos;s arcade cabinet</h2>
            <Link
              href={`/workshops/${category.id}/games`}
              className="rounded-md px-3.5 py-2 font-display text-sm font-semibold text-void transition hover:opacity-90"
              style={{ background: category.color }}
            >
              Open the cabinet →
            </Link>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Games that live on this shelf — they also sit in the tool index above, like every tool here.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {games.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/tools/${t.slug}`}
                  className="inline-block rounded-full border px-3 py-1.5 font-display text-sm text-zinc-200 transition hover:text-zinc-50"
                  style={{ borderColor: `${category.color}66` }}
                >
                  {t.name} — {t.codename}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guides.length > 0 && (
        <section aria-label="How-to guides in this workshop" className="rounded-xl border border-line bg-pane/50 p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-zinc-100">How-to guides in this workshop</h2>
          <p className="mt-1 text-sm text-zinc-400">
            These tools ship with a step-by-step how-to on their page — open one and scroll to “How to use it”.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {guides.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/tools/${t.slug}`}
                  className="inline-block rounded-full border border-line bg-pane/70 px-3 py-1.5 font-display text-sm text-zinc-300 transition hover:text-cyan-200"
                >
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {kits.length > 0 && (
        <section aria-label="Kits using tools from this workshop" className="rounded-xl border border-line bg-pane/50 p-4 sm:p-5">
          <h2 className="font-display text-base font-bold text-zinc-100">In the Life-Event Kits</h2>
          <p className="mt-1 text-sm text-zinc-400">Kits that reach for tools from this shelf:</p>
          <ul className="mt-3 space-y-2">
            {kits.map((k) => (
              <li key={k.slug}>
                <Link href={`/kits/${k.slug}`} className="font-display text-sm text-cyan-300 underline-offset-2 transition hover:text-cyan-200 hover:underline">
                  {k.name} — {k.codename}
                </Link>{" "}
                <span className="text-sm text-zinc-400">{k.tagline}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="Keep browsing" className="flex flex-wrap gap-x-5 gap-y-2 font-display text-sm">
        <Link href="/workshops" className="text-cyan-300 transition hover:text-cyan-200">← All workshops</Link>
        <Link href="/catalog" className="text-cyan-300 transition hover:text-cyan-200">Browse the full catalog →</Link>
      </nav>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
    </div>
  );
}
