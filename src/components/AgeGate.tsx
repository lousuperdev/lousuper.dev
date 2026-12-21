"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

export function AgeGate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState<boolean>(
    () => typeof window !== "undefined" && sessionStorage.getItem("lousuper:age-ok") === "1"
  );
  if (ok) return <>{children}</>;
  return (
    <div className="mx-auto max-w-xl rounded-2xl border-2 p-8 text-center" style={{ borderColor: "#ff2d55", background: "linear-gradient(160deg,#1a0a12,#12060d)" }}>
      <p className="font-display text-xs font-bold uppercase tracking-[0.3em]" style={{ color: "#ff2d55" }}>After Dark Workshop · 18+</p>
      <h2 className="mt-4 font-display text-3xl font-bold text-white">Adults at work, behind the velvet rope</h2>
      <p className="mt-4 text-sm leading-relaxed text-zinc-300">
        This workshop is for adults (18+) who work in adult industries — creators, photographers, and their teams.
        Every tool here is professional and non-explicit: privacy, watermarking, pricing, planning, and paperwork.
        Nothing you open leaves your browser.
      </p>
      <button type="button" onClick={() => { sessionStorage.setItem("lousuper:age-ok", "1"); setOk(true); }}
        className="mt-6 rounded-md px-6 py-3 font-display text-sm font-bold text-white" style={{ background: "#ff2d55" }}>
        I am 18+ — enter
      </button>
      <p className="mt-4"><Link href="/" className="font-display text-xs text-zinc-400 underline hover:text-zinc-200">Take me back</Link></p>
    </div>
  );
}
