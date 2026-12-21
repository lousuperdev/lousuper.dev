"use client";

import { useEffect, useRef, useState } from "react";
import { ActionButton, ErrorBox, Field, inputClass } from "@/components/ui";
import { fileInputClass } from "./group-studio";

// ======================================================================
// THUMBNAIL PREVIEWER (FIRST GLANCE) — Creators
// See your thumbnail where viewers actually see it: small, surrounded,
// and competing. The image is an object URL — never uploaded.
// ======================================================================

interface Competitor {
  title: string;
  channel: string;
  meta: string;
  duration: string;
  gradient: string;
  glyph: string;
}

const COMPETITORS: Competitor[] = [
  { title: "I Tried It For 30 Days — Honest Results", channel: "Daily Grind Lab", meta: "412K views · 3 days ago", duration: "12:47", gradient: "linear-gradient(135deg,#7c3aed,#db2777)", glyph: "30" },
  { title: "Nobody Is Talking About This…", channel: "Signal & Noise", meta: "1.2M views · 1 week ago", duration: "8:03", gradient: "linear-gradient(135deg,#0ea5e9,#22c55e)", glyph: "?" },
  { title: "The Beginner Mistake Everyone Makes", channel: "Workshop Weekly", meta: "89K views · 5 hours ago", duration: "15:21", gradient: "linear-gradient(135deg,#f59e0b,#ef4444)", glyph: "!" },
  { title: "Full Breakdown (With Timestamps)", channel: "Deep Dive Den", meta: "2.4M views · 2 weeks ago", duration: "21:09", gradient: "linear-gradient(135deg,#334155,#0f172a)", glyph: "≡" },
];

function CompetitorThumb({ c, dark }: { c: Competitor; dark: boolean }) {
  return (
    <div className="w-full">
      <div className="relative aspect-video w-full overflow-hidden rounded-lg" style={{ background: c.gradient }}>
        <span className="absolute inset-0 flex items-center justify-center font-display text-5xl font-bold text-white/85">{c.glyph}</span>
        <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 font-mono text-[10px] text-white">{c.duration}</span>
      </div>
      <div className="mt-2 flex gap-2">
        <div className="h-8 w-8 shrink-0 rounded-full" style={{ background: c.gradient }} />
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${dark ? "text-zinc-100" : "text-zinc-900"}`}>{c.title}</p>
          <p className={`text-xs ${dark ? "text-zinc-400" : "text-zinc-600"}`}>{c.channel}</p>
          <p className={`text-xs ${dark ? "text-zinc-400" : "text-zinc-600"}`}>{c.meta}</p>
        </div>
      </div>
    </div>
  );
}

function YoursThumb({ url, title, dark, badge }: { url: string; title: string; dark: boolean; badge?: string }) {
  return (
    <div className="w-full">
      <div className="relative aspect-video w-full overflow-hidden rounded-lg ring-2 ring-amber-400">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="Your thumbnail" className="h-full w-full object-cover" />
        {badge && <span className="absolute left-1 top-1 rounded bg-amber-400 px-1.5 py-0.5 font-display text-[10px] font-bold text-black">{badge}</span>}
      </div>
      <div className="mt-2 flex gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 font-display text-xs font-bold text-black">YOU</div>
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${dark ? "text-zinc-100" : "text-zinc-900"}`}>{title || "Your video title"}</p>
          <p className={`text-xs ${dark ? "text-zinc-400" : "text-zinc-600"}`}>Your Channel</p>
          <p className={`text-xs ${dark ? "text-zinc-400" : "text-zinc-600"}`}>0 views · just now</p>
        </div>
      </div>
    </div>
  );
}

export function ThumbnailPreviewer() {
  const [url, setUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [title, setTitle] = useState("");
  const [dark, setDark] = useState(true);
  const [actualSize, setActualSize] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function onPick(f: File | null) {
    setError(null);
    setNatural(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("That file isn't an image. Thumbnails are images — export a PNG or JPG from your editor.");
      return;
    }
    setFileName(f.name);
    setUrl(URL.createObjectURL(f));
  }

  const surface = dark ? "bg-zinc-950" : "bg-white";
  const recommended = natural ? natural.w === 1280 && natural.h === 720 : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Your thumbnail image">
          <input type="file" accept="image/*" className={fileInputClass} onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
        </Field>
        <div className="min-w-56 flex-1">
          <Field label="Your video title (as it will appear)">
            <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The title viewers read next to it" />
          </Field>
        </div>
        <Field label="Surroundings">
          <div className="flex gap-2">
            <ActionButton onClick={() => setDark(true)}>Dark</ActionButton>
            <ActionButton onClick={() => setDark(false)}>Light</ActionButton>
          </div>
        </Field>
      </div>

      <ErrorBox message={error} />
      {url && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img ref={imgRef} src={url} alt="" className="hidden" onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
      )}

      {natural && (
        <p className="text-sm text-zinc-400">
          {fileName}: {natural.w}×{natural.h}px.{" "}
          {recommended
            ? "That's YouTube's recommended 1280×720 — full marks."
            : "YouTube recommends 1280×720 (16:9). Other sizes still work, but this is the size the layouts below are designed around."}
        </p>
      )}

      {!url && (
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
          Paid sites charge monthly for this exact preview. Here it&apos;s free and the image never leaves your
          browser — it&apos;s shown from a local object URL, not an upload. Drop your thumbnail in and judge it
          the way a viewer does: at feed size, in three seconds, against everyone else&apos;s.
        </p>
      )}

      {url && (
        <>
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">Home feed — desktop</h3>
            <div className={`rounded-xl p-4 ${surface}`}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <CompetitorThumb c={COMPETITORS[0]} dark={dark} />
                <YoursThumb url={url} title={title} dark={dark} badge="YOURS" />
                <CompetitorThumb c={COMPETITORS[1]} dark={dark} />
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">Home feed — phone</h3>
              <div className={`mx-auto max-w-[390px] rounded-xl p-3 ${surface}`}>
                <div className="space-y-4">
                  <YoursThumb url={url} title={title} dark={dark} badge="YOURS" />
                  <CompetitorThumb c={COMPETITORS[2]} dark={dark} />
                </div>
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">Up next — sidebar</h3>
              <div className={`rounded-xl p-3 ${surface}`}>
                <div className="space-y-3">
                  {[COMPETITORS[3], null, COMPETITORS[1]].map((c, i) =>
                    c ? (
                      <div key={i} className="flex gap-2">
                        <div className="relative aspect-video w-[168px] shrink-0 overflow-hidden rounded-md" style={{ background: c.gradient }}>
                          <span className="absolute inset-0 flex items-center justify-center font-display text-2xl font-bold text-white/85">{c.glyph}</span>
                          <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 font-mono text-[9px] text-white">{c.duration}</span>
                        </div>
                        <div className="min-w-0">
                          <p className={`line-clamp-2 text-xs font-medium ${dark ? "text-zinc-100" : "text-zinc-900"}`}>{c.title}</p>
                          <p className={`text-[11px] ${dark ? "text-zinc-400" : "text-zinc-600"}`}>{c.channel}</p>
                        </div>
                      </div>
                    ) : (
                      <div key={i} className="flex gap-2">
                        <div className="relative aspect-video w-[168px] shrink-0 overflow-hidden rounded-md ring-2 ring-amber-400">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="Your thumbnail, sidebar size" className="h-full w-full object-cover" />
                          <span className="absolute left-1 top-1 rounded bg-amber-400 px-1 py-0.5 font-display text-[9px] font-bold text-black">YOURS</span>
                        </div>
                        <div className="min-w-0">
                          <p className={`line-clamp-2 text-xs font-medium ${dark ? "text-zinc-100" : "text-zinc-900"}`}>{title || "Your video title"}</p>
                          <p className={`text-[11px] ${dark ? "text-zinc-400" : "text-zinc-600"}`}>Your Channel</p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">The shrink test — can you still read it?</h3>
            <div className={`rounded-xl p-4 ${surface}`}>
              <div className="flex flex-wrap items-end gap-6">
                {[
                  { w: 336, label: "Feed card" },
                  { w: 168, label: "Sidebar" },
                  { w: 120, label: "Mobile list" },
                  { w: 48, label: "The 10% test" },
                ].map((s) => (
                  <div key={s.label} className="text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Your thumbnail at ${s.label} size`} style={{ width: s.w }} className="aspect-video rounded object-cover" />
                    <p className={`mt-1 text-[11px] ${dark ? "text-zinc-400" : "text-zinc-600"}`}>{s.label} · {s.w}px</p>
                  </div>
                ))}
              </div>
              <p className={`mt-3 max-w-2xl text-sm leading-relaxed ${dark ? "text-zinc-400" : "text-zinc-600"}`}>
                Most impressions happen at the two smallest sizes. If your text can&apos;t be read at 120 px — and
                especially at the 10% test — it isn&apos;t text, it&apos;s decoration: fewer words, bigger, or cut
                it entirely. Three seconds, three glances: subject, emotion, one idea. That&apos;s the whole game.
              </p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-3">
              <h3 className="font-display text-sm font-semibold uppercase tracking-widest text-zinc-300">Actual size</h3>
              <ActionButton onClick={() => setActualSize((v) => !v)}>{actualSize ? "Hide" : "Show at 100%"}</ActionButton>
            </div>
            {actualSize && natural && (
              <div className="max-h-[480px] overflow-auto rounded-xl border border-line bg-pane p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="Your thumbnail at actual pixel size" style={{ width: natural.w, height: natural.h, maxWidth: "none" }} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
