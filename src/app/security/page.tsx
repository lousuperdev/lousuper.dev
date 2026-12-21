import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, LegalSection, LegalList } from "@/components/Legal";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Security — lousuper.dev",
  description:
    "How to report a vulnerability in lousuper.dev: where to send it, what to expect back, and a plain safe-harbor promise for good-faith research.",
};

const linkClass =
  "text-cyan-300 underline decoration-cyan-300/40 underline-offset-2 transition hover:text-cyan-200";

export default function SecurityPage() {
  return (
    <LegalShell
      title="Security"
      updated="December 20, 2026"
      intro="Found a vulnerability? Thank you — genuinely. This page is the human-readable half of our responsible-disclosure setup; the machine-readable half is the security.txt file every scanner looks for. The two agree, and where anything is unclear, this page is the one to trust."
    >
      <LegalSection heading="How to report">
        <p>
          Email the details to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
            {CONTACT_EMAIL}
          </a>{" "}
          with “Security” in the subject line. The same contact is published in{" "}
          <a href="/.well-known/security.txt" className={linkClass}>
            /.well-known/security.txt
          </a>{" "}
          (valid through December 31, 2027). Helpful reports include what you found, where, how to
          reproduce it, and what an attacker could actually do with it — a short proof of concept
          is worth a page of speculation.
        </p>
      </LegalSection>

      <LegalSection heading="What to expect">
        <LegalList
          items={[
            "An acknowledgment as fast as a one-person operation can manage — security mail jumps the queue, and silence never means your report was ignored.",
            "An honest assessment: if it's a real issue, we'll say so, fix it, and credit you here if you'd like. If it isn't, we'll explain why, specifically.",
            "No legal threats, ever, for good-faith research that follows this page. Testing our site to help secure it is welcome, full stop.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Scope">
        <p>
          In scope: lousuper.dev and its subdomains, including the public API and the services we
          run ourselves (chat, office, stats). Out of scope: third-party providers and platforms
          (report those to their owners), social engineering of anyone, denial-of-service testing,
          and automated scanning at a volume that degrades the site for everyone else. Please use
          your own accounts and data, and stop at the proof — if you can see a path into someone
          else&apos;s data, demonstrating the path exists is enough.
        </p>
      </LegalSection>

      <LegalSection heading="Coordinated disclosure">
        <p>
          Give us a reasonable window to fix a confirmed issue before publishing details — 90 days
          is the customary ask, and most fixes here land far faster. If we go quiet, a nudge to the
          same address is fair game. We&apos;d rather be embarrassed by a published write-up than
          protected by silence, but we&apos;d rather fix it first than either.
        </p>
      </LegalSection>

      <LegalSection heading="A note on how this site is built">
        <p>
          Most of lousuper.dev runs entirely in the visitor&apos;s browser, which removes whole
          categories of findings (there is no uploaded-file store to poke at, and no account
          database to exfiltrate). The parts that do run server-side are small, and the{" "}
          <Link href="/privacy" className={linkClass}>
            privacy page
          </Link>{" "}
          maps them honestly. Findings about the self-hosting recipes belong upstream with those
          projects — but tell us anyway, and we&apos;ll pass them along and update our guidance.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
