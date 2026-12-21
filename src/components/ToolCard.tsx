"use client";

import Link from "next/link";
import { getCategory, type ToolDef } from "@/lib/registry";
import { CodenameBadge } from "@/components/CodenameBadge";
import { CategoryIconTile } from "@/components/icons";

export function ToolCard({
  tool,
  isFav,
  onToggleFav,
}: {
  tool: ToolDef;
  isFav: boolean;
  onToggleFav: () => void;
}) {
  const color = getCategory(tool.category).color;
  return (
    <div className="tilt-lite group relative rounded-xl border border-line bg-pane/80 p-4 hover:bg-pane">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition duration-200 group-hover:opacity-100"
        style={{ border: `1px solid ${color}`, boxShadow: `0 0 28px -6px ${color}, inset 0 0 18px -12px ${color}` }}
      />
      <button
        type="button"
        onClick={onToggleFav}
        aria-label={isFav ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
        aria-pressed={isFav}
        className={`absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center text-lg leading-none ${isFav ? "text-amber-400" : "text-zinc-600 hover:text-amber-300"}`}
      >
        {isFav ? "★" : "☆"}
      </button>
      <Link href={`/tools/${tool.slug}`} className="relative block pr-12">
        <span className="mb-2.5 flex items-center gap-2.5">
          <CategoryIconTile categoryId={tool.category} color={color} size="sm" />
          <span aria-hidden className="h-1 flex-1 rounded-full" style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />
        </span>
        <h3 className="font-display text-base font-bold text-zinc-50">{tool.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{tool.description}</p>
        <p className="mt-3">
          <CodenameBadge tool={tool} />
        </p>
      </Link>
    </div>
  );
}
