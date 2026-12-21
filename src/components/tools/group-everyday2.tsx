"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, CopyButton, Field, StatGrid, inputClass, textareaClass } from "@/components/ui";
import { mortgagePayment, tipCalc, salaryConvert, compoundInterest, gpaCalc, ageCalc, sleepCycles, invoiceTotals, makeTeams, rollDice, flipCoins, formatMoney, shuffle, type InvoiceItem, type SalaryUnit } from "@/lib/tools/everyday";

function Num({ label, value, set, step }: { label: string; value: number; set: (n: number) => void; step?: string }) {
  return <Field label={label}><input type="number" step={step} className={inputClass} value={value} onChange={e => set(Number(e.target.value))} /></Field>;
}
export function MortgageCalculator() {
  const [p, setP] = useState(350000); const [r, setR] = useState(6.5); const [y, setY] = useState(30);
  const res = useMemo(() => mortgagePayment(p, r, y), [p, r, y]);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><Num label="Home price / principal ($)" value={p} set={setP} /><Num label="Rate (%)" value={r} set={setR} step="0.01" /><Num label="Years" value={y} set={setY} /></div><StatGrid stats={[{ label: "Monthly", value: formatMoney(res.monthlyPayment) }, { label: "Total paid", value: formatMoney(res.totalPaid) }, { label: "Total interest", value: formatMoney(res.totalInterest) }, { label: "Payments", value: String(res.payments) }]} /><p className="text-sm text-zinc-400">Principal & interest only — taxes, insurance and HOA are extra.</p></div>;
}
export function LoanCalculator() {
  const [p, setP] = useState(20000); const [r, setR] = useState(8); const [y, setY] = useState(5);
  const res = useMemo(() => mortgagePayment(p, r, y), [p, r, y]);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><Num label="Loan amount ($)" value={p} set={setP} /><Num label="Rate (%)" value={r} set={setR} step="0.01" /><Num label="Years" value={y} set={setY} /></div><StatGrid stats={[{ label: "Monthly", value: formatMoney(res.monthlyPayment) }, { label: "Total paid", value: formatMoney(res.totalPaid) }, { label: "Total interest", value: formatMoney(res.totalInterest) }, { label: "Payments", value: String(res.payments) }]} /></div>;
}
export function TipCalculator() {
  const [bill, setBill] = useState(60); const [pct, setPct] = useState(20); const [split, setSplit] = useState(2);
  const res = useMemo(() => tipCalc(bill, pct, split), [bill, pct, split]);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><Num label="Bill ($)" value={bill} set={setBill} step="0.01" /><Num label="Tip (%)" value={pct} set={setPct} /><Num label="Split between" value={split} set={setSplit} /></div><div className="flex gap-2">{[15, 18, 20, 25].map(t => <ActionButton key={t} onClick={() => setPct(t)}>{t}%</ActionButton>)}</div><StatGrid stats={[{ label: "Tip", value: formatMoney(res.tip) }, { label: "Total", value: formatMoney(res.total) }, { label: "Per person", value: formatMoney(res.perPerson) }]} /></div>;
}
export function SalaryConverter() {
  const [amt, setAmt] = useState(30); const [from, setFrom] = useState<SalaryUnit>("hourly"); const [hpw, setHpw] = useState(40);
  const res = useMemo(() => salaryConvert(amt, from, hpw), [amt, from, hpw]);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><Num label="Amount" value={amt} set={setAmt} step="0.01" /><Field label="Paid"><select className={inputClass} value={from} onChange={e => setFrom(e.target.value as SalaryUnit)}><option value="hourly">Hourly</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="annual">Annual</option></select></Field><Num label="Hours / week" value={hpw} set={setHpw} /></div><StatGrid stats={[{ label: "Hourly", value: formatMoney(res.hourly) }, { label: "Weekly", value: formatMoney(res.weekly) }, { label: "Biweekly", value: formatMoney(res.biweekly) }, { label: "Monthly", value: formatMoney(res.monthly) }, { label: "Annual", value: formatMoney(res.annual) }]} /><p className="text-sm text-zinc-400">Gross pay, before taxes and deductions.</p></div>;
}
export function CompoundInterest() {
  const [p, setP] = useState(10000); const [r, setR] = useState(7); const [y, setY] = useState(20); const [mc, setMc] = useState(200);
  const res = useMemo(() => compoundInterest(p, r, y, mc, 12), [p, r, y, mc]);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-4"><Num label="Starting amount" value={p} set={setP} /><Num label="Rate (%)" value={r} set={setR} step="0.1" /><Num label="Years" value={y} set={setY} /><Num label="Monthly contribution" value={mc} set={setMc} /></div><StatGrid stats={[{ label: "Final balance", value: formatMoney(res.finalBalance) }, { label: "You put in", value: formatMoney(res.totalContributions) }, { label: "Interest earned", value: formatMoney(res.totalInterest) }]} /><div className="space-y-1">{res.series.filter((_, i) => i % 5 === 4 || i === res.series.length - 1).map(s => <p key={s.year} className="font-mono text-sm text-zinc-300">Year {s.year}: {formatMoney(s.balance)}</p>)}</div></div>;
}
export function GpaCalculator() {
  const [rows, setRows] = useState<{ credits: number; gradePoint: number }[]>([{ credits: 3, gradePoint: 4 }, { credits: 3, gradePoint: 3.7 }, { credits: 4, gradePoint: 3.3 }]);
  const res = useMemo(() => gpaCalc(rows), [rows]);
  return <div className="space-y-4">{rows.map((row, i) => <div key={i} className="flex gap-2"><input type="number" className={inputClass} value={row.credits} onChange={e => setRows(rs => rs.map((x, j) => j === i ? { ...x, credits: Number(e.target.value) } : x))} aria-label="Credits" /><select className={inputClass} value={row.gradePoint} onChange={e => setRows(rs => rs.map((x, j) => j === i ? { ...x, gradePoint: Number(e.target.value) } : x))}><option value={4}>A (4.0)</option><option value={3.7}>A- (3.7)</option><option value={3.3}>B+ (3.3)</option><option value={3}>B (3.0)</option><option value={2.7}>B- (2.7)</option><option value={2.3}>C+ (2.3)</option><option value={2}>C (2.0)</option><option value={1.7}>C- (1.7)</option><option value={1.3}>D+ (1.3)</option><option value={1}>D (1.0)</option><option value={0.7}>D- (0.7)</option><option value={0}>F (0)</option></select><button type="button" onClick={() => setRows(rs => rs.filter((_, j) => j !== i))} className="text-zinc-400">✕</button></div>)}
    <ActionButton onClick={() => setRows(rs => [...rs, { credits: 3, gradePoint: 4 }])}>Add class</ActionButton><StatGrid stats={[{ label: "GPA", value: res.gpa.toFixed(2) }, { label: "Total credits", value: String(res.totalCredits) }]} /></div>;
}
export function AgeCalculator() {
  const [birth, setBirth] = useState("1990-01-15"); const [at, setAt] = useState(new Date().toISOString().slice(0, 10));
  const res = useMemo(() => { try { return ageCalc(new Date(birth + "T12:00:00"), new Date(at + "T12:00:00")); } catch { return null; } }, [birth, at]);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="Date of birth"><input type="date" className={inputClass} value={birth} onChange={e => setBirth(e.target.value)} /></Field><Field label="Age at date"><input type="date" className={inputClass} value={at} onChange={e => setAt(e.target.value)} /></Field></div>{res && <StatGrid stats={[{ label: "Age", value: `${res.years}y ${res.months}m ${res.days}d` }, { label: "Total days", value: res.totalDays.toLocaleString() }, { label: "Total weeks", value: res.totalWeeks.toLocaleString() }, { label: "Total months", value: String(res.totalMonths) }]} />}</div>;
}
export function SleepCycle() {
  const [mode, setMode] = useState<"wake" | "bed">("wake"); const [time, setTime] = useState("07:00");
  const res = useMemo(() => sleepCycles(time, mode), [time, mode]);
  return <div className="space-y-4"><div className="flex gap-2"><ActionButton onClick={() => setMode("wake")}>I need to wake at…</ActionButton><ActionButton onClick={() => setMode("bed")}>I&apos;m going to bed at…</ActionButton></div><Field label={mode === "wake" ? "Wake time" : "Bedtime"}><input type="time" className={inputClass + " w-40"} value={time} onChange={e => setTime(e.target.value)} /></Field>
    <p className="text-sm text-zinc-400">{mode === "wake" ? "Go to bed at one of these times (includes ~14 min to fall asleep):" : "Wake up at one of these times:"}</p>{res.map(r => <p key={r.cycles} className="font-mono text-zinc-100">{r.time} — {r.cycles} cycles ({r.hours}h sleep){r.cycles === 6 ? " ★ best" : ""}</p>)}</div>;
}
// Paperwork helpers
function downloadHtml(html: string, name: string) { const b = new Blob([html], { type: "text/html" }); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); }
function DocShell({ title, children, html }: { title: string; children: React.ReactNode; html: string }) {
  return <div className="space-y-4"><div className="rounded-xl bg-white p-6 text-zinc-900 print:shadow-none" id="print-doc"><h2 className="mb-4 font-display text-2xl font-bold">{title}</h2>{children}</div><div className="flex gap-2"><ActionButton primary onClick={() => window.print()}>Print / Save as PDF</ActionButton><ActionButton onClick={() => downloadHtml(`<!doctype html><title>${title}</title><body style="font-family:sans-serif;padding:24px">${html}</body>`, title.toLowerCase().replace(/\s+/g, "-") + ".html")}>Download as HTML</ActionButton></div><style>{`@media print { body * { visibility: hidden; } #print-doc, #print-doc * { visibility: visible; } #print-doc { position: absolute; inset: 0; } }`}</style></div>;
}
export function InvoiceGenerator() {
  const [from, setFrom] = useState("");
  const fromLoaded = useRef(false);
  useEffect(() => { try { setFrom(localStorage.getItem("lsd-invoice-from") || ""); } catch { /* no storage */ } fromLoaded.current = true; }, []); const [to, setTo] = useState(""); const [tax, setTax] = useState(0); const [items, setItems] = useState<InvoiceItem[]>([{ description: "Service", quantity: 1, unitPrice: 100 }]);
  useEffect(() => { if (fromLoaded.current) try { localStorage.setItem("lsd-invoice-from", from); } catch { /* noop */ } }, [from]);
  const t = invoiceTotals(items, tax);
  const html = `<h1>Invoice</h1><p>From: ${from}</p><p>Bill to: ${to}</p>` + items.map(i => `<p>${i.description} — ${i.quantity} × ${formatMoney(i.unitPrice)}</p>`).join("") + `<p><b>Total: ${formatMoney(t.total)}</b></p>`;
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="From (your business — saved on this device)"><textarea className={textareaClass} rows={3} value={from} onChange={e => setFrom(e.target.value)} /></Field><Field label="Bill to"><textarea className={textareaClass} rows={3} value={to} onChange={e => setTo(e.target.value)} /></Field></div>
    {items.map((it, i) => <div key={i} className="flex gap-2"><input className={inputClass} value={it.description} onChange={e => setItems(x => x.map((y, j) => j === i ? { ...y, description: e.target.value } : y))} aria-label="Description" /><input type="number" className={inputClass + " w-24"} value={it.quantity} onChange={e => setItems(x => x.map((y, j) => j === i ? { ...y, quantity: Number(e.target.value) } : y))} aria-label="Qty" /><input type="number" className={inputClass + " w-32"} value={it.unitPrice} onChange={e => setItems(x => x.map((y, j) => j === i ? { ...y, unitPrice: Number(e.target.value) } : y))} aria-label="Price" /></div>)}
    <div className="flex gap-3 items-end"><ActionButton onClick={() => setItems(x => [...x, { description: "", quantity: 1, unitPrice: 0 }])}>Add line</ActionButton><div className="w-32"><Num label="Tax %" value={tax} set={setTax} step="0.01" /></div></div>
    <DocShell title="Invoice" html={html}><p className="whitespace-pre-wrap text-sm">From: {from || "—"}{"\n"}Bill to: {to || "—"}</p><table className="mt-4 w-full text-sm"><tbody>{items.map((i, k) => <tr key={k}><td>{i.description}</td><td>{i.quantity} × {formatMoney(i.unitPrice)}</td><td className="text-right">{formatMoney(i.quantity * i.unitPrice)}</td></tr>)}</tbody></table><p className="mt-4 text-right text-sm">Subtotal {formatMoney(t.subtotal)} · Tax {formatMoney(t.tax)}<br /><b>Total {formatMoney(t.total)}</b></p></DocShell></div>;
}
export function ReceiptMaker() {
  const [store, setStore] = useState("My Shop"); const [tax, setTax] = useState(8); const [items, setItems] = useState<InvoiceItem[]>([{ description: "Item", quantity: 1, unitPrice: 12.99 }]);
  const t = invoiceTotals(items, tax); const html = `<h1>${store} — Receipt</h1>` + items.map(i => `<p>${i.description} ${formatMoney(i.quantity * i.unitPrice)}</p>`).join("") + `<p><b>Total ${formatMoney(t.total)}</b></p><p>Thank you!</p>`;
  return <div className="space-y-4"><Field label="Store / seller name"><input className={inputClass} value={store} onChange={e => setStore(e.target.value)} /></Field>
    {items.map((it, i) => <div key={i} className="flex gap-2"><input className={inputClass} value={it.description} onChange={e => setItems(x => x.map((y, j) => j === i ? { ...y, description: e.target.value } : y))} aria-label="Description" /><input type="number" className={inputClass + " w-24"} value={it.quantity} onChange={e => setItems(x => x.map((y, j) => j === i ? { ...y, quantity: Number(e.target.value) } : y))} aria-label="Qty" /><input type="number" step="0.01" className={inputClass + " w-32"} value={it.unitPrice} onChange={e => setItems(x => x.map((y, j) => j === i ? { ...y, unitPrice: Number(e.target.value) } : y))} aria-label="Price" /></div>)}
    <div className="flex gap-3 items-end"><ActionButton onClick={() => setItems(x => [...x, { description: "", quantity: 1, unitPrice: 0 }])}>Add item</ActionButton><div className="w-32"><Num label="Tax %" value={tax} set={setTax} step="0.01" /></div></div>
    <DocShell title={`Receipt — ${store}`} html={html}><div className="mx-auto max-w-xs text-center font-mono text-sm"><p>{new Date().toLocaleString()}</p>{items.map((i, k) => <p key={k} className="flex justify-between"><span>{i.description} ×{i.quantity}</span><span>{formatMoney(i.quantity * i.unitPrice)}</span></p>)}<p className="mt-2 flex justify-between"><span>Tax</span><span>{formatMoney(t.tax)}</span></p><p className="flex justify-between font-bold"><span>TOTAL</span><span>{formatMoney(t.total)}</span></p><p className="mt-3">Thank you!</p></div></DocShell></div>;
}
export function SpinTheWheel() {
  const [text, setText] = useState("Pizza\nTacos\nSushi\nBurgers\nSalad"); const [angle, setAngle] = useState(0); const [winner, setWinner] = useState(""); const canvasRef = useRef<HTMLCanvasElement>(null);
  const entries = text.split("\n").map(s => s.trim()).filter(Boolean);
  useEffect(() => { const c = canvasRef.current; const ctx = c?.getContext("2d"); if (!c || !ctx || !entries.length) return; const colors = ["#22d3ee", "#e879f9", "#fbbf24", "#34d399", "#fb7185", "#60a5fa"]; entries.forEach((e, i) => { const a0 = (angle + i * 360 / entries.length) * Math.PI / 180; const a1 = (angle + (i + 1) * 360 / entries.length) * Math.PI / 180; ctx.beginPath(); ctx.moveTo(150, 150); ctx.arc(150, 150, 145, a0, a1); ctx.fillStyle = colors[i % colors.length]; ctx.fill(); ctx.save(); ctx.translate(150, 150); ctx.rotate((a0 + a1) / 2); ctx.fillStyle = "#111"; ctx.font = "bold 14px sans-serif"; ctx.fillText(e.slice(0, 14), 60, 5); ctx.restore(); }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [text, angle]);
  function spin() { if (entries.length < 2) return; const target = angle + 1440 + Math.random() * 360; const start = performance.now(); const from = angle; const tick = (now: number) => { const p = Math.min(1, (now - start) / 2500); const eased = 1 - Math.pow(1 - p, 3); const a = from + (target - from) * eased; setAngle(a); if (p < 1) requestAnimationFrame(tick); else { const norm = ((360 - (a % 360)) % 360); setWinner(entries[Math.floor(norm / (360 / entries.length)) % entries.length]); } }; requestAnimationFrame(tick); }
  return <div className="space-y-4"><div className="flex flex-wrap gap-6"><div className="relative"><canvas ref={canvasRef} width={300} height={300} className="rounded-full border border-line" /><div className="absolute left-1/2 top-0 -translate-x-1/2 text-red-400">▼</div></div><div className="flex-1 min-w-56"><Field label="Entries (one per line)"><textarea className={textareaClass} rows={7} value={text} onChange={e => setText(e.target.value)} /></Field></div></div><ActionButton primary onClick={spin}>Spin!</ActionButton>{winner && <p className="font-display text-2xl font-bold text-emerald-300">Winner: {winner} 🎉</p>}<CopyButton text={entries.join("\n")} label="Copy entries" /></div>;
}
export function DiceCoin() {
  const [count, setCount] = useState(2); const [sides, setSides] = useState(6); const [history, setHistory] = useState<string[]>([]);
  function add(s: string) { setHistory(h => [s, ...h].slice(0, 20)); }
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Num label="Dice / coins count" value={count} set={setCount} /><Num label="Dice sides" value={sides} set={setSides} /></div><div className="flex gap-2"><ActionButton primary onClick={() => { const r = rollDice(count, sides); add(`Dice: ${r.join(", ")} (total ${r.reduce((a, b) => a + b, 0)})`); }}>Roll dice</ActionButton><ActionButton onClick={() => add(`Coins: ${flipCoins(count).join(", ")}`)}>Flip coins</ActionButton></div>{history.map((h, i) => <p key={i} className="font-mono text-sm text-zinc-300">{h}</p>)}</div>;
}
export function TeamPicker() {
  const [names, setNames] = useState("Alex\nSam\nJordan\nTaylor\nCasey\nRiley"); const [n, setN] = useState(2); const [teams, setTeams] = useState<string[][]>([]);
  return <div className="space-y-4"><Field label="Names (one per line)"><textarea className={textareaClass} rows={6} value={names} onChange={e => setNames(e.target.value)} /></Field><div className="flex gap-3 items-end"><div className="w-32"><Num label="Teams" value={n} set={setN} /></div><ActionButton primary onClick={() => setTeams(makeTeams(names.split("\n"), n))}>Shuffle into teams</ActionButton><ActionButton onClick={() => setNames(shuffle(names.split("\n")).join("\n"))}>Shuffle list</ActionButton></div>{teams.map((t, i) => <div key={i} className="rounded-lg border border-line bg-pane p-3"><p className="font-display font-bold text-zinc-100">Team {i + 1}</p><p className="text-zinc-300">{t.join(", ")}</p></div>)}</div>;
}
function useRecorder(getStream: () => Promise<MediaStream>, onDone?: (url: string) => void) {
  const [recording, setRecording] = useState(false); const [url, setUrl] = useState(""); const [err, setErr] = useState(""); const recRef = useRef<MediaRecorder | null>(null); const streamRef = useRef<MediaStream | null>(null);
  async function start() { try { const s = await getStream(); streamRef.current = s; const chunks: Blob[] = []; const r = new MediaRecorder(s); recRef.current = r; r.ondataavailable = e => chunks.push(e.data); r.onstop = () => { const u = URL.createObjectURL(new Blob(chunks, { type: r.mimeType || "video/webm" })); setUrl(u); onDone?.(u); streamRef.current?.getTracks().forEach(t => t.stop()); }; r.start(); setRecording(true); setErr(""); } catch { setErr("Permission denied or unavailable. Allow access and try again."); } }
  function stop() { recRef.current?.stop(); setRecording(false); }
  return { recording, url, err, start, stop, streamRef };
}
export function ScreenRecorder() {
  const [withMic, setWithMic] = useState(false);
  const { recording, url, err, start, stop } = useRecorder(async () => { const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); if (withMic) { const mic = await navigator.mediaDevices.getUserMedia({ audio: true }); mic.getAudioTracks().forEach(t => s.addTrack(t)); } return s; });
  return <div className="space-y-4">{err && <p className="text-sm text-red-300">{err}</p>}<label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={withMic} onChange={e => setWithMic(e.target.checked)} className="accent-cyan-400" /> Include microphone</label>
    {!recording ? <ActionButton primary onClick={start}>Start screen recording</ActionButton> : <ActionButton onClick={stop}>Stop recording</ActionButton>}{url && <><video controls src={url} className="w-full rounded border border-line" /><a href={url} download="screen-recording.webm" className="text-cyan-300 text-sm">Download .webm</a></>}<p className="text-sm text-zinc-400">Your screen is never uploaded — recording happens entirely on this device.</p></div>;
}
export function VoiceRecorder() {
  const [takes, setTakes] = useState<string[]>([]);
  const { recording, err, start, stop } = useRecorder(async () => navigator.mediaDevices.getUserMedia({ audio: true }), (u) => setTakes(t => [u, ...t]));
  return <div className="space-y-4">{err && <p className="text-sm text-red-300">{err}</p>}{!recording ? <ActionButton primary onClick={start}>● Record</ActionButton> : <ActionButton onClick={stop}>■ Stop</ActionButton>}
    {takes.map((u, i) => <div key={i} className="flex items-center gap-3"><span className="text-sm text-zinc-300">Take {takes.length - i}</span><audio controls src={u} /><a href={u} download={`voice-take-${takes.length - i}.webm`} className="text-cyan-300 text-sm">Download</a></div>)}<p className="text-sm text-zinc-400">Recordings stay on this device — nothing is uploaded.</p></div>;
}
