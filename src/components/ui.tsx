"use client";

import { useState, type ReactNode } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
      className="rounded-md border border-line bg-pane2 px-3 py-1.5 font-display text-xs font-medium text-zinc-200 transition hover:bg-pane3 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function DownloadButton({
  text,
  filename,
  mime = "text/plain",
  label = "Download",
}: {
  text: string;
  filename: string;
  mime?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      disabled={!text}
      onClick={() => {
        const blob = new Blob([text], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }}
      className="rounded-md border border-line bg-pane2 px-3 py-1.5 font-display text-xs font-medium text-zinc-200 transition hover:bg-pane3 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {label}
    </button>
  );
}

export function ActionButton({
  children,
  onClick,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        primary
          ? "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300"
          : "rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3"
      }
    >
      {children}
    </button>
  );
}

export const textareaClass =
  "w-full rounded-lg border border-line bg-field p-3 font-mono text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400";
export const inputClass =
  "w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400";
export const labelClass = "mb-1.5 block font-display text-xs font-semibold uppercase tracking-widest text-zinc-400";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
      {message}
    </div>
  );
}

export function OutputBox({ value, rows = 10, placeholder }: { value: string; rows?: number; placeholder?: string }) {
  return (
    <textarea
      readOnly
      value={value}
      rows={rows}
      placeholder={placeholder}
      aria-label="Output"
      className={textareaClass + " bg-void"}
    />
  );
}

export function StatGrid({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-lg border border-line bg-pane px-3 py-2.5">
          <dt className="font-display text-[11px] font-medium uppercase tracking-widest text-zinc-500">{s.label}</dt>
          <dd className="mt-0.5 break-all font-mono text-sm text-zinc-100">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
