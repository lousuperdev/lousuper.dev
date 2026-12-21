"use client";

import { useMemo, useState } from "react";
import {
  ActionButton,
  CopyButton,
  DownloadButton,
  ErrorBox,
  Field,
  StatGrid,
  inputClass,
  textareaClass,
} from "@/components/ui";
import { useStoredState } from "@/lib/useLocalTools";
import {
  EMPTY_PRD,
  HORIZONS,
  LAUNCH_SECTIONS,
  MOSCOW_LABELS,
  churnRate,
  computeLtv,
  computeNps,
  fmt,
  fmtMoney,
  groupByHorizon,
  groupByMoscow,
  launchChecklistToMarkdown,
  launchProgress,
  ltvCacRatio,
  parseScores,
  parseStoriesBulk,
  prdToMarkdown,
  riceScore,
  roadmapQuarters,
  roadmapToMarkdown,
  rowId,
  sortByRice,
  storiesToCsv,
  storiesToJson,
  storySentence,
  toCsv,
  validateRice,
  type Horizon,
  type Moscow,
  type PrdDoc,
  type RiceItem,
  type RoadmapEntry,
  type UserStory,
} from "@/lib/tools/product";

const selectClass = inputClass + " appearance-none";
const hintClass = "text-sm text-zinc-400";
const sectionClass = "space-y-4 rounded-xl border border-line bg-pane p-4";
const resultClass = "font-mono text-2xl font-semibold text-cyan-300";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Open a print window carrying a self-contained, designed document — the
    house pattern for print/PDF exports (the media kit prints the same way). */
function printDocument(title: string, bodyHtml: string, css: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(
    `<!doctype html><html><head><title>${escapeHtml(title)}</title><style>${css}</style></head><body>${bodyHtml}</body></html>`
  );
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 200);
}

const DOC_CSS = `
  body { font-family: Georgia, 'Times New Roman', serif; color: #1a1a2e; margin: 48px; line-height: 1.55; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 16px; text-transform: uppercase; letter-spacing: .08em; color: #6d28d9; margin: 26px 0 6px; }
  p, li { font-size: 14.5px; }
  ul { margin: 4px 0 0 18px; padding: 0; }
  .credit { margin-top: 40px; border-top: 1px solid #ddd; padding-top: 10px; font-size: 12px; color: #777; }
`;

/* ------------------------------ RICE board -------------------------------- */

const RICE_DEFAULTS: RiceItem[] = [
  { id: "rice-sample-1", name: "Offline mode for field techs", reach: 2400, impact: 2, confidence: 80, effort: 6, moscow: "must" },
  { id: "rice-sample-2", name: "One-click PDF export", reach: 5000, impact: 1, confidence: 100, effort: 2, moscow: "should" },
  { id: "rice-sample-3", name: "AI subject lines", reach: 900, impact: 0.5, confidence: 40, effort: 3, moscow: "could" },
];

export function RiceBoard() {
  const [items, setItems] = useStoredState<RiceItem[]>("product:rice:v1", RICE_DEFAULTS);
  const [lens, setLens] = useStoredState<"rice" | "moscow">("product:rice:lens", "rice");
  const firstError = items.map(validateRice).find(Boolean) ?? null;

  const update = (id: string, patch: Partial<RiceItem>) =>
    setItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const num = (v: string) => (v === "" ? 0 : Number(v) || 0);

  const row = (item: RiceItem) => (
    <div key={item.id} className="space-y-3 rounded-lg border border-line bg-pane2 p-3">
      <div className="flex items-start gap-2">
        <input
          className={inputClass}
          value={item.name}
          onChange={(e) => update(item.id, { name: e.target.value })}
          placeholder="Feature or initiative"
          aria-label="Feature name"
        />
        <div className="shrink-0 rounded-md bg-void px-3 py-2 text-right">
          <div className="font-display text-[10px] uppercase tracking-widest text-zinc-500">RICE</div>
          <div className="font-mono text-lg font-semibold text-cyan-300">{fmt(riceScore(item), 1)}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Reach (people)">
          <input className={inputClass} type="number" min="0" value={item.reach || ""} onChange={(e) => update(item.id, { reach: num(e.target.value) })} placeholder="1000" />
        </Field>
        <Field label="Impact (0.25–3)">
          <input className={inputClass} type="number" min="0" step="0.25" value={item.impact || ""} onChange={(e) => update(item.id, { impact: num(e.target.value) })} placeholder="2" />
        </Field>
        <Field label="Confidence %">
          <input className={inputClass} type="number" min="0" max="100" value={item.confidence || ""} onChange={(e) => update(item.id, { confidence: num(e.target.value) })} placeholder="80" />
        </Field>
        <Field label="Effort (person-months)">
          <input className={inputClass} type="number" min="0" step="0.5" value={item.effort || ""} onChange={(e) => update(item.id, { effort: num(e.target.value) })} placeholder="4" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={selectClass + " w-auto"}
          value={item.moscow}
          onChange={(e) => update(item.id, { moscow: e.target.value as Moscow })}
          aria-label="MoSCoW bucket"
        >
          {(Object.keys(MOSCOW_LABELS) as Moscow[]).map((m) => (
            <option key={m} value={m}>{MOSCOW_LABELS[m]}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setItems(items.filter((i) => i.id !== item.id))}
          className="min-h-11 rounded-md border border-line bg-pane px-3 py-2 font-display text-xs font-medium text-zinc-300 transition hover:bg-pane3"
        >
          Remove
        </button>
      </div>
    </div>
  );

  const csv = toCsv(
    ["Feature", "Reach", "Impact", "Confidence %", "Effort", "RICE score", "MoSCoW"],
    sortByRice(items).map((i) => [i.name, String(i.reach), String(i.impact), String(i.confidence), String(i.effort), fmt(riceScore(i), 1), MOSCOW_LABELS[i.moscow]])
  );
  const grouped = groupByMoscow(sortByRice(items));

  return (
    <div className="space-y-4">
      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">The formula, in the open</h3>
        <p className="font-mono text-base text-cyan-300">Score = (Reach × Impact × Confidence) ÷ Effort</p>
        <p className={hintClass}>
          Reach is people per quarter. Impact uses the classic scale — 3 massive, 2 high, 1 medium, 0.5 low,
          0.25 minimal. Confidence is a percent: 100% is data, 50% is a hunch wearing a tie. Effort is
          person-months for the whole team. The math is shown because PMs argue about it — here the argument
          happens over inputs, where it belongs, not over a black box.
        </p>
        <div className="flex flex-wrap gap-2">
          <ActionButton onClick={() => setLens("rice")} primary={lens === "rice"}>RICE ranking</ActionButton>
          <ActionButton onClick={() => setLens("moscow")} primary={lens === "moscow"}>MoSCoW lens</ActionButton>
        </div>
      </div>
      <ErrorBox message={firstError} />
      {lens === "rice" ? (
        <div className="space-y-3">{sortByRice(items).map(row)}</div>
      ) : (
        (Object.keys(MOSCOW_LABELS) as Moscow[]).map((m) => (
          <div key={m} className="space-y-3">
            <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
              {MOSCOW_LABELS[m]} ({grouped[m].length})
            </h4>
            {grouped[m].length ? grouped[m].map(row) : <p className={hintClass}>Nothing here yet.</p>}
          </div>
        ))
      )}
      <div className="flex flex-wrap gap-2">
        <ActionButton
          onClick={() =>
            setItems([...items, { id: rowId("rice"), name: "", reach: 1000, impact: 1, confidence: 50, effort: 2, moscow: "should" }])
          }
        >
          + Add feature
        </ActionButton>
        <DownloadButton text={csv} filename="rice-board.csv" mime="text/csv" label="Download board as CSV" />
      </div>
      <p className={hintClass}>The board autosaves in this browser only — no account, no server copy.</p>
    </div>
  );
}

/* ------------------------------- PRD builder ------------------------------- */

const PRD_SAMPLE: PrdDoc = {
  title: "Offline mode for the field app",
  problem: "Field technicians lose connectivity on site and re-enter reports from memory at the end of the day. Roughly 1 in 8 reports contains a transcription error, and support hears about all of them.",
  audience: "Field technicians using the mobile app on job sites with poor coverage.",
  metrics: "Reports lost to connectivity: 12% → under 1%\nSync conflicts needing support: −50% in the first quarter",
  scope: "Forms, photos, and signatures queue on-device and sync automatically when a connection returns. Conflicts surface to the technician, never silently overwrite.",
  nonGoals: "Real-time collaboration on the same report. Offline editing of admin/settings screens.",
  requirements: "Writes queue locally with no network present\nSync resumes automatically on reconnect, in order\nA visible 'waiting to sync' state per report\nConflicts ask the technician which version wins",
  openQuestions: "How large can the photo queue grow on a 32 GB device before we warn?\nDo supervisors need a web view of unsynced reports?",
};

const PRD_FIELDS: { key: keyof PrdDoc; label: string; hint: string; rows: number }[] = [
  { key: "problem", label: "Problem", hint: "Who hurts, how often, and what it costs — with any evidence you have.", rows: 4 },
  { key: "audience", label: "Audience", hint: "The specific people this is for. 'Everyone' is not an audience.", rows: 2 },
  { key: "metrics", label: "Success metrics — one per line", hint: "The numbers that will move, and by how much. If nothing measurable changes, why build it?", rows: 3 },
  { key: "scope", label: "Scope", hint: "What this does, stated plainly.", rows: 4 },
  { key: "nonGoals", label: "Non-goals", hint: "What this deliberately does not do. The cheapest scope control there is.", rows: 3 },
  { key: "requirements", label: "Requirements — one per line", hint: "Observable behaviors, not implementations. 'The report saves with no network' beats 'use IndexedDB'.", rows: 5 },
  { key: "openQuestions", label: "Open questions — one per line", hint: "Unknowns named now are cheap. Unknowns found in week six are not.", rows: 3 },
];

export function PrdBuilder() {
  const [doc, setDoc] = useStoredState<PrdDoc>("product:prd:v1", PRD_SAMPLE);
  const markdown = useMemo(() => prdToMarkdown(doc), [doc]);
  const set = (key: keyof PrdDoc) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDoc({ ...doc, [key]: e.target.value });

  const printPrd = () => {
    const list = (text: string) =>
      text.split("\n").map((l) => l.trim()).filter(Boolean);
    const sec = (h: string, body: string) => (body.trim() ? `<h2>${h}</h2><p>${escapeHtml(body).replace(/\n/g, "<br/>")}</p>` : "");
    const listSec = (h: string, text: string) => {
      const items = list(text);
      return items.length ? `<h2>${h}</h2><ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : "";
    };
    printDocument(
      doc.title || "PRD",
      `<h1>${escapeHtml(doc.title || "Untitled product requirements")}</h1>` +
        sec("Problem", doc.problem) +
        sec("Audience", doc.audience) +
        listSec("Success metrics", doc.metrics) +
        sec("Scope", doc.scope) +
        sec("Non-goals", doc.nonGoals) +
        listSec("Requirements", doc.requirements) +
        listSec("Open questions", doc.openQuestions) +
        `<p class="credit">Made with lousuper.dev</p>`,
      DOC_CSS
    );
  };

  return (
    <div className="space-y-4">
      <div className={sectionClass}>
        <Field label="Title">
          <input className={inputClass} value={doc.title} onChange={set("title")} placeholder="What are we building?" />
        </Field>
        {PRD_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <textarea className={textareaClass} rows={f.rows} value={doc[f.key]} onChange={set(f.key)} />
            <p className={"mt-1 " + hintClass}>{f.hint}</p>
          </Field>
        ))}
        <div className="flex flex-wrap gap-2">
          <CopyButton text={markdown} label="Copy as Markdown" />
          <DownloadButton text={markdown} filename="prd.md" mime="text/markdown" label="Download .md" />
          <ActionButton onClick={printPrd}>Print / Save as PDF</ActionButton>
          <ActionButton onClick={() => setDoc(EMPTY_PRD)}>Start blank</ActionButton>
        </div>
        <p className={hintClass}>
          The sample above is a worked example — type over it. The draft autosaves in this browser only.
        </p>
      </div>
      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">Live preview</h3>
        <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-sm text-zinc-300">{markdown}</pre>
      </div>
    </div>
  );
}

/* ----------------------------- user story studio ---------------------------- */

const STORY_SAMPLE: UserStory[] = [
  { id: "story-sample-1", role: "field technician", want: "my forms to save offline", benefit: "I never lose a report to a dead signal", criteria: ["Saves with no connection present", "Shows a 'waiting to sync' badge", "Syncs automatically on reconnect"], points: "5" },
  { id: "story-sample-2", role: "dispatcher", want: "a map of today's unsynced reports", benefit: "I can chase the right crews before end of day", criteria: [], points: "3" },
];

export function UserStoryStudio() {
  const [stories, setStories] = useStoredState<UserStory[]>("product:stories:v1", STORY_SAMPLE);
  const [bulk, setBulk] = useState("");
  const update = (id: string, patch: Partial<UserStory>) =>
    setStories(stories.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const textExport = stories
    .map((s) => storySentence(s) + (s.criteria.length ? `\n${s.criteria.map((c) => `  - ${c}`).join("\n")}` : ""))
    .join("\n\n");

  return (
    <div className="space-y-4">
      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">Bulk paste</h3>
        <p className={hintClass}>
          Paste a backlog in any shape. Lines written as “As a …, I want …, so that …” are split into their
          parts; every other line becomes a story with just the “want” filled in — nothing you paste is dropped.
        </p>
        <textarea
          className={textareaClass}
          rows={5}
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
          placeholder={"As a subscriber, I want a pause button, so that I can skip a month without cancelling\nAdd an annual plan"}
          aria-label="Bulk paste stories"
        />
        <ActionButton
          onClick={() => {
            const parsed = parseStoriesBulk(bulk);
            if (parsed.length) setStories([...stories, ...parsed]);
            setBulk("");
          }}
        >
          Parse &amp; add
        </ActionButton>
      </div>

      <div className="space-y-3">
        {stories.map((s) => (
          <div key={s.id} className="space-y-3 rounded-lg border border-line bg-pane2 p-3">
            <p className="text-sm text-zinc-200">{storySentence(s)}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="As a…">
                <input className={inputClass} value={s.role} onChange={(e) => update(s.id, { role: e.target.value })} placeholder="role" />
              </Field>
              <Field label="I want…">
                <input className={inputClass} value={s.want} onChange={(e) => update(s.id, { want: e.target.value })} placeholder="capability" />
              </Field>
              <Field label="So that…">
                <input className={inputClass} value={s.benefit} onChange={(e) => update(s.id, { benefit: e.target.value })} placeholder="benefit" />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
              <Field label="Acceptance criteria — one per line">
                <textarea
                  className={textareaClass}
                  rows={3}
                  value={s.criteria.join("\n")}
                  onChange={(e) => update(s.id, { criteria: e.target.value.split("\n") })}
                  placeholder={"Given… when… then…\nOr plain testable statements"}
                />
              </Field>
              <Field label="Points">
                <input className={inputClass} inputMode="numeric" value={s.points} onChange={(e) => update(s.id, { points: e.target.value })} placeholder="3" />
              </Field>
            </div>
            <button
              type="button"
              onClick={() => setStories(stories.filter((x) => x.id !== s.id))}
              className="min-h-11 rounded-md border border-line bg-pane px-3 py-2 font-display text-xs font-medium text-zinc-300 transition hover:bg-pane3"
            >
              Remove story
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <ActionButton onClick={() => setStories([...stories, { id: rowId("story"), role: "", want: "", benefit: "", criteria: [], points: "" }])}>
          + Add story
        </ActionButton>
        <CopyButton text={textExport} label="Copy stories as text" />
        <DownloadButton text={storiesToCsv(stories)} filename="user-stories.csv" mime="text/csv" label="Download CSV (tracker import)" />
        <DownloadButton text={storiesToJson(stories)} filename="user-stories.json" mime="application/json" label="Download JSON" />
      </div>
      <p className={hintClass}>
        The CSV and JSON are files you import into your tracker yourself — this tool never connects to
        Jira, Linear, or any account. Stories autosave in this browser only.
      </p>
    </div>
  );
}

/* ----------------------------- roadmap builder ----------------------------- */

const ROADMAP_SAMPLE: RoadmapEntry[] = [
  { id: "rm-sample-1", title: "Offline mode", outcome: "Field reports stop getting lost to dead signal", horizon: "now", quarter: "Q1 2027" },
  { id: "rm-sample-2", title: "Crew sharing", outcome: "Dispatch sees every crew's day in one place", horizon: "next", quarter: "Q2 2027" },
  { id: "rm-sample-3", title: "Route planning", outcome: "Fewer windshield hours per job", horizon: "later", quarter: "" },
];

const HORIZON_COLORS: Record<Horizon, string> = { now: "#ffd60a", next: "#f59e0b", later: "#a8a29e" };

export function RoadmapBuilder() {
  const [entries, setEntries] = useStoredState<RoadmapEntry[]>("product:roadmap:v1", ROADMAP_SAMPLE);
  const [view, setView] = useStoredState<"columns" | "timeline">("product:roadmap:view", "columns");
  const [title, setTitle] = useState("");
  const [outcome, setOutcome] = useState("");
  const [quarter, setQuarter] = useState("");
  const [horizon, setHorizon] = useState<Horizon>("next");

  const grouped = groupByHorizon(entries);
  const quarters = roadmapQuarters(entries);
  const update = (id: string, patch: Partial<RoadmapEntry>) =>
    setEntries(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const entryCard = (e: RoadmapEntry) => (
    <div key={e.id} className="space-y-2 rounded-lg border border-line bg-pane2 p-3">
      <input className={inputClass} value={e.title} onChange={(ev) => update(e.id, { title: ev.target.value })} aria-label="Initiative title" placeholder="Initiative" />
      <input className={inputClass} value={e.outcome} onChange={(ev) => update(e.id, { outcome: ev.target.value })} aria-label="Outcome" placeholder="The outcome this buys, in one line" />
      <div className="flex flex-wrap gap-2">
        <select className={selectClass + " w-auto"} value={e.horizon} onChange={(ev) => update(e.id, { horizon: ev.target.value as Horizon })} aria-label="Horizon">
          {HORIZONS.map((h) => (
            <option key={h.id} value={h.id}>{h.label}</option>
          ))}
        </select>
        <input className={inputClass + " w-32"} value={e.quarter} onChange={(ev) => update(e.id, { quarter: ev.target.value })} aria-label="Quarter label" placeholder="Q3 2027" />
        <button
          type="button"
          onClick={() => setEntries(entries.filter((x) => x.id !== e.id))}
          className="min-h-11 rounded-md border border-line bg-pane px-3 py-2 font-display text-xs font-medium text-zinc-300 transition hover:bg-pane3"
        >
          Remove
        </button>
      </div>
    </div>
  );

  const printSheet = () => {
    const col = (h: (typeof HORIZONS)[number]) => {
      const items = grouped[h.id];
      return `<div class="col"><h2 style="color:${HORIZON_COLORS[h.id]}">${h.label}</h2>${
        items.length
          ? items
              .map(
                (e) =>
                  `<div class="card"><strong>${escapeHtml(e.title)}</strong>${e.quarter.trim() ? `<span class="q">${escapeHtml(e.quarter.trim())}</span>` : ""}<p>${escapeHtml(e.outcome)}</p></div>`
              )
              .join("")
          : `<p class="empty">—</p>`
      }</div>`;
    };
    printDocument(
      "Roadmap — Now / Next / Later",
      `<h1>Roadmap</h1><p class="sub">Outcomes, not promises. Later means “not yet”, not “on that date, definitely”.</p><div class="cols">${HORIZONS.map(col).join("")}</div><p class="credit">Made with lousuper.dev</p>`,
      `body { font-family: Helvetica, Arial, sans-serif; color: #1a1a2e; margin: 40px; }
       h1 { font-size: 28px; margin: 0; } .sub { color: #555; margin: 4px 0 24px; font-size: 14px; }
       .cols { display: flex; gap: 16px; } .col { flex: 1; }
       h2 { font-size: 15px; text-transform: uppercase; letter-spacing: .08em; border-bottom: 2px solid currentColor; padding-bottom: 6px; }
       .card { border: 1px solid #ddd; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; }
       .card p { margin: 4px 0 0; font-size: 13.5px; color: #333; } .q { float: right; font-size: 12px; color: #888; }
       .empty { color: #aaa; } .credit { margin-top: 32px; border-top: 1px solid #ddd; padding-top: 10px; font-size: 12px; color: #777; }`
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-200">
        A roadmap is a bet about which problems to solve, in what order — not a promise of dates.
        “Later” means <em>not yet</em>, not <em>Q3, definitely</em>. Write outcomes (“reports stop getting
        lost”), not feature names wearing a costume.
      </div>
      <div className={sectionClass}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Initiative">
            <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Offline mode" />
          </Field>
          <Field label="Outcome it buys">
            <input className={inputClass} value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Reports stop getting lost" />
          </Field>
          <Field label="Horizon">
            <select className={selectClass} value={horizon} onChange={(e) => setHorizon(e.target.value as Horizon)}>
              {HORIZONS.map((h) => (
                <option key={h.id} value={h.id}>{h.label} — {h.hint}</option>
              ))}
            </select>
          </Field>
          <Field label="Quarter label (optional)">
            <input className={inputClass} value={quarter} onChange={(e) => setQuarter(e.target.value)} placeholder="Q1 2027" />
          </Field>
        </div>
        <ActionButton
          primary
          onClick={() => {
            if (!title.trim()) return;
            setEntries([...entries, { id: rowId("rm"), title: title.trim(), outcome: outcome.trim(), horizon, quarter: quarter.trim() }]);
            setTitle("");
            setOutcome("");
            setQuarter("");
          }}
        >
          Add to roadmap
        </ActionButton>
        <div className="flex flex-wrap gap-2">
          <ActionButton onClick={() => setView("columns")} primary={view === "columns"}>Now / Next / Later</ActionButton>
          <ActionButton onClick={() => setView("timeline")} primary={view === "timeline"}>Quarter timeline</ActionButton>
          <DownloadButton text={roadmapToMarkdown(entries)} filename="roadmap.md" mime="text/markdown" label="Download Markdown" />
          <ActionButton onClick={printSheet}>Print the sheet / Save as PDF</ActionButton>
        </div>
      </div>

      {view === "columns" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {HORIZONS.map((h) => (
            <div key={h.id} className="space-y-3">
              <h4 className="font-display text-xs font-semibold uppercase tracking-widest" style={{ color: HORIZON_COLORS[h.id] }}>
                {h.label} ({grouped[h.id].length})
              </h4>
              {grouped[h.id].length ? grouped[h.id].map(entryCard) : <p className={hintClass}>Nothing here yet.</p>}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {quarters.length === 0 && <p className={hintClass}>Add a quarter label (like “Q1 2027”) to an entry and it appears on the timeline.</p>}
          {quarters.map((q) => (
            <div key={q} className="space-y-3">
              <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-300">{q}</h4>
              <div className="grid gap-3 md:grid-cols-2">{entries.filter((e) => e.quarter.trim() === q).map(entryCard)}</div>
            </div>
          ))}
          {entries.some((e) => !e.quarter.trim()) && (
            <div className="space-y-3">
              <h4 className="font-display text-xs font-semibold uppercase tracking-widest text-zinc-500">Unscheduled</h4>
              <div className="grid gap-3 md:grid-cols-2">{entries.filter((e) => !e.quarter.trim()).map(entryCard)}</div>
            </div>
          )}
        </div>
      )}
      <p className={hintClass}>The roadmap autosaves in this browser only. The printed sheet carries a small “Made with lousuper.dev” line — that&rsquo;s the whole price, and the Markdown export can drop it.</p>
    </div>
  );
}

/* ---------------------------- product metrics ------------------------------ */

export function ProductMetrics() {
  const [scoresText, setScoresText] = useState("10 9 9 8 10 7 9 6 10 9 8 4 9 10 7 2 9 8");
  const parsed = useMemo(() => parseScores(scoresText), [scoresText]);
  const nps = useMemo(() => computeNps(parsed.scores), [parsed.scores]);

  const [churnStart, setChurnStart] = useState("1000");
  const [churnLost, setChurnLost] = useState("25");
  const churn = churnRate(churnStart, churnLost);

  const [arpa, setArpa] = useState("50");
  const [margin, setMargin] = useState("80");
  const [churnPct, setChurnPct] = useState("4");
  const ltv = computeLtv(arpa, margin, churnPct);

  const [ltvInput, setLtvInput] = useState("1000");
  const [cac, setCac] = useState("250");
  const ratio = ltvCacRatio(ltvInput, cac);

  const bar = (pct: number, color: string, label: string) => (
    <div className="flex items-center gap-2">
      <div className="h-4 rounded" style={{ width: `${Math.max(pct, 1.5)}%`, background: color }} aria-hidden />
      <span className="text-sm text-zinc-300">{label}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">Net Promoter Score</h3>
        <p className={hintClass}>
          Paste the raw 0–10 answers — spaces, commas, or one per line. Promoters (9–10) minus detractors
          (0–6) is the score; passives (7–8) count in the total but vote for neither side.
        </p>
        <textarea className={textareaClass} rows={3} value={scoresText} onChange={(e) => setScoresText(e.target.value)} aria-label="Paste NPS scores" />
        {parsed.rejected > 0 && <p className={hintClass}>{parsed.rejected} entr{parsed.rejected === 1 ? "y was" : "ies were"} ignored — NPS answers are whole numbers from 0 to 10.</p>}
        {nps.total > 0 ? (
          <div className="space-y-3">
            <StatGrid
              stats={[
                { label: "NPS", value: String(nps.nps) },
                { label: "Responses", value: String(nps.total) },
                { label: "Promoters", value: `${nps.promoters} (${fmt(nps.promoterPct, 1)}%)` },
                { label: "Passives", value: `${nps.passives} (${fmt(nps.passivePct, 1)}%)` },
                { label: "Detractors", value: `${nps.detractors} (${fmt(nps.detractorPct, 1)}%)` },
              ]}
            />
            <div className="space-y-1.5">
              {bar(nps.promoterPct, "#34d399", "Promoters")}
              {bar(nps.passivePct, "#fbbf24", "Passives")}
              {bar(nps.detractorPct, "#f87171", "Detractors")}
            </div>
            <div className="flex items-end gap-1" aria-hidden>
              {nps.histogram.map((count, score) => (
                <div key={score} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-sm bg-cyan-400/70"
                    style={{ height: `${nps.total ? Math.max((count / Math.max(...nps.histogram)) * 56, count ? 4 : 1) : 1}px` }}
                  />
                  <span className="font-mono text-[10px] text-zinc-500">{score}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className={hintClass}>No valid scores yet — paste some 0–10 answers above.</p>
        )}
        <p className={hintClass}>
          Worked example: 10 promoters, 5 passives, 3 detractors out of 18 → 55.6% − 16.7% = <strong className="text-zinc-200">NPS 39</strong>.
          Formula: NPS = %promoters − %detractors.
        </p>
      </div>

      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">Churn rate</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Customers at start of period">
            <input className={inputClass} inputMode="decimal" value={churnStart} onChange={(e) => setChurnStart(e.target.value)} />
          </Field>
          <Field label="Customers lost in the period">
            <input className={inputClass} inputMode="decimal" value={churnLost} onChange={(e) => setChurnLost(e.target.value)} />
          </Field>
        </div>
        {churn.ok ? (
          <p className={resultClass}>{fmt(churn.ratePct)}% churn <span className="text-base text-zinc-400">({churn.kept.toLocaleString()} of {Number(churnStart.replace(/[$,%\s]/g, "")).toLocaleString()} kept)</span></p>
        ) : (
          <ErrorBox message={churn.error} />
        )}
        <p className={hintClass}>Formula: churn = customers lost ÷ customers at start. Worked example: 25 lost of 1,000 → 2.5%.</p>
      </div>

      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">Lifetime value (LTV)</h3>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Revenue / account / month ($)">
            <input className={inputClass} inputMode="decimal" value={arpa} onChange={(e) => setArpa(e.target.value)} />
          </Field>
          <Field label="Gross margin %">
            <input className={inputClass} inputMode="decimal" value={margin} onChange={(e) => setMargin(e.target.value)} />
          </Field>
          <Field label="Monthly churn %">
            <input className={inputClass} inputMode="decimal" value={churnPct} onChange={(e) => setChurnPct(e.target.value)} />
          </Field>
        </div>
        {ltv.ok ? (
          <p className={resultClass}>
            ${fmtMoney(ltv.ltv)} <span className="text-base text-zinc-400">over an expected {fmt(ltv.lifetimeMonths, 1)}-month lifetime</span>
          </p>
        ) : (
          <ErrorBox message={ltv.error} />
        )}
        <p className={hintClass}>
          Formula: LTV = (revenue per account × gross margin) ÷ monthly churn. Worked example: $50 × 80% ÷ 4%
          = <strong className="text-zinc-200">$1,000</strong>, and 1 ÷ 4% = a 25-month expected lifetime.
        </p>
      </div>

      <div className={sectionClass}>
        <h3 className="text-sm font-semibold text-zinc-200">LTV : CAC</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="LTV ($)">
            <input className={inputClass} inputMode="decimal" value={ltvInput} onChange={(e) => setLtvInput(e.target.value)} />
          </Field>
          <Field label="Cost to acquire one customer — CAC ($)">
            <input className={inputClass} inputMode="decimal" value={cac} onChange={(e) => setCac(e.target.value)} />
          </Field>
        </div>
        {ltv.ok && (
          <ActionButton onClick={() => setLtvInput(String(Math.round(ltv.ltv * 100) / 100))}>Use the LTV from above (${fmtMoney(ltv.ltv)})</ActionButton>
        )}
        {ratio.ok ? (
          <div className="space-y-2">
            <p className={resultClass}>{fmt(ratio.ratio)} : 1</p>
            <p className="text-sm text-zinc-300">{ratio.verdict}</p>
          </div>
        ) : (
          <ErrorBox message={ratio.error} />
        )}
        <p className={hintClass}>
          Worked example: $1,000 LTV ÷ $250 CAC = 4:1. The 3:1 “healthy” rule of thumb is a starting
          conversation, not a law — payback period and cash on hand argue too.
        </p>
      </div>
      <p className={hintClass}>
        Every number on this page is computed in your browser from what you type. Nothing is sent anywhere.
        (Looking for A/B test significance or sample sizes? Those live in the Data workshop.)
      </p>
    </div>
  );
}

/* ---------------------------- launch checklist ----------------------------- */

export function LaunchChecklist() {
  const [checked, setChecked] = useStoredState<Record<string, boolean>>("product:launch:v1", {});
  const [launchTitle, setLaunchTitle] = useStoredState<string>("product:launch:title", "");
  const progress = launchProgress(checked);
  const markdown = launchChecklistToMarkdown(checked, launchTitle);

  const toggle = (key: string) => setChecked({ ...checked, [key]: !checked[key] });

  return (
    <div className="space-y-4">
      <div className={sectionClass}>
        <Field label="Launch name">
          <input className={inputClass} value={launchTitle} onChange={(e) => setLaunchTitle(e.target.value)} placeholder="e.g. Field App 2.0 — spring launch" />
        </Field>
        <div>
          <div className="mb-1 flex justify-between text-sm text-zinc-300">
            <span>{progress.done} of {progress.total} ready</span>
            <span className="font-mono">{progress.pct}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-void">
            <div className="h-full rounded-full bg-cyan-400 transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
        <p className={hintClass}>
          Shaped by every launch site there is — the submission rush, the maker comment, the day-one
          inbox — but owned by none of them. It works for a Product Hunt morning, a directory listing,
          or a quiet launch to your own list. Checks autosave in this browser only.
        </p>
      </div>

      {LAUNCH_SECTIONS.map((section) => {
        const doneCount = section.items.filter((_, i) => checked[`${section.id}:${i}`]).length;
        return (
          <div key={section.id} className={sectionClass}>
            <h3 className="flex items-baseline justify-between text-sm font-semibold text-zinc-200">
              {section.title}
              <span className="font-mono text-xs text-zinc-500">{doneCount}/{section.items.length}</span>
            </h3>
            <div>
              {section.items.map((item, i) => {
                const key = `${section.id}:${i}`;
                return (
                  <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition hover:bg-pane2">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-cyan-400"
                      checked={!!checked[key]}
                      onChange={() => toggle(key)}
                    />
                    <span className={checked[key] ? "text-zinc-500 line-through" : "text-zinc-200"}>{item}</span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="flex flex-wrap gap-2">
        <CopyButton text={markdown} label="Copy checklist as Markdown" />
        <DownloadButton text={markdown} filename="launch-checklist.md" mime="text/markdown" label="Download .md" />
        <ActionButton onClick={() => setChecked({})}>Reset all checks</ActionButton>
      </div>
    </div>
  );
}
