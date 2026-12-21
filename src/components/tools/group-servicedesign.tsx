"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import {
  BLUEPRINT_LANES,
  QUADRANT_ADVICE,
  QUADRANT_LABELS,
  SAMPLE_BLUEPRINT,
  SAMPLE_EMPATHY,
  SAMPLE_JOURNEY,
  SAMPLE_PERSONA,
  SAMPLE_STAKEHOLDERS,
  blueprintLayout,
  clamp,
  downloadSvg,
  empathyLayout,
  initials,
  journeyLayout,
  personaLayout,
  printSheet,
  sheetPng,
  stakeholderFromPoint,
  stakeholderLayout,
  stakeholderQuadrant,
  wrapText,
  charsForWidth,
  type BlueprintData,
  type EmpathyData,
  type JourneyStage,
  type PersonaData,
  type Stakeholder,
  type StakeholderQuadrant,
} from "@/lib/tools/servicedesign";
import { useStoredState } from "@/lib/useLocalTools";
import { ActionButton, Field, inputClass, textareaClass } from "@/components/ui";

const FONT_STACK = "Arial, Helvetica, sans-serif";
const INK = "#18181b";
const MUTED = "#52525b";
const FAINT = "#a1a1aa";
const LINE = "#e4e4e7";

let uidCounter = 0;
function uid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter}`;
}

function slug(s: string): string {
  return (s || "sheet").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "sheet";
}

/** Multi-line SVG text from pre-wrapped lines — no overflow, ever. */
function SheetLines({
  lines,
  x,
  y,
  size = 12.5,
  fill = INK,
  lh = 17,
  anchor = "start",
  weight,
  italic,
}: {
  lines: string[];
  x: number;
  y: number;
  size?: number;
  fill?: string;
  lh?: number;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  italic?: boolean;
}) {
  if (!lines.length) return null;
  return (
    <text x={x} y={y} fontFamily={FONT_STACK} fontSize={size} fill={fill} textAnchor={anchor} fontWeight={weight} fontStyle={italic ? "italic" : undefined}>
      {lines.map((line, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : lh}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function Credit({ show, width, y }: { show: boolean; width: number; y: number }) {
  if (!show) return null;
  return (
    <text x={width / 2} y={y} fontFamily={FONT_STACK} fontSize={11} fill={FAINT} textAnchor="middle">
      Made with lousuper.dev
    </text>
  );
}

function ExportBar({
  svgRef,
  filename,
  title,
  showCredit,
  setShowCredit,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  filename: string;
  title: string;
  showCredit: boolean;
  setShowCredit: (v: boolean) => void;
}) {
  const markup = () => {
    const node = svgRef.current;
    return node ? new XMLSerializer().serializeToString(node) : "";
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" checked={showCredit} onChange={(e) => setShowCredit(e.target.checked)} className="h-5 w-5 accent-cyan-400" />
        Show <strong className="text-zinc-100">“Made with lousuper.dev”</strong> on my sheet
      </label>
      <div className="flex flex-wrap gap-2">
        <ActionButton onClick={() => svgRef.current && sheetPng(svgRef.current, `${filename}.png`)}>Download PNG</ActionButton>
        <ActionButton onClick={() => markup() && downloadSvg(markup(), `${filename}.svg`)}>Download SVG</ActionButton>
        <ActionButton onClick={() => markup() && printSheet(markup(), title)}>Print / PDF</ActionButton>
      </div>
    </div>
  );
}

function HonestNote({ children }: { children: string }) {
  return <p className="text-sm leading-relaxed text-zinc-400">{children}</p>;
}

const HONEST =
  "Free, private, and no account: your work is saved only in this browser on this device. There's no real-time collaboration — this is a solo-practitioner / small-team artifact you export and share as a file.";

const sliderClass = "min-h-11 w-full accent-cyan-400";

// ======================================================================
// 1. JOURNEY MAP BUILDER
// ======================================================================

const JOURNEY_ACCENT = "#0e7490";

export function JourneyMapBuilder() {
  const [stages, setStages] = useStoredState<JourneyStage[]>("lousuper:journey-map-v1", SAMPLE_JOURNEY);
  const [showCredit, setShowCredit] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const layout = journeyLayout(stages);
  const TOP = 56; // title band above the layout geometry
  const chars = Math.max(4, Math.floor(charsForWidth(layout.colW - 20, 12.5)));

  const update = (i: number, patch: Partial<JourneyStage>) =>
    setStages(stages.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const addStage = () =>
    setStages([...stages, { name: `Stage ${stages.length + 1}`, actions: "", thoughts: "", emotion: 0, painPoints: "", opportunities: "" }]);
  const removeStage = (i: number) => setStages(stages.filter((_, j) => j !== i));

  return (
    <div className="space-y-5">
      <HonestNote>{`Map one customer's path end to end — actions, thoughts, the emotional curve, pain points, and where to fix them. ${HONEST}`}</HonestNote>

      <div className="space-y-4">
        {stages.map((s, i) => (
          <fieldset key={i} className="min-w-0 rounded-lg border border-line bg-pane p-4">
            <legend className="px-1 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
              Stage {i + 1}
            </legend>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Field label="Stage name">
                <input className={inputClass} value={s.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="e.g. Arrive & order" />
              </Field>
              <Field label={`Emotion (${s.emotion > 0 ? "+" : ""}${s.emotion})`}>
                <input type="range" min={-2} max={2} step={1} value={s.emotion} onChange={(e) => update(i, { emotion: Number(e.target.value) })} className={sliderClass} aria-label="Emotion" />
              </Field>
              <Field label="Actions">
                <textarea className={textareaClass} rows={2} value={s.actions} onChange={(e) => update(i, { actions: e.target.value })} placeholder="What the customer does…" />
              </Field>
              <Field label="Thoughts & feelings">
                <textarea className={textareaClass} rows={2} value={s.thoughts} onChange={(e) => update(i, { thoughts: e.target.value })} placeholder="What they're thinking…" />
              </Field>
              <Field label="Pain points">
                <textarea className={textareaClass} rows={2} value={s.painPoints} onChange={(e) => update(i, { painPoints: e.target.value })} placeholder="What hurts here…" />
              </Field>
              <Field label="Opportunities">
                <textarea className={textareaClass} rows={2} value={s.opportunities} onChange={(e) => update(i, { opportunities: e.target.value })} placeholder="What could fix it…" />
              </Field>
            </div>
            <div className="mt-3">
              <ActionButton onClick={() => removeStage(i)}>Remove stage</ActionButton>
            </div>
          </fieldset>
        ))}
        <ActionButton onClick={addStage}>Add stage</ActionButton>
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border border-line">
        <svg ref={svgRef} viewBox={`0 0 ${layout.width} ${layout.height + TOP}`} className="block h-auto w-full" role="img" aria-label="Journey map sheet" xmlns="http://www.w3.org/2000/svg">
          <rect x={0} y={0} width={layout.width} height={layout.height + TOP} fill="#ffffff" />
          <rect x={0} y={0} width={layout.width} height={8} fill={JOURNEY_ACCENT} />
          <text x={layout.margin} y={38} fontFamily={FONT_STACK} fontSize={24} fontWeight={700} fill={INK}>
            Customer Journey Map
          </text>
          {/* stage headers */}
          {layout.stageHeaders.map((r, i) => (
            <g key={i}>
              <rect x={r.x} y={r.y + TOP} width={r.w} height={r.h} fill={JOURNEY_ACCENT} />
              <SheetLines
                lines={wrapText(stages[i]?.name || `Stage ${i + 1}`, chars, 2)}
                x={r.x + r.w / 2}
                y={r.y + TOP + 20}
                size={13}
                fill="#ffffff"
                anchor="middle"
                weight={700}
                lh={16}
              />
            </g>
          ))}
          {layout.rows.map((row) => (
            <g key={row.id}>
              <rect x={row.rect.x} y={row.rect.y + TOP} width={layout.labelW} height={row.rect.h} fill="#f4f4f5" stroke={LINE} />
              <SheetLines lines={wrapText(row.label, 16, 3)} x={row.rect.x + 10} y={row.rect.y + TOP + 22} size={11.5} fill={MUTED} weight={700} lh={15} />
              {row.cells.map((c, i) => (
                <g key={i}>
                  <rect x={c.x} y={c.y + TOP} width={c.w} height={c.h} fill="#ffffff" stroke={LINE} />
                  {row.id !== "emotion" && (
                    <SheetLines
                      lines={wrapText(stages[i]?.[row.id as Exclude<typeof row.id, "emotion">] || "—", chars, 8)}
                      x={c.x + 10}
                      y={c.y + TOP + 22}
                    />
                  )}
                </g>
              ))}
            </g>
          ))}
          {/* emotion curve across the band */}
          {(() => {
            const band = layout.rows.find((r) => r.id === "emotion")!;
            const midY = band.rect.y + TOP + band.rect.h / 2;
            const shiftedPath = layout.emotionPath.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, xs: string, ys: string) => `${parseFloat(xs)} ${parseFloat(ys) + TOP}`);
            return (
              <g>
                <line x1={layout.margin + layout.labelW} x2={layout.width - layout.margin} y1={midY} y2={midY} stroke={LINE} strokeDasharray="4 4" />
                {shiftedPath && <path d={shiftedPath} fill="none" stroke={JOURNEY_ACCENT} strokeWidth={3} strokeLinecap="round" />}
                {layout.emotionPts.map((p, i) => (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y + TOP} r={6} fill={JOURNEY_ACCENT} stroke="#ffffff" strokeWidth={2} />
                    <text x={p.x} y={p.y + TOP - 12} fontFamily={FONT_STACK} fontSize={11} fill={MUTED} textAnchor="middle">
                      {(stages[i]?.emotion ?? 0) > 0 ? `+${stages[i]?.emotion}` : `${stages[i]?.emotion ?? 0}`}
                    </text>
                  </g>
                ))}
              </g>
            );
          })()}
          <Credit show={showCredit} width={layout.width} y={layout.height + TOP - 12} />
        </svg>
      </div>
      <ExportBar svgRef={svgRef} filename="journey-map" title="Customer Journey Map" showCredit={showCredit} setShowCredit={setShowCredit} />
    </div>
  );
}

// ======================================================================
// 2. SERVICE BLUEPRINT
// ======================================================================

const BLUEPRINT_ACCENT = "#7c3aed";

export function ServiceBlueprint() {
  const [data, setData] = useStoredState<BlueprintData>("lousuper:service-blueprint-v1", SAMPLE_BLUEPRINT);
  const [showCredit, setShowCredit] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const layout = blueprintLayout(data);
  const chars = Math.max(4, Math.floor(charsForWidth(layout.colW - 20, 12.5)));
  const TOP = 52; // title band offset applied to layout geometry

  const setStage = (i: number, name: string) => setData({ ...data, stages: data.stages.map((s, j) => (j === i ? name : s)) });
  const setCell = (laneId: string, i: number, value: string) => {
    const row = [...(data.rows[laneId] ?? [])];
    while (row.length < data.stages.length) row.push("");
    row[i] = value;
    setData({ ...data, rows: { ...data.rows, [laneId]: row } });
  };
  const addStage = () => {
    const rows: Record<string, string[]> = {};
    for (const lane of BLUEPRINT_LANES) rows[lane.id] = [...(data.rows[lane.id] ?? []), ""];
    setData({ stages: [...data.stages, `Stage ${data.stages.length + 1}`], rows });
  };
  const removeStage = (i: number) => {
    const rows: Record<string, string[]> = {};
    for (const lane of BLUEPRINT_LANES) rows[lane.id] = (data.rows[lane.id] ?? []).filter((_, j) => j !== i);
    setData({ stages: data.stages.filter((_, j) => j !== i), rows });
  };

  const boundaryLine = (y: number, label: string) => (
    <g>
      <line x1={layout.margin} x2={layout.width - layout.margin} y1={y + TOP} y2={y + TOP} stroke={BLUEPRINT_ACCENT} strokeWidth={1.6} strokeDasharray="8 5" />
      <rect x={layout.width - layout.margin - 196} y={y + TOP - 10} width={196} height={20} fill="#ffffff" />
      <text x={layout.width - layout.margin - 6} y={y + TOP + 4} fontFamily={FONT_STACK} fontSize={10.5} fontWeight={700} fill={BLUEPRINT_ACCENT} textAnchor="end" letterSpacing={1}>
        {label}
      </text>
    </g>
  );

  return (
    <div className="space-y-5">
      <HonestNote>{`See the whole service at once: what the customer experiences, what happens backstage, and the two lines that separate them — the line of interaction (customer ↔ frontstage) and the line of visibility (frontstage ↔ backstage). ${HONEST}`}</HonestNote>

      <div className="space-y-4">
        <div className="flex min-w-0 flex-wrap gap-3">
          {data.stages.map((s, i) => (
            <div key={i} className="min-w-0 flex-1 basis-40">
              <Field label={`Stage ${i + 1}`}>
                <input className={inputClass} value={s} onChange={(e) => setStage(i, e.target.value)} />
              </Field>
              <div className="mt-2">
                <ActionButton onClick={() => removeStage(i)}>Remove</ActionButton>
              </div>
            </div>
          ))}
        </div>
        <ActionButton onClick={addStage}>Add stage</ActionButton>
        {BLUEPRINT_LANES.map((lane) => (
          <fieldset key={lane.id} className="min-w-0 rounded-lg border border-line bg-pane p-4">
            <legend className="px-1 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">{lane.label}</legend>
            <p className="mb-3 text-sm text-zinc-500">{lane.hint}</p>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.stages.map((s, i) => (
                <Field key={i} label={s || `Stage ${i + 1}`}>
                  <textarea className={textareaClass} rows={2} value={(data.rows[lane.id] ?? [])[i] ?? ""} onChange={(e) => setCell(lane.id, i, e.target.value)} />
                </Field>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border border-line">
        <svg ref={svgRef} viewBox={`0 0 ${layout.width} ${layout.height + TOP}`} className="block h-auto w-full" role="img" aria-label="Service blueprint sheet" xmlns="http://www.w3.org/2000/svg">
          <rect x={0} y={0} width={layout.width} height={layout.height + TOP} fill="#ffffff" />
          <rect x={0} y={0} width={layout.width} height={8} fill={BLUEPRINT_ACCENT} />
          <text x={layout.margin} y={layout.margin + 26} fontFamily={FONT_STACK} fontSize={24} fontWeight={700} fill={INK}>
            Service Blueprint
          </text>
          {layout.stageHeaders.map((r, i) => (
            <g key={i}>
              <rect x={r.x} y={r.y + TOP} width={r.w} height={r.h} fill={BLUEPRINT_ACCENT} />
              <SheetLines lines={wrapText(data.stages[i] || `Stage ${i + 1}`, chars, 2)} x={r.x + r.w / 2} y={r.y + TOP + 19} size={13} fill="#ffffff" anchor="middle" weight={700} lh={16} />
            </g>
          ))}
          {layout.lanes.map((lane) => (
            <g key={lane.id}>
              <rect x={lane.labelRect.x} y={lane.labelRect.y + TOP} width={lane.labelRect.w} height={lane.labelRect.h} fill="#f5f3ff" stroke={LINE} />
              <SheetLines lines={wrapText(lane.label, 20, 3)} x={lane.labelRect.x + 10} y={lane.labelRect.y + TOP + 22} size={12} fill={BLUEPRINT_ACCENT} weight={700} lh={15} />
              {lane.cells.map((c, i) => (
                <g key={i}>
                  <rect x={c.x} y={c.y + TOP} width={c.w} height={c.h} fill="#ffffff" stroke={LINE} />
                  <SheetLines lines={wrapText((data.rows[lane.id] ?? [])[i] || "—", chars, 8)} x={c.x + 10} y={c.y + TOP + 22} />
                </g>
              ))}
            </g>
          ))}
          {boundaryLine(layout.lines.interaction.y, layout.lines.interaction.label)}
          {boundaryLine(layout.lines.visibility.y, layout.lines.visibility.label)}
          <Credit show={showCredit} width={layout.width} y={layout.height + TOP - 14} />
        </svg>
      </div>
      <ExportBar svgRef={svgRef} filename="service-blueprint" title="Service Blueprint" showCredit={showCredit} setShowCredit={setShowCredit} />
    </div>
  );
}

// ======================================================================
// 3. PERSONA BUILDER
// ======================================================================

const PERSONA_ACCENT = "#be185d";

export function PersonaBuilder() {
  const [p, setP] = useStoredState<PersonaData>("lousuper:persona-v1", SAMPLE_PERSONA);
  const [showCredit, setShowCredit] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const layout = personaLayout(p);
  const set = (patch: Partial<PersonaData>) => setP({ ...p, ...patch });
  const lines = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean);
  const setTrait = (i: number, patch: Partial<PersonaData["traits"][number]>) =>
    set({ traits: p.traits.map((t, j) => (j === i ? { ...t, ...patch } : t)) });

  return (
    <div className="space-y-5">
      <HonestNote>{`One designed persona one-pager to design for and argue with — grounded in your research, not a stock photo. ${HONEST}`}</HonestNote>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Field label="Name">
          <input className={inputClass} value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Maya Chen" />
        </Field>
        <Field label="Age">
          <input className={inputClass} value={p.age} onChange={(e) => set({ age: e.target.value })} placeholder="e.g. 34" />
        </Field>
        <Field label="Role / occupation">
          <input className={inputClass} value={p.role} onChange={(e) => set({ role: e.target.value })} />
        </Field>
        <Field label="Location">
          <input className={inputClass} value={p.location} onChange={(e) => set({ location: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Quote (in their words)">
            <input className={inputClass} value={p.quote} onChange={(e) => set({ quote: e.target.value })} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Bio">
            <textarea className={textareaClass} rows={3} value={p.bio} onChange={(e) => set({ bio: e.target.value })} />
          </Field>
        </div>
        <Field label="Goals (one per line)">
          <textarea className={textareaClass} rows={4} value={p.goals.join("\n")} onChange={(e) => set({ goals: lines(e.target.value) })} />
        </Field>
        <Field label="Frustrations (one per line)">
          <textarea className={textareaClass} rows={4} value={p.frustrations.join("\n")} onChange={(e) => set({ frustrations: lines(e.target.value) })} />
        </Field>
      </div>
      <div className="space-y-3">
        {p.traits.map((t, i) => (
          <div key={i} className="grid min-w-0 items-end gap-3 sm:grid-cols-[1fr_1fr]">
            <Field label={`Trait ${i + 1} label`}>
              <input className={inputClass} value={t.label} onChange={(e) => setTrait(i, { label: e.target.value })} />
            </Field>
            <Field label={`Value (${t.value})`}>
              <input type="range" min={0} max={100} step={1} value={t.value} onChange={(e) => setTrait(i, { value: Number(e.target.value) })} className={sliderClass} aria-label={t.label || `Trait ${i + 1}`} />
            </Field>
          </div>
        ))}
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border border-line">
        <svg ref={svgRef} viewBox={`0 0 ${layout.width} ${layout.height}`} className="block h-auto w-full" role="img" aria-label="Persona sheet" xmlns="http://www.w3.org/2000/svg">
          <rect x={0} y={0} width={layout.width} height={layout.height} fill="#fff7fa" />
          <rect x={0} y={0} width={layout.width} height={8} fill={PERSONA_ACCENT} />
          <circle cx={layout.avatar.cx} cy={layout.avatar.cy} r={layout.avatar.r} fill={PERSONA_ACCENT} />
          <text x={layout.avatar.cx} y={layout.avatar.cy + 16} fontFamily={FONT_STACK} fontSize={40} fontWeight={700} fill="#ffffff" textAnchor="middle">
            {initials(p.name)}
          </text>
          <text x={layout.headerRect.x} y={layout.headerRect.y + 42} fontFamily={FONT_STACK} fontSize={32} fontWeight={700} fill={INK}>
            {p.name || "Unnamed persona"}
          </text>
          <text x={layout.headerRect.x} y={layout.headerRect.y + 72} fontFamily={FONT_STACK} fontSize={16} fill={PERSONA_ACCENT}>
            {[p.role, p.age ? `age ${p.age}` : "", p.location].filter(Boolean).join("  ·  ") || "Role · location"}
          </text>
          {layout.quoteLines.length > 0 && (
            <SheetLines lines={layout.quoteLines.map((l) => `“${l}`)} x={layout.quoteRect.x + 4} y={layout.quoteRect.y + 28} size={21} fill={INK} lh={30} italic />
          )}
          <SheetLines lines={layout.bioLines} x={layout.bioRect.x} y={layout.bioRect.y + 18} size={13.5} fill={MUTED} lh={17} />
          {[
            { rect: layout.goalsRect, title: "GOALS", list: layout.goalsLines },
            { rect: layout.frustrationsRect, title: "FRUSTRATIONS", list: layout.frustrationsLines },
          ].map((col) => (
            <g key={col.title}>
              <rect x={col.rect.x} y={col.rect.y} width={col.rect.w} height={col.rect.h} fill="#ffffff" stroke={LINE} rx={8} />
              <text x={col.rect.x + 14} y={col.rect.y + 24} fontFamily={FONT_STACK} fontSize={12} fontWeight={700} fill={PERSONA_ACCENT} letterSpacing={1.5}>
                {col.title}
              </text>
              <SheetLines lines={col.list.length ? col.list : ["—"]} x={col.rect.x + 14} y={col.rect.y + 48} lh={17} />
            </g>
          ))}
          {layout.traitBars.map((bar, i) => (
            <g key={i}>
              <text x={layout.margin} y={bar.rect.y + 11} fontFamily={FONT_STACK} fontSize={12.5} fill={MUTED}>
                {bar.label || `Trait ${i + 1}`}
              </text>
              <rect x={bar.rect.x} y={bar.rect.y} width={bar.rect.w} height={bar.rect.h} fill="#fbcfe8" rx={6} />
              <rect x={bar.rect.x} y={bar.rect.y} width={Math.max(0, bar.fillW)} height={bar.rect.h} fill={PERSONA_ACCENT} rx={6} />
              <text x={bar.rect.x + bar.rect.w + 10 > layout.width - layout.margin ? bar.rect.x + bar.rect.w - 4 : bar.rect.x + bar.fillW + 8} y={bar.rect.y + 11} fontFamily={FONT_STACK} fontSize={11.5} fill={MUTED} textAnchor={bar.fillW > bar.rect.w - 40 ? "end" : "start"}>
                {bar.value}
              </text>
            </g>
          ))}
          <Credit show={showCredit} width={layout.width} y={layout.footerY} />
        </svg>
      </div>
      <ExportBar svgRef={svgRef} filename={`persona-${slug(p.name)}`} title={`Persona — ${p.name || "Unnamed"}`} showCredit={showCredit} setShowCredit={setShowCredit} />
    </div>
  );
}

// ======================================================================
// 4. EMPATHY MAP
// ======================================================================

const EMPATHY_ACCENT = "#b45309";

export function EmpathyMap() {
  const [e, setE] = useStoredState<EmpathyData>("lousuper:empathy-map-v1", SAMPLE_EMPATHY);
  const [showCredit, setShowCredit] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const layout = empathyLayout(e);
  const set = (patch: Partial<EmpathyData>) => setE({ ...e, ...patch });
  const TOP = 0;

  return (
    <div className="space-y-5">
      <HonestNote>{`Step inside one person's head: what they say, think, do, and feel about a single goal. Fill it from real interviews and observations, not guesses. ${HONEST}`}</HonestNote>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Field label="Person (name)">
          <input className={inputClass} value={e.name} onChange={(ev) => set({ name: ev.target.value })} placeholder="e.g. Maya Chen" />
        </Field>
        <Field label="Their goal">
          <input className={inputClass} value={e.goal} onChange={(ev) => set({ goal: ev.target.value })} />
        </Field>
        <Field label="Says (quotes, out loud)">
          <textarea className={textareaClass} rows={4} value={e.says} onChange={(ev) => set({ says: ev.target.value })} />
        </Field>
        <Field label="Thinks (beliefs, worries — unspoken)">
          <textarea className={textareaClass} rows={4} value={e.thinks} onChange={(ev) => set({ thinks: ev.target.value })} />
        </Field>
        <Field label="Does (actions, behaviour)">
          <textarea className={textareaClass} rows={4} value={e.does} onChange={(ev) => set({ does: ev.target.value })} />
        </Field>
        <Field label="Feels (emotions)">
          <textarea className={textareaClass} rows={4} value={e.feels} onChange={(ev) => set({ feels: ev.target.value })} />
        </Field>
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border border-line">
        <svg ref={svgRef} viewBox={`0 0 ${layout.width} ${layout.height}`} className="block h-auto w-full" role="img" aria-label="Empathy map sheet" xmlns="http://www.w3.org/2000/svg">
          <rect x={0} y={0} width={layout.width} height={layout.height} fill="#fffbeb" />
          <rect x={0} y={0} width={layout.width} height={8} fill={EMPATHY_ACCENT} />
          <text x={layout.margin} y={layout.headerRect.y + 34} fontFamily={FONT_STACK} fontSize={24} fontWeight={700} fill={INK}>
            Empathy Map{e.name ? ` — ${e.name}` : ""}
          </text>
          <SheetLines lines={layout.goalLines.length ? layout.goalLines.map((l, i) => (i === 0 ? `Goal: ${l}` : l)) : ["Goal: —"]} x={layout.margin} y={layout.headerRect.y + 58} size={13.5} fill={MUTED} lh={17} />
          {layout.quadrants.map((q) => (
            <g key={q.id}>
              <rect x={q.rect.x} y={q.rect.y + TOP} width={q.rect.w} height={q.rect.h} fill="#ffffff" stroke={LINE} />
              <text x={q.rect.x + 14} y={q.rect.y + TOP + 28} fontFamily={FONT_STACK} fontSize={14} fontWeight={700} fill={EMPATHY_ACCENT} letterSpacing={1.5}>
                {q.label}
              </text>
              <SheetLines lines={q.lines.length ? q.lines : ["—"]} x={q.rect.x + 14} y={q.rect.y + TOP + 54} lh={17} />
            </g>
          ))}
          <circle cx={layout.center.cx} cy={layout.center.cy + TOP} r={layout.center.r} fill={EMPATHY_ACCENT} stroke="#ffffff" strokeWidth={4} />
          <circle cx={layout.center.cx - 20} cy={layout.center.cy + TOP - 12} r={5} fill="#ffffff" />
          <circle cx={layout.center.cx + 20} cy={layout.center.cy + TOP - 12} r={5} fill="#ffffff" />
          <path d={`M ${layout.center.cx - 22} ${layout.center.cy + TOP + 16} Q ${layout.center.cx} ${layout.center.cy + TOP + 30} ${layout.center.cx + 22} ${layout.center.cy + TOP + 16}`} fill="none" stroke="#ffffff" strokeWidth={4} strokeLinecap="round" />
          <SheetLines lines={wrapText(e.name || "Person", 14, 2)} x={layout.center.cx} y={layout.center.cy + TOP + layout.center.r + 22} size={13} fill={INK} anchor="middle" weight={700} lh={16} />
          <Credit show={showCredit} width={layout.width} y={layout.footerY} />
        </svg>
      </div>
      <ExportBar svgRef={svgRef} filename={`empathy-map-${slug(e.name)}`} title={`Empathy Map — ${e.name || "Person"}`} showCredit={showCredit} setShowCredit={setShowCredit} />
    </div>
  );
}

// ======================================================================
// 5. STAKEHOLDER MAP
// ======================================================================

const STAKEHOLDER_ACCENT = "#15803d";
const QUADRANT_FILL: Record<StakeholderQuadrant, string> = {
  "manage-closely": "#dcfce7",
  "keep-satisfied": "#fef9c3",
  "keep-informed": "#dbeafe",
  monitor: "#f4f4f5",
};

export function StakeholderMap() {
  const [list, setList] = useStoredState<Stakeholder[]>("lousuper:stakeholder-map-v1", SAMPLE_STAKEHOLDERS);
  const [showCredit, setShowCredit] = useState(true);
  const [newName, setNewName] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const dragId = useRef<string | null>(null);
  const layout = stakeholderLayout(list);
  const TOP = 52;

  const update = (id: string, patch: Partial<Stakeholder>) => setList(list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () => {
    const name = newName.trim();
    if (!name) return;
    setList([...list, { id: uid("sh"), name, power: 50, interest: 50 }]);
    setNewName("");
  };
  const remove = (id: string) => setList(list.filter((s) => s.id !== id));

  const svgPoint = (ev: ReactPointerEvent): { x: number; y: number } | null => {
    const node = svgRef.current;
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((ev.clientX - rect.left) / rect.width) * layout.width,
      y: ((ev.clientY - rect.top) / rect.height) * (layout.height + TOP),
    };
  };
  const onDotDown = (id: string) => (ev: ReactPointerEvent) => {
    dragId.current = id;
    (ev.target as Element).setPointerCapture?.(ev.pointerId);
  };
  const onMove = (ev: ReactPointerEvent) => {
    if (!dragId.current) return;
    const pt = svgPoint(ev);
    if (!pt) return;
    const { power, interest } = stakeholderFromPoint(layout, pt.x, pt.y - TOP);
    update(dragId.current, { power, interest });
  };
  const onUp = () => {
    dragId.current = null;
  };

  const grouped = (Object.keys(QUADRANT_LABELS) as StakeholderQuadrant[]).map((q) => ({
    quadrant: q,
    members: list.filter((s) => stakeholderQuadrant(s) === q),
  }));

  return (
    <div className="space-y-5">
      <HonestNote>{`Plot everyone who can affect — or is affected by — the work on a power/interest grid, then engage each quadrant differently. Drag the dots right on the grid, or use the sliders for precision. ${HONEST}`}</HonestNote>

      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-52">
          <Field label="New stakeholder">
            <input className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Clinic owner" onKeyDown={(e) => e.key === "Enter" && add()} />
          </Field>
        </div>
        <ActionButton onClick={add} primary>
          Add stakeholder
        </ActionButton>
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border border-line">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${layout.width} ${layout.height + TOP}`}
          className="block h-auto w-full touch-none"
          role="img"
          aria-label="Stakeholder power / interest grid"
          xmlns="http://www.w3.org/2000/svg"
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        >
          <rect x={0} y={0} width={layout.width} height={layout.height + TOP} fill="#ffffff" />
          <rect x={0} y={0} width={layout.width} height={8} fill={STAKEHOLDER_ACCENT} />
          <text x={layout.margin} y={layout.margin + 22} fontFamily={FONT_STACK} fontSize={24} fontWeight={700} fill={INK}>
            Stakeholder Map
          </text>
          {layout.quadrants.map((q) => (
            <g key={q.id}>
              <rect x={q.rect.x} y={q.rect.y + TOP} width={q.rect.w} height={q.rect.h} fill={QUADRANT_FILL[q.id]} stroke={LINE} />
              <text x={q.rect.x + 12} y={q.rect.y + TOP + 24} fontFamily={FONT_STACK} fontSize={13} fontWeight={700} fill={INK}>
                {q.label}
              </text>
              <SheetLines lines={wrapText(q.advice, charsForWidth(q.rect.w - 24, 10.5), 3)} x={q.rect.x + 12} y={q.rect.y + TOP + 42} size={10.5} fill={MUTED} lh={14} />
            </g>
          ))}
          <line x1={layout.plot.x + layout.plot.w / 2} x2={layout.plot.x + layout.plot.w / 2} y1={layout.plot.y + TOP} y2={layout.plot.y + TOP + layout.plot.h} stroke="#d4d4d8" />
          <line x1={layout.plot.x} x2={layout.plot.x + layout.plot.w} y1={layout.plot.y + TOP + layout.plot.h / 2} y2={layout.plot.y + TOP + layout.plot.h / 2} stroke="#d4d4d8" />
          <text x={layout.plot.x + layout.plot.w / 2} y={layout.plot.y + TOP + layout.plot.h + 30} fontFamily={FONT_STACK} fontSize={12.5} fill={MUTED} textAnchor="middle">
            Interest →
          </text>
          <text x={layout.plot.x - 34} y={layout.plot.y + TOP + layout.plot.h / 2} fontFamily={FONT_STACK} fontSize={12.5} fill={MUTED} textAnchor="middle" transform={`rotate(-90 ${layout.plot.x - 34} ${layout.plot.y + TOP + layout.plot.h / 2})`}>
            Power →
          </text>
          {layout.points.map((pt) => (
            <g key={pt.id}>
              <circle
                cx={pt.x}
                cy={pt.y + TOP}
                r={13}
                fill={STAKEHOLDER_ACCENT}
                stroke="#ffffff"
                strokeWidth={2.5}
                style={{ cursor: "grab", touchAction: "none" }}
                onPointerDown={onDotDown(pt.id)}
              >
                <title>{pt.name} — drag to move</title>
              </circle>
              <SheetLines lines={wrapText(pt.name || "—", 18, 2)} x={pt.x} y={pt.y + TOP - 20} size={11.5} fill={INK} anchor="middle" weight={700} lh={14} />
            </g>
          ))}
          <Credit show={showCredit} width={layout.width} y={layout.height + TOP - 12} />
        </svg>
      </div>
      <ExportBar svgRef={svgRef} filename="stakeholder-map" title="Stakeholder Map" showCredit={showCredit} setShowCredit={setShowCredit} />

      <div className="space-y-4">
        {grouped.map(({ quadrant, members }) => (
          <fieldset key={quadrant} className="min-w-0 rounded-lg border border-line bg-pane p-4">
            <legend className="px-1 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">
              {QUADRANT_LABELS[quadrant]} ({members.length})
            </legend>
            <p className="mb-3 text-sm text-zinc-500">{QUADRANT_ADVICE[quadrant]}</p>
            {members.length === 0 && <p className="text-sm text-zinc-500">No one here yet.</p>}
            <div className="space-y-3">
              {members.map((s) => (
                <div key={s.id} className="grid min-w-0 items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <Field label="Name">
                    <input className={inputClass} value={s.name} onChange={(e) => update(s.id, { name: e.target.value })} />
                  </Field>
                  <Field label={`Power (${s.power})`}>
                    <input type="range" min={0} max={100} step={1} value={s.power} onChange={(e) => update(s.id, { power: clamp(Number(e.target.value), 0, 100) })} className={sliderClass} aria-label={`Power for ${s.name}`} />
                  </Field>
                  <Field label={`Interest (${s.interest})`}>
                    <input type="range" min={0} max={100} step={1} value={s.interest} onChange={(e) => update(s.id, { interest: clamp(Number(e.target.value), 0, 100) })} className={sliderClass} aria-label={`Interest for ${s.name}`} />
                  </Field>
                  <ActionButton onClick={() => remove(s.id)}>Remove</ActionButton>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );
}
