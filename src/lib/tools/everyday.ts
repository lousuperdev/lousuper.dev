// Everyday workshop: calculators, paperwork math, fun pickers, reaction scoring.

export function mortgagePayment(principal: number, annualRatePct: number, years: number) {
  const n = Math.round(years * 12);
  // Guard the degenerate inputs: a 0-year term or a negative principal has
  // no meaningful payment — report zeros rather than $∞ / $NaN.
  if (!Number.isFinite(principal) || !Number.isFinite(annualRatePct) || !Number.isFinite(years) || n <= 0 || principal < 0) {
    return { monthlyPayment: 0, totalPaid: 0, totalInterest: 0, payments: Math.max(0, n) };
  }
  const r = annualRatePct / 100 / 12;
  const monthly = r === 0 ? principal / n : principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const totalPaid = monthly * n;
  return { monthlyPayment: monthly, totalPaid, totalInterest: Math.max(0, totalPaid - principal), payments: n };
}
export const loanPayment = mortgagePayment;

export function tipCalc(bill: number, tipPct: number, split: number) {
  const tip = bill * tipPct / 100; const total = bill + tip; const per = split > 0 ? total / split : total;
  return { tip, total, perPerson: per, tipPerPerson: split > 0 ? tip / split : tip };
}
export type SalaryUnit = "hourly" | "weekly" | "monthly" | "annual";
export function salaryConvert(amount: number, from: SalaryUnit, hoursPerWeek = 40) {
  const hpw = hoursPerWeek || 40;
  let annual: number;
  if (from === "hourly") annual = amount * hpw * 52;
  else if (from === "weekly") annual = amount * 52;
  else if (from === "monthly") annual = amount * 12;
  else annual = amount;
  return { hourly: annual / (hpw * 52), weekly: annual / 52, monthly: annual / 12, annual, biweekly: annual / 26 };
}
export function compoundInterest(principal: number, ratePct: number, years: number, monthlyContribution = 0, compoundsPerYear = 12) {
  const r = ratePct / 100; const series: { year: number; balance: number }[] = [];
  let balance = principal;
  for (let y = 1; y <= Math.floor(years); y++) {
    // approximate with monthly steps
    for (let m = 0; m < 12; m++) { balance = balance * (1 + r / compoundsPerYear) ** (compoundsPerYear / 12) + monthlyContribution; }
    series.push({ year: y, balance });
  }
  const totalContributions = principal + monthlyContribution * 12 * Math.floor(years);
  return { finalBalance: balance, totalContributions, totalInterest: balance - totalContributions, series };
}
export function gpaCalc(grades: { credits: number; gradePoint: number }[]) {
  const totalCredits = grades.reduce((s, g) => s + g.credits, 0);
  const points = grades.reduce((s, g) => s + g.credits * g.gradePoint, 0);
  return { gpa: totalCredits ? points / totalCredits : 0, totalCredits, totalPoints: points };
}
export function ageCalc(birthDate: Date, atDate: Date = new Date()) {
  let years = atDate.getFullYear() - birthDate.getFullYear();
  let months = atDate.getMonth() - birthDate.getMonth();
  let days = atDate.getDate() - birthDate.getDate();
  if (days < 0) { months--; const prev = new Date(atDate.getFullYear(), atDate.getMonth(), 0); days += prev.getDate(); }
  if (months < 0) { years--; months += 12; }
  const totalDays = Math.floor((atDate.getTime() - birthDate.getTime()) / 86400000);
  return { years, months, days, totalDays, totalWeeks: Math.floor(totalDays / 7), totalMonths: years * 12 + months };
}
function fmtTime(d: Date) { return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
export function sleepCycles(time: string, mode: "wake" | "bed", fallAsleepMin = 14) {
  const [h, m] = time.split(":").map(Number); if (isNaN(h)) return [];
  const base = new Date(); base.setHours(h, m || 0, 0, 0);
  const out: { cycles: number; time: string; hours: number }[] = [];
  for (const cycles of [6, 5, 4, 3]) {
    const mins = cycles * 90;
    const t = new Date(base.getTime() + (mode === "wake" ? -(mins + fallAsleepMin) : mins + fallAsleepMin) * 60000);
    out.push({ cycles, time: fmtTime(t), hours: mins / 60 });
  }
  return out;
}
export interface InvoiceItem { description: string; quantity: number; unitPrice: number; }
export function invoiceTotals(items: InvoiceItem[], taxPct: number, discountPct = 0) {
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const discount = subtotal * discountPct / 100; const taxable = subtotal - discount; const tax = taxable * taxPct / 100;
  return { subtotal, discount, tax, total: taxable + tax };
}
export function seededRandom(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function pickRandom<T>(arr: T[], rand: () => number = Math.random): T | undefined { return arr.length ? arr[Math.floor(rand() * arr.length)] : undefined; }
export function makeTeams(names: string[], teamCount: number, rand: () => number = Math.random): string[][] {
  const s = shuffle(names.filter(n => n.trim()), rand); const teams: string[][] = Array.from({ length: Math.max(1, teamCount) }, () => []);
  s.forEach((n, i) => teams[i % teams.length].push(n)); return teams;
}
export function rollDice(count: number, sides: number, rand: () => number = Math.random): number[] { return Array.from({ length: Math.max(0, count) }, () => 1 + Math.floor(rand() * sides)); }
export function flipCoins(count: number, rand: () => number = Math.random): ("Heads" | "Tails")[] { return Array.from({ length: Math.max(0, count) }, () => rand() < 0.5 ? "Heads" : "Tails"); }
export function reactionStats(attempts: number[]) { if (!attempts.length) return { best: 0, average: 0, count: 0 }; return { best: Math.min(...attempts), average: attempts.reduce((a, b) => a + b, 0) / attempts.length, count: attempts.length }; }
export function formatMoney(n: number) { return Number.isFinite(n) ? n.toLocaleString(undefined, { style: "currency", currency: "USD" }) : "—"; }
export function formatBytes(n: number) { if (n < 1024) return `${n} B`; if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`; return `${(n / 1048576).toFixed(2)} MB`; }
export function parsePageRanges(input: string, total: number): number[] {
  const out = new Set<number>();
  for (const part of input.split(",").map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)\s*-\s*(\d+)$/); if (m) { for (let i = +m[1]; i <= +m[2]; i++) if (i >= 1 && i <= total) out.add(i - 1); }
    else { const n = parseInt(part); if (n >= 1 && n <= total) out.add(n - 1); }
  }
  return [...out].sort((a, b) => a - b);
}
