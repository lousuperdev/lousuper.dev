"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ActionButton, inputClass } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";

// THE CONCIERGE — a chat with an AI that knows the whole catalog.
// This component is deliberately dumb about providers: it talks only to
// this site's own /api/chat gateway. No keys, no endpoints, no provider
// plumbing ever reach the browser. History lives in this browser's
// local storage; the server keeps nothing.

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
  "What's the safest way to learn crypto without real money?",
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

export function Concierge() {
  const [desk, setDesk] = useState<DeskState>("loading");
  const [providers, setProviders] = useState<string[]>([]);
  const [stored, setStored] = useStoredState<Msg[]>(STORAGE_KEY, EMPTY_MSGS);
  const messages: Msg[] = Array.isArray(stored)
    ? stored.filter(
        (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
      )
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
        const data = (await res.json()) as { state?: string; providers?: string[] };
        if (cancelled) return;
        if (data.state === "ready") {
          setDesk("ready");
          setProviders(Array.isArray(data.providers) ? data.providers : []);
        } else if (data.state === "blocked") {
          setDesk("blocked");
        } else {
          setDesk("wiring");
        }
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

  function clear() {
    setMessages([]);
    setNotice(null);
  }

  if (desk === "loading") {
    return <p className="text-sm text-zinc-500">Walking to the front desk…</p>;
  }

  if (desk !== "ready") {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-dashed border-line bg-pane px-4 py-5">
          <p className="font-display text-sm font-semibold text-zinc-100">
            {desk === "blocked"
              ? "The Concierge is switched off right now"
              : desk === "unreachable"
                ? "The front desk can't be reached from here"
                : "The Concierge is being wired"}
          </p>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            {desk === "blocked" ? (
              <>A configuration policy on this server has the desk closed. The tools themselves all work — browse the catalog and pick one directly.</>
            ) : (
              <>
                This desk will answer plain-language questions — <em>“I need to shrink a video for Discord”</em> — and walk you
                straight to the right tool, because it carries the whole catalog in its head. It runs on free AI tiers only:
                the paid rung stays locked, and conversations are never kept. The last step is connecting the free provider
                accounts, which is in progress — check back soon.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" aria-hidden>
          {STARTERS.map((s) => (
            <span key={s} className="rounded-full border border-line px-3 py-1.5 font-display text-xs text-zinc-600">
              {s}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        ref={scrollRef}
        className="max-h-[480px] space-y-3 overflow-y-auto rounded-lg border border-line bg-void/60 p-3 sm:p-4"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <div className="rounded-lg bg-pane px-3.5 py-3 text-sm leading-relaxed text-zinc-300">
            Welcome in. Tell me what you&apos;re trying to get done — a file to fix, a format to convert, a thing to build —
            and I&apos;ll walk you to the tool that does it. I know every shelf in the building.
          </div>
        )}
        {messages.map((m, i) => (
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

      {notice && (
        <div role="alert" className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
          {notice}
        </div>
      )}

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void send(s)}
              className="min-h-9 rounded-full border border-line bg-pane2 px-3 py-1.5 font-display text-xs text-zinc-300 transition hover:bg-pane3"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="space-y-2"
      >
        <label htmlFor="concierge-input" className="sr-only">
          Ask the Concierge
        </label>
        <textarea
          id="concierge-input"
          className={inputClass + " font-sans"}
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          placeholder="What are you trying to get done?"
          disabled={busy}
        />
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton primary onClick={() => void send(input)}>
            {busy ? "Asking…" : "Ask the Concierge"}
          </ActionButton>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clear}
              className="min-h-11 rounded-md border border-line bg-pane2 px-4 py-2.5 font-display text-sm font-medium text-zinc-300 transition hover:bg-pane3"
            >
              Clear conversation
            </button>
          )}
          <span className="font-display text-xs text-zinc-600">
            {input.length}/{MAX_CHARS} · Enter sends, Shift+Enter makes a new line
          </span>
        </div>
      </form>

      <p className="text-xs leading-relaxed text-zinc-600">
        Answers come from whichever free provider is awake{providers.length > 0 ? <> — {providers.join(", ")}</> : null} — routed
        through this site&apos;s own gateway. lousuper.dev does not store or log this conversation; it lives in this
        browser only, and the answering provider sees your words to answer them.
      </p>
    </div>
  );
}
