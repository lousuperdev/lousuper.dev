// The public changelog — the shipping highlight reel for /changelog.
//
// Data, not code: future crews append entries here (newest first) as part
// of shipping. One or two lines per entry, dated, honest — milestones are
// seeded from the project's real git history (launch day: 2026-12-20,
// America/Chicago), never invented. Tool counts are only stated where the
// launch-day record is exact; later entries describe what shipped instead
// of quoting totals the catalog outgrew the same night.

export interface ChangelogEntry {
  /** ISO date (America/Chicago) the work shipped. */
  date: string;
  title: string;
  body: string;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: "2026-12-20",
    title: "The furniture arrives",
    body: "About, Changelog, Contact, Security, a public Roadmap, Press, Status, API docs, and the Dispatch archive — the rooms around the workshop, all in one night.",
  },
  {
    date: "2026-12-20",
    title: "The WOW pass and the Kirkland audit",
    body: "An original neon icon set for every workshop, the flat app drawer, keyword-intelligent search (type “excel”, get the spreadsheet), anonymous search intelligence that turns empty searches into a build list, and two rounds of Kirkland fixes — every tool graded against its incumbent and the gaps closed.",
  },
  {
    date: "2026-12-20",
    title: "Six by request",
    body: "The night shift's first haul from live demand signals: a percentage calculator, an expense splitter, a unit converter, a YAML↔JSON converter, a case converter, and a DNS lookup.",
  },
  {
    date: "2026-12-20",
    title: "The lou. mark",
    body: "The logo decision lands: the “lou.” wordmark with a live flashing terminal cursor — favicon set, touch icon, and social images derived from it.",
  },
  {
    date: "2026-12-20",
    title: "The Concierge checks in",
    body: "BELLHOP, the AI concierge, opens the AI & ML workshop and takes the hero prompt on the homepage — it recommends from the live catalog over a ladder of free providers, with the paid rung absent by construction. It renders its honest “being wired” state until the provider keys land.",
  },
  {
    date: "2026-12-20",
    title: "The night haul",
    body: "A Crypto workshop (eleven tools, four plain-English guides, and the sovereign-node stacks), the Red Tape workshop (cottage-food and license checkers for all fifty states, plus live federal comment periods), two new Dead Tools Museum exhibits, THE HANDOFF for browser-to-browser file transfer, and THE OFFICE and THE MIRROR stacks.",
  },
  {
    date: "2026-12-20",
    title: "Third push — the directory and the money pages",
    body: "143 tools. The homepage becomes a directory with workshop pages and a full catalog; /hire and /tip open (free forever, tips voluntary, no card form anywhere); Matrix well-known delegation lights up the PARTY LINE chat server at @lou:lousuper.dev.",
  },
  {
    date: "2026-12-20",
    title: "Second push — music, creators, feedback",
    body: "137 tools. The Music workshop (radio, archive vaults, your own shelf), PRESS KIT and PRICE TAG for creators, and /feedback — bug reports and ideas that compose a GitHub issue or an email, because this site collects nothing.",
  },
  {
    date: "2026-12-20",
    title: "The mega build",
    body: "127 tools across 17 workshops in one coordinated pass: After Dark, the Stacks blueprints, the Everyday and Studio wings, the Compression Lab (SQUEEZE PLAY, Act 1), the Code Lab, and the distribution trio — the OPEN KITCHEN API, the COMMAND DECK command-line tool, and the OPEN SESAME MCP server.",
  },
  {
    date: "2026-12-20",
    title: "Wave one",
    body: "Fourteen more tools (41 total), the Design Lab and Learning Arcade workshops, and the launch pages: Terms, Privacy, Acceptable Use, and the open-source license ledger.",
  },
  {
    date: "2026-12-20",
    title: "Neon Arcade",
    body: "The full restyle: a deep-indigo arcade look, a color for every workshop, and a codename for every tool — the design language the whole house still wears.",
  },
  {
    date: "2026-12-20",
    title: "lousuper.dev opens its doors",
    body: "Launch day. The toolbox platform ships with 27 working tools — including a defensive-only Security Lab — every one of them running entirely in the visitor's browser. Free, no accounts, no uploads.",
  },
];
