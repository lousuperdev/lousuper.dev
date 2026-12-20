import { getCategory, type ToolDef } from "@/lib/registry";

/** Neon Arcade codename chip, tinted with the tool's workshop color. */
export function CodenameBadge({ tool }: { tool: ToolDef }) {
  const color = getCategory(tool.category).color;
  return (
    <span
      className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
      style={{ color, backgroundColor: `${color}1f`, boxShadow: `inset 0 0 0 1px ${color}55` }}
    >
      Codename: {tool.codename}
    </span>
  );
}
