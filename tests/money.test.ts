import { describe, it, expect } from "vitest";
import {
  BTCPAY_TIP_URL,
  CONTACT_EMAIL,
  GITHUB_SPONSORS_URL,
  KOFI_URL,
  LISTMONK_FORM_URL,
  PROJECT_TYPES,
  buildProjectBriefMailto,
  type ProjectBrief,
} from "@/lib/site";

describe("money config honesty", () => {
  it("contact email is the project's public address", () => {
    expect(CONTACT_EMAIL).toBe("lou@lousuper.dev");
  });

  it("tip rails are either unset or real https URLs — never look-alikes", () => {
    for (const url of [KOFI_URL, GITHUB_SPONSORS_URL, BTCPAY_TIP_URL]) {      if (url) expect(url).toMatch(/^https:\/\//);
    }
    if (KOFI_URL) expect(KOFI_URL).toContain("ko-fi.com");
    if (GITHUB_SPONSORS_URL) expect(GITHUB_SPONSORS_URL).toContain("github.com/sponsors/");
  });

  it("the newsletter endpoint is unset or a real https URL on Louis's own host", () => {
    if (LISTMONK_FORM_URL) {
      expect(LISTMONK_FORM_URL).toMatch(/^https:\/\//);
      expect(LISTMONK_FORM_URL).toContain("lousuper.dev");
    }
  });

  it("the Bitcoin rail never carries a raw wallet address", () => {
    // A published address would invite address-reuse tracking and copy-paste
    // scams; tips must go through BTCPay invoices, so the constant may only
    // ever hold an https URL (or stay empty until the deployment).
    expect(BTCPAY_TIP_URL).not.toMatch(/^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,}$/);
    expect(BTCPAY_TIP_URL).not.toMatch(/^lnbc/);
  });
});

describe("project brief mailto", () => {
  const brief: ProjectBrief = {
    type: PROJECT_TYPES[0],
    details: "I copy numbers between spreadsheets every Monday & it takes two hours",
    name: "Sam",
    extra: "",
  };

  it("addresses the project inbox with an encoded subject", () => {
    const url = buildProjectBriefMailto(brief);
    expect(url.startsWith(`mailto:${CONTACT_EMAIL}?`)).toBe(true);
    const params = new URLSearchParams(url.slice(url.indexOf("?") + 1));
    expect(params.get("subject")).toBe(`[Project] ${PROJECT_TYPES[0]}`);
  });

  it("carries the brief in the body and survives special characters", () => {
    const url = buildProjectBriefMailto(brief);
    const params = new URLSearchParams(url.slice(url.indexOf("?") + 1));
    const body = params.get("body") ?? "";
    expect(body).toContain("What it should do: I copy numbers between spreadsheets every Monday & it takes two hours");
    expect(body).toContain("Name: Sam");
  });

  it("omits empty optional fields instead of sending blank labels", () => {
    const url = buildProjectBriefMailto({ ...brief, name: "", extra: "  " });
    const params = new URLSearchParams(url.slice(url.indexOf("?") + 1));
    const body = params.get("body") ?? "";
    expect(body).not.toContain("Name:");
    expect(body).not.toContain("Anything else");
  });

  it("offers the four real services plus a catch-all", () => {
    expect(PROJECT_TYPES.length).toBe(5);
    expect(PROJECT_TYPES).toContain("Virtual assistant — ongoing help");
    expect(PROJECT_TYPES[PROJECT_TYPES.length - 1]).toBe("Something else");
  });
});
