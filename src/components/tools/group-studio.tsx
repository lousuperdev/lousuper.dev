"use client";

import { useMemo, useRef, useState } from "react";
import { zipSync } from "fflate";
import {
  printSize2D,
  pixelsForPrint,
  depthOfField,
  SENSOR_COC,
  ndFilter,
  formatShutter,
  rule500,
  sunTimes,
  formatExifValue,
  gpsToDecimal,
  parseExifDate,
  applyRenamePattern,
  renameParts,
} from "@/lib/tools/studio";
import {
  ActionButton,
  CopyButton,
  ErrorBox,
  Field,
  StatGrid,
  inputClass,
  textareaClass,
} from "@/components/ui";

// ------------------------------------------------------------- shared bits

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const fileInputClass =
  "block w-full text-base text-zinc-300 file:mr-3 file:rounded-md file:border file:border-line file:bg-pane2 file:px-3 file:py-2 file:font-display file:text-xs file:text-zinc-200";

export const selectClass =
  "min-h-11 rounded-lg border border-line bg-field px-3 py-2 text-base text-zinc-100 outline-none focus:border-cyan-400";

type PiexifExif = Record<string, Record<string, unknown>>;
interface PiexifLib {
  load: (dataUrl: string) => PiexifExif;
  dump: (exif: PiexifExif) => string;
  insert: (exifBytes: string, dataUrl: string) => string;
}

export async function loadPiexif(): Promise<PiexifLib> {
  const spec = "piexifjs";
  const mod = (await import(/* webpackIgnore: false */ spec)) as {
    default?: PiexifLib;
  } & PiexifLib;
  return mod.default ?? mod;
}

export function readAsDataURL(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

export function loadImageEl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load that image."));
    img.src = src;
  });
}

export function downloadZip(files: Record<string, Uint8Array>, filename: string) {
  const zipped = zipSync(files);
  downloadBlob(new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" }), filename);
}

export async function dataUrlToBytes(dataUrl: string): Promise<Uint8Array> {
  const res = await fetch(dataUrl);
  return new Uint8Array(await res.arrayBuffer());
}

const IFD_LABELS: Record<string, Record<string, string>> = {
  "0th": {
    "271": "Make", "272": "Model", "274": "Orientation", "282": "X Resolution",
    "283": "Y Resolution", "296": "Resolution Unit", "305": "Software",
    "306": "Date / Time", "315": "Artist", "33432": "Copyright", "270": "Description",
  },
  Exif: {
    "33434": "Exposure Time", "33437": "F-Number", "34855": "ISO Speed",
    "36867": "Date Taken (Original)", "36868": "Date Digitized",
    "37377": "Shutter Speed", "37378": "Aperture", "37383": "Metering Mode",
    "37384": "Light Source", "37385": "Flash", "37386": "Focal Length",
    "40962": "Pixel Width", "40963": "Pixel Height", "41989": "35mm Focal Length",
  },
  GPS: {
    "0": "GPS Version", "1": "Latitude Ref", "2": "Latitude",
    "3": "Longitude Ref", "4": "Longitude", "5": "Altitude Ref", "6": "Altitude",
  },
};

// ------------------------------------------------------------ EXIF Viewer

export function ExifViewer() {
  const [rows, setRows] = useState<{ section: string; tag: string; value: string }[]>([]);
  const [meta, setMeta] = useState<{ label: string; value: string }[]>([]);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handle(file: File) {
    setError(null);
    setRows([]);
    try {
      const dataUrl = await readAsDataURL(file);
      setPreview(dataUrl);
      const img = await loadImageEl(dataUrl);
      const piexif = await loadPiexif();
      let exif: PiexifExif | null = null;
      try {
        exif = piexif.load(dataUrl);
      } catch {
        exif = null;
      }
      const out: { section: string; tag: string; value: string }[] = [];
      if (exif) {
        for (const section of ["0th", "Exif", "GPS", "1st"] as const) {
          const ifd = exif[section];
          if (!ifd) continue;
          for (const [tagId, value] of Object.entries(ifd)) {
            if (value === undefined || value === null || value === "") continue;
            const label = IFD_LABELS[section]?.[tagId] ?? `Tag ${tagId}`;
            let display = formatExifValue(value);
            if (section === "GPS" && tagId === "2") {
              const dec = gpsToDecimal(value, ifd["1"]);
              if (dec !== null) display = `${display}  (= ${dec}°)`;
            }
            if (section === "GPS" && tagId === "4") {
              const dec = gpsToDecimal(value, ifd["3"]);
              if (dec !== null) display = `${display}  (= ${dec}°)`;
            }
            if (display.length > 300) display = display.slice(0, 300) + "…";
            out.push({ section: section === "0th" ? "Image (IFD0)" : section, tag: label, value: display });
          }
        }
      }
      setRows(out);
      setMeta([
        { label: "File name", value: file.name },
        { label: "Type", value: file.type || "unknown" },
        { label: "Size", value: `${(file.size / 1024).toFixed(1)} KB` },
        { label: "Dimensions", value: `${img.naturalWidth} × ${img.naturalHeight}` },
        { label: "Megapixels", value: ((img.naturalWidth * img.naturalHeight) / 1_000_000).toFixed(2) },
        { label: "EXIF tags", value: String(out.length) },
      ]);
      if (!out.length) setError("No EXIF metadata found in this file. Screenshots, PNGs, and images saved from most apps have it stripped.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong reading that file.");
    }
  }

  const sections = [...new Set(rows.map((r) => r.section))];
  return (
    <div className="space-y-5">
      <Field label="JPEG photo">
        <input type="file" accept="image/jpeg,image/*" className={fileInputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) void handle(f); }} />
      </Field>
      <ErrorBox message={error} />
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Uploaded photo preview" className="max-h-72 rounded-lg border border-line object-contain" />
      )}
      {meta.length > 0 && <StatGrid stats={meta} />}
      {sections.map((section) => (
        <div key={section}>
          <h3 className="mb-2 font-display text-sm font-semibold text-zinc-200">{section}</h3>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <tbody>
                {rows.filter((r) => r.section === section).map((r, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    <th className="w-48 px-3 py-1.5 font-display text-xs font-medium text-zinc-400">{r.tag}</th>
                    <td className="break-all px-3 py-1.5 font-mono text-xs text-zinc-100">{r.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        EXIF is the diary your camera writes into every JPEG: settings, timestamps, sometimes GPS coordinates.
        Check it before you share — a photo straight off a phone can carry the exact spot it was taken.
        Everything is read locally; the photo never leaves your device.
      </p>
    </div>
  );
}

// ------------------------------------------------------- Copyright Stamper

export function CopyrightStamper() {
  const [files, setFiles] = useState<File[]>([]);
  const [artist, setArtist] = useState("");
  const [copyright, setCopyright] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function stamp() {
    setError(null);
    setBusy(true);
    setStatus("");
    try {
      const piexif = await loadPiexif();
      const out: Record<string, Uint8Array> = {};
      let done = 0;
      for (const file of files) {
        const dataUrl = await readAsDataURL(file);
        let exif: PiexifExif = { "0th": {}, Exif: {}, GPS: {}, "1st": {}, thumbnail: {} } as PiexifExif;
        try {
          exif = piexif.load(dataUrl);
        } catch {
          /* start from an empty EXIF block */
        }
        exif["0th"] = exif["0th"] ?? {};
        if (artist) exif["0th"]["315"] = artist;
        if (copyright) exif["0th"]["33432"] = copyright;
        if (description) exif["0th"]["270"] = description;
        const stamped = piexif.insert(piexif.dump(exif), dataUrl);
        out[file.name.replace(/\.jpe?g$/i, "") + "-stamped.jpg"] = await dataUrlToBytes(stamped);
        done++;
      }
      if (files.length === 1) {
        const [name, bytes] = Object.entries(out)[0];
        downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: "image/jpeg" }), name);
      } else {
        downloadZip(out, "stamped-photos.zip");
      }
      setStatus(`Stamped ${done} photo${done === 1 ? "" : "s"}. Originals untouched.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stamping failed — JPEG files only.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Field label="JPEG photos (batch)">
        <input type="file" accept="image/jpeg" multiple className={fileInputClass} onChange={(e) => setFiles([...(e.target.files ?? [])])} />
      </Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Artist / photographer">
          <input className={inputClass} value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Your name" />
        </Field>
        <Field label="Copyright notice">
          <input className={inputClass} value={copyright} onChange={(e) => setCopyright(e.target.value)} placeholder={`© ${new Date().getFullYear()} Your Name. All rights reserved.`} />
        </Field>
        <Field label="Image description">
          <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional caption" />
        </Field>
      </div>
      <ErrorBox message={error} />
      <div className="flex items-center gap-3">
        <ActionButton primary onClick={() => void stamp()}>{busy ? "Stamping…" : `Stamp ${files.length || ""} photo${files.length === 1 ? "" : "s"}`}</ActionButton>
        {status && <p className="text-sm text-emerald-300">{status}</p>}
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        This writes the standard Artist, Copyright, and Description EXIF tags into copies of your JPEGs — the
        metadata stock sites, editors, and rights tools actually read. It is a label, not a lock: pair it with a
        visible watermark for anything public.
      </p>
    </div>
  );
}

// --------------------------------------------------- Print Size Calculator

const COMMON_DPI = [72, 150, 200, 300, 360];

export function PrintSizeCalculator() {
  const [widthPx, setWidthPx] = useState(6000);
  const [heightPx, setHeightPx] = useState(4000);
  const [dpi, setDpi] = useState(300);
  const [targetIn, setTargetIn] = useState(10);
  const size = useMemo(() => printSize2D(widthPx, heightPx, dpi), [widthPx, heightPx, dpi]);
  const needed = useMemo(() => pixelsForPrint(targetIn, dpi), [targetIn, dpi]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4">
        <Field label="Width (px)"><input type="number" min={1} className={inputClass + " w-32"} value={widthPx} onChange={(e) => setWidthPx(Number(e.target.value))} /></Field>
        <Field label="Height (px)"><input type="number" min={1} className={inputClass + " w-32"} value={heightPx} onChange={(e) => setHeightPx(Number(e.target.value))} /></Field>
        <Field label="DPI">
          <select className={selectClass} value={dpi} onChange={(e) => setDpi(Number(e.target.value))}>
            {COMMON_DPI.map((d) => <option key={d} value={d}>{d} dpi{d === 300 ? " (print standard)" : ""}</option>)}
          </select>
        </Field>
      </div>
      <StatGrid stats={[
        { label: "Print width", value: `${size.widthIn.toFixed(2)} in` },
        { label: "Print height", value: `${size.heightIn.toFixed(2)} in` },
        { label: "Width (cm)", value: size.widthCm.toFixed(1) },
        { label: "Height (cm)", value: size.heightCm.toFixed(1) },
        { label: "Megapixels", value: size.megapixels.toFixed(2) },
        { label: "Aspect ratio", value: `${(widthPx / Math.max(1, heightPx)).toFixed(3)} : 1` },
      ]} />
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Reverse: print width wanted (in)">
          <input type="number" min={0} step="0.5" className={inputClass + " w-36"} value={targetIn} onChange={(e) => setTargetIn(Number(e.target.value))} />
        </Field>
        <p className="pb-2 text-sm text-zinc-300">You need <strong className="font-mono text-white">{needed.toLocaleString()} px</strong> wide at {dpi} dpi.</p>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The rule: pixels ÷ DPI = inches. 300 dpi is the print-shop standard for anything viewed up close;
        big posters viewed from across a room look fine at 150 dpi, and billboards go far lower. Megapixels
        alone tell you nothing — it is pixels per inch on paper that decides sharpness.
      </p>
    </div>
  );
}

// --------------------------------------------------------- Depth of Field

export function DepthOfField() {
  const [focal, setFocal] = useState(50);
  const [fNumber, setFNumber] = useState(2.8);
  const [distance, setDistance] = useState(3);
  const [coc, setCoc] = useState(SENSOR_COC[0].cocMm);
  const result = useMemo(() => depthOfField(focal, fNumber, distance, coc), [focal, fNumber, distance, coc]);
  const fmt = (m: number) => (m === Infinity ? "∞" : `${m.toFixed(2)} m`);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4">
        <Field label="Focal length (mm)"><input type="number" min={1} className={inputClass + " w-28"} value={focal} onChange={(e) => setFocal(Number(e.target.value))} /></Field>
        <Field label="Aperture (f/)"><input type="number" min={0.7} step="0.1" className={inputClass + " w-28"} value={fNumber} onChange={(e) => setFNumber(Number(e.target.value))} /></Field>
        <Field label="Focus distance (m)"><input type="number" min={0.1} step="0.1" className={inputClass + " w-28"} value={distance} onChange={(e) => setDistance(Number(e.target.value))} /></Field>
        <Field label="Sensor">
          <select className={selectClass} value={coc} onChange={(e) => setCoc(Number(e.target.value))}>
            {SENSOR_COC.map((s) => <option key={s.id} value={s.cocMm}>{s.label}</option>)}
          </select>
        </Field>
      </div>
      <StatGrid stats={[
        { label: "Near limit", value: fmt(result.nearM) },
        { label: "Far limit", value: fmt(result.farM) },
        { label: "Total DoF", value: fmt(result.totalM) },
        { label: "Hyperfocal", value: fmt(result.hyperfocalM) },
      ]} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Focus at the hyperfocal distance and everything from half that distance to infinity is acceptably
        sharp — the landscape shooter&apos;s shortcut. Depth of field is roughly one-third in front of your
        focus point and two-thirds behind it, and it shrinks fast as you get closer.
      </p>
    </div>
  );
}

// ------------------------------------------------------ ND Filter Calculator

const BASE_SHUTTERS = [1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4];

export function NdFilterCalculator() {
  const [base, setBase] = useState(1 / 250);
  const [stops, setStops] = useState(10);
  const result = useMemo(() => ndFilter(base, stops), [base, stops]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4">
        <Field label="Shutter without filter">
          <select className={selectClass} value={base} onChange={(e) => setBase(Number(e.target.value))}>
            {BASE_SHUTTERS.map((s) => <option key={s} value={s}>{formatShutter(s)}</option>)}
          </select>
        </Field>
        <Field label={`ND strength — ${stops} stops (ND${Math.round(Math.pow(2, stops))})`}>
          <input type="range" min={1} max={16} value={stops} onChange={(e) => setStops(Number(e.target.value))} className="w-56 accent-cyan-400" aria-label="ND stops" />
        </Field>
      </div>
      <StatGrid stats={[
        { label: "New shutter", value: result.formatted },
        { label: "Seconds", value: result.seconds < 60 ? result.seconds.toFixed(2) : result.seconds.toFixed(0) },
        { label: "Filter factor", value: `${Math.pow(2, stops)}×` },
        { label: "Common name", value: stops === 3 ? "ND8" : stops === 6 ? "ND64" : stops === 10 ? "ND1000" : `ND${Math.round(Math.pow(2, stops))}` },
      ]} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Every stop halves the light, so the shutter time doubles. A 10-stop ND1000 turns 1/250s into 4 seconds —
        enough to blur water and crowds away in broad daylight. Cheap variable NDs can add a dark X across the
        frame at wide angles; fixed filters avoid it.
      </p>
    </div>
  );
}

// -------------------------------------------------------------- Rule of 500

export function Rule500() {
  const [focal, setFocal] = useState(24);
  const [crop, setCrop] = useState(1);
  const seconds = useMemo(() => rule500(focal, crop), [focal, crop]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4">
        <Field label="Focal length (mm)"><input type="number" min={1} className={inputClass + " w-28"} value={focal} onChange={(e) => setFocal(Number(e.target.value))} /></Field>
        <Field label="Sensor">
          <select className={selectClass} value={crop} onChange={(e) => setCrop(Number(e.target.value))}>
            <option value={1}>Full frame (1×)</option>
            <option value={1.5}>APS-C Nikon/Sony (1.5×)</option>
            <option value={1.6}>APS-C Canon (1.6×)</option>
            <option value={2}>Micro Four Thirds (2×)</option>
          </select>
        </Field>
      </div>
      <StatGrid stats={[
        { label: "Max exposure", value: `${seconds.toFixed(1)}s` },
        { label: "Effective focal", value: `${(focal * crop).toFixed(0)} mm` },
        { label: "Safe choice", value: formatShutter(Math.floor(seconds)) },
      ]} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        500 ÷ (focal length × crop factor) = the longest exposure before Earth&apos;s rotation smears stars into
        trails. It is the simple version of the NPF rule, which also weighs in aperture, pixel pitch, and where
        in the sky you point — on a modern high-resolution sensor, treat this number as an upper bound and
        check a test frame at 100%.
      </p>
    </div>
  );
}

// --------------------------------------------------------------- Golden Hour

function fmtTime(d: Date | null): string {
  return d ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—";
}

export function GoldenHour() {
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [lat, setLat] = useState(41.88);
  const [lon, setLon] = useState(-87.63);
  const [geoMsg, setGeoMsg] = useState("");
  const times = useMemo(() => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return sunTimes(new Date(Date.UTC(y, (m || 1) - 1, d || 1)), lat, lon);
  }, [dateStr, lat, lon]);

  function useLocation() {
    if (!navigator.geolocation) {
      setGeoMsg("Geolocation is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setLon(Math.round(pos.coords.longitude * 10000) / 10000);
        setGeoMsg("Location set from your device — it was used only for this calculation and not sent anywhere.");
      },
      () => setGeoMsg("Location permission was denied. Enter coordinates manually instead.")
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Date"><input type="date" className={inputClass + " w-44"} value={dateStr} onChange={(e) => setDateStr(e.target.value)} /></Field>
        <Field label="Latitude"><input type="number" step="0.0001" className={inputClass + " w-32"} value={lat} onChange={(e) => setLat(Number(e.target.value))} /></Field>
        <Field label="Longitude"><input type="number" step="0.0001" className={inputClass + " w-32"} value={lon} onChange={(e) => setLon(Number(e.target.value))} /></Field>
        <ActionButton onClick={useLocation}>Use my location</ActionButton>
      </div>
      {geoMsg && <p className="text-sm text-zinc-400">{geoMsg}</p>}
      <StatGrid stats={[
        { label: "Blue hour (AM)", value: `${fmtTime(times.blueHourMorning.start)} – ${fmtTime(times.blueHourMorning.end)}` },
        { label: "Sunrise", value: fmtTime(times.sunrise) },
        { label: "Golden hour (AM)", value: `${fmtTime(times.goldenHourMorning.start)} – ${fmtTime(times.goldenHourMorning.end)}` },
        { label: "Solar noon", value: fmtTime(times.solarNoon) },
        { label: "Golden hour (PM)", value: `${fmtTime(times.goldenHourEvening.start)} – ${fmtTime(times.goldenHourEvening.end)}` },
        { label: "Sunset", value: fmtTime(times.sunset) },
        { label: "Blue hour (PM)", value: `${fmtTime(times.blueHourEvening.start)} – ${fmtTime(times.blueHourEvening.end)}` },
      ]} />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Golden hour is the window when the sun sits between the horizon and about 6° up: light goes warm,
        shadows stretch, and skin looks great. Blue hour follows (or precedes) it, when the sun is 4–6° below
        the horizon and the sky turns deep cobalt. Times use the standard NOAA solar approximation and your
        device&apos;s timezone — expect accuracy within a few minutes.
      </p>
    </div>
  );
}

// ---------------------------------------------------------- Batch Rename EXIF

interface RenameRow { file: File; date: Date; newName: string }

export function BatchRenameExif() {
  const [pattern, setPattern] = useState("{date}_{time}_{index}");
  const [rows, setRows] = useState<RenameRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handle(files: File[]) {
    setError(null);
    setBusy(true);
    try {
      const piexif = await loadPiexif();
      const out: RenameRow[] = [];
      let i = 0;
      for (const file of files) {
        i++;
        let date = new Date(file.lastModified);
        try {
          const dataUrl = await readAsDataURL(file);
          const exif = piexif.load(dataUrl);
          const parsed = parseExifDate(exif?.Exif?.["36867"]) ?? parseExifDate(exif?.["0th"]?.["306"]);
          if (parsed) date = parsed;
        } catch {
          /* fall back to file date */
        }
        const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : ".jpg";
        const newName = applyRenamePattern(pattern, renameParts(date, i, file.name)) + ext.toLowerCase();
        out.push({ file, date, newName });
      }
      setRows(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read those files.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadAll() {
    const files: Record<string, Uint8Array> = {};
    for (const row of rows) {
      files[row.newName] = new Uint8Array(await row.file.arrayBuffer());
    }
    downloadZip(files, "renamed-photos.zip");
  }

  return (
    <div className="space-y-5">
      <Field label="JPEG photos (batch)">
        <input type="file" accept="image/jpeg" multiple className={fileInputClass} onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length) void handle(fs); }} />
      </Field>
      <Field label="Name pattern — tokens: {date} {time} {index} {name}">
        <input className={inputClass + " font-mono"} value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} />
      </Field>
      <ErrorBox message={error} />
      {busy && <p className="text-sm text-zinc-400">Reading EXIF dates…</p>}
      {rows.length > 0 && (
        <>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-1.5 font-mono text-xs text-zinc-400">{r.file.name}</td>
                    <td className="px-3 py-1.5 text-zinc-500">→</td>
                    <td className="px-3 py-1.5 font-mono text-xs text-zinc-100">{r.newName}</td>
                    <td className="px-3 py-1.5 font-mono text-xs text-zinc-500">{r.date.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-zinc-400">Pattern changed? Re-select the files to re-apply it, then download.</p>
          <ActionButton primary onClick={() => void downloadAll()}>Download renamed ZIP ({rows.length})</ActionButton>
        </>
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        Names come from each photo&apos;s EXIF DateTimeOriginal — the moment the shutter fired, not the moment
        the file was copied. Photos without EXIF dates fall back to the file&apos;s modified date. Originals are
        never touched; renamed copies arrive in one ZIP.
      </p>
    </div>
  );
}

// ------------------------------------------------------------- Contact Sheet

export function ContactSheet() {
  const [images, setImages] = useState<{ name: string; img: HTMLImageElement }[]>([]);
  const [columns, setColumns] = useState(4);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  async function handle(files: File[]) {
    setError(null);
    try {
      const loaded: { name: string; img: HTMLImageElement }[] = [];
      for (const file of files) {
        const url = URL.createObjectURL(file);
        loaded.push({ name: file.name, img: await loadImageEl(url) });
      }
      setImages(loaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load those images.");
    }
  }

  function draw() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !images.length) return;
    const cellW = 400;
    const cellH = 300;
    const labelH = 34;
    const cols = Math.max(1, Math.min(columns, images.length));
    const rowsCount = Math.ceil(images.length / cols);
    canvas.width = cols * cellW;
    canvas.height = rowsCount * (cellH + labelH);
    ctx.fillStyle = "#111118";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach((entry, i) => {
      const x = (i % cols) * cellW;
      const y = Math.floor(i / cols) * (cellH + labelH);
      const scale = Math.min(cellW / entry.img.naturalWidth, cellH / entry.img.naturalHeight);
      const w = entry.img.naturalWidth * scale;
      const h = entry.img.naturalHeight * scale;
      ctx.drawImage(entry.img, x + (cellW - w) / 2, y + (cellH - h) / 2, w, h);
      ctx.fillStyle = "#e4e4e7";
      ctx.font = '13px "Geist", sans-serif';
      ctx.textAlign = "center";
      const name = entry.name.length > 44 ? entry.name.slice(0, 41) + "…" : entry.name;
      ctx.fillText(name, x + cellW / 2, y + cellH + 22);
      ctx.textAlign = "left";
    });
  }

  return (
    <div className="space-y-5">
      <Field label="Images">
        <input type="file" accept="image/*" multiple className={fileInputClass} onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length) void handle(fs); }} />
      </Field>
      <div className="flex flex-wrap items-end gap-4">
        <Field label={`Columns — ${columns}`}>
          <input type="range" min={1} max={8} value={columns} onChange={(e) => setColumns(Number(e.target.value))} className="w-44 accent-cyan-400" aria-label="Columns" />
        </Field>
        <ActionButton primary onClick={draw}>Build contact sheet</ActionButton>
        <ActionButton onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, "contact-sheet.png"), "image/png")}>Download PNG</ActionButton>
        <ActionButton onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, "contact-sheet.jpg"), "image/jpeg", 0.92)}>Download JPG</ActionButton>
      </div>
      <ErrorBox message={error} />
      {images.length > 0 && <p className="text-sm text-zinc-400">{images.length} image{images.length === 1 ? "" : "s"} loaded. Build the sheet, check it below, then download.</p>}
      <canvas ref={canvasRef} width={800} height={600} className="w-full rounded-lg border border-line bg-void" aria-label="Contact sheet preview" />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The digital version of the film-era proof sheet: every frame on one page, filenames underneath, so a
        client (or future you) can circle picks fast. Cells are 400×300 in the export regardless of how small
        the preview looks.
      </p>
    </div>
  );
}

// ------------------------------------------------------- Before/After Slider

export function BeforeAfterSlider() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [pos, setPos] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  function setFromFile(which: "before" | "after", file: File) {
    const url = URL.createObjectURL(file);
    if (which === "before") setBefore(url);
    else setAfter(url);
  }

  function handleMove(clientX: number) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPos(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  }

  async function exportComposite() {
    if (!before || !after) return;
    const [b, a] = await Promise.all([loadImageEl(before), loadImageEl(after)]);
    const canvas = document.createElement("canvas");
    canvas.width = b.naturalWidth;
    canvas.height = b.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(b, 0, 0);
    const splitX = (pos / 100) * canvas.width;
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, canvas.width - splitX, canvas.height);
    ctx.clip();
    ctx.drawImage(a, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(splitX - 2, 0, 4, canvas.height);
    canvas.toBlob((blob) => blob && downloadBlob(blob, "before-after.png"), "image/png");
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Before image">
          <input type="file" accept="image/*" className={fileInputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFromFile("before", f); }} />
        </Field>
        <Field label="After image">
          <input type="file" accept="image/*" className={fileInputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFromFile("after", f); }} />
        </Field>
      </div>
      {before && after ? (
        <div
          ref={containerRef}
          className="relative w-full cursor-ew-resize touch-none select-none overflow-hidden rounded-lg border border-line"
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); handleMove(e.clientX); }}
          onPointerMove={(e) => { if (e.buttons > 0) handleMove(e.clientX); }}
          role="slider"
          aria-label="Before and after comparison position"
          aria-valuenow={Math.round(pos)}
          aria-valuemin={0}
          aria-valuemax={100}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 2));
            if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 2));
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={before} alt="Before" className="block w-full" draggable={false} />
          <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={after} alt="After" className="block h-full w-full object-cover" draggable={false} />
          </div>
          <div className="absolute inset-y-0 w-1 bg-white shadow-[0_0_12px_rgba(0,0,0,0.7)]" style={{ left: `calc(${pos}% - 2px)` }} />
          <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-0.5 font-display text-xs text-white">Before</span>
          <span className="absolute right-3 top-3 rounded bg-black/60 px-2 py-0.5 font-display text-xs text-white">After</span>
        </div>
      ) : (
        <p className="text-sm text-zinc-400">Pick both images to start comparing. Drag (or use arrow keys) to move the divider.</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="w-56 accent-cyan-400" aria-label="Slider position" />
        <span className="font-mono text-sm text-zinc-300">{Math.round(pos)}%</span>
        <ActionButton onClick={() => void exportComposite()}>Export composite PNG</ActionButton>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        The honest way to show an edit: same frame, one divider, no cherry-picked crops. Export bakes the
        current split into a single PNG at the before image&apos;s full resolution.
      </p>
    </div>
  );
}

// ------------------------------------------------------------ Comp Card Maker

const CARD_W = 1500; // 5 in @ 300 dpi
const CARD_H = 2100; // 7 in @ 300 dpi

export function CompCardMaker() {
  const [name, setName] = useState("");
  const [stats, setStats] = useState({ height: "", bust: "", waist: "", hips: "", shoes: "", eyes: "", hair: "" });
  const [contact, setContact] = useState("");
  const [photos, setPhotos] = useState<(HTMLImageElement | null)[]>([null, null, null, null]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  function setPhoto(i: number, file: File) {
    const url = URL.createObjectURL(file);
    void loadImageEl(url).then((img) => {
      setPhotos((prev) => prev.map((p, j) => (j === i ? img : p)));
    });
  }

  function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  function draw() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const margin = 60;
    // Hero photo: top ~55%
    const heroH = 1080;
    if (photos[0]) drawCover(ctx, photos[0], margin, margin, CARD_W - margin * 2, heroH);
    else { ctx.fillStyle = "#e4e4e7"; ctx.fillRect(margin, margin, CARD_W - margin * 2, heroH); }
    // Three small photos in a row
    const smallY = margin + heroH + 36;
    const smallH = 430;
    const gap = 30;
    const smallW = (CARD_W - margin * 2 - gap * 2) / 3;
    for (let i = 0; i < 3; i++) {
      const x = margin + i * (smallW + gap);
      const img = photos[i + 1];
      if (img) drawCover(ctx, img, x, smallY, smallW, smallH);
      else { ctx.fillStyle = "#e4e4e7"; ctx.fillRect(x, smallY, smallW, smallH); }
    }
    // Name + stats
    const textY = smallY + smallH + 110;
    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.font = '700 92px "Geist", sans-serif';
    ctx.fillText(name || "Your Name", CARD_W / 2, textY);
    ctx.font = '400 44px "Geist", sans-serif';
    ctx.fillStyle = "#3f3f46";
    const parts = [
      stats.height && `Height ${stats.height}`,
      stats.bust && `Bust ${stats.bust}`,
      stats.waist && `Waist ${stats.waist}`,
      stats.hips && `Hips ${stats.hips}`,
      stats.shoes && `Shoes ${stats.shoes}`,
      stats.eyes && `Eyes ${stats.eyes}`,
      stats.hair && `Hair ${stats.hair}`,
    ].filter(Boolean);
    ctx.fillText(parts.join("   ·   ") || "Height · Bust · Waist · Hips · Shoes · Eyes · Hair", CARD_W / 2, textY + 84);
    if (contact) {
      ctx.font = '400 40px "Geist", sans-serif';
      ctx.fillStyle = "#52525b";
      ctx.fillText(contact, CARD_W / 2, textY + 156);
    }
    ctx.textAlign = "left";
  }

  const statField = (key: keyof typeof stats, label: string) => (
    <Field key={key} label={label}>
      <input className={inputClass} value={stats[key]} onChange={(e) => setStats((s) => ({ ...s, [key]: e.target.value }))} />
    </Field>
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {(["Hero photo", "Photo 2", "Photo 3", "Photo 4"] as const).map((label, i) => (
          <Field key={label} label={label}>
            <input type="file" accept="image/*" className={fileInputClass} onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(i, f); }} />
          </Field>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Stage / model name" /></Field>
        {statField("height", "Height")}
        {statField("bust", "Bust / chest")}
        {statField("waist", "Waist")}
        {statField("hips", "Hips")}
        {statField("shoes", "Shoe size")}
        {statField("eyes", "Eye color")}
        {statField("hair", "Hair color")}
      </div>
      <Field label="Contact (agency, email, or phone)">
        <input className={inputClass} value={contact} onChange={(e) => setContact(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <ActionButton primary onClick={draw}>Render card</ActionButton>
        <ActionButton onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, "comp-card.png"), "image/png")}>Download PNG</ActionButton>
        <ActionButton onClick={() => window.print()}>Print</ActionButton>
      </div>
      <canvas ref={canvasRef} width={CARD_W} height={CARD_H} className="mx-auto w-full max-w-sm rounded-lg border border-line bg-white" aria-label="Comp card preview, 5 by 7 inches at 300 dpi" />
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
        A comp card (zed card) is a model&apos;s business card: one strong hero shot, three supporting frames,
        stats, and contact — nothing else. The canvas is a true 5×7 in at 300 dpi (1500×2100), so the PNG goes
        straight to a print shop. Render after every change to refresh the preview.
      </p>
    </div>
  );
}

// --------------------------------------------------- Model Release Generator

export function ModelReleaseGenerator() {
  const [form, setForm] = useState({
    model: "",
    photographer: "",
    shootDate: new Date().toISOString().slice(0, 10),
    compensation: "",
    usage: "portfolio, website, and social media promotion",
    location: "",
  });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const text = useMemo(() => {
    const model = form.model || "[Model Name]";
    const photographer = form.photographer || "[Photographer Name]";
    return `MODEL RELEASE AGREEMENT

This Model Release ("Release") is entered into on ${form.shootDate} between:

Model: ${model}
Photographer: ${photographer}
${form.location ? `Shoot location: ${form.location}\n` : ""}
In consideration of the compensation described below, the Model grants the Photographer the following rights:

1. GRANT OF RIGHTS. The Model irrevocably grants the Photographer, and the Photographer's licensees, successors, and assigns, the right to photograph, record, and use images and recordings of the Model made on the shoot date above (the "Images") for the following uses: ${form.usage}.

2. SCOPE. This grant includes the right to edit, crop, retouch, and combine the Images with other material, and to publish them in any medium now known or later developed, without further approval from the Model.

3. COMPENSATION. The Model acknowledges receipt of the following consideration, which the Model agrees is full payment for the rights granted: ${form.compensation || "[Describe compensation — payment, TFP images, or other]"}

4. RELEASE. The Model releases the Photographer from any claims arising out of the use of the Images as permitted by this Release, including claims for defamation or invasion of privacy, except for uses that are defamatory on their face.

5. AGE. The Model represents that they are at least 18 years of age (or, if not, a parent or legal guardian has signed below).

6. ENTIRE AGREEMENT. This Release is the entire agreement between the parties regarding the Images and may only be changed in a signed writing.

Signed:

Model: ______________________________  Date: ____________
Print name: ${model}

Photographer: ______________________________  Date: ____________
Print name: ${photographer}

Parent / guardian (if Model is under 18): ______________________________  Date: ____________

Note: This is a plain-language template, not legal advice. For commercial campaigns, paid advertising, or anything sensitive, have a local attorney review it before you rely on it.`;
  }, [form]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Model name"><input className={inputClass} value={form.model} onChange={set("model")} /></Field>
        <Field label="Photographer name"><input className={inputClass} value={form.photographer} onChange={set("photographer")} /></Field>
        <Field label="Shoot date"><input type="date" className={inputClass} value={form.shootDate} onChange={set("shootDate")} /></Field>
        <Field label="Shoot location (optional)"><input className={inputClass} value={form.location} onChange={set("location")} /></Field>
        <Field label="Compensation"><input className={inputClass} value={form.compensation} onChange={set("compensation")} placeholder="$250 / TFP — 10 retouched images…" /></Field>
        <Field label="Usage scope"><input className={inputClass} value={form.usage} onChange={set("usage")} /></Field>
      </div>
      <textarea readOnly value={text} rows={24} className={textareaClass + " bg-void"} aria-label="Generated model release" />
      <div className="flex flex-wrap gap-2">
        <CopyButton text={text} label="Copy release" />
        <ActionButton primary onClick={() => {
          const blob = new Blob([text], { type: "text/plain" });
          downloadBlob(blob, "model-release.txt");
        }}>Download .txt</ActionButton>
        <ActionButton onClick={() => window.print()}>Print</ActionButton>
      </div>
      <p className="text-sm text-zinc-500">Keep usage scope honest and specific — “all uses forever” releases get challenged; a clear, limited grant is the one that holds up and the one models will actually sign.</p>
    </div>
  );
}
