import type { Role, SourceRef } from "./types";

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

const moneyFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });

/** Units that are a currency symbol, written before the number like £5 (see validate/numbers.ts). */
const SYMBOL_UNITS = new Set(["£", "$", "€", "¥", "₹", "৳", "₩", "₦", "₱", "₺", "₽"]);

/**
 * "100", "100 crates", or "£60,519.22". The unit is shown exactly as supplied. A currency symbol goes
 * before the number, and an amount with pence or cents keeps two decimals (32,434.80, not 32,434.8).
 */
export function formatAmount(value: number, unit?: string): string {
  if (!unit) return formatNumber(value);
  if (!SYMBOL_UNITS.has(unit)) return `${formatNumber(value)} ${unit}`;
  const digits = Number.isInteger(value) ? formatNumber(Math.abs(value)) : moneyFormat.format(Math.abs(value));
  return `${value < 0 ? "−" : ""}${unit}${digits}`;
}

/** "1 record" or "1,091 records". */
export function countOf(count: number, one: string, many: string): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}

/** "A", "A and B", or "A, B, and C". */
export function listOf(items: readonly string[]): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** A column header or recorded value inside a sentence: “Activity”. */
export function quoted(text: string): string {
  return `“${text}”`;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDay(y: number, m: number, d: number): string {
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "Record 4" for CSV, "Sheet1 · row 7" for Excel. */
export function formatRef(ref: SourceRef): string {
  return ref.kind === "csv" ? `Record ${ref.record}` : `${ref.sheet} · row ${ref.row}`;
}

export const ROLE_LABELS: Record<Role, string> = {
  time: "Time",
  actor: "Actor",
  action: "Action",
  subject: "Subject",
  description: "Description",
  source: "Source",
  target: "Target",
  period: "Period",
  weight: "Weight",
  sender: "Sender",
  receiver: "Receiver",
  amount: "Amount",
  unit: "Unit",
};
