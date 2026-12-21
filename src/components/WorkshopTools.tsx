"use client";

import type { ToolDef } from "@/lib/registry";
import { useFavorites } from "@/lib/useLocalTools";
import { ToolCard } from "@/components/ToolCard";

/** The tool grid on a workshop page — a thin client wrapper so the page
    itself can stay a server component (metadata, structured data) while
    the cards keep their favorite toggles. */
export function WorkshopTools({ tools }: { tools: ToolDef[] }) {
  const { favorites, toggle } = useFavorites();
  if (tools.length === 0) {
    return (
      <p className="text-sm text-zinc-400">
        No tools on this shelf yet — the workshop is being stocked. New tools land here continuously.
      </p>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((t) => (
        <ToolCard key={t.slug} tool={t} isFav={favorites.includes(t.slug)} onToggleFav={() => toggle(t.slug)} />
      ))}
    </div>
  );
}
