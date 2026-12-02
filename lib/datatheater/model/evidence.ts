import { formatRef } from "./format";
import type { Column, RecordId, Role, SourceRef, TheaterModel } from "./types";

export interface EvidenceCell {
  column: Column;
  /** Raw text as written in the file. Render as text, never as HTML. */
  text: string;
  /** Role this column plays in the current mapping, if any. */
  role?: Role;
  formula?: string;
}

export interface EvidenceRow {
  recordId: RecordId;
  ref: SourceRef;
  /** "Record 4" or "Sheet1 · row 7". */
  refLabel: string;
  file: string;
  sheet?: string;
  cells: EvidenceCell[];
}

/** The original records behind any fact, with every column, including unmapped ones. */
export function evidence(model: TheaterModel, recordIds: readonly RecordId[]): EvidenceRow[] {
  const roleOf = new Map<number, Role>();
  for (const [role, column] of Object.entries(model.mapping.roles)) {
    if (column !== undefined) roleOf.set(column, role as Role);
  }
  return recordIds.map((id) => {
    const record = model.table.records[model.recordIndex[id]];
    return {
      recordId: id,
      ref: record.ref,
      refLabel: formatRef(record.ref),
      file: model.table.file,
      sheet: model.table.sheet,
      cells: model.table.columns.map((column) => ({
        column,
        text: record.cells[column.index].text,
        role: roleOf.get(column.index),
        formula: record.cells[column.index].formula,
      })),
    };
  });
}

/** The moment a record belongs to, or null for undated data. */
export function momentOfRecord(model: TheaterModel, id: RecordId): number | null {
  const event = model.events.find((e) => e.recordId === id);
  if (event) return event.moment;
  for (const link of model.links) {
    const o = link.observations.find((x) => x.recordId === id);
    if (o) return o.moment;
  }
  return null;
}

export function refLabelOf(model: TheaterModel, id: RecordId): string {
  return formatRef(model.table.records[model.recordIndex[id]].ref);
}
