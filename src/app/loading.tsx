import { Logo } from "@/components/Logo";

/** Route loading state: the wordmark, cursor blinking, nothing else. */
export default function Loading() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4" role="status" aria-label="Loading">
      <Logo size="lg" />
      <p className="font-display text-xs uppercase tracking-[0.3em] text-zinc-500">Loading the toolbox…</p>
    </div>
  );
}
