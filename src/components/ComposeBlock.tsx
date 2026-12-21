"use client";

import { CopyButton } from "@/components/ui";

/** A docker-compose.yml block with a copy button, used on stack detail pages. */
export function ComposeBlock({ compose, slug }: { compose: string; slug: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-void">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-pane2 px-4 py-2">
        <span className="font-mono text-xs text-zinc-400">docker-compose.yml — {slug}</span>
        <CopyButton text={compose} label="Copy compose file" />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-zinc-200 sm:text-[13px]">
        <code>{compose}</code>
      </pre>
    </div>
  );
}
