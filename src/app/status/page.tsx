import type { Metadata } from "next";
import Link from "next/link";
import { STATUS_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Status — lousuper.dev",
  description:
    "Is lousuper.dev up? The uptime commitment, how the site is monitored, and — once our own Uptime Kuma deployment lights up — the live status page, run on our own server from the published recipe.",
};

const linkClass =
  "text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200";

export default function StatusPage() {
  const live = STATUS_URL.length > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Status</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          If you can read this page, the site is up — which is either reassuring or, if you came
          here because something else broke, a starting point. Here is how lousuper.dev is watched,
          stated as plainly as the watching itself.
        </p>
      </div>

      {live ? (
        <section aria-label="Live status" className="space-y-3 rounded-xl border border-emerald-400/30 bg-pane/40 p-5 sm:p-6">
          <h2 className="font-display text-xl font-bold text-zinc-100">Live status</h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Our monitors publish their results on our own status page, served by our own Uptime
            Kuma on our own server — the same recipe anyone can deploy from Stacks.
          </p>
          <a
            href={STATUS_URL}
            className="inline-block rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
          >
            Open the live status page
          </a>
        </section>
      ) : (
        <section aria-label="Status page status" className="space-y-3 rounded-xl border border-dashed border-line bg-pane/40 p-5 sm:p-6">
          <h2 className="font-display text-xl font-bold text-zinc-100">
            The live board is being hung
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            <span className="font-display font-semibold uppercase tracking-widest text-zinc-300">
              Honest state:
            </span>{" "}
            the public live-status board is not up yet, and this page will not fake one. The
            monitoring recipe —{" "}
            <Link href="/stacks/uptime-kuma" className={linkClass}>
              NIGHT WATCHMAN (Uptime Kuma)
            </Link>{" "}
            — is published in Stacks, and our own deployment of it is staged on the server. It
            lights up the moment its single DNS record lands, and this page will link straight to
            it the same day. Until then, the commitment and the current setup are below.
          </p>
        </section>
      )}

      <section aria-label="The commitment" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">The commitment</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300">
          <li>
            The site is a static-serving toolbox: most pages keep working from a single small
            server, and most tools keep working even if you lose your connection mid-task, because
            they run in your browser.
          </li>
          <li>
            Outages get fixed, then written up — the{" "}
            <Link href="/changelog" className={linkClass}>
              changelog
            </Link>{" "}
            carries the honest version, including the embarrassing parts.
          </li>
          <li>
            No status theater: when the live board exists, it will show the same numbers we see,
            including the red ones.
          </li>
        </ul>
      </section>

      <section aria-label="How the site is monitored" className="space-y-3 rounded-xl border border-line bg-pane/40 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-zinc-100">How the site is monitored</h2>
        <p className="text-sm leading-relaxed text-zinc-400">
          Two layers, on purpose. Today, external uptime checks (UptimeRobot-class monitors) ping
          the site and its key services from outside our own network — a watcher that doesn&apos;t
          share our server&apos;s fate. Next in the dogfood line, our own{" "}
          <Link href="/stacks/uptime-kuma" className={linkClass}>
            Uptime Kuma
          </Link>{" "}
          takes over the public board: HTTP and keyword monitors on the homepage, the catalog, the
          API, and our chat and office servers, checking every minute, with the history public.
          A monitor that lives with the things it watches dies in the same fire — the recipe says
          so, and our deployment follows it.
        </p>
        <p className="text-sm leading-relaxed text-zinc-400">
          Something broken right now that isn&apos;t the whole site? That&apos;s a bug, and it goes
          to the front of the line via{" "}
          <Link href="/feedback" className={linkClass}>
            /feedback
          </Link>
          . A security issue goes to{" "}
          <Link href="/security" className={linkClass}>
            /security
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
