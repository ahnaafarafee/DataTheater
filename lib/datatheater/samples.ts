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
];

export function findSample(id: string | null | undefined): Sample | undefined {
  return SAMPLES.find((s) => s.id === id);
}
