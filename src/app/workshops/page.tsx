import type { Metadata } from "next";
import { TOOLS, liveCategories } from "@/lib/registry";
import { WorkshopCard } from "@/components/WorkshopCard";

export const metadata: Metadata = {
  title: "Workshops — lousuper.dev",
  description:
    "Every lousuper.dev workshop: developers, IT admins, DevOps, web, design, data, security, creators, music, and more — each a shelf of free tools that run in your browser.",
};

export default function WorkshopsPage() {
  const live = liveCategories();
  return (
    <div className="space-y-10">
      <section className="space-y-4 pt-4 text-center sm:pt-8">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-fuchsia-400">
          $ ls ~/workshops
        </p>
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Pick a{" "}
          <span className="bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-violet-500 bg-clip-text text-transparent">
            workshop.
          </span>
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          {live.length} workshops, {TOOLS.length} tools — every shelf stocked with free tools that run entirely in
          your browser. No sign-up, no uploads, no cost.
        </p>
      </section>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {live.map((cat) => (
          <WorkshopCard key={cat.id} category={cat} />
        ))}
      </div>
    </div>
  );
}
