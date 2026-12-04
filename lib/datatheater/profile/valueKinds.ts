import type { RawTable } from "../model/types";
import { classifyTime } from "../validate/dates";
import { parseNumber } from "../validate/numbers";

export type ValueKind = "date" | "year" | "number" | "label" | "empty";

export interface ColumnProfile {
  index: number;
  kind: ValueKind;
  /** Up to 5 distinct non-blank sample values, as written. */
  samples: string[];
  /** Blank cells, counted over every record. */
  blank: number;
  /** Different non-blank values (trimmed), counted over every record. */
  distinct: number;
}

/** How many records the profiler samples. Validation always checks every record. */
export const SAMPLE_SIZE = 50;

/** Digits with a leading zero, e.g. "0017", are identifiers, not quantities. */
const LEADING_ZERO = /^0\d/;

export function profileColumns(table: RawTable): ColumnProfile[] {
  const sample = table.records.slice(0, SAMPLE_SIZE);
  return table.columns.map((column) => {
    const all = table.records.map((r) => r.cells[column.index]);
    const filled = all.filter((c) => c.text.trim() !== "" || c.typed);
    const counts = { blank: all.length - filled.length, distinct: new Set(filled.map((c) => c.text.trim())).size };
    const cells = sample.map((r) => r.cells[column.index]).filter((c) => c.text.trim() !== "" || c.typed);
    const samples = [...new Set(cells.map((c) => c.text.trim()))].slice(0, 5);
    if (cells.length === 0) return { index: column.index, kind: "empty", samples, ...counts };

    const times = cells.map(classifyTime);
    let kind: ValueKind;
    if (times.every((t) => t.kind === "day" || t.kind === "slash")) kind = "date";
    else if (times.every((t) => t.kind === "year")) kind = "year";
    else if (cells.every((c) => parseNumber(c).kind === "number" && !(c.typed === undefined && LEADING_ZERO.test(c.text.trim())))) {
      kind = "number";
    } else kind = "label";
    return { index: column.index, kind, samples, ...counts };
  });
}
