"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ActionButton, CopyButton, DownloadButton, ErrorBox, Field, StatGrid, inputClass, textareaClass } from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";
import {
  DEAL_STATUSES,
  HASHTAG_SETS,
  HOOK_LIBRARY,
  LINK_THEMES,
  PLATFORMS,
  PLAN_STATUSES,
  PLATFORM_LIMITS,
  THREAD_LIMITS,
  buildLinkPage,
  captionStats,
  dealsToCsv,
  drawWinner,
  exportDeals,
  exportPlan,
  getLinkTheme,
  importDeals,
  importPlan,
  initialsFor,
  isSafeUrl,
  itemsOn,
  monthGrid,
  parseEntrants,
  pipelineSummary,
  planToCsv,
  repurpose,
  splitHashtags,
  splitThread,
  validateLinkProfile,
  type Deal,
  type DealStatus,
  type LinkProfile,
  type PlanItem,
  type PlanStatus,
  type ThreadNumberingStyle,
} from "@/lib/tools/social";
import type { DrawResult } from "@/lib/tools/social";

const BOUNDARY =
  "No posting automation, no account credentials, no scraping, no platform logins — everything here works on what you type or paste, on this device.";

function BoundaryNote() {
  return (
    <p className="rounded-lg border border-line bg-pane px-3 py-2 text-sm leading-relaxed text-zinc-400">{BOUNDARY}</p>
  );
}

function uid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
}

function randomSeedPhrase(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `confetti-${hex}`;
}

async function readImportFile(
  e: React.ChangeEvent<HTMLInputElement>,
  apply: (text: string) => string | null,
  setError: (msg: string | null) => void
) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    setError(apply(text));
  } catch {
    setError("That file could not be read. Try again, or export a fresh file from this tool.");
  }
}

/* ------------------------------------------------------------------ */
/* Link in bio                                                         */
/* ------------------------------------------------------------------ */

const SAMPLE_PROFILE: LinkProfile = {
  name: "Alex Rivers",
  tagline: "Small-town photography & slow travel",
  location: "Marfa, TX",
  themeId: "midnight",
  showCredit: true,
  links: [
    { id: "l1", label: "Latest photo series", url: "https://example.com/series", note: "New every Friday" },
    { id: "l2", label: "Book a shoot", url: "https://example.com/book" },
    { id: "l3", label: "Email me", url: "mailto:hello@example.com", note: "Brand work & prints" },
  ],
};

export function LinkInBioBuilder() {
  const [profile, setProfile] = useStoredState<LinkProfile>("lousuper:link-in-bio-v1", SAMPLE_PROFILE);
  const theme = getLinkTheme(profile.themeId);
  const problems = validateLinkProfile(profile);
  const html = useMemo(() => buildLinkPage(profile), [profile]);

  const set = (patch: Partial<LinkProfile>) => setProfile({ ...profile, ...patch });
  const setLink = (id: string, patch: Partial<LinkProfile["links"][number]>) =>
    setProfile({ ...profile, links: profile.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const move = (index: number, dir: -1 | 1) => {
    const next = [...profile.links];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set({ links: next });
  };

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        Build one simple page with all your links, download it as <strong className="text-zinc-100">one single HTML file</strong>,
        and host it anywhere — your own domain, any static host, wherever you like. It is yours: no lousuper.dev account,
        no tracking in the file, nothing phones home. It never connects to your social accounts.
      </p>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name">
              <input className={inputClass} value={profile.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Location (optional)">
              <input className={inputClass} value={profile.location ?? ""} onChange={(e) => set({ location: e.target.value })} />
            </Field>
          </div>
          <Field label="Tagline">
            <input className={inputClass} value={profile.tagline} onChange={(e) => set({ tagline: e.target.value })} />
          </Field>
          <Field label="Theme">
            <div className="flex flex-wrap gap-2">
              {LINK_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => set({ themeId: t.id })}
                  className={`min-h-11 rounded-md border px-3 py-2 text-sm ${profile.themeId === t.id ? "border-cyan-400 text-zinc-100" : "border-line text-zinc-300"}`}
                  style={{ background: t.bg, color: t.fg }}
                >
                  <span style={{ color: t.accent }}>●</span> {t.label}
                </button>
              ))}
            </div>
          </Field>

          <div className="space-y-3">
            <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Your links</p>
            {profile.links.map((link, i) => (
              <div key={link.id} className="space-y-2 rounded-lg border border-line bg-pane p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input className={inputClass} aria-label="Link label" placeholder="Label" value={link.label} onChange={(e) => setLink(link.id, { label: e.target.value })} />
                  <input className={inputClass} aria-label="Link address" placeholder="https://…" value={link.url} onChange={(e) => setLink(link.id, { url: e.target.value })} />
                </div>
                <input className={inputClass} aria-label="Link note (optional)" placeholder="Note (optional)" value={link.note ?? ""} onChange={(e) => setLink(link.id, { note: e.target.value })} />
                {link.url && !isSafeUrl(link.url) && <ErrorBox message="This address cannot be used — links must start with https://, http:// or mailto:. It will be left out of the download." />}
                <div className="flex flex-wrap gap-2">
                  <ActionButton onClick={() => move(i, -1)}>↑ Up</ActionButton>
                  <ActionButton onClick={() => move(i, 1)}>↓ Down</ActionButton>
                  <ActionButton onClick={() => set({ links: profile.links.filter((l) => l.id !== link.id) })}>Remove</ActionButton>
                </div>
              </div>
            ))}
            <ActionButton onClick={() => set({ links: [...profile.links, { id: uid(), label: "", url: "" }] })}>+ Add a link</ActionButton>
          </div>

          <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-200">
            <input type="checkbox" className="h-5 w-5" checked={profile.showCredit} onChange={(e) => set({ showCredit: e.target.checked })} />
            Show “Made with lousuper.dev” at the bottom (on by default — untick to remove it, no hard feelings)
          </label>

          <ErrorBox message={problems.length ? problems[0] : null} />
          <div className="flex flex-wrap gap-2">
            <DownloadButton text={html} filename="index.html" mime="text/html" label="Download index.html" />
            <CopyButton text={html} label="Copy HTML" />
          </div>
        </div>

        <div>
          <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Live preview</p>
          <div className="mx-auto w-full max-w-[360px] rounded-[2rem] border-4 border-zinc-700 p-3" style={{ background: theme.bg, color: theme.fg }}>
            <div className="py-6 text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold" style={{ background: theme.accent, color: theme.bg }} aria-hidden="true">
                {initialsFor(profile.name)}
              </div>
              <p className="text-xl font-bold">{profile.name || "Your name"}</p>
              {profile.tagline && <p className="mt-1 text-sm opacity-80">{profile.tagline}</p>}
              {profile.location && <p className="mt-1 text-xs opacity-60">{profile.location}</p>}
              <div className="mt-5 space-y-2.5">
                {profile.links.filter((l) => isSafeUrl(l.url) && l.label.trim()).map((link) => (
                  <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="block rounded-xl border px-4 py-3" style={{ background: theme.card, borderColor: theme.accent, color: theme.fg }}>
                    <span className="block text-base font-semibold">{link.label}</span>
                    {link.note && <span className="block text-xs opacity-70">{link.note}</span>}
                  </a>
                ))}
              </div>
              {profile.showCredit && <p className="mt-6 text-xs opacity-50">Made with lousuper.dev</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Content planner                                                     */
/* ------------------------------------------------------------------ */

const SAMPLE_PLAN: PlanItem[] = [
  { id: "p1", title: "Studio tour — full walkthrough", platform: "YouTube", date: new Date().toISOString().slice(0, 10), status: "scheduled", notes: "Thumbnail: wide shot" },
  { id: "p2", title: "Desk setup reel", platform: "Instagram", date: new Date().toISOString().slice(0, 10), status: "draft", notes: "Morning light only" },
  { id: "p3", title: "Hot take thread", platform: "X", date: new Date().toISOString().slice(0, 10), status: "idea", notes: "" },
];

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const STATUS_STYLES: Record<PlanStatus, string> = {
  idea: "bg-zinc-700 text-zinc-100",
  draft: "bg-amber-500/80 text-zinc-950",
  scheduled: "bg-cyan-500/80 text-zinc-950",
  posted: "bg-emerald-500/80 text-zinc-950",
};

export function ContentPlanner() {
  const [items, setItems] = useStoredState<PlanItem[]>("lousuper:content-plan-v1", SAMPLE_PLAN);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", platform: "Instagram", status: "idea" as PlanStatus, notes: "" });
  const [filter, setFilter] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  const grid = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const visible = filter === "all" ? items : items.filter((i) => i.status === filter);

  const shiftMonth = (dir: number) => {
    const d = new Date(Date.UTC(cursor.year, cursor.month + dir, 1));
    setCursor({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  };

  const startAdd = (date: string) => {
    setSelectedDate(date);
    setEditingId(null);
    setDraft({ title: "", platform: "Instagram", status: "idea", notes: "" });
    setError(null);
  };

  const startEdit = (item: PlanItem) => {
    setSelectedDate(item.date);
    setEditingId(item.id);
    setDraft({ title: item.title, platform: item.platform, status: item.status, notes: item.notes });
    setError(null);
  };

  const save = () => {
    if (!draft.title.trim()) {
      setError("Give the post a title first — even a rough working title.");
      return;
    }
    setError(null);
    if (editingId) {
      setItems(items.map((i) => (i.id === editingId ? { ...i, ...draft, date: selectedDate, title: draft.title.trim() } : i)));
    } else {
      setItems([...items, { id: uid(), ...draft, title: draft.title.trim(), date: selectedDate }]);
    }
    setDraft({ title: "", platform: "Instagram", status: "idea", notes: "" });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        This is a <strong className="text-zinc-100">planning</strong> calendar, not a posting tool: it never touches your
        accounts and nothing here publishes anything. You plan here; you post in the app yourself, when you are ready.
        Your plan autosaves in this browser only.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => shiftMonth(-1)}>← Prev month</ActionButton>
        <p className="min-w-44 text-center font-display text-base font-semibold text-zinc-100">
          {MONTH_NAMES[cursor.month]} {cursor.year}
        </p>
        <ActionButton onClick={() => shiftMonth(1)}>Next month →</ActionButton>
        <label className="ml-auto flex items-center gap-2 text-sm text-zinc-300">
          Status
          <select className={inputClass + " w-auto"} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {PLAN_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 gap-1 text-center font-display text-xs font-semibold uppercase tracking-widest text-zinc-500">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          {grid.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-1">
              {week.map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => startAdd(cell.date)}
                  className={`min-h-24 rounded-lg border p-1.5 text-left align-top transition hover:border-cyan-400 ${cell.inMonth ? "border-line bg-pane" : "border-line/50 bg-pane/40"} ${selectedDate === cell.date ? "ring-1 ring-cyan-400" : ""}`}
                >
                  <span className={`text-xs ${cell.inMonth ? "text-zinc-300" : "text-zinc-600"}`}>{cell.date.slice(8)}</span>
                  <span className="mt-1 block space-y-1">
                    {itemsOn(visible, cell.date).map((item) => (
                      <span
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(item);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.stopPropagation();
                            startEdit(item);
                          }
                        }}
                        className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLES[item.status]}`}
                        title={`${item.title} — ${item.platform} (${item.status})`}
                      >
                        {item.title}
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-line bg-pane p-4">
        <p className="font-display text-sm font-semibold text-zinc-100">
          {editingId ? "Edit post" : "Add a post"} — {selectedDate}
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Title">
            <input className={inputClass} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Working title" />
          </Field>
          <Field label="Platform">
            <select className={inputClass} value={draft.platform} onChange={(e) => setDraft({ ...draft, platform: e.target.value })}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select className={inputClass} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as PlanStatus })}>
              {PLAN_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Notes">
          <textarea className={textareaClass} rows={2} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Shot list, links to assets, anything future-you needs" />
        </Field>
        <ErrorBox message={error} />
        <div className="flex flex-wrap gap-2">
          <ActionButton primary onClick={save}>{editingId ? "Save changes" : "Add to plan"}</ActionButton>
          {editingId && (
            <ActionButton
              onClick={() => {
                setItems(items.filter((i) => i.id !== editingId));
                setEditingId(null);
                setDraft({ title: "", platform: "Instagram", status: "idea", notes: "" });
              }}
            >
              Delete this post
            </ActionButton>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <DownloadButton text={exportPlan(items)} filename="content-plan.json" mime="application/json" label="Export plan (JSON)" />
        <DownloadButton text={planToCsv(items)} filename="content-plan.csv" mime="text/csv" label="Download CSV" />
        <label className="min-h-9 cursor-pointer rounded-md border border-line bg-pane2 px-3 py-2 font-display text-xs font-medium text-zinc-200 hover:bg-pane3">
          Import plan (JSON)
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) =>
              void readImportFile(
                e,
                (text) => {
                  const result = importPlan(text);
                  if (result.error || !result.items) return result.error ?? "That file could not be imported.";
                  setItems(result.items);
                  return null;
                },
                setError
              )
            }
          />
        </label>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Caption studio                                                      */
/* ------------------------------------------------------------------ */

const SAMPLE_CAPTION =
  "Finally reorganised the whole desk setup and my brain already feels quieter. Full tour drops Friday.\n\n#desksetup #workspace";

export function CaptionStudio() {
  const [caption, setCaption] = useStoredState<string>("lousuper:caption-studio-v1", SAMPLE_CAPTION);
  const [split, setSplit] = useState<{ body: string; hashtags: string } | null>(null);
  const stats = captionStats(caption);

  const appendTags = (tags: string[]) => {
    const existing = new Set((caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
    const fresh = tags.filter((t) => !existing.has(t.toLowerCase()));
    if (fresh.length === 0) return;
    setCaption(caption.trimEnd() + (caption.trim() ? "\n\n" : "") + fresh.join(" "));
  };

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        Draft the caption here, check it against every platform&apos;s limit at once, borrow a hook, bolt on a hashtag
        set — then copy it and paste it into the app yourself. Nothing is posted for you, ever.
      </p>

      <Field label="Your caption">
        <textarea className={textareaClass} rows={7} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Write your caption…" />
      </Field>
      <StatGrid
        stats={[
          { label: "Characters", value: String(stats.chars) },
          { label: "Words", value: String(stats.words) },
          { label: "Hashtags", value: String(stats.hashtags) },
          { label: "Mentions", value: String(stats.mentions) },
        ]}
      />

      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-pane text-zinc-400">
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest">Platform</th>
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest">Your count</th>
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest">Limit</th>
              <th className="px-3 py-2 font-display text-xs uppercase tracking-widest">Status</th>
            </tr>
          </thead>
          <tbody>
            {PLATFORM_LIMITS.map((p) => (
              <tr key={p.id} className="border-b border-line/50 last:border-0">
                <td className="px-3 py-2 text-zinc-100">{p.label}</td>
                <td className="px-3 py-2 font-mono text-zinc-300">{stats.chars}</td>
                <td className="px-3 py-2 font-mono text-zinc-300">{p.caption}</td>
                <td className="px-3 py-2">
                  {stats.chars > p.caption ? (
                    <span className="font-medium text-red-300">Over by {stats.chars - p.caption} — trim before posting here</span>
                  ) : (
                    <span className="text-emerald-300">Fits</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        <CopyButton text={caption} label="Copy caption" />
        <ActionButton
          onClick={() => {
            const result = splitHashtags(caption);
            setSplit(result.hashtags ? result : { body: result.body, hashtags: "" });
          }}
        >
          Move hashtags to first comment
        </ActionButton>
      </div>
      {split && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Caption (post this)</p>
            <textarea readOnly className={textareaClass} rows={5} value={split.body} />
            <CopyButton text={split.body} label="Copy caption" />
          </div>
          <div className="space-y-2">
            <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">First comment (paste this right after)</p>
            <textarea readOnly className={textareaClass} rows={5} value={split.hashtags} placeholder="No trailing hashtags found — they may already be mid-caption." />
            <CopyButton text={split.hashtags} label="Copy first comment" />
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <p className="font-display text-sm font-semibold text-zinc-100">Hook library — click one to put it at the top</p>
          {HOOK_LIBRARY.map((cat) => (
            <div key={cat.category} className="space-y-1.5">
              <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-500">{cat.category}</p>
              <div className="flex flex-wrap gap-1.5">
                {cat.hooks.map((hook) => (
                  <button
                    key={hook}
                    type="button"
                    onClick={() => setCaption(hook + (caption.trim() ? "\n\n" + caption : ""))}
                    className="min-h-11 rounded-md border border-line bg-pane px-3 py-2 text-left text-sm text-zinc-200 hover:bg-pane3"
                  >
                    {hook}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <p className="font-display text-sm font-semibold text-zinc-100">Hashtag sets — click to append (duplicates are skipped)</p>
          {HASHTAG_SETS.map((set) => (
            <button
              key={set.niche}
              type="button"
              onClick={() => appendTags(set.tags)}
              className="block w-full rounded-lg border border-line bg-pane px-3 py-2.5 text-left hover:bg-pane3"
            >
              <span className="font-display text-xs font-semibold uppercase tracking-widest text-cyan-300">{set.niche}</span>
              <span className="mt-1 block text-sm text-zinc-300">{set.tags.join(" ")}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Repurpose engine                                                    */
/* ------------------------------------------------------------------ */

interface RepurposeForm {
  idea: string;
  hook: string;
  pointsText: string;
  cta: string;
}

const SAMPLE_REPURPOSE: RepurposeForm = {
  idea: "How I organise my camera bag so any lens is in my hand in five seconds",
  hook: "Your camera bag is slowing you down.",
  pointsText: "Everything has a home pocket\nHeavy items sit low and close to my back\nTen-minute reset ritual after every shoot",
  cta: "Follow for part two — the everyday-carry version.",
};

export function RepurposeEngine() {
  const [form, setForm] = useStoredState<RepurposeForm>("lousuper:repurpose-v1", SAMPLE_REPURPOSE);
  const outputs = useMemo(
    () => repurpose({ idea: form.idea, hook: form.hook, points: form.pointsText.split(/\r?\n/), cta: form.cta }),
    [form]
  );
  const set = (patch: Partial<RepurposeForm>) => setForm({ ...form, ...patch });
  const threadCount = outputs.find((o) => o.id === "thread")?.body.split("\n").filter(Boolean).length ?? 0;

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        One idea in, five ready-to-use formats out. You still copy, paste and post each one yourself — this just does
        the reformatting grunt work, locally.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="The idea">
          <textarea className={textareaClass} rows={3} value={form.idea} onChange={(e) => set({ idea: e.target.value })} />
        </Field>
        <Field label="The hook (opening line)">
          <textarea className={textareaClass} rows={3} value={form.hook} onChange={(e) => set({ hook: e.target.value })} />
        </Field>
        <Field label="Key points (one per line)">
          <textarea className={textareaClass} rows={4} value={form.pointsText} onChange={(e) => set({ pointsText: e.target.value })} />
        </Field>
        <Field label="Call to action">
          <textarea className={textareaClass} rows={4} value={form.cta} onChange={(e) => set({ cta: e.target.value })} />
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {outputs.map((out) => (
          <div key={out.id} className="space-y-2 rounded-lg border border-line bg-pane p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-sm font-semibold text-zinc-100">
                {out.title}
                {out.id === "thread" && <span className="ml-2 text-xs font-medium text-zinc-400">{threadCount} posts, each within 280 characters</span>}
              </p>
              <CopyButton text={out.body} label="Copy" />
            </div>
            <textarea readOnly className={textareaClass} rows={9} value={out.body} aria-label={out.title} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Giveaway picker                                                     */
/* ------------------------------------------------------------------ */

interface GiveawayForm {
  text: string;
  keyword: string;
  excludeText: string;
  seed: string;
}

const SAMPLE_GIVEAWAY: GiveawayForm = {
  text: "@sam I love this series!\n@alex count me in\n@jo.draws this made my week\n@sam I love this so much\n@priya.pics entering for my sister\n@bot-account I love this (definitely not a bot)",
  keyword: "",
  excludeText: "@bot-account",
  seed: "friday-confetti-cannon",
};

export function GiveawayPicker() {
  const [form, setForm] = useStoredState<GiveawayForm>("lousuper:giveaway-v1", SAMPLE_GIVEAWAY);
  const [result, setResult] = useState<DrawResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<GiveawayForm>) => setForm({ ...form, ...patch });

  const entrants = useMemo(
    () =>
      parseEntrants(form.text, {
        keyword: form.keyword || undefined,
        exclude: form.excludeText.split(/[\n,]/),
      }),
    [form]
  );

  const draw = (seedPhrase: string) => {
    if (entrants.length === 0) {
      setError("No entrants yet — paste some entries first (and check the keyword filter is not hiding everyone).");
      setResult(null);
      return;
    }
    setError(null);
    setResult(drawWinner(entrants, seedPhrase));
  };

  const redraw = () => {
    const seed = randomSeedPhrase();
    set({ seed });
    draw(seed);
  };

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        Paste the entries you collected yourself — one per line, or lines that start with an @handle. The draw is{" "}
        <strong className="text-zinc-100">provably fair</strong>: it is seeded, so anyone with the same entry list and
        the same seed phrase gets the same winner. No platform login, no scraping — you paste, it picks.
      </p>

      <Field label="Entries (one per line)">
        <textarea className={textareaClass} rows={8} value={form.text} onChange={(e) => set({ text: e.target.value })} placeholder={"@handle their comment\nAnother Name\n@someone else"} />
      </Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Keyword filter (optional)">
          <input className={inputClass} value={form.keyword} onChange={(e) => set({ keyword: e.target.value })} placeholder="Only lines containing this count" />
        </Field>
        <Field label="Exclude (one per line or comma-separated)">
          <input className={inputClass} value={form.excludeText} onChange={(e) => set({ excludeText: e.target.value })} placeholder="@your-own-account" />
        </Field>
        <Field label="Seed phrase">
          <input className={inputClass} value={form.seed} onChange={(e) => set({ seed: e.target.value })} />
        </Field>
      </div>

      <StatGrid
        stats={[
          { label: "Unique entrants", value: String(entrants.length) },
          { label: "Rule", value: "1 line = 1 entry, duplicates removed" },
        ]}
      />
      <ErrorBox message={error} />
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={() => draw(form.seed)}>Draw a winner</ActionButton>
        <ActionButton onClick={() => set({ seed: randomSeedPhrase() })}>Randomise seed</ActionButton>
        {result && <ActionButton onClick={redraw}>Re-draw with a new seed</ActionButton>}
      </div>

      {result && (
        <div className="space-y-4 rounded-lg border border-cyan-400/40 bg-pane p-4">
          <p className="font-display text-xs font-bold uppercase tracking-widest text-cyan-300">Winner</p>
          <p className="text-3xl font-bold text-zinc-50">{result.winner}</p>
          <p className="text-sm text-zinc-400">
            Proof panel — share these three numbers and anyone can reproduce this exact draw with the same entry list:
          </p>
          <StatGrid
            stats={[
              { label: "Seed (number)", value: String(result.seed) },
              { label: "Seed phrase", value: form.seed },
              { label: "Entrant count", value: String(result.entrantCount) },
              { label: "Winning index", value: `${result.index} (entry ${result.index + 1} of ${result.entrantCount})` },
            ]}
          />
          <CopyButton
            text={`Winner: ${result.winner} — seed "${form.seed}" (seed number ${result.seed}), ${result.entrantCount} entrants, winning index ${result.index}. Drawn locally with the lousuper.dev giveaway picker.`}
            label="Copy proof"
          />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Thread splitter                                                     */
/* ------------------------------------------------------------------ */

const SAMPLE_THREAD =
  "Most creators quit right before the compounding starts. Your first fifty posts are tuition, not a verdict. Nobody is watching closely enough for one bad post to matter, but every post teaches the algorithm — and you — what your thing actually is. Post the rough version, learn in public, and let the fiftieth post be better than the first because the first existed.";

export function ThreadSplitter() {
  const [text, setText] = useStoredState<string>("lousuper:thread-splitter-v1", SAMPLE_THREAD);
  const [limitId, setLimitId] = useState("x");
  const [style, setStyle] = useState<ThreadNumberingStyle>("paren");
  const limit = THREAD_LIMITS.find((p) => p.id === limitId)?.caption ?? 280;
  const posts = useMemo(() => splitThread(text, limit, style), [text, limit, style]);

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        Paste a long thought and get clean, numbered posts that each fit — numbering included in the count. Then copy
        them into the app yourself, one by one. This tool never posts for you.
      </p>
      <Field label="Your text">
        <textarea className={textareaClass} rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or type the long version…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Platform limit">
          <select className={inputClass} value={limitId} onChange={(e) => setLimitId(e.target.value)}>
            {THREAD_LIMITS.map((p) => (
              <option key={p.id} value={p.id}>{p.label} — {p.caption} characters</option>
            ))}
          </select>
        </Field>
        <Field label="Numbering style">
          <select className={inputClass} value={style} onChange={(e) => setStyle(e.target.value as ThreadNumberingStyle)}>
            <option value="paren">(1/7) at the end</option>
            <option value="slash">1/7 at the end</option>
            <option value="none">No numbering</option>
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-zinc-300">
          {posts.length} post{posts.length === 1 ? "" : "s"}
        </p>
        <CopyButton text={posts.join("\n\n")} label="Copy all posts" />
      </div>
      <div className="space-y-3">
        {posts.map((post, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-line bg-pane p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
                Post {i + 1} of {posts.length}
              </p>
              <p className={`font-mono text-xs ${post.length > limit ? "text-red-300" : "text-zinc-500"}`}>
                {post.length}/{limit}
              </p>
            </div>
            <p className="whitespace-pre-wrap text-base text-zinc-100">{post}</p>
            <CopyButton text={post} label="Copy this post" />
          </div>
        ))}
        {posts.length === 0 && <p className="text-sm text-zinc-500">Nothing to split yet — type something above.</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Brand deal tracker                                                  */
/* ------------------------------------------------------------------ */

const SAMPLE_DEALS: Deal[] = [
  { id: "d1", brand: "Trailhead Coffee", contact: "Maya — partnerships", status: "in-production", deliverables: "1 reel + 3 stories", amount: 1200, currency: "USD", dueDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10), notes: "Product already shipped" },
  { id: "d2", brand: "Northwind Bags", contact: "", status: "negotiating", deliverables: "1 post + 1 reel", amount: 2000, currency: "USD", notes: "Asked for usage rights — quoted separately" },
  { id: "d3", brand: "Lumen Skincare", contact: "", status: "paid", deliverables: "2 posts", amount: 900, currency: "USD", notes: "" },
  { id: "d4", brand: "Atlas Fitness App", contact: "", status: "pitched", deliverables: "1 integration", amount: 1500, currency: "USD", notes: "" },
];

interface DealDraft {
  brand: string;
  contact: string;
  status: DealStatus;
  deliverables: string;
  amount: string;
  currency: string;
  dueDate: string;
  notes: string;
}

const EMPTY_DRAFT: DealDraft = { brand: "", contact: "", status: "pitched", deliverables: "", amount: "", currency: "USD", dueDate: "", notes: "" };

export function BrandDealTracker() {
  const [deals, setDeals] = useStoredState<Deal[]>("lousuper:brand-deals-v1", SAMPLE_DEALS);
  const [draft, setDraft] = useState<DealDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => pipelineSummary(deals), [deals]);
  const overdueIds = useMemo(() => new Set(summary.overdue.map((d) => d.id)), [summary]);
  const currency = deals[0]?.currency || "USD";
  const money = (n: number) => `${currency} ${n.toLocaleString()}`;

  const save = () => {
    if (!draft.brand.trim()) {
      setError("Add the brand name first.");
      return;
    }
    const amount = Number(draft.amount);
    if (draft.amount.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setError("Add the deal amount as a number (0 is fine for a gifted deal).");
      return;
    }
    setError(null);
    const deal: Deal = {
      id: editingId ?? uid(),
      brand: draft.brand.trim(),
      contact: draft.contact.trim() || undefined,
      status: draft.status,
      deliverables: draft.deliverables.trim(),
      amount,
      currency: draft.currency.trim() || "USD",
      dueDate: draft.dueDate || undefined,
      notes: draft.notes.trim() || undefined,
    };
    setDeals(editingId ? deals.map((d) => (d.id === editingId ? deal : d)) : [...deals, deal]);
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
  };

  const startEdit = (deal: Deal) => {
    setEditingId(deal.id);
    setDraft({
      brand: deal.brand,
      contact: deal.contact ?? "",
      status: deal.status,
      deliverables: deal.deliverables,
      amount: String(deal.amount),
      currency: deal.currency ?? "USD",
      dueDate: deal.dueDate ?? "",
      notes: deal.notes ?? "",
    });
    setError(null);
  };

  return (
    <div className="space-y-6">
      <BoundaryNote />
      <p className="text-sm leading-relaxed text-zinc-300">
        Track every brand deal from first pitch to paid — in your own currency, stored only in this browser. Pair it
        with{" "}
        <Link href="/tools/influencer-rate-calculator" className="text-cyan-300 underline">
          PRICE TAG, the rate calculator
        </Link>{" "}
        to price the deal, and{" "}
        <Link href="/tools/media-kit-generator" className="text-cyan-300 underline">
          PRESS KIT, the media kit generator
        </Link>{" "}
        to win it. You type the numbers; nothing is pulled from your accounts.
      </p>

      <StatGrid
        stats={[
          { label: "Pipeline value", value: money(summary.pipelineValue) },
          { label: "Outstanding (unpaid)", value: money(summary.outstanding) },
          { label: "Collected", value: money(summary.collected) },
          { label: "Overdue deals", value: String(summary.overdue.length) },
        ]}
      />

      <div className="space-y-3">
        {deals.map((deal) => (
          <div key={deal.id} className={`rounded-lg border p-4 ${overdueIds.has(deal.id) ? "border-red-500/50 bg-red-500/5" : "border-line bg-pane"}`}>
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-display text-base font-semibold text-zinc-100">{deal.brand}</p>
              <p className="font-mono text-sm text-zinc-300">{money(deal.amount)}</p>
              {overdueIds.has(deal.id) && <span className="rounded bg-red-500/20 px-2 py-0.5 text-xs font-semibold text-red-300">OVERDUE — due {deal.dueDate}</span>}
              <div className="ml-auto flex flex-wrap gap-2">
                <select
                  aria-label={`Status for ${deal.brand}`}
                  className={inputClass + " w-auto"}
                  value={deal.status}
                  onChange={(e) => setDeals(deals.map((d) => (d.id === deal.id ? { ...d, status: e.target.value as DealStatus } : d)))}
                >
                  {DEAL_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <ActionButton onClick={() => startEdit(deal)}>Edit</ActionButton>
                <ActionButton onClick={() => setDeals(deals.filter((d) => d.id !== deal.id))}>Delete</ActionButton>
              </div>
            </div>
            <p className="mt-1.5 text-sm text-zinc-400">
              {deal.deliverables || "No deliverables noted"}
              {deal.dueDate ? ` · due ${deal.dueDate}` : ""}
              {deal.contact ? ` · ${deal.contact}` : ""}
            </p>
            {deal.notes && <p className="mt-1 text-sm text-zinc-500">{deal.notes}</p>}
          </div>
        ))}
        {deals.length === 0 && <p className="text-sm text-zinc-500">No deals yet — add your first pitch below.</p>}
      </div>

      <div className="space-y-4 rounded-lg border border-line bg-pane p-4">
        <p className="font-display text-sm font-semibold text-zinc-100">{editingId ? "Edit deal" : "Add a deal"}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Brand">
            <input className={inputClass} value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} placeholder="Brand name" />
          </Field>
          <Field label="Contact (optional)">
            <input className={inputClass} value={draft.contact} onChange={(e) => setDraft({ ...draft, contact: e.target.value })} placeholder="Name or email" />
          </Field>
          <Field label="Status">
            <select className={inputClass} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as DealStatus })}>
              {DEAL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Deliverables">
            <input className={inputClass} value={draft.deliverables} onChange={(e) => setDraft({ ...draft, deliverables: e.target.value })} placeholder="1 reel + 3 stories" />
          </Field>
          <Field label="Amount">
            <input className={inputClass} type="number" min="0" step="any" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="1200" />
          </Field>
          <Field label="Currency label">
            <input className={inputClass} value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} placeholder="USD" />
          </Field>
          <Field label="Due date (optional)">
            <input className={inputClass} type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} />
          </Field>
          <Field label="Notes (optional)">
            <input className={inputClass} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Anything to remember" />
          </Field>
        </div>
        <ErrorBox message={error} />
        <div className="flex flex-wrap gap-2">
          <ActionButton primary onClick={save}>{editingId ? "Save changes" : "Add deal"}</ActionButton>
          {editingId && (
            <ActionButton
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY_DRAFT);
              }}
            >
              Cancel edit
            </ActionButton>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <DownloadButton text={exportDeals(deals)} filename="brand-deals.json" mime="application/json" label="Export deals (JSON)" />
        <DownloadButton text={dealsToCsv(deals)} filename="brand-deals.csv" mime="text/csv" label="Download CSV" />
        <label className="min-h-9 cursor-pointer rounded-md border border-line bg-pane2 px-3 py-2 font-display text-xs font-medium text-zinc-200 hover:bg-pane3">
          Import deals (JSON)
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) =>
              void readImportFile(
                e,
                (text) => {
                  const result = importDeals(text);
                  if (result.error || !result.deals) return result.error ?? "That file could not be imported.";
                  setDeals(result.deals);
                  return null;
                },
                setError
              )
            }
          />
        </label>
      </div>
    </div>
  );
}
