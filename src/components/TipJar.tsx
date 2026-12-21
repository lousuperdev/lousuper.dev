import Link from "next/link";
import { Logo } from "@/components/Logo";

/**
 * The tip jar as a designed object: an original neon-glass jar with coins,
 * drawn in SVG (no stock, no emoji). The jar always links to /tip — the
 * rails themselves live there and activate when their accounts do, so this
 * module never invents an outbound URL.
 */
export function TipJarVisual({ className = "h-28 w-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden focusable={false}>
      <g style={{ filter: "drop-shadow(0 0 14px rgba(34,211,238,0.35))" }}>
        {/* lid */}
        <rect x="36" y="12" width="48" height="9" rx="4" stroke="#22d3ee" strokeWidth="2.4" />
        {/* glass body */}
        <path
          d="M43 21v7c0 3.4-1.4 5.4-3.9 7.6C34.6 39.6 32 44.6 32 51v42a13 13 0 0 0 13 13h30a13 13 0 0 0 13-13V51c0-6.4-2.6-11.4-7.1-15.4C78.4 33.4 77 31.4 77 28v-7"
          stroke="#22d3ee"
          strokeWidth="2.4"
        />
        {/* glass shine */}
        <path d="M40 52c-1.2 3-1.8 6-1.8 9.5V88" stroke="#a5f3fc" strokeWidth="2.4" strokeLinecap="round" opacity="0.5" />
        {/* coin fill line */}
        <path d="M32 84c8-3.4 16 2.4 24 0s16 2.4 24 0 5-1.4 8-.6" stroke="#fbbf24" strokeWidth="2" opacity="0.65" />
        {/* coins inside */}
        <g stroke="#fbbf24" strokeWidth="2">
          <circle cx="48" cy="94" r="7.5" fill="#fbbf2422" />
          <circle cx="66" cy="97" r="7.5" fill="#fbbf2422" />
          <circle cx="58" cy="86" r="6.5" fill="#fbbf2422" />
        </g>
        <g fill="#fde68a" fontFamily="var(--font-jetbrains-mono), monospace" fontSize="9" fontWeight="700" textAnchor="middle">
          <text x="48" y="97.5">$</text>
          <text x="66" y="100.5">$</text>
          <text x="58" y="89.5">$</text>
        </g>
      </g>
      {/* the coin on its way in */}
      <g className="animate-floaty">
        <circle cx="95" cy="34" r="9" stroke="#fbbf24" strokeWidth="2.2" fill="#fbbf2418" style={{ filter: "drop-shadow(0 0 8px rgba(251,191,36,0.55))" }} />
        <text x="95" y="38" fill="#fde68a" fontFamily="var(--font-jetbrains-mono), monospace" fontSize="11" fontWeight="700" textAnchor="middle">
          $
        </text>
      </g>
      {/* sparkles */}
      <path d="M20 30l1.6 4.2L26 36l-4.4 1.7L20 42l-1.6-4.3L14 36l4.4-1.8L20 30Z" fill="#e879f9" opacity="0.9" />
      <path d="M99 66l1.2 3.1 3.1 1.2-3.1 1.2L99 74.6l-1.2-3.1-3.1-1.2 3.1-1.2L99 66Z" fill="#22d3ee" opacity="0.9" />
    </svg>
  );
}

/** Homepage / section module: the jar as a destination, not a footnote. */
export function TipJarModule() {
  return (
    <section
      aria-label="Tip jar"
      className="relative overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/10 via-pane/80 to-cyan-400/10 p-6 sm:p-8"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-amber-400/15 blur-3xl"
      />
      <div className="relative flex flex-col items-center gap-6 sm:flex-row">
        <TipJarVisual className="h-32 w-32 shrink-0" />
        <div className="text-center sm:text-left">
          <p className="mb-2 flex justify-center sm:justify-start">
            <Logo size="sm" />
          </p>
          <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
            Free forever. <span className="text-amber-300">The jar is just there.</span>
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-300 sm:mx-0">
            No accounts, no paywalls, no &ldquo;Pro&rdquo; tier — every tool here is free for everyone. If one
            saved you an hour, the tip jar is how the hosting bill gets paid. Tips unlock nothing, because
            nothing is locked.
          </p>
          <Link
            href="/tip"
            className="mt-4 inline-block min-h-11 rounded-md bg-amber-400 px-5 py-2.5 font-display text-sm font-semibold text-void shadow-[0_0_22px_-4px_rgba(251,191,36,0.8)] transition hover:bg-amber-300"
          >
            Visit the tip jar →
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Compact prompt that rides under every tool, replacing the plain text line. */
export function TipJarPrompt() {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/25 bg-gradient-to-r from-amber-400/10 via-pane/60 to-transparent px-4 py-3">
      <TipJarVisual className="h-11 w-11 shrink-0" />
      <p className="min-w-0 flex-1 font-display text-xs leading-relaxed text-zinc-400">
        Free forever, like every tool here. If this one earned it, the tip jar is how the hosting bill gets paid.
      </p>
      <Link
        href="/tip"
        className="inline-flex min-h-11 items-center rounded-md border border-amber-400/50 bg-amber-400/10 px-3.5 font-display text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20"
      >
        Tip jar →
      </Link>
    </div>
  );
}
