import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, LegalSection, LegalList } from "@/components/Legal";

export const metadata: Metadata = {
  title: "Terms of Use — lousuper.dev",
  description: "The terms for using lousuper.dev: a free toolbox, provided as-is, that runs in your browser.",
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of Use"
      updated="December 20, 2026"
      intro="lousuper.dev is a free toolbox for people who build things. These terms are the whole deal between you and the site: keep it simple, keep it honest, and the tools stay free for everyone."
    >
      <LegalSection heading="The service">
        <p>
          lousuper.dev provides small software tools — formatters, calculators, analyzers, generators, and learning
          games — that run locally in your browser. There are no accounts, no subscriptions, and no paid tier. The
          catalog changes over time: tools are added, improved, and occasionally retired.
        </p>
      </LegalSection>
      <LegalSection heading="Provided as-is">
        <p>
          The tools are provided <strong className="text-zinc-100">&quot;as is&quot; and &quot;as available&quot;, without warranties of any kind</strong>,
          express or implied — including fitness for a particular purpose, accuracy of results, and non-infringement.
          A subnet calculator can be wrong; a formatter can have a bug. Verify anything that matters before you rely
          on it in production, in a contract, or anywhere else the answer has consequences.
        </p>
        <p>
          To the maximum extent permitted by law, lousuper.dev and its operator are not liable for any indirect,
          incidental, or consequential damages arising from use of the tools or the site.
        </p>
      </LegalSection>
      <LegalSection heading="Acceptable use">
        <p>Using the site means agreeing to the following:</p>
        <LegalList
          items={[
            "Use the tools for lawful work you are authorized to do.",
            "Security Lab tools are for defensive analysis only, under the rules on the Acceptable Use page.",
            "Do not attempt to disrupt the site, probe it for vulnerabilities without permission, or hammer its endpoints with automated traffic beyond normal use.",
            "Do not misrepresent the site's output as certified, audited, or professionally reviewed when it is not.",
          ]}
        />
        <p>
          The full acceptable-use rules live at <Link href="/acceptable-use" className="text-cyan-300 underline">/acceptable-use</Link>.
        </p>
      </LegalSection>
      <LegalSection heading="Your data">
        <p>
          Tools run in your browser: what you paste into them is processed on your machine and is not uploaded,
          stored, or reviewed by lousuper.dev. The few exceptions are labeled on their tool pages and described in
          the <Link href="/privacy" className="text-cyan-300 underline">Privacy Policy</Link>. Anything you generate with the tools is yours.
        </p>
      </LegalSection>
      <LegalSection heading="Open source">
        <p>
          The site&apos;s own code is open source under the MIT License, and the third-party software it builds on is
          listed with its licenses at <Link href="/licenses" className="text-cyan-300 underline">/licenses</Link>.
        </p>
      </LegalSection>
      <LegalSection heading="Tips">
        <p>
          The site may link to voluntary tip jars (for example Ko-fi or GitHub Sponsors). Tips are gifts: they buy
          nothing, unlock nothing, and create no obligation on either side.
        </p>
      </LegalSection>
      <LegalSection heading="Changes to these terms">
        <p>
          These terms may be updated as the site evolves. The &quot;last updated&quot; date at the top will change when they
          do, and the current version always lives at this address. Continuing to use the site after a change means
          accepting the updated terms.
        </p>
      </LegalSection>
      <LegalSection heading="Contact">
        <p>
          Questions about these terms: <a href="mailto:lou@lousuper.dev" className="text-cyan-300 underline">lou@lousuper.dev</a>.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
