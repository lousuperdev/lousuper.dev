"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStoredState } from "@/lib/useLocalTools";

// THE HERO PROMPT — the Concierge's front door, right on the homepage.
// Same gateway (/api/chat), same guardrails, same conversation: history is
// kept under the exact storage key the Concierge tool page uses, so a chat
// started here continues seamlessly at /tools/concierge and vice versa.
// Nothing is logged server-side; history lives in this browser only.
// While the free provider accounts are still being connected, this renders
// the same honest "being wired" state as the tool page — never a fake chat.

interface Msg {
  role: "user" | "assistant";
  content: string;
}

type DeskState = "loading" | "ready" | "wiring" | "blocked" | "unreachable";

const STORAGE_KEY = "concierge:messages:v1";
const MAX_CHARS = 4000;
const EMPTY_MSGS: Msg[] = [];

const STARTERS = [
  "I need to shrink a video so it fits on Discord",
  "How do I check whether my website's email is set up right?",
  "I have a messy CSV I need to explore",
];

const PATH_RE = /^\/(?:tools|stacks)\/[a-z0-9-]+$|^\/(?:request|feedback|hire|tip|catalog|workshops)$/;

function renderContent(text: string) {
  const parts = text.split(/(\/(?:tools|stacks)\/[a-z0-9-]+|\/(?:request|feedback|hire|tip|catalog|workshops)(?![a-z0-9-]))/g);
  return parts.map((part, i) =>
    PATH_RE.test(part) ? (
      <Link key={i} href={part} className="font-medium text-cyan-300 underline decoration-cyan-400/40 underline-offset-2 transition hover:text-cyan-200">
        {part}
      </Link>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function HeroConcierge() {
  const [desk, setDesk] = useState<DeskState>("loading");
  const [stored, setStored] = useStoredState<Msg[]>(STORAGE_KEY, EMPTY_MSGS);
  const messages: Msg[] = Array.isArray(stored)
    ? stored.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    : EMPTY_MSGS;
  const setMessages = (next: Msg[]) => setStored(next.slice(-40));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/chat", { headers: { Accept: "application/json" } });
        const data = (await res.json()) as { state?: string };
        if (cancelled) return;
        if (data.state === "ready") setDesk("ready");
        else if (data.state === "blocked") setDesk("blocked");
        else setDesk("wiring");
      } catch {
        if (!cancelled) setDesk("unreachable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || busy || desk !== "ready") return;
    const history: Msg[] = [...messages, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { error?: string; retryAfter?: number } | null;
        setMessages(history);
        setNotice(
          res.status === 429
            ? `Easy there — the free well needs a breath. Try again in ${data?.retryAfter ?? 30} seconds.`
            : (data?.error ?? "The Concierge couldn't answer just now. Try again in a bit.")
        );
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: acc }]);
      }
      if (!acc.trim()) {
        setMessages(history);
        setNotice("The Concierge drew a blank on that one. Try asking a different way.");
      }
    } catch {
      setMessages(history);
      setNotice("That question never reached the desk — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const ready = desk === "ready";

  return (
    <div className="mx-auto max-w-2xl text-left">
      <div className="relative overflow-hidden rounded-2xl border border-cyan-400/30 bg-pane/80 shadow-[0_0_44px_-12px_rgba(34,211,238,0.5)]">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-violet-500" />
        <div className="space-y-3 p-4 sm:p-5">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-display text-xs font-semibold uppercase tracking-[0.22em]">
            <span className="text-cyan-300">Bellhop</span>
            <span className="font-normal normal-case tracking-normal text-zinc-500">— the Concierge knows every tool in the building</span>
          </p>

          {messages.length > 0 && (
            <div ref={scrollRef} className="max-h-72 space-y-3 overflow-y-auto rounded-lg border border-line bg-void/60 p-3" aria-live="polite">
              {messages.slice(-8).map((m, i) => (
                <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={
                      m.role === "user"
                        ? "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-cyan-400/15 px-3.5 py-2.5 text-sm leading-relaxed text-cyan-50"
                        : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-pane px-3.5 py-2.5 text-sm leading-relaxed text-zinc-200"
                    }
                  >
                    {m.content ? renderContent(m.content) : <span className="text-zinc-500">Thinking…</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {notice && (
            <div role="alert" className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
              {notice}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-end gap-2"
          >
            <label htmlFor="hero-concierge-input" className="sr-only">
              Ask the Concierge
            </label>
            <textarea
              id="hero-concierge-input"
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              maxLength={MAX_CHARS}
              disabled={!ready || busy}
              placeholder={
                desk === "loading"
                  ? "Walking to the front desk…"
                  : ready
                    ? "Ask anything — or tell me what you're trying to do…"
                    : "The Concierge is being wired — ask again soon…"
              }
              /* text-base spelled out: never below 16px, or iOS Safari
                 auto-zooms the page when this field is tapped. */
              className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-line bg-field px-3.5 py-3 font-sans text-base text-zinc-100 outline-none placeholder-zinc-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!ready || busy || !input.trim()}
              className="min-h-11 shrink-0 rounded-lg bg-cyan-400 px-4 py-3 font-display text-sm font-bold text-zinc-950 shadow-[0_0_20px_-6px_rgba(34,211,238,0.8)] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Asking…" : "Ask"}
            </button>
          </form>

          {desk === "loading" ? null : ready ? (
            <>
              {messages.length === 0 && (
                <div className="flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="min-h-9 rounded-full border border-line bg-pane2 px-3 py-1.5 text-left font-display text-xs text-zinc-300 transition hover:bg-pane3"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs leading-relaxed text-zinc-600">
                Free AI tiers only — the paid rung stays locked, and this conversation is never stored or logged; it lives
                in this browser. Continue anytime at the{" "}
                <Link href="/tools/concierge" className="text-cyan-400 underline">
                  Concierge desk
                </Link>
                .
              </p>
            </>
          ) : (
            <p className="text-sm leading-relaxed text-zinc-400">
              {desk === "blocked" ? (
                <>A configuration policy on this server has the desk closed right now. The tools themselves all work — search below or browse the workshops.</>
              ) : desk === "unreachable" ? (
                <>The front desk can&apos;t be reached from here. The tools themselves all work — search below or browse the workshops.</>
              ) : (
                <>
                  This desk will answer plain-language questions — <em>“I need to shrink a video for Discord”</em> — and
                  walk you straight to the right tool. It runs on free AI tiers only, and conversations are never kept.
                  The last step is connecting the free provider accounts, which is in progress — check back soon, or
                  search the toolbox below.
                </>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
