import type { Metadata } from "next";
import { LegalShell, LegalSection } from "@/components/Legal";

export const metadata: Metadata = {
  title: "Open-Source Licenses — lousuper.dev",
  description: "The open-source software lousuper.dev is built with, and the licenses it ships under.",
};

interface Dep {
  name: string;
  version: string;
  license: string;
  role: string;
}

const RUNTIME: Dep[] = [
  { name: "Next.js", version: "16.5.3", license: "MIT", role: "Framework — routing, rendering, and the API endpoints" },
  { name: "React", version: "19.3.1", license: "MIT", role: "UI library" },
  { name: "React DOM", version: "19.3.1", license: "MIT", role: "React's browser renderer" },
  { name: "DOMPurify", version: "3.5.2", license: "Apache-2.0 (dual-licensed MPL-2.0 OR Apache-2.0; used under Apache-2.0)", role: "HTML sanitization for rendered Markdown" },
  { name: "marked", version: "18.4.2", license: "MIT", role: "Markdown parsing" },
  { name: "qrcode", version: "1.5.4", license: "MIT", role: "QR code generation" },
  { name: "pdf-lib", version: "1.17.1", license: "MIT", role: "PDF merge, split, rotate, create — the Everyday PDF suite" },
  { name: "pdfjs-dist (PDF.js)", version: "4.10.38", license: "Apache-2.0", role: "Rendering PDF pages to images in the browser (Mozilla)" },
  { name: "fflate", version: "0.8.4", license: "MIT", role: "Zip creation/extraction and gzip/deflate compression" },
  { name: "@ffmpeg/ffmpeg", version: "0.12.15", license: "MIT", role: "JavaScript wrapper that drives the FFmpeg WebAssembly core; its unmodified browser build is served from this site's own static files" },
  { name: "@ffmpeg/util", version: "0.12.2", license: "MIT", role: "Helpers for the FFmpeg wrapper" },
  { name: "@ffmpeg/core (FFmpeg)", version: "0.12.10", license: "GPL-2.0-or-later", role: "FFmpeg compiled to WebAssembly — video/audio tools. Served unmodified from this site's own static files; FFmpeg source is available at https://ffmpeg.org/download.html and the wasm build at https://github.com/ffmpegwasm/ffmpeg-core" },
  { name: "piexifjs", version: "1.0.6", license: "MIT", role: "Reading and writing EXIF data in JPEG photos (Studio)" },
  { name: "heic2any", version: "0.0.4", license: "MIT", role: "HEIC/HEIF photo decoding in the browser (Studio)" },
  { name: "libheif", version: "bundled with heic2any", license: "LGPL-3.0-or-later", role: "The HEIF decoder inside heic2any, used unmodified; source at https://github.com/strukturag/libheif" },
  { name: "tesseract.js", version: "6.0.1", license: "Apache-2.0", role: "OCR engine (Tesseract) running in the browser — worker, core, and English data are self-hosted on this site" },
  { name: "tessdata_fast (eng)", version: "4.x", license: "Apache-2.0", role: "English OCR language data for Tesseract" },
  { name: "monaco-editor", version: "0.52.2", license: "MIT", role: "The code editor in the Code Lab (Microsoft); self-hosted from this site" },
  { name: "@monaco-editor/react", version: "4.7.0", license: "MIT", role: "React bindings for the Monaco editor" },
  { name: "brotli-wasm", version: "3.0.1", license: "Apache-2.0", role: "Brotli compression for the Compression Lab arena" },
  { name: "zstd-codec", version: "0.1.5", license: "MIT", role: "Zstandard compression for the Compression Lab arena" },
  { name: "sql.js", version: "1.13.0", license: "MIT", role: "SQLite compiled to WebAssembly for the SQL Playground; SQLite itself is public domain" },
  { name: "blockly", version: "12.3.1", license: "Apache-2.0", role: "Drag-and-drop block coding in the Code Lab (Google)" },
  { name: "acorn", version: "8.15.0", license: "MIT", role: "JavaScript parser behind the AST Explorer and Code Examiner" },
  { name: "esbuild-wasm", version: "0.25.12", license: "MIT", role: "Transpiles JSX/TypeScript in the browser for the React Playground; its unmodified browser build and wasm binary are self-hosted on this site" },
  { name: "ESLint", version: "10.17.0", license: "MIT", role: "The Linter class powers the Code Examiner's JavaScript findings, in your browser" },
];

const LOADED_ON_DEMAND: Dep[] = [
  { name: "Pyodide (CPython)", version: "0.27.7", license: "MPL-2.0 (CPython itself: PSF License)", role: "Python in the browser for the Code Lab. The one runtime lousuper.dev loads from a CDN (jsDelivr) instead of self-hosting, because of its size; your code is never sent anywhere — it runs in a Web Worker on your device" },
  { name: "NumPy", version: "Pyodide package", license: "BSD-3-Clause", role: "Optional scientific package for the Python studio, loaded on demand from the same jsDelivr CDN as Pyodide" },
  { name: "pandas", version: "Pyodide package", license: "BSD-3-Clause", role: "Optional scientific package for the Python studio, loaded on demand" },
  { name: "matplotlib", version: "Pyodide package", license: "Matplotlib License (BSD-style, PSF-based)", role: "Optional plotting package for the Python studio, loaded on demand" },
];

const BUILD: Dep[] = [
  { name: "Tailwind CSS", version: "4.3.3", license: "MIT", role: "Styling" },
  { name: "TypeScript", version: "5.9.3", license: "Apache-2.0", role: "Language and type checking" },
  { name: "ESLint", version: "10.17.0", license: "MIT", role: "Linting" },
  { name: "eslint-config-next", version: "16.5.3", license: "MIT", role: "Next.js lint rules" },
  { name: "Vitest", version: "3.2.7", license: "MIT", role: "Test runner" },
  { name: "@types/node", version: "20.19.43", license: "MIT", role: "Node.js type definitions" },
  { name: "@types/react", version: "19.3.4", license: "MIT", role: "React type definitions" },
  { name: "@types/react-dom", version: "19.3.0", license: "MIT", role: "React DOM type definitions" },
  { name: "@types/qrcode", version: "1.5.6", license: "MIT", role: "qrcode type definitions" },
  { name: "js-yaml", version: "4.1.0", license: "MIT", role: "Validating the Stacks docker-compose files in the test suite" },
  { name: "@types/js-yaml", version: "4.0.9", license: "MIT", role: "js-yaml type definitions" },
  { name: "@types/sql.js", version: "1.4.9", license: "MIT", role: "sql.js type definitions" },
];

const FONTS: Dep[] = [
  { name: "Geist", version: "—", license: "SIL Open Font License 1.1", role: "Body typeface (Vercel)" },
  { name: "JetBrains Mono", version: "—", license: "SIL Open Font License 1.1", role: "Display and code typeface (JetBrains)" },
  { name: "Atkinson Hyperlegible", version: "—", license: "SIL Open Font License 1.1", role: "Legibility-first typeface in the Readability Reader (Braille Institute); self-hosted" },
];

function DepTable({ deps }: { deps: Dep[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-pane2 font-display text-[11px] uppercase tracking-wider text-zinc-300">
          <tr>
            <th className="px-3 py-2">Package</th>
            <th className="px-3 py-2">Version</th>
            <th className="px-3 py-2">License</th>
            <th className="px-3 py-2">Used for</th>
          </tr>
        </thead>
        <tbody>
          {deps.map((d) => (
            <tr key={d.name} className="odd:bg-field/60">
              <td className="px-3 py-2 font-mono text-zinc-100">{d.name}</td>
              <td className="px-3 py-2 font-mono text-zinc-400">{d.version}</td>
              <td className="px-3 py-2 text-zinc-200">{d.license}</td>
              <td className="px-3 py-2 text-zinc-400">{d.role}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LicensesPage() {
  return (
    <LegalShell
      title="Open-Source Licenses"
      updated="December 20, 2026"
      intro="lousuper.dev is built entirely on open-source software, and its own code is open source under the MIT License. This page is the attribution record: every direct dependency, its version, and the license it ships under."
    >
      <LegalSection heading="This site's own code">
        <p>
          The lousuper.dev codebase itself is released under the MIT License (see the LICENSE file in the project
          repository). You may use, copy, modify, and distribute it under those terms.
        </p>
      </LegalSection>
      <LegalSection heading="Runtime dependencies — shipped to your browser or run on the server">
        <DepTable deps={RUNTIME} />
      </LegalSection>
      <LegalSection heading="Build-time dependencies — used to develop and verify the site, not shipped">
        <DepTable deps={BUILD} />
      </LegalSection>
      <LegalSection heading="Loaded on demand — fetched by your browser only when a tool needs them">
        <DepTable deps={LOADED_ON_DEMAND} />
      </LegalSection>
      <LegalSection heading="Copyleft components, honored in the open">
        <p>
          Two components ship under copyleft licenses, and lousuper.dev honors their terms in the open: the
          FFmpeg WebAssembly core (GPL-2.0-or-later) behind the video tools, and libheif (LGPL-3.0-or-later)
          inside the HEIC converter. Both are served <strong>unmodified</strong>, straight from their upstream
          builds, and their source code is available from the projects linked in the table above — the GPL and
          LGPL exist to keep that code free for everyone, including you, and this site passes that freedom on
          untouched. Nothing on lousuper.dev is distributed under the AGPL, and no proprietary code ships here
          at all: every tool is an original implementation or built from the open-source components on this page.
        </p>
      </LegalSection>
      <LegalSection heading="Fonts">
        <DepTable deps={FONTS} />
      </LegalSection>
      <LegalSection heading="Full license texts">
        <p>
          The complete text of each license travels with its package in the project&apos;s dependency tree and in
          the public source repository. The MIT and Apache-2.0 licenses are permissive: they allow use, copying,
          and modification, provided their copyright and license notices are preserved — this page, and the notices
          inside each package, are how we preserve them. The SIL Open Font License permits using and embedding the
          fonts, with the fonts themselves remaining under the OFL.
        </p>
        <p>
          Transitive dependencies (the dependencies of our dependencies) are each distributed under their own
          open-source licenses, recorded in their respective packages. If you spot an attribution that looks wrong
          or missing, that is a bug — report it to{" "}
          <a href="mailto:lou@lousuper.dev" className="text-cyan-300 underline">lou@lousuper.dev</a> and it will be fixed.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
