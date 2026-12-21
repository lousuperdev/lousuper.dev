import type { Metadata } from "next";
import Link from "next/link";
import { TOOLS } from "@/lib/registry";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const metadata: Metadata = {
  title: "Catalog — every tool — lousuper.dev",
  description:
    "The full lousuper.dev catalog: every free tool in every workshop, searchable and filterable. Everything runs in your browser — no sign-up, no uploads.",
};

const itemList = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "lousuper.dev — full tool catalog",
  numberOfItems: TOOLS.length,
  itemListElement: TOOLS.map((t, i) => ({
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

export default function CatalogPage() {
  return (
    <div className="space-y-10">
      <section className="space-y-4 pt-4 text-center sm:pt-8">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-fuchsia-400">
          $ ls ~/tools — everything, one page
        </p>
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          The full{" "}
          <span className="bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-violet-500 bg-clip-text text-transparent">
            catalog.
          </span>
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          All {TOOLS.length} tools, searchable and filterable by workshop. Prefer browsing by shelf?{" "}
          <Link href="/workshops" className="text-cyan-300 underline">Pick a workshop</Link> instead.
        </p>
      </section>
      <CatalogBrowser />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
    </div>
  );
}
