import type { Role, SourceRef } from "./types";

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** "100" or "100 crates". The unit is shown exactly as supplied. */
export function formatAmount(value: number, unit?: string): string {
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value);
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
