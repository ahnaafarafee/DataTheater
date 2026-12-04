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

/**
 * Real public files from the web (see `public/samples/complex/SOURCES.md`), not fictional and not made for
 * DataTheater. Like the larger samples they have no mapping and open on the mapping screen. Home lists them
 * together, not under a structure.
 */
export interface PublicDataset extends LargerSample {
  source: { name: string; url: string };
  licence: { name: string; url: string };
}

const OGL = {
  name: "Open Government Licence v3.0",
  url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
};
const ASOIAF_SOURCE = { name: "Andrew Beveridge", url: "https://github.com/mathbeveridge/asoiaf" };
const CC_BY_NC_SA = { name: "CC BY-NC-SA 4.0", url: "https://creativecommons.org/licenses/by-nc-sa/4.0/" };

export const PUBLIC_DATASETS: PublicDataset[] = [
  {
    id: "nobel-laureates",
    title: "Nobel laureates",
    note: "One row per prize, with names, birth and death dates, places, and prize details.",
    path: "/samples/complex/nobel-laureates.csv",
    fileName: "nobel-laureates.csv",
    source: { name: "Nobel Prize API", url: "https://api.nobelprize.org/v1/laureate.csv" },
    licence: {
      name: "CC0",
      url: "https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org",
    },
  },
  {
    id: "asoiaf-book1",
    title: "A Song of Ice and Fire: character interactions, book 1",
    note: "Pairs of characters and how often they interact in the first book.",
    path: "/samples/complex/asoiaf-book1-edges.csv",
    fileName: "asoiaf-book1-edges.csv",
    source: ASOIAF_SOURCE,
    licence: CC_BY_NC_SA,
  },
  {
    id: "asoiaf-all",
    title: "A Song of Ice and Fire: character interactions, all books",
    note: "The same kind of pairs across all five books.",
    path: "/samples/complex/asoiaf-all-edges.csv",
    fileName: "asoiaf-all-edges.csv",
    source: ASOIAF_SOURCE,
    licence: CC_BY_NC_SA,
  },
  {
    id: "hmt-spend",
    title: "HM Treasury spending over £25,000, January 2024",
    note: "Day-first dates and amounts with surrounding spaces.",
    path: "/samples/complex/hmt-spend-over-25k-2024-01.csv",
    fileName: "hmt-spend-over-25k-2024-01.csv",
    source: {
      name: "HM Treasury",
      url: "https://www.gov.uk/government/publications/hmt-spend-greater-than-25000-january-2024",
    },
    licence: OGL,
  },
  {
    id: "hmpps-spend",
    title: "HM Prison and Probation Service spending over £25,000, March 2024",
    note: "Saved as Windows-1252 rather than UTF-8, with amounts written like £60,519.22. Two-digit years were rewritten with four digits.",
    path: "/samples/complex/hmpps-spend-over-25k-2024-03.csv",
    fileName: "hmpps-spend-over-25k-2024-03.csv",
    source: {
      name: "HM Prison and Probation Service",
      url: "https://assets.publishing.service.gov.uk/media/6914631feba5bda2026fc80b/HMPPS_-_spend_March_2024.csv",
    },
    licence: OGL,
  },
];

/** A file opened by `?file=`: a larger sample or a public dataset. Both take the upload path. */
export function findLargerSample(id: string | null | undefined): LargerSample | undefined {
  return LARGER_SAMPLES.find((s) => s.id === id) ?? PUBLIC_DATASETS.find((s) => s.id === id);
}
