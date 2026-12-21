import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { STACKS, getStack } from "@/lib/stacks";
import { ComposeBlock } from "@/components/ComposeBlock";

const ACCENT = "#a78bfa";

export function generateStaticParams() {
  return STACKS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const stack = getStack(slug);
  if (!stack) return { title: "Stack not found — lousuper.dev" };
  return {
    title: `${stack.name} (${stack.codename}) — Stacks — lousuper.dev`,
    description: stack.tagline,
  };
}

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="font-display text-lg font-bold text-zinc-100">
      <span aria-hidden className="mr-2 text-emerald-400">$</span>
      {children}
    </h2>
  );
}

export default async function StackRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const stack = getStack(slug);
  if (!stack) notFound();
  const badgeColor = stack.featured ? "#e879f9" : ACCENT;

  return (
    <div className="space-y-10">
      <div>
        <nav aria-label="Breadcrumb" className="font-display text-sm text-zinc-500">
          <Link href="/stacks" className="transition hover:text-cyan-300">~/stacks</Link>
          <span aria-hidden className="mx-1.5 text-zinc-600">/</span>
          <span className="text-zinc-300">{stack.slug}</span>
        </nav>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{stack.name}</h1>
          <span
            className="rounded-full px-2.5 py-0.5 font-display text-xs font-semibold"
            style={{ color: badgeColor, backgroundColor: `${badgeColor}1f`, boxShadow: `inset 0 0 0 1px ${badgeColor}66` }}
          >
            {stack.category}
          </span>
          {stack.featured && (
            <span className="rounded-full bg-fuchsia-500/15 px-2.5 py-0.5 font-display text-xs font-semibold text-fuchsia-300 shadow-[inset_0_0_0_1px_rgba(232,121,249,0.45)]">
              ★ Featured blueprint
            </span>
          )}
        </div>
        <p className="mt-2">
          <span
            className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: badgeColor, backgroundColor: `${badgeColor}1f`, boxShadow: `inset 0 0 0 1px ${badgeColor}55` }}
          >
            Codename: {stack.codename}
          </span>
        </p>
        <p className="mt-3 font-display text-lg text-cyan-200">{stack.tagline}</p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">{stack.description}</p>
        <p className="mt-3 font-display text-xs text-zinc-500">
          Software license: {stack.license}. You deploy and run this on your own server — lousuper.dev provides the
          blueprint only and never hosts your instance or your data.
        </p>
      </div>

      <section aria-label="What it needs" className="space-y-3">
        <SectionHeading>What it needs</SectionHeading>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
              <tr>
                <th className="px-3 py-2">Resource</th>
                <th className="px-3 py-2">Requirement</th>
              </tr>
            </thead>
            <tbody>
              <tr className="odd:bg-field/60">
                <td className="px-3 py-2 font-display text-zinc-200">RAM</td>
                <td className="px-3 py-2 text-zinc-300">{stack.resources.ram}</td>
              </tr>
              <tr className="odd:bg-field/60">
                <td className="px-3 py-2 font-display text-zinc-200">Disk</td>
                <td className="px-3 py-2 text-zinc-300">{stack.resources.disk}</td>
              </tr>
              <tr className="odd:bg-field/60">
                <td className="px-3 py-2 font-display text-zinc-200">Typical cost</td>
                <td className="px-3 py-2 text-zinc-300">{stack.resources.monthly}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Docker Compose file" className="space-y-3">
        <SectionHeading>The compose file</SectionHeading>
        <ComposeBlock compose={stack.compose} slug={stack.slug} />
        <p className="text-sm text-zinc-500">
          Save it as <code className="font-mono text-zinc-300">docker-compose.yml</code> on your server, replace every
          placeholder, then follow the deploy guide below.
        </p>
      </section>

      <section aria-label="Deploy guide" className="space-y-3">
        <SectionHeading>Deploy guide</SectionHeading>
        <ol className="list-none space-y-3">
          {stack.steps.map((step, i) => (
            <li key={i} className="flex gap-3 rounded-lg border border-line bg-pane/60 px-4 py-3">
              <span aria-hidden className="font-display text-base font-bold" style={{ color: ACCENT }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="text-sm leading-relaxed text-zinc-300">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="One-click on Coolify" className="space-y-3">
        <SectionHeading>One-click on Coolify</SectionHeading>
        <div className="rounded-lg border border-line bg-pane/60 px-4 py-3">
          <p className="text-sm leading-relaxed text-zinc-300">{stack.coolify}</p>
        </div>
      </section>

      <section aria-label="Honest caveats" className="space-y-3">
        <SectionHeading>Honest caveats</SectionHeading>
        <ul className="space-y-2">
          {stack.caveats.map((c, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-zinc-400">
              <span aria-hidden className="mt-0.5 text-amber-400">⚠</span>
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </section>

      {stack.slug === "party-line" && (
        <section className="rounded-xl border border-line bg-pane/60 p-5">
          <h2 className="mb-2 font-display text-base font-bold text-zinc-100">Price it for your community</h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            The{" "}
            <Link href="/tools/chat-cost-calculator" className="text-cyan-400 underline">Chat Cost Calculator</Link>{" "}
            turns your user count, media habits, and retention window into a server size and a monthly number for
            this exact stack — before you spend anything.
          </p>
        </section>
      )}

      <p>
        <Link href="/stacks" className="font-display text-sm text-cyan-400 underline">
          ← All stacks
        </Link>
      </p>
    </div>
  );
}
