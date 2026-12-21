// The Get-Paid Kit — freelancer paperwork math and document builders.
// Pure functions; sample data in the component is clearly fake.

export function money(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 === 0 ? 0 : 2 });
}

// ------------------------------------------------------- Scope of Work

export interface SowData {
  freelancerName: string;
  clientName: string;
  projectTitle: string;
  deliverables: string;
  revisionsIncluded: number;
  extraRevisionRate: string;
  startDate: string;
  deliveryDate: string;
  totalFee: string;
  depositPercent: number;
  paymentTerms: string;
  killFeePercent: number;
}

export const SAMPLE_SOW: SowData = {
  freelancerName: "Sam Sample (sample — replace with your name)",
  clientName: "Pat Example from Example Co. (sample)",
  projectTitle: "Website refresh for Example Co.",
  deliverables:
    "- Redesigned homepage and two landing pages\n- Mobile pass on all existing pages\n- Handoff call and one recorded walkthrough",
  revisionsIncluded: 2,
  extraRevisionRate: "$75/hour",
  startDate: "2026-01-05",
  deliveryDate: "2026-01-30",
  totalFee: "$2,400",
  depositPercent: 50,
  paymentTerms: "Deposit before work begins; balance on delivery, due within 14 days.",
  killFeePercent: 25,
};

export function buildSow(d: SowData): string {
  const lines = [
    `STATEMENT OF WORK`,
    `==================`,
    ``,
    `Freelancer: ${d.freelancerName}`,
    `Client:     ${d.clientName}`,
    `Project:    ${d.projectTitle}`,
    ``,
    `WHAT'S INCLUDED`,
    `---------------`,
    d.deliverables.trim(),
    ``,
    `REVISIONS`,
    `---------`,
    `This project includes ${d.revisionsIncluded} round${d.revisionsIncluded === 1 ? "" : "s"} of revisions on the delivered work.`,
    `Changes beyond the included rounds — and anything outside the list above — are billed at ${d.extraRevisionRate} and agreed in writing before the extra work starts.`,
    ``,
    `TIMELINE`,
    `--------`,
    `Start: ${d.startDate || "on deposit"}. Delivery: ${d.deliveryDate || "as scheduled"}.`,
    `Client feedback delays extend the delivery date day-for-day.`,
    ``,
    `FEES & PAYMENT`,
    `--------------`,
    `Total fee: ${d.totalFee}.`,
    `A deposit of ${d.depositPercent}% is due before work begins. ${d.paymentTerms}`,
    ``,
    `IF THE PROJECT STOPS EARLY`,
    `--------------------------`,
    `Either side may end the project with written notice. Work delivered so far is paid for, plus a kill fee of ${d.killFeePercent}% of the remaining undelivered fee. Files for paid work are handed over on final payment.`,
    ``,
    `Agreed: ______________________    Date: ____________`,
  ];
  return lines.join("\n");
}

// ------------------------------------------------------ Scope-Creep math

export interface CreepChange {
  label: string;
  hours: number;
}

export interface CreepResult {
  addedHours: number;
  addedCost: number;
  originalCost: number;
  newTotal: number;
  percentIncrease: number;
  sentence: string;
}

export function scopeCreep(
  originalHours: number,
  hourlyRate: number,
  changes: CreepChange[]
): CreepResult {
  const addedHours = changes.reduce((s, c) => s + (Number.isFinite(c.hours) ? c.hours : 0), 0);
  const addedCost = addedHours * hourlyRate;
  const originalCost = originalHours * hourlyRate;
  const newTotal = originalCost + addedCost;
  const percentIncrease = originalCost > 0 ? Math.round((addedCost / originalCost) * 100) : 0;
  const named = changes.filter((c) => c.label.trim()).map((c) => c.label.trim());
  const listText = named.length
    ? named.join(", ")
    : "the additional items";
  const sentence =
    `Happy to add ${listText} — that's about ${addedHours} extra hour${addedHours === 1 ? "" : "s"} ` +
    `(${money(addedCost)} at my standard rate), which brings the project to ${money(newTotal)}. ` +
    `I'll send a one-line change order to confirm, and the delivery date moves by roughly the same amount of time.`;
  return { addedHours, addedCost, originalCost, newTotal, percentIncrease, sentence };
}

// ---------------------------------------------------- Late-payment letter

export type LateTone = "warm" | "firm" | "final";

export interface LateLetterInput {
  freelancerName: string;
  clientName: string;
  invoiceNumber: string;
  amount: number;
  dueDate: string;
  daysOverdue: number;
  lateFeePercentPerMonth: number; // 0 = no late fee in terms
  tone: LateTone;
}

export interface LateLetterResult {
  letter: string;
  fee: number;
  totalDue: number;
}

export function lateFee(amount: number, percentPerMonth: number, daysOverdue: number): number {
  if (percentPerMonth <= 0 || daysOverdue <= 0) return 0;
  const months = daysOverdue / 30;
  return Math.round(amount * (percentPerMonth / 100) * months * 100) / 100;
}

export function buildLateLetter(input: LateLetterInput): LateLetterResult {
  const fee = lateFee(input.amount, input.lateFeePercentPerMonth, input.daysOverdue);
  const totalDue = Math.round((input.amount + fee) * 100) / 100;
  const inv = input.invoiceNumber.trim() || "(no number)";
  const feeLine =
    fee > 0
      ? `\nPer our agreement, a late fee of ${input.lateFeePercentPerMonth}% per month applies, which adds ${money(fee)} — the balance is now ${money(totalDue)}.`
      : "";

  const bodies: Record<LateTone, string[]> = {
    warm: [
      `Hi ${input.clientName},`,
      ``,
      `A friendly nudge: invoice ${inv} for ${money(input.amount)}, due ${input.dueDate}, is now ${input.daysOverdue} days past due. It may well have slipped through the cracks — it happens to everyone.${feeLine}`,
      ``,
      `Could you take a look when you get a moment? If it's already in the pipeline, ignore me — and if there's a problem with the invoice itself, tell me and I'll fix it today.`,
      ``,
      `Thanks,`,
      input.freelancerName,
    ],
    firm: [
      `Hi ${input.clientName},`,
      ``,
      `Following up on invoice ${inv} for ${money(input.amount)}, due ${input.dueDate}. It is now ${input.daysOverdue} days overdue and I haven't received payment or a reply to my last note.${feeLine}`,
      ``,
      `Please arrange payment this week, or let me know the exact date it will be made. If something about the work or the invoice is in dispute, I want to hear it now so we can settle it directly.`,
      ``,
      `Regards,`,
      input.freelancerName,
    ],
    final: [
      `Hi ${input.clientName},`,
      ``,
      `This is a final notice for invoice ${inv} for ${money(input.amount)}, due ${input.dueDate} — now ${input.daysOverdue} days overdue.${feeLine}`,
      ``,
      `If payment of ${money(totalDue)} is not received within 7 days of this letter, I will pause all current work and pursue the remedies available under our agreement, which may include a collections referral or a small-claims filing. I would much rather not — one payment closes this out completely.`,
      ``,
      `If payment is already on its way, please send the confirmation details so I can stand this down.`,
      ``,
      `Regards,`,
      input.freelancerName,
    ],
  };

  return { letter: bodies[input.tone].join("\n"), fee, totalDue };
}
