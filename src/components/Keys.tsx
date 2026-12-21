"use client";

/** Renders a key combination like "Ctrl + Shift + L" as a row of key caps.
    Combos are stored as plain-text names joined with " + "; sequences stored
    as "g then i" render as a single cap so the two notations never blur. */
export function KeyCombo({ combo }: { combo: string }) {
  const parts = combo.includes(" then ") ? [combo] : combo.split(" + ");
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {parts.map((part, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && <span aria-hidden className="text-[10px] text-zinc-500">+</span>}
          <kbd className="inline-block whitespace-nowrap rounded-md border border-zinc-600/70 bg-zinc-800/80 px-1.5 py-0.5 font-display text-[11px] font-semibold leading-none text-zinc-100 shadow-[0_2px_0_rgba(0,0,0,0.45)]">
            {part}
          </kbd>
        </span>
      ))}
    </span>
  );
}
