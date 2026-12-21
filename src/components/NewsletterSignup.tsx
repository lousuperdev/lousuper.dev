"use client";

import { useState } from "react";
import { CONTACT_EMAIL, LISTMONK_FORM_URL } from "@/lib/site";

/**
 * The dispatch signup — "new tools, first." Two honest modes, switched by
 * the LISTMONK_FORM_URL constant in src/lib/site.ts:
 *  - Empty (today): mailto mode. The form composes a "Sign me up" email
 *    to lou@lousuper.dev in the visitor's own mail app — nothing is
 *    submitted anywhere by this page, and the copy says exactly that.
 *  - Set: the form POSTs to Louis's own Listmonk subscription endpoint
 *    (double opt-in — Listmonk sends the confirmation email).
 */
export function NewsletterSignup({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const live = LISTMONK_FORM_URL.length > 0;
  const mailto =
    `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Sign me up — the lousuper.dev dispatch")}` +
    `&body=${encodeURIComponent(`Please add ${email || "this address"} to the dispatch — new tools, first.`)}`;

  return (
    <div className={compact ? "" : "rounded-xl border border-line bg-pane/40 p-5"}>
      <p className="font-display text-sm font-bold text-zinc-100">
        The dispatch — new tools, first.
      </p>
      <p className="mt-1 text-sm leading-relaxed text-zinc-400">
        One short email when new tools land. No spam, no tracking pixels, unsubscribe any time.
      </p>
      {live ? (
        <form action={LISTMONK_FORM_URL} method="post" className="mt-3 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="dispatch-email">Email address</label>
          <input
            id="dispatch-email"
            type="email"
            name="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-void px-3 font-display text-base text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-cyan-300"
          />
          <button
            type="submit"
            className="min-h-11 rounded-md bg-cyan-400 px-4 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
          >
            Sign up
          </button>
          <p className="w-full text-xs leading-relaxed text-zinc-500">
            Double opt-in: a confirmation email lands first — you&apos;re only on the list once you click it.
          </p>
        </form>
      ) : (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            window.location.href = mailto;
          }}
        >
          <label className="sr-only" htmlFor="dispatch-email">Email address</label>
          <input
            id="dispatch-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-void px-3 font-display text-base text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-cyan-300"
          />
          <button
            type="submit"
            className="min-h-11 rounded-md bg-cyan-400 px-4 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
          >
            Sign up
          </button>
          <p className="w-full text-xs leading-relaxed text-zinc-500">
            Honest plumbing: the list server isn&apos;t running yet, so this opens your email app with a
            ready-to-send “Sign me up” note to {CONTACT_EMAIL} — nothing is submitted by this page itself.
            When the list goes live, this same form becomes a real signup.
          </p>
        </form>
      )}
    </div>
  );
}
