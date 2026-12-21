import type { Metadata } from "next";
import Link from "next/link";
import { STACKS, stackCategories, stacksByCategory, type StackDef } from "@/lib/stacks";

export const metadata: Metadata = {
  title: "Stacks — self-hosting blueprints — lousuper.dev",
  description:
    "Complete Docker Compose blueprints for running your own chat server, file delivery, backups, link page, analytics, and uptime monitoring — on your server, under your control.",
};

const ACCENT = "#a78bfa"; // violet — the Stacks section color

function StackCodename({ stack, featured = false }: { stack: StackDef; featured?: boolean }) {
  const color = featured ? "#e879f9" : ACCENT;
  return (
    <span
      className="inline-block rounded px-1.5 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.18em]"
      style={{ color, backgroundColor: `${color}1f`, boxShadow: `inset 0 0 0 1px ${color}55` }}
    >
      Codename: {stack.codename}
    </span>
  );
}

function StackCard({ stack }: { stack: StackDef }) {
  return (
    <Link
      href={`/stacks/${stack.slug}`}
      className="group relative block rounded-xl border border-line bg-pane/80 p-4 transition duration-200 hover:-translate-y-0.5 hover:bg-pane"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition duration-200 group-hover:opacity-100"
        style={{ border: `1px solid ${ACCENT}`, boxShadow: `0 0 28px -6px ${ACCENT}, inset 0 0 18px -12px ${ACCENT}` }}
      />
      <span aria-hidden className="mb-2 block h-1 w-10 rounded-full" style={{ background: `linear-gradient(90deg, ${ACCENT}, transparent)` }} />
      <h3 className="font-display text-[15px] font-bold text-zinc-50">{stack.name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-zinc-400">{stack.tagline}</p>
      <p className="mt-3 flex flex-wrap items-center gap-2">
        <StackCodename stack={stack} />
        <span className="font-display text-[11px] uppercase tracking-wider text-zinc-500">{stack.resources.monthly}</span>
      </p>
    </Link>
  );
}

function FeaturedCard({ stack }: { stack: StackDef }) {
  return (
    <Link
      href={`/stacks/${stack.slug}`}
      className="group relative block overflow-hidden rounded-xl border border-fuchsia-500/40 bg-pane p-5 transition duration-200 hover:-translate-y-0.5 sm:p-6"
      style={{ boxShadow: "0 0 44px -16px rgba(232,121,249,0.55)" }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "linear-gradient(110deg, rgba(232,121,249,0.14), rgba(34,211,238,0.08) 55%, transparent)" }}
      />
      <div className="relative space-y-3">
        <p className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-fuchsia-500/15 px-2.5 py-0.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-fuchsia-300 shadow-[inset_0_0_0_1px_rgba(232,121,249,0.45)]">
            ★ Featured blueprint
          </span>
          <StackCodename stack={stack} featured />
        </p>
        <h3 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{stack.name}</h3>
        <p className="max-w-2xl font-display text-base text-cyan-200">{stack.tagline}</p>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-300">{stack.description}</p>
        <dl className="grid gap-3 pt-1 sm:grid-cols-3">
          {[
            { label: "RAM", value: stack.resources.ram },
            { label: "Disk", value: stack.resources.disk },
            { label: "Typical cost", value: stack.resources.monthly },
          ].map((r) => (
            <div key={r.label} className="rounded-lg border border-line bg-void/60 px-3 py-2.5">
              <dt className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">{r.label}</dt>
              <dd className="mt-0.5 text-sm text-zinc-100">{r.value}</dd>
            </div>
          ))}
        </dl>
        <p className="font-display text-sm font-semibold text-fuchsia-300">
          Read the blueprint <span aria-hidden>→</span>
        </p>
      </div>
    </Link>
  );
}

export default function StacksPage() {
  const featured = STACKS.filter((s) => s.featured);
  const categories = stackCategories();

  return (
    <div className="space-y-12">
      <section className="space-y-4 pt-4 text-center sm:pt-8">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.3em] text-violet-400">
          $ docker compose up — on your server, not ours
        </p>
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Stacks: blueprints for{" "}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-500 to-cyan-400 bg-clip-text text-transparent">
            running it yourself.
          </span>
        </h1>
        <p className="mx-auto max-w-xl text-base text-zinc-400">
          {STACKS.length} complete, copy-paste Docker Compose recipes with honest deploy guides and honest costs.
          You run them on your own server — lousuper.dev never hosts your apps, sees your data, or holds custody of
          anything. We hand you the blueprint; the building is yours.
        </p>
      </section>

      {featured.map((s) => (
        <section key={s.slug} aria-label={`Featured stack: ${s.name}`}>
          <FeaturedCard stack={s} />
        </section>
      ))}

      {categories.map((cat) => {
        const inCategory = stacksByCategory(cat).filter((s) => !s.featured);
        if (inCategory.length === 0) return null;
        return (
          <section key={cat} aria-label={cat}>
            <div
              className="mb-4 rounded-xl border border-line px-4 py-3"
              style={{ background: `linear-gradient(100deg, ${ACCENT}24, transparent 62%)` }}
            >
              <h2 className="font-display text-lg font-bold" style={{ color: ACCENT }}>
                <span aria-hidden className="mr-2 text-zinc-500">~/stacks/</span>
                {cat}
              </h2>
              <span aria-hidden className="mt-2 block h-0.5 w-full rounded-full" style={{ background: `linear-gradient(90deg, ${ACCENT}, transparent 55%)` }} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {inCategory.map((s) => (
                <StackCard key={s.slug} stack={s} />
              ))}
            </div>
          </section>
        );
      })}

      <section className="rounded-xl border border-line bg-pane/60 p-5">
        <h2 className="mb-2 font-display text-base font-bold text-zinc-100">How stacks work</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          Every stack is Docker Compose first — one file, any server, any provider (for example, a $6–12/mo VPS from
          any provider; we run ours on Vultr). Each page includes the full compose file, a step-by-step deploy guide,
          resource and cost tables, notes for one-click deployment on Coolify, and the caveats we would want before
          trusting our own data to it. New to chat servers? Start with the flagship,{" "}
          <Link href="/stacks/party-line" className="text-cyan-400 underline">PARTY LINE</Link>, and price it with the{" "}
          <Link href="/tools/chat-cost-calculator" className="text-cyan-400 underline">Chat Cost Calculator</Link>.
        </p>
      </section>
    </div>
  );
}
