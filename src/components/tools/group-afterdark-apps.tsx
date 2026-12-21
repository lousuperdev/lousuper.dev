"use client";

import { useEffect, useRef, useState } from "react";
import {
  NEGOTIATION_CATEGORIES, NEGOTIATION_ITEMS, encodeNegotiation, decodeNegotiation, negotiationFromHash, compareNegotiation,
  type NegAnswer, type NegAnswers, type NegProfile,
  TIP_MENU_THEMES, TIP_MENU_TEMPLATES, tipMenuTheme, addTipItem, removeTipItem, updateTipItem, moveTipItem, tipMenuToText,
  type TipMenu,
  EMPTY_RECORDS_INPUT, buildShootChecklist, buildRecordsDocument, INSPECTION_READINESS, type RecordsInput,
  DICE_DECKS, rollAfterHours, type DiceIntensity, type DiceRoll,
  DEFAULT_GATE_OPTIONS, buildGateHtml, buildGateReact, buildGateScript, type GateOptions,
} from "@/lib/tools/afterdark-apps";
import { ActionButton, CopyButton, DownloadButton, ErrorBox, Field, OutputBox, inputClass, textareaClass } from "@/components/ui";

const ACCENT = "#ff2d55";
function dl(blob: Blob, name: string) { const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); }

// ======================================================================
// 1. THE NEGOTIATION (THE OVERLAP) — boundaries checklist
// ======================================================================
const NEG_KEY = "lousuper:negotiation-v1";

interface NegStore { profiles: NegProfile[]; activeId: string }

function loadNegStore(): NegStore {
  try {
    const raw = localStorage.getItem(NEG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NegStore;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length) return parsed;
    }
  } catch { /* fall through to a fresh store */ }
  const id = "p1";
  return { profiles: [{ id, name: "Me", answers: {} }], activeId: id };
}

const ANSWER_STYLE: Record<NegAnswer, { label: string; color: string }> = {
  y: { label: "Yes", color: ACCENT },
  m: { label: "Maybe", color: "#fbbf24" },
  n: { label: "No", color: "#71717a" },
};

export function NegotiationChecklist() {
  // Default first render on BOTH server and client (see the #418 note in
  // group-afterdark.tsx); the saved store replaces it right after mount.
  const [store, setStore] = useState<NegStore>(() => ({ profiles: [{ id: "p1", name: "Me", answers: {} }], activeId: "p1" }));
  const storeLoaded = useRef(false);
  useEffect(() => { setStore(loadNegStore()); storeLoaded.current = true; }, []);
  const [newName, setNewName] = useState("");
  const [paste, setPaste] = useState("");
  const [pasteErr, setPasteErr] = useState("");
  const [partner, setPartner] = useState<{ name: string; answers: NegAnswers } | null>(null);
  useEffect(() => {
    try {
      const frag = negotiationFromHash(window.location.hash);
      if (frag) setPartner(decodeNegotiation(frag));
    } catch { /* no partner link — nothing to load */ }
  }, []);
  useEffect(() => { if (!storeLoaded.current) return; try { localStorage.setItem(NEG_KEY, JSON.stringify(store)); } catch { /* storage full/blocked */ } }, [store]);

  const active = store.profiles.find((p) => p.id === store.activeId) ?? store.profiles[0];
  const answered = Object.keys(active.answers).length;
  const shareLink = typeof window !== "undefined"
    ? `${window.location.origin}/tools/boundaries-checklist#n=${encodeNegotiation(active.name, active.answers)}`
    : "";

  function setAnswer(itemId: string, value: NegAnswer) {
    setStore((s) => ({
      ...s,
      profiles: s.profiles.map((p) => {
        if (p.id !== s.activeId) return p;
        const answers = { ...p.answers };
        if (answers[itemId] === value) delete answers[itemId]; else answers[itemId] = value;
        return { ...p, answers };
      }),
    }));
  }
  function addProfile() {
    const name = newName.trim(); if (!name) return;
    const id = `p${Date.now().toString(36)}`;
    setStore((s) => ({ profiles: [...s.profiles, { id, name, answers: {} }], activeId: id }));
    setNewName("");
  }
  function loadPartner() {
    setPasteErr("");
    try { setPartner(decodeNegotiation(paste)); setPaste(""); }
    catch (e) { setPasteErr(e instanceof Error ? e.message : "That link couldn't be read."); }
  }

  const comparison = partner ? compareNegotiation(active.answers, partner.answers) : null;

  return (<div className="space-y-6">
    <div className="rounded-lg border p-4 text-sm leading-relaxed text-zinc-300" style={{ borderColor: `${ACCENT}66`, background: "#1a0a12" }}>
      <p className="font-display text-xs font-bold uppercase tracking-widest" style={{ color: ACCENT }}>How the Negotiation works</p>
      <p className="mt-2">Each partner fills in the list <strong className="text-zinc-100">privately</strong> — yes, maybe, or no, item by item. Then you trade links and compare. The compare view shows <strong className="text-zinc-100">only what you both said yes to</strong>, plus the maybes worth a conversation. Anything either of you marked &quot;no&quot; is <strong className="text-zinc-100">never shown as an item</strong> — it is only counted. A no is respected precisely because it never has to be explained.</p>
      <p className="mt-2 text-zinc-400">Consent basics, always: a yes can be withdrawn at any time, a maybe is not a yes, and this list is a conversation starter — not a contract and never a substitute for talking. Nothing here leaves your browser; your answers travel only inside a link you choose to send.</p>
    </div>

    <div className="flex flex-wrap items-end gap-3">
      <Field label="Answering as">
        <select className={inputClass} value={active.id} onChange={(e) => setStore((s) => ({ ...s, activeId: e.target.value }))}>
          {store.profiles.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
        </select>
      </Field>
      <Field label="Rename">
        <input className={inputClass} value={active.name} onChange={(e) => setStore((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === s.activeId ? { ...p, name: e.target.value } : p)) }))} />
      </Field>
      <Field label="New profile (e.g. a partner, or 'us, someday')">
        <input className={inputClass} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name" />
      </Field>
      <ActionButton onClick={addProfile}>Add profile</ActionButton>
      {store.profiles.length > 1 && (
        <ActionButton onClick={() => setStore((s) => { const rest = s.profiles.filter((p) => p.id !== s.activeId); return { profiles: rest, activeId: rest[0].id }; })}>Delete profile</ActionButton>
      )}
      <p className="pb-2 font-mono text-xs text-zinc-400">{answered} / {NEGOTIATION_ITEMS.length} answered</p>
    </div>

    {NEGOTIATION_CATEGORIES.map((cat) => (
      <fieldset key={cat.id} className="space-y-2">
        <legend className="font-display text-sm font-bold uppercase tracking-widest" style={{ color: ACCENT }}>{cat.label}</legend>
        <div className="divide-y divide-line rounded-lg border border-line">
          {cat.items.map((item) => {
            const current = active.answers[item.id];
            return (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 bg-pane px-3 py-2">
                <span className="text-sm text-zinc-200">{item.label}</span>
                <span className="flex gap-1.5" role="radiogroup" aria-label={item.label}>
                  {(Object.keys(ANSWER_STYLE) as NegAnswer[]).map((v) => {
                    const on = current === v;
                    return (
                      <button key={v} type="button" role="radio" aria-checked={on} onClick={() => setAnswer(item.id, v)}
                        className="rounded-md px-3 py-1 font-display text-xs font-bold transition"
                        style={on
                          ? { background: ANSWER_STYLE[v].color, color: v === "m" ? "#181002" : "#fff" }
                          : { border: `1px solid ${ANSWER_STYLE[v].color}55`, color: ANSWER_STYLE[v].color }}>
                        {ANSWER_STYLE[v].label}
                      </button>
                    );
                  })}
                </span>
              </div>
            );
          })}
        </div>
      </fieldset>
    ))}

    <div className="space-y-3 rounded-lg border border-line bg-pane p-4">
      <p className="font-display text-sm font-bold text-white">Trade links &amp; compare</p>
      <p className="text-sm text-zinc-400">Send your link to your partner. Your answers ride inside the link itself (the part after the #) — browsers never send that part to a server, so there is no copy of your list anywhere but the link you share and this browser.</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={shareLink} label={`Copy ${active.name}'s share link`} />
      </div>
      <Field label="Paste your partner's link (or just its #n= code)">
        <textarea className={textareaClass} rows={2} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="https://lousuper.dev/tools/boundaries-checklist#n=…" />
      </Field>
      <ErrorBox message={pasteErr} />
      <ActionButton primary onClick={loadPartner}>Load partner &amp; compare</ActionButton>
      {partner && comparison && (
        <div className="space-y-4 pt-2">
          <p className="text-sm text-zinc-300">Comparing <strong className="text-white">{active.name}</strong> with <strong className="text-white">{partner.name}</strong> — {comparison.sharedCount} items you both answered.</p>
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-widest" style={{ color: ACCENT }}>You both said yes ({comparison.bothYes.length})</p>
            {comparison.bothYes.length
              ? <ul className="mt-2 grid gap-1 sm:grid-cols-2">{comparison.bothYes.map((i) => (<li key={i.id} className="rounded-md bg-pane2 px-3 py-1.5 text-sm text-zinc-100">{i.label}</li>))}</ul>
              : <p className="mt-1 text-sm text-zinc-500">Nothing yet — that is information too. Try the maybes.</p>}
          </div>
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-widest text-amber-300">Worth discussing — maybes on at least one side ({comparison.bothMaybe.length})</p>
            {comparison.bothMaybe.length
              ? <ul className="mt-2 grid gap-1 sm:grid-cols-2">{comparison.bothMaybe.map((i) => (<li key={i.id} className="rounded-md bg-pane2 px-3 py-1.5 text-sm text-zinc-100">{i.label}</li>))}</ul>
              : <p className="mt-1 text-sm text-zinc-500">No open maybes between you.</p>}
          </div>
          <p className="rounded-md border border-line bg-void px-3 py-2 text-sm text-zinc-400">
            {comparison.hiddenCount} item{comparison.hiddenCount === 1 ? "" : "s"} didn&apos;t overlap because at least one of you said no.
            By design, neither of you can see which ones — or whose no it was. That silence is the feature: spend your words on the maybes instead.
          </p>
          <ActionButton onClick={() => setPartner(null)}>Clear partner</ActionButton>
        </div>
      )}
    </div>
  </div>);
}

// ======================================================================
// 2. TIP MENU BUILDER (TOKEN GESTURE)
// ======================================================================
const MENU_KEY = "lousuper:tip-menu-v1";

function loadMenu(): TipMenu {
  try {
    const raw = localStorage.getItem(MENU_KEY);
    if (raw) { const m = JSON.parse(raw) as TipMenu; if (Array.isArray(m.items)) return m; }
  } catch { /* fresh menu below */ }
  return {
    performer: "Your Name Here",
    tagline: "tips make the show — thank you, loves",
    themeId: "velvet",
    items: TIP_MENU_TEMPLATES[0].items.map((it, i) => ({ id: `seed-${i}`, label: it.label, price: it.price })),
  };
}

function drawMenu(canvas: HTMLCanvasElement, menu: TipMenu) {
  const theme = tipMenuTheme(menu.themeId);
  const W = 1080, rowH = 64, top = 300, bottom = 120;
  const H = Math.max(900, top + menu.items.length * rowH + bottom);
  canvas.width = W; canvas.height = H;
  const x = canvas.getContext("2d"); if (!x) return;
  const grad = x.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, theme.bg); grad.addColorStop(1, theme.bgDeep);
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.strokeStyle = theme.accent; x.lineWidth = 6; x.strokeRect(24, 24, W - 48, H - 48);
  x.textAlign = "center";
  x.fillStyle = theme.accent; x.font = "700 26px sans-serif";
  x.fillText("★  T I P   M E N U  ★", W / 2, 110);
  x.fillStyle = theme.text; x.font = "700 72px sans-serif";
  x.fillText(menu.performer || "Your Name Here", W / 2, 195);
  if (menu.tagline) { x.fillStyle = theme.muted; x.font = "italic 400 30px sans-serif"; x.fillText(menu.tagline, W / 2, 245); }
  x.textAlign = "left";
  menu.items.forEach((item, i) => {
    const y = top + i * rowH;
    x.fillStyle = theme.text; x.font = "400 34px sans-serif";
    x.fillText(item.label, 90, y + 34);
    if (item.price) {
      x.fillStyle = theme.accent; x.font = "700 34px sans-serif"; x.textAlign = "right";
      x.fillText(`${item.price} tk`, W - 90, y + 34); x.textAlign = "left";
    }
    x.strokeStyle = `${theme.accent}44`; x.lineWidth = 1;
    x.beginPath(); x.moveTo(90, y + rowH - 8); x.lineTo(W - 90, y + rowH - 8); x.stroke();
  });
  x.fillStyle = theme.muted; x.font = "400 22px sans-serif"; x.textAlign = "center";
  x.fillText("menu by TOKEN GESTURE · lousuper.dev", W / 2, H - 55);
}

export function TipMenuBuilder() {
  // Default first render on both sides; saved menu loads after mount (#418).
  const [menu, setMenu] = useState<TipMenu>(() => ({
    performer: "Your Name Here",
    tagline: "tips make the show — thank you, loves",
    themeId: "velvet",
    items: TIP_MENU_TEMPLATES[0].items.map((it, i) => ({ id: `seed-${i}`, label: it.label, price: it.price })),
  }));
  const menuLoaded = useRef(false);
  useEffect(() => { setMenu(loadMenu()); menuLoaded.current = true; }, []);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftPrice, setDraftPrice] = useState("");
  const [templateName, setTemplateName] = useState(TIP_MENU_TEMPLATES[0].name);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (!menuLoaded.current) return; try { localStorage.setItem(MENU_KEY, JSON.stringify(menu)); } catch { /* ignore */ } }, [menu]);
  useEffect(() => { if (canvasRef.current) drawMenu(canvasRef.current, menu); }, [menu]);
  const theme = tipMenuTheme(menu.themeId);

  function loadTemplate() {
    const t = TIP_MENU_TEMPLATES.find((x) => x.name === templateName); if (!t) return;
    setMenu((m) => ({ ...m, items: t.items.map((it, i) => ({ id: `tpl-${Date.now()}-${i}`, label: it.label, price: it.price })) }));
  }
  return (<div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Performer name"><input className={inputClass} value={menu.performer} onChange={(e) => setMenu({ ...menu, performer: e.target.value })} /></Field>
      <Field label="Tagline"><input className={inputClass} value={menu.tagline} onChange={(e) => setMenu({ ...menu, tagline: e.target.value })} /></Field>
      <Field label="Theme">
        <select className={inputClass} value={menu.themeId} onChange={(e) => setMenu({ ...menu, themeId: e.target.value })}>
          {TIP_MENU_THEMES.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
        </select>
      </Field>
    </div>

    <div className="space-y-2">
      {menu.items.map((item) => (
        <div key={item.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-pane px-3 py-2">
          <input className={inputClass + " min-w-40 flex-1"} value={item.label} aria-label="Menu item" onChange={(e) => setMenu({ ...menu, items: updateTipItem(menu.items, item.id, { label: e.target.value }) })} />
          <input className={inputClass + " w-24"} value={item.price} aria-label="Price in tokens" inputMode="numeric" onChange={(e) => setMenu({ ...menu, items: updateTipItem(menu.items, item.id, { price: e.target.value }) })} />
          <span className="font-display text-xs text-zinc-500">tokens</span>
          <button type="button" aria-label="Move up" className="px-1.5 text-zinc-400 hover:text-white" onClick={() => setMenu({ ...menu, items: moveTipItem(menu.items, item.id, -1) })}>↑</button>
          <button type="button" aria-label="Move down" className="px-1.5 text-zinc-400 hover:text-white" onClick={() => setMenu({ ...menu, items: moveTipItem(menu.items, item.id, 1) })}>↓</button>
          <button type="button" aria-label="Remove item" className="px-1.5 text-zinc-500 hover:text-red-300" onClick={() => setMenu({ ...menu, items: removeTipItem(menu.items, item.id) })}>✕</button>
        </div>
      ))}
      <div className="flex flex-wrap items-end gap-2">
        <Field label="New item"><input className={inputClass} value={draftLabel} onChange={(e) => setDraftLabel(e.target.value)} placeholder="e.g. Outfit pick" /></Field>
        <Field label="Tokens"><input className={inputClass + " w-24"} value={draftPrice} inputMode="numeric" onChange={(e) => setDraftPrice(e.target.value)} placeholder="50" /></Field>
        <ActionButton primary onClick={() => { setMenu({ ...menu, items: addTipItem(menu.items, draftLabel, draftPrice, `it-${Date.now().toString(36)}`) }); setDraftLabel(""); setDraftPrice(""); }}>Add item</ActionButton>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Start from a template">
          <select className={inputClass} value={templateName} onChange={(e) => setTemplateName(e.target.value)}>
            {TIP_MENU_TEMPLATES.map((t) => (<option key={t.name}>{t.name}</option>))}
          </select>
        </Field>
        <ActionButton onClick={loadTemplate}>Load template (replaces items)</ActionButton>
      </div>
    </div>

    <div>
      <p className="mb-2 font-display text-xs font-semibold uppercase tracking-widest text-zinc-400">Live preview — this is the PNG you download</p>
      <canvas ref={canvasRef} className="w-full max-w-md rounded-lg border" style={{ borderColor: theme.accent }} />
    </div>
    <div className="flex flex-wrap gap-2">
      <ActionButton primary onClick={() => canvasRef.current?.toBlob((b) => b && dl(b, "tip-menu.png"), "image/png")}>Download PNG</ActionButton>
      <CopyButton text={tipMenuToText(menu)} label="Copy as text" />
      <DownloadButton text={tipMenuToText(menu)} filename="tip-menu.txt" label="Download .txt" />
    </div>
    <p className="text-sm text-zinc-400">Your menu autosaves in this browser only. Post the PNG in your room, your profile, or your socials — wherever your regulars gather.</p>
  </div>);
}

// ======================================================================
// 3. 2257 RECORDS ASSISTANT (FILING CABINET)
// ======================================================================
export function RecordsAssistant() {
  const [f, setF] = useState<RecordsInput>(EMPTY_RECORDS_INPUT);
  const [checkedShoot, setCheckedShoot] = useState<Record<number, boolean>>({});
  const [checkedReady, setCheckedReady] = useState<Record<number, boolean>>({});
  const set = (k: keyof RecordsInput) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const checklist = buildShootChecklist(f);
  const doc = buildRecordsDocument(f);

  function printDoc() {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Performer Identification Record</title></head><body><pre style="font-family:monospace;font-size:12px;white-space:pre-wrap;">${doc.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre></body></html>`);
    w.document.close(); w.focus(); w.print();
  }
  const fields: [keyof RecordsInput, string][] = [
    ["producerName", "Producer legal name"], ["producerAddress", "Producer address"],
    ["performerStageName", "Performer stage name"], ["performerLegalName", "Performer legal name (as on ID)"],
    ["performerDob", "Performer date of birth"], ["performerIdType", "ID type (number stays on your filed copy)"],
    ["shootTitle", "Shoot title"], ["shootDate", "Shoot date"], ["shootLocation", "Shoot location"],
    ["publishedUrl", "Where it will be published (URL)"], ["custodianName", "Custodian of records — name"], ["custodianAddress", "Custodian of records — address"],
  ];
  return (<div className="space-y-6">
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-100">
      <strong>Read this first:</strong> this tool generates paperwork <em>templates</em> in the style of U.S. federal record-keeping (18 U.S.C. § 2257). It is <strong>not legal advice</strong> and <strong>not a compliance guarantee</strong> — obligations vary by work, platform, and jurisdiction, and getting them wrong has real consequences. Have an attorney who knows this industry review your process. Nothing you type here is saved or sent anywhere: close the tab and it is gone, so print or download before you leave.
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(([k, label]) => (
        <Field key={k} label={label}>
          <input className={inputClass} value={f[k]} onChange={set(k)} type={k === "performerDob" || k === "shootDate" ? "date" : "text"} />
        </Field>
      ))}
    </div>

    <section className="space-y-2">
      <h3 className="font-display text-sm font-bold uppercase tracking-widest" style={{ color: ACCENT }}>(a) Shoot-day record checklist</h3>
      {checklist.map((line, i) => (
        <label key={i} className="flex items-start gap-2.5 rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-200">
          <input type="checkbox" className="mt-0.5" checked={!!checkedShoot[i]} onChange={(e) => setCheckedShoot({ ...checkedShoot, [i]: e.target.checked })} style={{ accentColor: ACCENT }} />
          <span>{line}</span>
        </label>
      ))}
    </section>

    <section className="space-y-3">
      <h3 className="font-display text-sm font-bold uppercase tracking-widest" style={{ color: ACCENT }}>(b) The record document</h3>
      <OutputBox value={doc} rows={16} />
      <div className="flex flex-wrap gap-2">
        <CopyButton text={doc} label="Copy document" />
        <DownloadButton text={doc} filename="2257-record.txt" label="Download .txt" />
        <ActionButton onClick={printDoc}>Print document</ActionButton>
      </div>
      <p className="text-sm text-zinc-400">Print it, sign it, and file it with the ID copy somewhere only you and your custodian can reach. A record you cannot produce is a record you do not have.</p>
    </section>

    <section className="space-y-2">
      <h3 className="font-display text-sm font-bold uppercase tracking-widest" style={{ color: ACCENT }}>(c) Inspection-readiness checklist</h3>
      {INSPECTION_READINESS.map((line, i) => (
        <label key={i} className="flex items-start gap-2.5 rounded-lg border border-line bg-pane px-3 py-2 text-sm text-zinc-200">
          <input type="checkbox" className="mt-0.5" checked={!!checkedReady[i]} onChange={(e) => setCheckedReady({ ...checkedReady, [i]: e.target.checked })} style={{ accentColor: ACCENT }} />
          <span>{line}</span>
        </label>
      ))}
    </section>
  </div>);
}

// ======================================================================
// 4. AFTER HOURS DICE (LOADED DICE)
// ======================================================================
export function AfterHoursDice() {
  const [intensity, setIntensity] = useState<DiceIntensity>("warm");
  const [roll, setRoll] = useState<DiceRoll | null>(null);
  const [rolling, setRolling] = useState(false);
  const [vetoes, setVetoes] = useState(0);
  const [rolls, setRolls] = useState(0);

  function doRoll(isVeto: boolean) {
    if (rolling) return;
    if (isVeto) setVetoes((v) => v + 1);
    setRolling(true);
    window.setTimeout(() => { setRoll(rollAfterHours(intensity)); setRolls((r) => r + 1); setRolling(false); }, 550);
  }
  const deck = DICE_DECKS[intensity];
  return (<div className="space-y-5">
    <style>{`@keyframes ahd-shake { 0%,100% { transform: rotate(0deg) translateY(0); } 20% { transform: rotate(-9deg) translateY(-6px); } 40% { transform: rotate(7deg) translateY(2px); } 60% { transform: rotate(-6deg) translateY(-4px); } 80% { transform: rotate(5deg) translateY(1px); } } .ahd-rolling { animation: ahd-shake 0.55s ease-in-out; }`}</style>
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Intensity">
      {(Object.keys(DICE_DECKS) as DiceIntensity[]).map((level) => (
        <button key={level} type="button" role="radio" aria-checked={intensity === level} onClick={() => setIntensity(level)}
          className="rounded-md px-4 py-2 font-display text-sm font-bold capitalize transition"
          style={intensity === level ? { background: ACCENT, color: "#fff" } : { border: `1px solid ${ACCENT}55`, color: ACCENT }}>
          {level === "warm" ? "Warm" : level === "hot" ? "Hot" : "Scorching"}
        </button>
      ))}
      <span className="pb-1 pl-2 pt-2 text-xs text-zinc-500">{deck.actions.length} actions × {deck.settings.length} settings in this deck</span>
    </div>

    <div className="grid gap-4 sm:grid-cols-2">
      {[{ label: "The action", value: roll?.action, idx: roll?.actionIndex }, { label: "The setting", value: roll?.setting, idx: roll?.settingIndex }].map((die, i) => (
        <div key={i} className="rounded-xl border bg-pane p-5 text-center" style={{ borderColor: `${ACCENT}66` }}>
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-xl font-display text-2xl font-bold text-white ${rolling ? "ahd-rolling" : ""}`} style={{ background: ACCENT }}>
            {rolling ? "?" : die.idx !== undefined ? die.idx + 1 : "–"}
          </div>
          <p className="mt-3 font-display text-[11px] font-bold uppercase tracking-widest text-zinc-500">{die.label}</p>
          <p className="mt-1 min-h-12 text-base leading-relaxed text-zinc-100">{rolling ? "Rolling…" : die.value ?? "Roll the dice to draw your evening."}</p>
        </div>
      ))}
    </div>

    <div className="flex flex-wrap items-center gap-3">
      <ActionButton primary onClick={() => doRoll(false)}>{roll ? "Roll again" : "Roll the dice"}</ActionButton>
      <button type="button" onClick={() => doRoll(true)} disabled={!roll || rolling}
        className="rounded-md border px-4 py-2 font-display text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
        style={{ borderColor: ACCENT, color: ACCENT }}>
        Veto — always free
      </button>
      <span className="font-mono text-xs text-zinc-500">{rolls} rolls{vetoes ? ` · ${vetoes} vetoes (all honored, all free)` : ""}</span>
    </div>
    <div className="rounded-lg border border-line bg-pane p-4 text-sm leading-relaxed text-zinc-300">
      <p><strong className="text-white">The veto is a mechanic, not a courtesy.</strong> Either partner can veto any roll, at any moment, for any reason or no reason — no discussion owed, no penalty, just roll again. Same for stopping mid-anything: the dice suggest, you two decide. Check in, use your safeword if you have one, and remember the only losing move is ignoring a no.</p>
    </div>
  </div>);
}

// ======================================================================
// 5. THE 18+ GATE KIT (VELVET ROPE)
// ======================================================================
type GateTab = "html" | "react" | "script";

export function AgeGateKit() {
  const [opts, setOpts] = useState<GateOptions>(DEFAULT_GATE_OPTIONS);
  const [tab, setTab] = useState<GateTab>("html");
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewConfirmed, setPreviewConfirmed] = useState(false);
  const [previewDob, setPreviewDob] = useState("");
  const [previewMsg, setPreviewMsg] = useState("");
  const set = (patch: Partial<GateOptions>) => setOpts((o) => ({ ...o, ...patch }));

  const outputs: Record<GateTab, { label: string; code: string; filename: string }> = {
    html: { label: "Standalone HTML/JS", code: buildGateHtml(opts), filename: "age-gate-snippet.html" },
    react: { label: "React component", code: buildGateReact(opts), filename: "AgeGate.tsx" },
    script: { label: "Vanilla JS (zero CSS)", code: buildGateScript(opts), filename: "age-gate.js" },
  };

  function previewEnter() {
    if (opts.mode === "checkbox") {
      if (!previewConfirmed) { setPreviewMsg("Please confirm that you are 18 or older."); return; }
      setPreviewOpen(false);
    } else {
      if (!previewDob) { setPreviewMsg("Please enter your date of birth."); return; }
      const born = new Date(previewDob + "T00:00:00");
      const cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 18);
      if (isNaN(born.getTime()) || born > cutoff) { setPreviewMsg(`Under 18 → in a real browser this visitor is redirected to ${opts.redirectUrl}`); return; }
      setPreviewOpen(false);
    }
  }

  return (<div className="space-y-6">
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-100">
      <strong>Say it plainly:</strong> a self-declaration gate is a <em>norm and expectation</em> tool — it tells visitors &quot;adults only here&quot; and keeps honest people honest. It is <strong>not legal age verification</strong>: several jurisdictions require ID-based verification from commercial services for adult sites, and no checkbox satisfies that. Use this gate as one layer, and check what your jurisdiction and your platform actually require.
    </div>

    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Your site's name"><input className={inputClass} value={opts.siteName} onChange={(e) => set({ siteName: e.target.value })} /></Field>
      <Field label="Where under-18 visitors are sent"><input className={inputClass} value={opts.redirectUrl} onChange={(e) => set({ redirectUrl: e.target.value })} /></Field>
      <Field label="Gate style">
        <select className={inputClass} value={opts.mode} onChange={(e) => set({ mode: e.target.value as GateOptions["mode"] })}>
          <option value="checkbox">Self-declaration checkbox (&quot;I am 18+&quot;)</option>
          <option value="dob">Date-of-birth entry (18+ math)</option>
        </select>
      </Field>
      <Field label={`Remember visitors for ${opts.rememberDays} days`}>
        <input type="range" min={0} max={90} step={1} value={opts.rememberDays} onChange={(e) => set({ rememberDays: +e.target.value })} className="w-full" style={{ accentColor: ACCENT }} />
      </Field>
    </div>

    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest" style={{ color: ACCENT }}>Live preview — exactly as configured</h3>
        <ActionButton onClick={() => { setPreviewOpen(true); setPreviewMsg(""); setPreviewConfirmed(false); setPreviewDob(""); }}>Reset preview</ActionButton>
      </div>
      <div className="relative h-80 overflow-hidden rounded-xl border border-line bg-void">
        <div className="p-5 text-sm text-zinc-600">
          <p className="font-display text-zinc-500">{opts.siteName || "My Site"} — your site&apos;s content lives back here,</p>
          <p className="mt-2">behind the gate your visitors meet first.</p>
          {!previewOpen && <p className="mt-6 font-display text-sm font-bold" style={{ color: ACCENT }}>✓ Gate passed — welcome in. (Reset the preview to try the other path.)</p>}
        </div>
        {previewOpen && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: "rgba(10,4,8,0.94)" }}>
            <div className="w-[92%] max-w-sm rounded-2xl border-2 p-6 text-center" style={{ borderColor: ACCENT, background: "#1a0a12" }}>
              <p className="font-display text-[11px] font-bold uppercase" style={{ color: ACCENT, letterSpacing: "0.25em" }}>Adults only · 18+</p>
              <h4 className="mt-2 font-display text-lg font-bold text-white">{opts.siteName || "My Site"} is for adults</h4>
              <p className="mt-1 text-sm text-zinc-400">This site contains material intended for adults. Please confirm you are of legal age to enter.</p>
              {opts.mode === "checkbox" ? (
                <label className="mt-4 block text-left text-sm text-zinc-200">
                  <input type="checkbox" checked={previewConfirmed} onChange={(e) => setPreviewConfirmed(e.target.checked)} style={{ accentColor: ACCENT }} />{" "}
                  I confirm that I am 18 years of age or older.
                </label>
              ) : (
                <label className="mt-4 block text-left text-sm text-zinc-200">
                  Date of birth
                  <input type="date" className={inputClass + " mt-1"} value={previewDob} onChange={(e) => setPreviewDob(e.target.value)} />
                </label>
              )}
              <p className="min-h-5 text-sm" style={{ color: "#ff8fab" }}>{previewMsg}</p>
              <button type="button" onClick={previewEnter} className="rounded-md px-6 py-2.5 font-display text-sm font-bold text-white" style={{ background: ACCENT }}>Enter</button>
              <p className="mt-3 text-xs text-zinc-500">Under 18? You&apos;d be sent to {opts.redirectUrl}</p>
            </div>
          </div>
        )}
      </div>
    </section>

    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(outputs) as GateTab[]).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className="rounded-md px-3 py-1.5 font-display text-xs font-bold transition"
            style={tab === t ? { background: ACCENT, color: "#fff" } : { border: `1px solid ${ACCENT}55`, color: ACCENT }}>
            {outputs[t].label}
          </button>
        ))}
      </div>
      <OutputBox value={outputs[tab].code} rows={16} />
      <div className="flex flex-wrap gap-2">
        <CopyButton text={outputs[tab].code} label="Copy code" />
        <DownloadButton text={outputs[tab].code} filename={outputs[tab].filename} label={`Download ${outputs[tab].filename}`} />
      </div>
      <p className="text-sm text-zinc-400">
        {tab === "html" && "Paste the snippet just before </body> on any page you want gated. No dependencies, no build step."}
        {tab === "react" && "Drop AgeGate.tsx into a React/Next project and wrap your app or layout in <AgeGate>. Inline styles — nothing else to install."}
        {tab === "script" && "One JS file, zero CSS, zero HTML to paste — it builds the gate itself. Include it with a deferred script tag and you're done."}
        {" "}Remembering is done with localStorage on the visitor&apos;s device; set the days to 0 to ask every visit.
      </p>
    </section>
  </div>);
}
