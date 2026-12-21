"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionButton, Field, inputClass, textareaClass } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";

interface ToolRequest {
  id: string;
  title: string;
  detail: string;
  votes: number;
  createdAt: number;
}

const KEY = "lousuper.dev:tool-requests";
const VOTED_KEY = "lousuper.dev:tool-request-votes";
const EMPTY_REQUESTS: ToolRequest[] = [];
const EMPTY_VOTES: string[] = [];

export default function RequestPage() {
  const [requests, setRequests] = useStoredState<ToolRequest[]>(KEY, EMPTY_REQUESTS);
  const [voted, setVoted] = useStoredState<string[]>(VOTED_KEY, EMPTY_VOTES);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");

  const submit = () => {
    if (!title.trim()) return;
    const req: ToolRequest = {
      id: Math.random().toString(36).slice(2, 10),
      title: title.trim(),
      detail: detail.trim(),
      votes: 1,
      createdAt: Date.now(),
    };
    setRequests([req, ...requests]);
    setVoted([...voted, req.id]);
    setTitle("");
    setDetail("");
  };

  const vote = (id: string) => {
    if (voted.includes(id)) return;
    setRequests(requests.map((r) => (r.id === id ? { ...r, votes: r.votes + 1 } : r)));
    setVoted([...voted, id]);
  };

  const sorted = [...requests].sort((a, b) => b.votes - a.votes);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Request a tool</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          The catalog grows from requests. In this first release, requests and votes are saved in your own
          browser; the shared request board with accounts and site-wide voting arrives with the community
          stage of the roadmap. Nothing here is sent anywhere.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Want your idea actually seen — or have a bug to report? Use the{" "}
          <Link href="/feedback" className="text-cyan-300 underline">feedback page</Link>, which turns your words into a
          public GitHub issue or an email.
        </p>
      </div>
      <form
        className="space-y-4 rounded-xl border border-line bg-pane/40 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Tool name">
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. DNS Lookup" required />
        </Field>
        <Field label="What should it do?">
          <textarea className={textareaClass} rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Paste a domain, show A/AAAA/MX/TXT records…" />
        </Field>
        <ActionButton primary onClick={submit}>Submit request</ActionButton>
      </form>
      <section aria-label="Your requests">
        <h2 className="mb-3 font-display text-lg font-bold text-zinc-100">Your requests ({requests.length})</h2>
        {sorted.length === 0 ? (
          <p className="text-sm text-zinc-500">No requests yet — yours could be the first.</p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((r) => (
              <li key={r.id} className="flex items-start gap-3 rounded-lg border border-line bg-void px-4 py-3">
                <button
                  type="button"
                  onClick={() => vote(r.id)}
                  disabled={voted.includes(r.id)}
                  aria-label={`Vote for ${r.title}`}
                  className={`flex w-14 shrink-0 flex-col items-center rounded-md border px-2 py-1 ${voted.includes(r.id) ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-300" : "border-line text-zinc-300 hover:bg-pane2"}`}
                >
                  <span aria-hidden>▲</span>
                  <span className="font-mono text-sm">{r.votes}</span>
                </button>
                <div>
                  <p className="font-medium text-zinc-100">{r.title}</p>
                  {r.detail && <p className="mt-0.5 text-sm text-zinc-400">{r.detail}</p>}
                  <p className="mt-1 text-xs text-zinc-600">{new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
