// PDF helpers using pdf-lib (MIT) and pdfjs-dist (Apache-2.0). Browser only.
import { PDFDocument, degrees } from "pdf-lib";

async function load(file: File) { return PDFDocument.load(await file.arrayBuffer()); }

/** Translate pdf-lib's raw parse failures into plain English. Anything
 *  else passes through untouched. */
export function friendlyPdfError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/Failed to parse PDF document|No PDF header|Invalid PDF/i.test(msg)) {
    return "That file couldn't be read as a PDF — it may be corrupt, empty, or not a PDF at all.";
  }
  return msg;
}
export async function mergePdfs(files: File[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const f of files) { const doc = await load(f); const pages = await out.copyPages(doc, doc.getPageIndices()); pages.forEach(p => out.addPage(p)); }
  return out.save();
}
export async function splitPdf(file: File, pageIndices: number[]): Promise<Uint8Array> {
  const doc = await load(file); const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, pageIndices.length ? pageIndices : doc.getPageIndices()); pages.forEach(p => out.addPage(p));
  return out.save();
}
export async function rotatePdf(file: File, deg: number, pageIndices?: number[]): Promise<Uint8Array> {
  const doc = await load(file); const idx = pageIndices && pageIndices.length ? pageIndices : doc.getPageIndices();
  idx.forEach(i => { const p = doc.getPage(i); p.setRotation(degrees((p.getRotation().angle + deg) % 360)); });
  return doc.save();
}
export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const img = f.type.includes("png") ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const page = doc.addPage([img.width, img.height]); page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }
  return doc.save();
}
export async function compressPdf(file: File): Promise<{ data: Uint8Array; before: number; after: number }> {
  const doc = await load(file); const data = await doc.save({ useObjectStreams: true });
  return { data, before: file.size, after: data.length };
}
export async function pdfPageCount(file: File): Promise<number> { const d = await load(file); return d.getPageCount(); }
export async function pdfToImages(file: File, scale = 1.5): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (pdfjs as any).GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const data = await file.arrayBuffer();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdf = await (pdfjs as any).getDocument({ data }).promise;
  const urls: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i); const vp = page.getViewport({ scale });
    const canvas = document.createElement("canvas"); canvas.width = vp.width; canvas.height = vp.height;
    const ctx = canvas.getContext("2d"); if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    urls.push(canvas.toDataURL("image/png"));
  }
  return urls;
}
export function downloadBytes(data: Uint8Array, filename: string, mime = "application/pdf") {
  const blob = new Blob([data.buffer as ArrayBuffer], { type: mime }); const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
