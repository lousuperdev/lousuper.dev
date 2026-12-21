import Link from "next/link";
import { toolsByCategory, type Category } from "@/lib/registry";

/** One card per workshop for the directory grids (homepage + /workshops).
    Server-renderable: no hooks, just registry data. The whole card links to
    the workshop page; example tools are named as text so there are no
    nested links. */
export function WorkshopCard({ category }: { category: Category }) {
  const tools = toolsByCategory(category.id);
  const examples = tools.slice(0, 3);
  return (
    <Link
      href={`/workshops/${category.id}`}
      className="group relative block overflow-hidden rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition duration-200 group-hover:opacity-100"
        style={{ border: `1px solid ${category.color}`, boxShadow: `0 0 28px -6px ${category.color}, inset 0 0 18px -12px ${category.color}` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-10 opacity-70"
        style={{ background: `linear-gradient(180deg, ${category.color}26, transparent)` }}
      />
      <div className="relative">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="font-display text-base font-bold" style={{ color: category.color }}>
            <span aria-hidden className="mr-1.5 text-zinc-500">~/</span>
            {category.name}
          </h3>
          <span className="font-display text-xs font-semibold text-zinc-400">
            {tools.length} tool{tools.length === 1 ? "" : "s"}
          </span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{category.tagline}</p>
        {examples.length > 0 && (
          <p className="mt-3 font-display text-xs leading-relaxed text-zinc-500">
            {examples.map((t) => t.name).join(" · ")}
            {tools.length > examples.length && <span className="text-zinc-400"> · +{tools.length - examples.length} more</span>}
          </p>
        )}
        <p className="mt-3 font-display text-sm font-semibold" style={{ color: category.color }}>
          Enter workshop <span aria-hidden>→</span>
        </p>
      </div>
    </Link>
  );
}
