// Life-Event Kits — curated bundles for the moments life gets logistical.
//
// Each kit pairs a hand-picked set of toolbox tools (slugs that must exist
// in src/lib/registry.ts) with an honest, original checklist for the event
// itself. Two kits carry a small built-in generator, rendered by
// src/components/KitGenerators.tsx. Pure serializable data, same rule as
// the tool registry and the Stacks.

export interface KitChecklistItem {
  id: string;
  label: string;
  detail?: string;
}

export type KitGeneratorId = "moving-box-label" | "wedding-budget";

export interface KitDef {
  slug: string;
  name: string;
  /** Fun codename, assigned at birth — same convention as the tool registry. */
  codename: string;
  tagline: string;
  /** A few honest paragraphs' worth of framing, kept to a short intro. */
  intro: string;
  /** Tool slugs from the registry, in the order they should be shelved. */
  toolSlugs: string[];
  checklist: KitChecklistItem[];
  /** Optional built-in mini-generator for this kit. */
  generator?: KitGeneratorId;
}

export const KITS: KitDef[] = [
  {
    slug: "moving-house",
    name: "Moving House",
    codename: "THE BIG MOVE",
    tagline: "Boxes, paperwork, and a new front door — without losing your mind or your phone charger.",
    intro:
      "Moving house is a logistics project disguised as a life event. The difference between a miserable move and a merely tiring one is almost never muscle — it is labels, lists, and knowing which box the kettle is in. This kit gathers the tools that help (run a speed test on the new place before you sign anything, label every box like it owes you money) and a checklist ordered roughly the way the chaos actually unfolds.",
    toolSlugs: ["speed-test", "whats-my-ip", "invoice-generator", "receipt-maker", "spin-the-wheel", "team-picker"],
    checklist: [
      { id: "mail-forwarding", label: "Set up mail forwarding", detail: "File the change of address with the postal service about two weeks out, and keep forwarding active for a full year — the important letter always arrives in month eleven." },
      { id: "utilities-transfer", label: "Transfer or start utilities", detail: "Electric, gas, water, and internet: schedule the old place to stop the day after you leave and the new place to start the day before you arrive." },
      { id: "test-the-connection", label: "Test the new place's internet before move day", detail: "Run the speed test from the new address if you can get in early. Working from home on a connection that cannot hold a video call is a nasty surprise to discover with boxes everywhere." },
      { id: "measure-the-doors", label: "Measure doorways, stairs, and the big furniture", detail: "The sofa fit through the old door. That tells you nothing about the new one. Measure both, and the tightest turn on the stairs." },
      { id: "label-every-box", label: "Label every box with room + contents", detail: "Use the box label maker below. 'Kitchen — kettle, mugs, cutlery' beats 'misc' at 11 p.m. every single time." },
      { id: "first-night-box", label: "Pack one first-night box, and keep it with you", detail: "Kettle, mugs, phone chargers, toilet paper, bedding, a change of clothes, snacks, and the tool you need to assemble the bed. This box does not go on the truck." },
      { id: "update-address-everywhere", label: "Update your address everywhere it matters", detail: "Bank, cards, subscriptions, insurance, vehicle registration, voter registration, and every delivery app you have ever used at 1 a.m." },
      { id: "photograph-the-old-place", label: "Photograph the old place empty, meter readings included", detail: "Timestamped photos of every room and the final meter readings are the cheapest deposit-protection insurance there is." },
      { id: "keep-receipts", label: "Keep every moving receipt in one folder", detail: "Deposits, van hire, cleaning, storage. Make the receipts with the tools in this kit if a provider cannot give you one — future you, disputing a charge, says thanks." },
      { id: "meet-the-neighbours", label: "Say hello to the neighbours in the first week", detail: "Small effort, enormous return: borrowed ladders, parcel cover, and someone who knows which bin day is which." },
    ],
    generator: "moving-box-label",
  },
  {
    slug: "wedding",
    name: "Wedding",
    codename: "THE BIG DAY",
    tagline: "One day, a hundred decisions — the money, the seating, and the receipts, handled.",
    intro:
      "A wedding is a wonderful party wrapped around a small mountain of logistics: deposits with due dates, a guest list with opinions, and a seating plan that is quietly a diplomatic summit. This kit will not pick your flowers. It will split the budget honestly, keep the vendor paperwork straight, and give you fair, random ways to settle the questions nobody wants to decide by argument.",
    toolSlugs: ["tip-calculator", "invoice-generator", "receipt-maker", "spin-the-wheel", "team-picker", "social-card-maker"],
    checklist: [
      { id: "budget-first", label: "Set the total budget before booking anything", detail: "Use the budget splitter below to divide it by category first. Every vendor conversation gets easier when the number already exists." },
      { id: "book-the-venue-early", label: "Book the venue before everything else", detail: "The venue sets the date, the capacity, and half the other decisions. It is the first domino for a reason." },
      { id: "track-every-deposit", label: "Log every deposit and its due date", detail: "Amount paid, amount remaining, and the date the balance is due — in one place. Most wedding money stress is really calendar stress." },
      { id: "keep-vendor-paperwork", label: "Keep every vendor invoice and receipt", detail: "Contracts, invoices, and proof of payment for every supplier. If it is not written down, it is a rumour." },
      { id: "seating-plan", label: "Draft the seating plan early, finalize it late", detail: "Sketch it once the RSVPs land, then expect surgery. Grouping guests with the team picker can break a deadlock fairly when two tables both 'need' the fun aunt." },
      { id: "plan-the-tips", label: "Decide tips in advance, in cash, in envelopes", detail: "Work out percentages with the tip calculator, then hand the labelled envelopes to one trusted person on the day. Nobody should be doing mental arithmetic in a suit." },
      { id: "share-the-details", label: "Make one card with the day's key details", detail: "Venue address, start time, dress code, and a contact who is not either of you. A social card image travels through family group chats better than a paragraph does." },
      { id: "marriage-license", label: "Get the marriage license with time to spare", detail: "Check your local rules for waiting periods and expiry windows. This is the one piece of paperwork the party cannot happen without." },
      { id: "emergency-kit", label: "Pack a small emergency kit", detail: "Safety pins, plasters, painkillers, stain remover, spare tights or socks, phone charger. It will be used. It is always used." },
      { id: "eat-something", label: "Arrange for the two of you to actually eat", detail: "Ask the caterer to box up two plates. Couples routinely host a feast and go home hungry." },
    ],
    generator: "wedding-budget",
  },
  {
    slug: "tax-season",
    name: "Tax Season",
    codename: "PAPER MOUNTAIN",
    tagline: "Receipts in, deductions found, panic optional.",
    intro:
      "Tax season punishes exactly one thing: paperwork you meant to organize later. This kit is the later, organized. Gather every invoice and receipt into one pile, work out what your money actually did this year, and walk into filing day with documents instead of vibes. It is not tax advice — for anything complicated, a professional is worth their fee — but it will make you the kind of client professionals love.",
    toolSlugs: ["invoice-generator", "receipt-maker", "compound-interest", "salary-converter", "word-counter"],
    checklist: [
      { id: "one-folder", label: "Start one folder — physical or digital — today", detail: "Every tax document that arrives goes straight into it. The system is the folder; the discipline is touching each document once." },
      { id: "gather-income-docs", label: "Gather all income documents", detail: "Employment income, freelance invoices, interest and dividend statements. Cross each one off as it lands so you know what is still missing." },
      { id: "recreate-lost-receipts", label: "Recreate records for receipts you lost", detail: "Bank and card statements prove most expenses. Where you need a clean record for your files, the receipt maker in this kit formats one from the details you have." },
      { id: "reissue-invoices", label: "Reissue any missing freelance invoices", detail: "If a client never got (or lost) an invoice, regenerate it now — your records and theirs should match before anyone files anything." },
      { id: "know-your-real-rate", label: "Work out what you actually earned per hour", detail: "The salary converter turns a contract rate or annual figure into an honest hourly number — useful for judging whether that side work paid what you think it did." },
      { id: "check-interest", label: "Check interest earned and interest paid", detail: "Savings interest is usually taxable; some loan interest is deductible. The compound interest tool shows what your accounts actually did over the year." },
      { id: "list-deductions", label: "Write the deduction list before you file", detail: "Home office, equipment, software, mileage, professional fees — write them down with amounts while the year is still findable in your statements." },
      { id: "file-early-keep-copies", label: "File early, and keep copies of everything for years", detail: "Filing early beats the rush and the fraudsters. Then archive the return and every supporting document together — future audits and mortgage applications both ask for them." },
    ],
  },
  {
    slug: "new-baby",
    name: "New Baby",
    codename: "NIGHT SHIFT",
    tagline: "For the beautiful, sleepless logistics of a brand-new person.",
    intro:
      "A new baby rearranges time itself: nights become shifts, memory becomes unreliable, and the camera roll becomes the most important archive in the house. This kit is for the practical side of the fog — protecting your sleep in real cycles, remembering the first sounds, and getting the first photographs right while everything is still tiny.",
    toolSlugs: ["sleep-cycle", "age-calculator", "voice-recorder", "contact-sheet", "golden-hour"],
    checklist: [
      { id: "sleep-in-cycles", label: "Sleep in cycles, not hours", detail: "Ninety-minute cycles beat random naps. Use the sleep cycle calculator to pick wake times that land between cycles — for the baby and, just as much, for you." },
      { id: "record-the-sounds", label: "Record the small sounds now", detail: "The newborn squeaks and hiccups vanish in weeks. Thirty seconds on the voice recorder is a time machine you will be grateful for forever." },
      { id: "first-photos-light", label: "Take first photos in soft, low light", detail: "Golden-hour light — or a bright window with the sun out of frame — is kind to newborn skin and tired parents alike. No flash in tiny faces." },
      { id: "contact-sheet", label: "Make a contact sheet of the first week", detail: "You will take four hundred photos. A single contact sheet of the best frames is the one that gets printed, framed, and sent to grandparents." },
      { id: "track-the-age", label: "Know the age in weeks, not just months", detail: "Health visitors, clothing sizes, and developmental leaps all run on weeks at first. The age calculator keeps the count honest when your brain will not." },
      { id: "paperwork-early", label: "Register the birth and start the paperwork early", detail: "Birth registration, health coverage, and any parental-leave claims all have deadlines that do not care how tired you are. Put the dates in a calendar now." },
      { id: "freezer-and-supplies", label: "Stock the freezer and the boring supplies", detail: "Meals you can eat one-handed, nappies in two sizes, and more muslins than seems sane. It is not too many. It is never too many." },
      { id: "accept-specific-help", label: "Give helpers specific jobs", detail: "'Bring dinner Tuesday' and 'hold the baby while I shower' get done. 'Let me know if you need anything' does not. People want to help — aim them." },
    ],
  },
  {
    slug: "starting-a-business",
    name: "Starting a Business",
    codename: "OPENING DAY",
    tagline: "Invoices ready, prices thought through, doors open.",
    intro:
      "Starting a business is a hundred small acts of looking legitimate before you feel legitimate: the first invoice, the first receipt, a QR code on a market stall, a card people can share. This kit covers the paperwork-and-presence layer — the unglamorous tools that make a new venture look, and run, like a real operation from day one.",
    toolSlugs: ["invoice-generator", "receipt-maker", "salary-converter", "qr-generator", "social-card-maker", "palette-generator"],
    checklist: [
      { id: "register-and-structure", label: "Register the business and pick your structure", detail: "Sole trader, partnership, or company — the right answer depends on your country, your risk, and your plans. Decide deliberately, not by default, and get advice if the liability picture is unclear." },
      { id: "separate-the-money", label: "Open a separate account for the business", detail: "One account, business money only. Future tax season, bookkeeping, and sanity all depend on this single decision." },
      { id: "invoice-from-day-one", label: "Send proper invoices from day one", detail: "Numbered, dated, with payment terms and your details in the same place every time. The invoice generator in this kit makes it a two-minute job." },
      { id: "receipt-habit", label: "Receipt for everything, both directions", detail: "Give receipts for money in; keep receipts for money out. This habit, started now, is the entire bookkeeping system of a small business." },
      { id: "price-your-time", label: "Price your time with real numbers", detail: "Convert your target salary into an hourly and daily rate with the salary converter — including the taxes, downtime, and admin hours a salary quietly covers." },
      { id: "think-compound", label: "Understand what steady saving does", detail: "Run your expected monthly set-aside through the compound interest mindset early: small, regular reserves for tax and quiet months beat heroic scrambles." },
      { id: "make-it-findable", label: "Make the business findable in one scan", detail: "A QR code to your site or booking page — on packaging, a stall sign, a business card — turns passing interest into a saved link." },
      { id: "shareable-card", label: "Make one good shareable card", detail: "Name, what you do, how to reach you, in one clean image. It will travel further through messages and social feeds than any flyer." },
      { id: "pick-your-colors", label: "Pick a small, consistent palette", detail: "Three to five colors, used everywhere, make a new business look established. Generate a palette, write the hex codes down, and stop re-deciding." },
      { id: "first-ten-customers", label: "Plan for the first ten customers, not the first thousand", detail: "Who are they, where do you reach them, and what do you say? Ten real people who pay and return beat a launch announcement to nobody." },
    ],
  },
];

export function getKit(slug: string): KitDef | undefined {
  return KITS.find((k) => k.slug === slug);
}
