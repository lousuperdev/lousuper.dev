"use client";

// One playing card, drawn from rank + suit glyphs in an original layout.
// No commercial deck artwork anywhere near it.

import { SUIT_GLYPH, isRed, rankLabel, type Card } from "@/lib/arcade/cards";

export function PlayingCard({
  card,
  faceDown = false,
  selected = false,
  onClick,
  small = false,
  label,
}: {
  card?: Card;
  faceDown?: boolean;
  selected?: boolean;
  onClick?: () => void;
  small?: boolean;
  label?: string;
}) {
  const size = small
    ? "h-12 w-9 text-[10px] sm:h-16 sm:w-11 sm:text-xs"
    : "h-14 w-10 text-[10px] sm:h-20 sm:w-14 sm:text-sm";
  const base = `relative ${size} shrink-0 select-none rounded-lg font-display font-bold transition`;

  if (faceDown || !card) {
    const inner = (
      <span className="absolute inset-1 rounded-md border border-cyan-300/40 bg-[radial-gradient(circle_at_center,#164e63_1.2px,transparent_1.3px)] [background-size:7px_7px]" />
    );
    return onClick ? (
      <button type="button" aria-label={label ?? "Face-down card"} onClick={onClick} className={`${base} border border-indigo-300/50 bg-indigo-900 shadow`}>
        {inner}
      </button>
    ) : (
      <div aria-label={label ?? "Face-down card"} className={`${base} border border-indigo-300/50 bg-indigo-900 shadow`}>
        {inner}
      </div>
    );
  }

  const red = isRed(card);
  const color = red ? "text-red-600" : "text-zinc-900";
  const ring = selected ? "ring-2 ring-amber-300 -translate-y-1.5" : "ring-1 ring-zinc-300";
  const content = (
    <>
      <span className={`absolute left-1 top-0.5 leading-none ${color}`}>
        {rankLabel(card.rank)}
        <span className="block text-center">{SUIT_GLYPH[card.suit]}</span>
      </span>
      <span className={`absolute inset-0 flex items-center justify-center ${small ? "text-base sm:text-xl" : "text-xl sm:text-3xl"} ${color}`}>
        {SUIT_GLYPH[card.suit]}
      </span>
      <span className={`absolute bottom-0.5 right-1 rotate-180 leading-none ${color}`}>
        {rankLabel(card.rank)}
        <span className="block text-center">{SUIT_GLYPH[card.suit]}</span>
      </span>
    </>
  );

  return onClick ? (
    <button type="button" aria-label={label ?? `${rankLabel(card.rank)} of ${card.suit}`} onClick={onClick} className={`${base} bg-zinc-50 shadow ${ring}`}>
      {content}
    </button>
  ) : (
    <div aria-label={`${rankLabel(card.rank)} of ${card.suit}`} className={`${base} bg-zinc-50 shadow ${ring}`}>
      {content}
    </div>
  );
}

/** A facedown-sized empty slot (foundation/tableau placeholder). */
export function CardSlot({ small = false, label, onClick }: { small?: boolean; label?: string; onClick?: () => void }) {
  const size = small ? "h-12 w-9 sm:h-16 sm:w-11" : "h-14 w-10 sm:h-20 sm:w-14";
  const cls = `${size} shrink-0 rounded-lg border-2 border-dashed border-zinc-600/70 bg-white/[0.03]`;
  return onClick ? (
    <button type="button" aria-label={label ?? "Empty slot"} onClick={onClick} className={cls} />
  ) : (
    <div aria-label={label ?? "Empty slot"} className={cls} />
  );
}
