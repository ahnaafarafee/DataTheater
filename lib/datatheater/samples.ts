import type { Mapping } from "./model/types";

/**
 * Bundled fictional samples. A sample only supplies a title and a preconfirmed mapping;
 * its file goes through the same parsing, validation, and model code as any upload.
 */
export interface Sample {
  id: string;
  title: string;
  summary: string;
  /** Path under /public. */
  path: string;
  fileName: string;
  mapping: Mapping;
}

export const SAMPLES: Sample[] = [
  {
    id: "employee",
    title: "Employee activity",
    summary: "Two employees, three dated activities across three departments.",
    path: "/samples/employee-activity.csv",
    fileName: "employee-activity.csv",
    mapping: { type: "event", roles: { time: 0, actor: 1, action: 2, subject: 3 } },
  },
  {
    id: "trade",
    title: "Trade connections",
    summary: "Crates shipped between three countries, recorded per year.",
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
    summary: "Three dated transfers between three people. Edit a row and upload it again.",
    path: "/samples/supplies-ledger.csv",
    fileName: "supplies-ledger.csv",
    mapping: { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } },
  },
  {
    id: "partnerships",
    title: "Partnerships",
    summary: "Who partners with whom. No dates, so the network is shown all at once.",
    path: "/samples/partnerships.csv",
    fileName: "partnerships.csv",
    mapping: { type: "relationship", roles: { source: 0, target: 1 }, directed: false },
  },
];

export function findSample(id: string | null | undefined): Sample | undefined {
  return SAMPLES.find((s) => s.id === id);
}
