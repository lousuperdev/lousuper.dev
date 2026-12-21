import type { ReactNode } from "react";
import Link from "next/link";

export function LegalShell({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
          <Link href="/" className="transition hover:text-cyan-300">~</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">{title.toLowerCase().replace(/\s+/g, "-")}</span>
        </nav>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white">{title}</h1>
        <p className="mt-1 font-display text-xs text-zinc-500">Last updated: {updated}</p>
        <p className="mt-3 leading-relaxed text-zinc-300">{intro}</p>
      </div>
      <div className="space-y-6 rounded-xl border border-line bg-pane/50 p-5 sm:p-7">{children}</div>
    </article>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-display text-base font-bold text-white">{heading}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-zinc-300">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
