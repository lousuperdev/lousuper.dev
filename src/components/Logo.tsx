/**
 * The lou. wordmark — Louis's pick, final. Lowercase "lou", a cyan dot,
 * and a live terminal cursor (an underscore bar) that genuinely blinks
 * via the shared `animate-blink` keyframes. Under prefers-reduced-motion
 * the global motion guard freezes the animation on its first frame, so
 * the cursor rests steady and visible. One component, every surface:
 * header, footer, tip jar module, loading state.
 */
export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const text = size === "lg" ? "text-4xl" : size === "sm" ? "text-base" : "text-xl";
  return (
    <span aria-hidden className={`inline-flex items-baseline font-display font-bold tracking-tight text-white ${text}`}>
      lou<span className="text-cyan-400">.</span>
      <span className="animate-blink ml-[0.16em] inline-block h-[0.15em] w-[0.6em] translate-y-[0.05em] rounded-[0.05em] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.85)]" />
    </span>
  );
}
