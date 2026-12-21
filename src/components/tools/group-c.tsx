"use client";

import { useMemo, useState } from "react";
import { buildCron, explainCron, nextCronRuns, CRON_PRESETS, type CronParts } from "@/lib/tools/web";
import { calculateSubnet, parseCidrNotation } from "@/lib/tools/network";
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, parseColorInput } from "@/lib/tools/web";
import { formatSql, minifySql } from "@/lib/tools/sql";
import { ActionButton, CopyButton, ErrorBox, Field, OutputBox, StatGrid, inputClass, textareaClass } from "@/components/ui";

export function CronBuilder() {
  const [parts, setParts] = useState<CronParts>({ minute: "0", hour: "9", dayOfMonth: "*", month: "*", dayOfWeek: "1-5" });
  const [exprInput, setExprInput] = useState("30 8 * * 1-5");
  const built = buildCron(parts);
  const explainedBuilt = useMemo(() => explainCron(built), [built]);
  const explainedInput = useMemo(() => explainCron(exprInput), [exprInput]);
  const nextBuilt = useMemo(() => nextCronRuns(built, new Date()), [built]);
  const nextInput = useMemo(() => nextCronRuns(exprInput, new Date()), [exprInput]);
  const fmtRun = (d: Date) => d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const applyPreset = (expr: string) => {
    setExprInput(expr);
    const f = expr.trim().split(/\s+/);
    if (f.length === 5) setParts({ minute: f[0], hour: f[1], dayOfMonth: f[2], month: f[3], dayOfWeek: f[4] });
  };
  const set = (k: keyof CronParts) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setParts((p) => ({ ...p, [k]: e.target.value }));
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">Build an expression</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="Minute"><input className={inputClass + " font-mono"} value={parts.minute} onChange={set("minute")} /></Field>
          <Field label="Hour"><input className={inputClass + " font-mono"} value={parts.hour} onChange={set("hour")} /></Field>
          <Field label="Day of month"><input className={inputClass + " font-mono"} value={parts.dayOfMonth} onChange={set("dayOfMonth")} /></Field>
          <Field label="Month"><input className={inputClass + " font-mono"} value={parts.month} onChange={set("month")} /></Field>
          <Field label="Day of week"><input className={inputClass + " font-mono"} value={parts.dayOfWeek} onChange={set("dayOfWeek")} /></Field>
        </div>
        <div className="flex items-center gap-3">
          <code className="rounded-lg border border-line bg-void px-4 py-2 font-mono text-lg text-cyan-300">{built}</code>
          <CopyButton text={built} />
        </div>
        <p className={explainedBuilt.ok ? "text-sm text-zinc-300" : "text-sm text-red-300"}>{explainedBuilt.description}</p>
        {nextBuilt.length > 0 && (
          <p className="text-sm text-zinc-400">
            <span className="font-display font-semibold text-zinc-200">Next runs:</span>{" "}
            {nextBuilt.map(fmtRun).join(" · ")}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {CRON_PRESETS.map((p) => (
            <button key={p.expr + p.label} type="button" onClick={() => applyPreset(p.expr)} className="rounded-full border border-line px-3 py-1 text-xs text-zinc-300 hover:bg-pane2">
              {p.label}: <span className="font-mono text-cyan-300">{p.expr}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-200">Explain an expression</h3>
        <input className={inputClass + " font-mono"} value={exprInput} onChange={(e) => setExprInput(e.target.value)} spellCheck={false} aria-label="Cron expression to explain" />
        <p className={explainedInput.ok ? "text-sm text-zinc-300" : "text-sm text-red-300"}>{explainedInput.description}</p>
        {nextInput.length > 0 && (
          <p className="text-sm text-zinc-400">
            <span className="font-display font-semibold text-zinc-200">Next runs:</span>{" "}
            {nextInput.map(fmtRun).join(" · ")}
          </p>
        )}
      </section>
    </div>
  );
}

export function SubnetCalculator() {
  const [input, setInput] = useState("192.168.1.10/24");
  const parsed = useMemo(() => parseCidrNotation(input), [input]);
  const info = useMemo(() => (parsed ? calculateSubnet(parsed.ip, parsed.cidr) : null), [parsed]);
  return (
    <div className="space-y-4">
      <Field label="IPv4 address with CIDR (e.g. 10.0.0.5/8)">
        <input className={inputClass + " font-mono"} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      </Field>
      {!info && <ErrorBox message="Enter a valid IPv4/CIDR, for example 192.168.1.10/24." />}
      {info && (
        <StatGrid
          stats={[
            { label: "IP address", value: info.ip },
            { label: "CIDR", value: `/${info.cidr}` },
            { label: "Netmask", value: info.netmask },
            { label: "Wildcard mask", value: info.wildcardMask },
            { label: "Network address", value: info.networkAddress },
            { label: "Broadcast address", value: info.broadcastAddress },
            { label: "First host", value: info.firstHost },
            { label: "Last host", value: info.lastHost },
            { label: "Total addresses", value: info.totalHosts.toLocaleString() },
            { label: "Usable hosts", value: info.usableHosts.toLocaleString() },
            { label: "Class", value: info.ipClass },
            { label: "Scope", value: info.isPrivate ? "Private (RFC 1918 / loopback)" : "Public" },
            { label: "Binary mask", value: info.binaryMask },
          ]}
        />
      )}
    </div>
  );
}

export function ColorConverter() {
  const [hex, setHex] = useState("#22d3ee");
  const rgb = hexToRgb(hex);
  const hsl = rgb ? rgbToHsl(rgb) : null;
  const [custom, setCustom] = useState("");
  const customRgb = useMemo(() => (custom ? parseColorInput(custom) : null), [custom]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-400">Pick a color</span>
          <input type="color" value={rgb ? rgbToHex(rgb) : "#000000"} onChange={(e) => setHex(e.target.value)} className="h-14 w-24 cursor-pointer rounded-lg border border-line bg-pane" aria-label="Color picker" />
        </div>
        <Field label="HEX">
          <input className={inputClass + " w-36 font-mono"} value={hex} onChange={(e) => setHex(e.target.value)} spellCheck={false} />
        </Field>
        {rgb && (
          <div className="flex gap-2 pb-0.5">
            <CopyButton text={rgbToHex(rgb)} label="Copy HEX" />
            <CopyButton text={`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`} label="Copy RGB" />
            {hsl && <CopyButton text={`hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`} label="Copy HSL" />}
          </div>
        )}
      </div>
      {!rgb && <ErrorBox message="Enter a valid hex color such as #22d3ee or #abc." />}
      {rgb && hsl && (
        <StatGrid
          stats={[
            { label: "HEX", value: rgbToHex(rgb) },
            { label: "RGB", value: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` },
            { label: "HSL", value: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` },
            { label: "CSS variable", value: `--color: ${rgbToHex(rgb)};` },
          ]}
        />
      )}
      <div className="space-y-2">
        <Field label="Convert any format (hex, rgb(), hsl())">
          <input className={inputClass + " font-mono"} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="hsl(190, 90%, 55%)" spellCheck={false} />
        </Field>
        {custom &&
          (customRgb ? (
            <p className="font-mono text-sm text-zinc-200">
              = {rgbToHex(customRgb)} · rgb({customRgb.r}, {customRgb.g}, {customRgb.b}) ·{" "}
              {(() => { const h = rgbToHsl(customRgb); return `hsl(${h.h}, ${h.s}%, ${h.l}%)`; })()}
            </p>
          ) : (
            <ErrorBox message="Could not parse that color." />
          ))}
      </div>
      {rgb && (
        <div className="grid grid-cols-5 gap-2" aria-label="Shade scale">
          {[0.35, 0.55, 0.75, 0.9, 1].map((f) => {
            const c = hslToRgb(hsl!.h, hsl!.s, Math.max(4, Math.round(hsl!.l * f)));
            const hx = rgbToHex(c);
            return (
              <button key={f} type="button" onClick={() => setHex(hx)} className="h-12 rounded-lg border border-line" style={{ backgroundColor: hx }} title={hx} aria-label={`Shade ${hx}`} />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SqlFormatter() {
  const [input, setInput] = useState("select id, name, email from users where active = 1 and role = 'admin' order by created_at desc limit 10");
  const [output, setOutput] = useState("");
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <ActionButton primary onClick={() => setOutput(formatSql(input))}>Format</ActionButton>
        <ActionButton onClick={() => setOutput(minifySql(input))}>Minify</ActionButton>
        <div className="ml-auto"><CopyButton text={output} /></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="SQL input">
          <textarea className={textareaClass} rows={12} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
        </Field>
        <Field label="Formatted">
          <OutputBox value={output} rows={12} placeholder="Formatted SQL appears here" />
        </Field>
      </div>
    </div>
  );
}
