"use client";

import { useState, useSyncExternalStore } from "react";
import { ActionButton, Field, inputClass, textareaClass } from "@/components/ui";
import {
  RATING_OPTIONS,
  SEVERITY_OPTIONS,
  buildBugIssueUrl,
  buildBugMailto,
  buildFeedbackIssueUrl,
  buildFeedbackMailto,
  buildIdeaIssueUrl,
  buildIdeaMailto,
  toolOptionForSlug,
  toolOptions,
  workshopOptions,
} from "@/lib/feedback";

const primaryLinkClass =
  "rounded-md bg-cyan-400 px-4 py-2 font-display text-sm font-semibold text-void shadow-[0_0_18px_-4px_rgba(34,211,238,0.7)] transition hover:bg-cyan-300";
const secondaryLinkClass =
  "rounded-md border border-line bg-pane2 px-4 py-2 font-display text-sm font-medium text-zinc-200 transition hover:bg-pane3";
const disabledLinkClass = " pointer-events-none opacity-40";

/** The two equal citizens: a public GitHub issue, or the visitor's own email app. */
function SubmitChoices({ githubUrl, mailtoUrl, valid }: { githubUrl: string; mailtoUrl: string; valid: boolean }) {
  const lock = valid ? "" : disabledLinkClass;
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <a href={githubUrl} target="_blank" rel="noopener noreferrer" aria-disabled={!valid} className={primaryLinkClass + lock}>
        Open as a GitHub issue
      </a>
      <a href={mailtoUrl} aria-disabled={!valid} className={secondaryLinkClass + lock}>
        Send it by email instead
      </a>
    </div>
  );
}

function Section({
  id,
  heading,
  intro,
  children,
}: {
  id: string;
  heading: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-label={heading} className="space-y-4 rounded-xl border border-line bg-pane/40 p-5">
      <div>
        <h2 className="font-display text-xl font-bold text-zinc-100">{heading}</h2>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{intro}</p>
      </div>
      {children}
    </section>
  );
}

export default function FeedbackPage() {
  // — Bug report —
  const tools = toolOptions();
  // Per-tool "Report a bug" links arrive as /feedback?tool=<slug>; the
  // query is read via useSyncExternalStore (server snapshot empty) so the
  // preselection never causes a hydration mismatch. An explicit pick by
  // the visitor wins over the link's preselection.
  const query = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => "",
  );
  const urlTool = toolOptionForSlug(new URLSearchParams(query).get("tool"));
  const [bugToolPick, setBugTool] = useState<string | null>(null);
  const bugTool = bugToolPick ?? urlTool ?? tools[0].value;
  const [bugHappened, setBugHappened] = useState("");
  const [bugExpected, setBugExpected] = useState("");
  const [bugDevice, setBugDevice] = useState("");
  const [bugSeverity, setBugSeverity] = useState<string>(SEVERITY_OPTIONS[1]);
  const bug = { tool: bugTool, happened: bugHappened, expected: bugExpected, device: bugDevice, severity: bugSeverity };

  // — Idea —
  const workshops = workshopOptions();
  const [ideaName, setIdeaName] = useState("");
  const [ideaWorkshop, setIdeaWorkshop] = useState(workshops[workshops.length - 1]);
  const [ideaWhy, setIdeaWhy] = useState("");
  const idea = { name: ideaName, workshop: ideaWorkshop, why: ideaWhy };

  // — General feedback —
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackRating, setFeedbackRating] = useState("");
  const general = { feedback: feedbackText, rating: feedbackRating };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Report a bug · Share an idea</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Three short forms, one promise: <strong className="text-zinc-200">this page sends nothing anywhere by itself.</strong>{" "}
          When you&apos;re done, you pick how your words travel:
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-400">
          <li>
            <strong className="text-zinc-200">GitHub issue (public).</strong> Your report opens, already filled in, as an
            issue in the project&apos;s public GitHub repo — where it can be discussed, tracked, and upvoted. You&apos;ll
            need a free GitHub account to post it.
          </li>
          <li>
            <strong className="text-zinc-200">Email (private).</strong> No GitHub account? The same words open in your
            own email app, addressed to lou@lousuper.dev. An equal citizen, not a footnote.
          </li>
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Because GitHub issues are public: never paste passwords, private keys, or personal data into a report.
        </p>
      </div>

      <Section
        id="bug"
        heading="Report a bug"
        intro="Something did the wrong thing. Tell us which tool, what it did, and what it should have done — one idea per box."
      >
        <Field label="Which tool?">
          <select className={inputClass} value={bugTool} onChange={(e) => setBugTool(e.target.value)}>
            {tools.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What happened?">
          <textarea
            className={textareaClass}
            rows={3}
            value={bugHappened}
            onChange={(e) => setBugHappened(e.target.value)}
            placeholder="I pasted my JSON and the page went blank…"
          />
        </Field>
        <Field label="What did you expect to happen?">
          <textarea
            className={textareaClass}
            rows={2}
            value={bugExpected}
            onChange={(e) => setBugExpected(e.target.value)}
            placeholder="…and I expected it to format the JSON."
          />
        </Field>
        <Field label="Device / browser">
          <div className="space-y-2">
            <textarea
              className={textareaClass}
              rows={2}
              value={bugDevice}
              onChange={(e) => setBugDevice(e.target.value)}
              placeholder="iPhone, Safari"
            />
            <ActionButton onClick={() => setBugDevice(navigator.userAgent)}>
              Fill in this device automatically
            </ActionButton>
            <p className="text-xs text-zinc-500">
              That button copies your browser&apos;s own description of itself into the box — check it, edit it, or
              delete it before anything travels.
            </p>
          </div>
        </Field>
        <Field label="How bad is it?">
          <select className={inputClass} value={bugSeverity} onChange={(e) => setBugSeverity(e.target.value)}>
            {SEVERITY_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <SubmitChoices
          githubUrl={buildBugIssueUrl(bug)}
          mailtoUrl={buildBugMailto(bug)}
          valid={bugHappened.trim().length > 0 && bugExpected.trim().length > 0}
        />
      </Section>

      <Section
        id="idea"
        heading="Share an idea"
        intro="The tool or app you wish existed. The catalog grows from these — say what it is, where it belongs, and what it would do for you."
      >
        <Field label="The tool or app you'd love">
          <input
            className={inputClass}
            value={ideaName}
            onChange={(e) => setIdeaName(e.target.value)}
            placeholder="e.g. DNS Lookup"
          />
        </Field>
        <Field label="Which workshop does it belong in?">
          <select className={inputClass} value={ideaWorkshop} onChange={(e) => setIdeaWorkshop(e.target.value)}>
            {workshops.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Why would it help?">
          <textarea
            className={textareaClass}
            rows={3}
            value={ideaWhy}
            onChange={(e) => setIdeaWhy(e.target.value)}
            placeholder="I check DNS records for client domains every week and every online tool is buried in ads…"
          />
        </Field>
        <SubmitChoices
          githubUrl={buildIdeaIssueUrl(idea)}
          mailtoUrl={buildIdeaMailto(idea)}
          valid={ideaName.trim().length > 0 && ideaWhy.trim().length > 0}
        />
      </Section>

      <Section
        id="general"
        heading="General feedback"
        intro="Anything else about the site — what works, what doesn't, what you wish were different. All of it is useful."
      >
        <Field label="Your feedback">
          <textarea
            className={textareaClass}
            rows={4}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="The thing I keep coming back for is…"
          />
        </Field>
        <Field label="Overall, how's the site doing? (optional)">
          <select className={inputClass} value={feedbackRating} onChange={(e) => setFeedbackRating(e.target.value)}>
            <option value="">No rating</option>
            {RATING_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </Field>
        <SubmitChoices
          githubUrl={buildFeedbackIssueUrl(general)}
          mailtoUrl={buildFeedbackMailto(general)}
          valid={feedbackText.trim().length > 0}
        />
      </Section>
    </div>
  );
}
