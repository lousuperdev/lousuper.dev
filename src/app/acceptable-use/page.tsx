import type { Metadata } from "next";
import { LegalShell, LegalSection, LegalList } from "@/components/Legal";

export const metadata: Metadata = {
  title: "Acceptable Use — Security Lab — lousuper.dev",
  description: "The Security Lab is defensive-only: rules for using lousuper.dev's security tools on systems you own or are authorized to test.",
};

export default function AcceptableUsePage() {
  return (
    <LegalShell
      title="Acceptable Use — Security Lab"
      updated="December 20, 2026"
      intro="The Security Lab exists to help defenders understand, check, and harden their own systems. That purpose sets hard limits, and they are not decorative. By using any Security Lab tool, you agree to everything on this page."
    >
      <LegalSection heading="The one rule that matters most">
        <p>
          <strong className="text-zinc-100">
            Only analyze systems, accounts, networks, messages, and data that you own — or that you have explicit,
            documented authorization to test.
          </strong>{" "}
          &quot;I was just curious,&quot; &quot;it was publicly reachable,&quot; and &quot;their security was bad anyway&quot; are not
          authorization. If you would need permission to do it with other software, you need permission to do it
          with these tools.
        </p>
      </LegalSection>
      <LegalSection heading="What the Lab is for">
        <LegalList
          items={[
            "Understanding artifacts you legitimately hold: email headers from messages you received, logs from systems you run, hashes of files you possess.",
            "Hardening your own configurations: building Content Security Policies, checking password strength, reviewing indicators in your own incident data.",
            "Learning: how headers, hashes, and policies work, on data you are allowed to practice with.",
          ]}
        />
      </LegalSection>
      <LegalSection heading="What is prohibited">
        <LegalList
          items={[
            "Attacking, probing, scanning, or testing any system you do not own or lack written authorization to test.",
            "Credential attacks in any form: brute force, credential stuffing, password spraying, or generating wordlists aimed at accounts that are not yours.",
            "Creating or improving phishing content, malware, exploits, or evasion techniques.",
            "Extracting indicators or intelligence for the purpose of targeting a third party.",
            "Any use that violates applicable law, including unauthorized-access statutes such as the CFAA and its equivalents elsewhere.",
          ]}
        />
        <p>
          The Lab ships no offensive tooling by design — no exploit kits, no scanners, no attack automation — and
          that boundary is permanent, not a roadmap gap.
        </p>
      </LegalSection>
      <LegalSection heading="Your responsibility">
        <p>
          You are solely responsible for how you use these tools and for having the authorization your use
          requires. lousuper.dev provides analysis utilities as-is (see the Terms of Use) and does not endorse,
          supervise, or share responsibility for any testing or analysis you perform.
        </p>
      </LegalSection>
      <LegalSection heading="Reporting misuse or a vulnerability">
        <p>
          If you believe these tools are being used to harm others, or you have found a security issue in
          lousuper.dev itself, contact{" "}
          <a href="mailto:lou@lousuper.dev" className="text-cyan-300 underline">lou@lousuper.dev</a>. Good-faith
          security research on this site — reported responsibly, without accessing other users&apos; data — is
          welcome and will never be treated as misuse.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
