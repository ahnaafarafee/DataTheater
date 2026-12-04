import type { Mapping } from "./model/types";

/**
 * Bundled fictional samples. A sample only supplies a title and a preconfirmed mapping;
 * its file goes through the same parsing, validation, and model code as any upload.
 */
export interface Sample {
  id: string;
  title: string;
  /** Path under /public. */
  path: string;
  fileName: string;
  mapping: Mapping;
}

export const SAMPLES: Sample[] = [
  {
    id: "employee",
    title: "Employee activity",
    path: "/samples/employee-activity.csv",
    fileName: "employee-activity.csv",
    mapping: { type: "event", roles: { time: 0, actor: 1, action: 2, subject: 3 } },
  },
  {
    id: "trade",
    title: "Trade connections",
    path: "/samples/trade-connections.csv",
    fileName: "trade-connections.csv",
    mapping: {
      type: "relationship",
      roles: { source: 1, target: 2, period: 0, weight: 3 },
      directed: true,
      unit: { text: "crates", origin: "header" },
    },
  },
  {
    id: "supplies",
    title: "Supplies ledger",
    path: "/samples/supplies-ledger.csv",
    fileName: "supplies-ledger.csv",
    mapping: { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } },
  },
  {
    id: "partnerships",
    title: "Partnerships",
    path: "/samples/partnerships.csv",
    fileName: "partnerships.csv",
    mapping: { type: "relationship", roles: { source: 0, target: 1 }, directed: false },
  },
];

export function findSample(id: string | null | undefined): Sample | undefined {
  return SAMPLES.find((s) => s.id === id);
}

/**
 * Larger, messier fictional files (made by `scripts/make-complex-samples.mjs`) with no mapping at all.
 * Each one opens on the mapping screen with the profiler's own suggestion, exactly like an upload,
 * and Home lists it under the structure that suggestion names.
 */
export interface LargerSample {
  id: string;
  title: string;
  /** What makes the file harder to read than the small samples. Shown on Home. */
  note: string;
  /** Path under /public. */
  path: string;
  fileName: string;
}

export const LARGER_SAMPLES: LargerSample[] = [
  {
    id: "company-activity",
    title: "Company activity log",
    note: "Sorted by person rather than date, with some day-first dates and blank departments.",
    path: "/samples/company-activity.csv",
    fileName: "company-activity.csv",
  },
  {
    id: "global-trade",
    title: "Global trade",
    note: "Shuffled rows, comma-grouped numbers, blank values, and some second shipments in one year.",
    path: "/samples/global-trade.csv",
    fileName: "global-trade.csv",
  },
  {
    id: "marketplace-ledger",
    title: "Marketplace ledger",
    note: "Amounts in USD, EUR, or BDT, some with no currency, and payout days of 60 to 90 transfers.",
    path: "/samples/marketplace-ledger.csv",
    fileName: "marketplace-ledger.csv",
  },
];

export function findLargerSample(id: string | null | undefined): LargerSample | undefined {
  return LARGER_SAMPLES.find((s) => s.id === id);
}
