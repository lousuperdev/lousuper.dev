import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { CATEGORIES, TOOLS } from "@/lib/registry";
import {
  FEEDBACK_EMAIL,
  GITHUB_ISSUES_NEW,
  RATING_OPTIONS,
  SEVERITY_OPTIONS,
  SITE_WIDE_OPTION,
  WORKSHOP_UNSURE,
  buildBugIssueUrl,
  buildBugMailto,
  buildFeedbackIssueUrl,
  buildFeedbackMailto,
  buildIdeaIssueUrl,
  buildIdeaMailto,
  toolOptions,
  workshopOptions,
  type BugReport,
  type GeneralFeedback,
  type IdeaSubmission,
} from "@/lib/feedback";

const bug: BugReport = {
  tool: "JSON Formatter & Validator",
  happened: "I pasted JSON & the page went blank",
  expected: "It should format the JSON",
  device: "iPhone, Safari",
  severity: SEVERITY_OPTIONS[0],
};

const idea: IdeaSubmission = {
  name: "DNS Lookup",
  workshop: "IT Admins",
  why: "I check client domains weekly & every other tool is buried in ads",
};

const general: GeneralFeedback = { feedback: "Fast & free — love it", rating: RATING_OPTIONS[0] };

describe("issue URL builders", () => {
  it("bug URL targets the repo's new-issue page with the bug template", () => {
    const url = new URL(buildBugIssueUrl(bug));
    expect(`${url.origin}${url.pathname}`).toBe(GITHUB_ISSUES_NEW);
    expect(url.searchParams.get("template")).toBe("bug_report.yml");
    expect(url.searchParams.get("title")).toBe("[Bug] JSON Formatter & Validator");
  });

  it("bug URL carries every field, encoded so & and friends survive", () => {
    const url = new URL(buildBugIssueUrl(bug));
    expect(url.searchParams.get("tool")).toBe(bug.tool);
    expect(url.searchParams.get("what-happened")).toBe("I pasted JSON & the page went blank");
    expect(url.searchParams.get("what-expected")).toBe(bug.expected);
    expect(url.searchParams.get("device-browser")).toBe(bug.device);
    expect(url.searchParams.get("severity")).toBe(bug.severity);
    // The raw URL must not contain the unencoded ampersand from the text.
    expect(buildBugIssueUrl(bug)).not.toContain("JSON & the");
  });

  it("idea URL uses the idea template and fields", () => {
    const url = new URL(buildIdeaIssueUrl(idea));
    expect(url.searchParams.get("template")).toBe("idea.yml");
    expect(url.searchParams.get("title")).toBe("[Idea] DNS Lookup");
    expect(url.searchParams.get("idea-name")).toBe(idea.name);
    expect(url.searchParams.get("workshop")).toBe("IT Admins");
    expect(url.searchParams.get("why-it-helps")).toBe(idea.why);
  });

  it("feedback URL uses the feedback template and omits an empty rating", () => {
    const url = new URL(buildFeedbackIssueUrl(general));
    expect(url.searchParams.get("template")).toBe("feedback.yml");
    expect(url.searchParams.get("feedback")).toBe(general.feedback);
    expect(url.searchParams.get("rating")).toBe(general.rating);
    const noRating = new URL(buildFeedbackIssueUrl({ feedback: "hi", rating: "" }));
    expect(noRating.searchParams.has("rating")).toBe(false);
  });
});

describe("mailto builders", () => {
  it("all mailtos address the owner with an encoded subject and body", () => {
    for (const link of [buildBugMailto(bug), buildIdeaMailto(idea), buildFeedbackMailto(general)]) {
      expect(link.startsWith(`mailto:${FEEDBACK_EMAIL}?subject=`)).toBe(true);
      const url = new URL(link);
      expect(url.searchParams.get("subject")).toBeTruthy();
      expect(url.searchParams.get("body")).toBeTruthy();
    }
  });

  it("bug mailto carries the same content as the form", () => {
    const body = new URL(buildBugMailto(bug)).searchParams.get("body") ?? "";
    expect(body).toContain(`Which tool: ${bug.tool}`);
    expect(body).toContain(`What happened: ${bug.happened}`);
    expect(body).toContain(`Severity: ${bug.severity}`);
  });

  it("idea and feedback mailtos carry their fields", () => {
    const ideaBody = new URL(buildIdeaMailto(idea)).searchParams.get("body") ?? "";
    expect(ideaBody).toContain(`The tool or app: ${idea.name}`);
    expect(ideaBody).toContain(`Workshop: ${idea.workshop}`);
    const fbBody = new URL(buildFeedbackMailto(general)).searchParams.get("body") ?? "";
    expect(fbBody).toContain(`Feedback: ${general.feedback}`);
    expect(fbBody).toContain(`Rating: ${general.rating}`);
  });
});

describe("registry-derived options", () => {
  it("tool options derive from the registry, site-wide first", () => {
    const options = toolOptions();
    expect(options).toHaveLength(TOOLS.length + 1);
    expect(options[0].value).toBe(SITE_WIDE_OPTION);
    expect(options.map((o) => o.value)).toContain(TOOLS[0].name);
    expect(options[1].label).toContain(TOOLS[0].codename);
  });

  it("workshop options are the category names plus 'not sure'", () => {
    const options = workshopOptions();
    expect(options).toHaveLength(CATEGORIES.length + 1);
    expect(options.slice(0, -1)).toEqual(CATEGORIES.map((c) => c.name));
    expect(options[options.length - 1]).toBe(WORKSHOP_UNSURE);
  });
});

// The round trip only works if the builders speak the templates' language:
// same field ids, and dropdown values that are real template options.
describe("GitHub issue templates match the builders", () => {
  interface FormField {
    type: string;
    id?: string;
    attributes?: { options?: string[] };
  }
  interface IssueForm {
    body: FormField[];
  }

  const load = (name: string): IssueForm =>
    yaml.load(readFileSync(path.join(process.cwd(), ".github/ISSUE_TEMPLATE", name), "utf8")) as IssueForm;

  const idsOf = (form: IssueForm) => form.body.filter((f) => f.id).map((f) => f.id as string);
  const optionsOf = (form: IssueForm, id: string) =>
    form.body.find((f) => f.id === id)?.attributes?.options ?? [];

  const fieldKeysOf = (urlString: string) => {
    const keys = [...new URL(urlString).searchParams.keys()];
    return keys.filter((k) => k !== "template" && k !== "title");
  };

  it("bug template has every field the bug builder fills, with matching severity options", () => {
    const form = load("bug_report.yml");
    expect(idsOf(form)).toEqual(expect.arrayContaining(fieldKeysOf(buildBugIssueUrl(bug))));
    expect(optionsOf(form, "severity")).toEqual([...SEVERITY_OPTIONS]);
  });

  it("idea template has every field the idea builder fills, with matching workshop options", () => {
    const form = load("idea.yml");
    expect(idsOf(form)).toEqual(expect.arrayContaining(fieldKeysOf(buildIdeaIssueUrl(idea))));
    expect(optionsOf(form, "workshop")).toEqual(workshopOptions());
  });

  it("feedback template has every field the feedback builder fills, with matching rating options", () => {
    const form = load("feedback.yml");
    expect(idsOf(form)).toEqual(expect.arrayContaining(fieldKeysOf(buildFeedbackIssueUrl(general))));
    expect(optionsOf(form, "rating")).toEqual([...RATING_OPTIONS]);
  });

  it("config disables blank issues and points back at /feedback", () => {
    const config = yaml.load(
      readFileSync(path.join(process.cwd(), ".github/ISSUE_TEMPLATE/config.yml"), "utf8"),
    ) as { blank_issues_enabled: boolean; contact_links: { url: string }[] };
    expect(config.blank_issues_enabled).toBe(false);
    expect(config.contact_links[0].url).toBe("https://lousuper.dev/feedback");
  });
});
