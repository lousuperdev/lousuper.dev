import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, LegalSection, LegalList } from "@/components/Legal";

export const metadata: Metadata = {
  title: "Privacy Policy — lousuper.dev",
  description: "How lousuper.dev handles data: tools run locally, no accounts, no tracking, no data collection beyond ordinary server logs.",
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      updated="December 21, 2026"
      intro="The short version: lousuper.dev has no accounts, runs no trackers, and is built so that what you type into a tool never leaves your machine. The long version is below, and it is not much longer."
    >
      <LegalSection heading="What the tools do with your input">
        <p>
          Nearly every tool on this site runs entirely in your browser. Text you paste — JSON, passwords, hashes,
          error logs, CSVs — is processed by JavaScript on your own machine. It is not transmitted to lousuper.dev,
          not stored, and not visible to the operator. You can verify this with your browser&apos;s network tab, and
          you are encouraged to.
        </p>
        <p>
          Your favorites, recently used tools, and game progress are stored in your browser&apos;s local storage, on
          your device, under your control. Clearing your browser data clears them.
        </p>
      </LegalSection>
      <LegalSection heading="The labeled exceptions">
        <p>A few tools only make sense with a server involved. They are labeled on their pages:</p>
        <LegalList
          items={[
            "Internet Speed Test: your browser downloads and uploads throwaway data to and from this site's own server to measure throughput. The data is random bytes, counted and discarded — never stored or inspected.",
            "What's My IP: the page asks this site's server what your request looks like (IP address and headers) and shows the answer back to you. The answer is not stored.",
            "API Client: requests go directly from your browser to the URL you enter. They never pass through lousuper.dev — but the server you call will see your IP address and headers, exactly as it would for any request from your browser.",
          ]}
        />
      </LegalSection>
      <LegalSection heading="What the server sees">
        <p>
          Like every website, the server that hosts lousuper.dev keeps ordinary operational logs of requests: IP
          address, timestamp, requested path, and user agent. These logs exist to keep the site running and to
          investigate abuse or outages. They are not used for advertising, profiling, or analytics, and they are
          not sold or shared with data brokers — there is nothing here to sell; the site has no advertising and no
          third-party trackers.
        </p>
      </LegalSection>
      <LegalSection heading="Search counts — anonymous and in aggregate">
        <p>
          We count what people search for in the site&apos;s own catalog search, so we know what to build next —
          especially searches that find nothing, because those are requests for tools that don&apos;t exist yet.
          What is kept is only the search text, how many results it got, and the day it happened, rolled up into
          aggregate counts. A search is never tied to a person: no IP address, user agent, account, or identifier
          of any kind is stored with it, and there is no way to reconstruct who searched for what. Conversations
          with the Concierge are a different thing entirely and are never recorded — only catalog searches are
          counted, never chat content.
        </p>
      </LegalSection>
      <LegalSection heading="The dispatch (email newsletter)">
        <p>
          The newsletter signup runs in one of two plainly-labeled modes. Today it is a mailto: the form opens
          your own email app with a “Sign me up” note addressed to lou@lousuper.dev — nothing is submitted to a
          list server, because there isn&apos;t one yet; if you send that note, your email address lives in an
          ordinary mailbox and is used only to send the dispatch. When the list moves to a self-hosted Listmonk
          instance, signup becomes double opt-in (you confirm by email before anything is sent), the address is
          stored only on that server for that purpose, and unsubscribing removes it. Either way: addresses are
          never sold, shared, or used for anything but the dispatch.
        </p>
      </LegalSection>
      <LegalSection heading="Cookies">
        <p>
          lousuper.dev sets no tracking or advertising cookies. If a cookie ever appears, it is a functional one
          required for the site to work (for example, a security or load-balancing cookie set by the hosting
          platform), never a cross-site tracker.
        </p>
      </LegalSection>
      <LegalSection heading="Third parties">
        <p>
          Pages on this site do not embed third-party analytics, ad networks, or social-media trackers. Outbound
          links (for example to tip platforms such as Ko-fi or GitHub Sponsors) take you to those services, whose
          own privacy policies apply once you are there.
        </p>
      </LegalSection>
      <LegalSection heading="Your choices">
        <p>
          Because there are no accounts and no profiles, there is no personal data to export, correct, or delete.
          If you believe a server log entry concerns you and you want it addressed, contact us and we will handle
          the request in good faith.
        </p>
      </LegalSection>
      <LegalSection heading="Changes and contact">
        <p>
          If this policy changes — for example, if accounts are introduced later — the update will be published here
          with a new date before the change takes effect. Questions:{" "}
          <a href="mailto:lou@lousuper.dev" className="text-cyan-300 underline">lou@lousuper.dev</a>. See also the{" "}
          <Link href="/terms" className="text-cyan-300 underline">Terms of Use</Link>.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
