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
];

const FONTS: Dep[] = [
  { name: "Geist", version: "—", license: "SIL Open Font License 1.1", role: "Body typeface (Vercel)" },
  { name: "JetBrains Mono", version: "—", license: "SIL Open Font License 1.1", role: "Display and code typeface (JetBrains)" },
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
