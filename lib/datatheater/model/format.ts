import type { Role, SourceRef } from "./types";

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** "100" or "100 crates". The unit is shown exactly as supplied. */
export function formatAmount(value: number, unit?: string): string {
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value);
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
