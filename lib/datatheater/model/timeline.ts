import type { Moment, RecordId, ValidRow } from "./types";

export interface Placement {
  moment: number;
  /** Input order within the moment. */
  order: number;
}

export interface Timeline {
  moments: Moment[];
  /** Dated rows in timeline order: by time, then input order. */
  ordered: ValidRow[];
  placement: Map<RecordId, Placement>;
}

/**
 * Group dated rows into moments. Equal times form one moment and keep input order.
 * `eventIdOf` names the stage event each row becomes.
 */
export function buildTimeline(rows: ValidRow[], eventIdOf: (row: ValidRow) => string): Timeline {
  const dated = rows
    .map((row, input) => ({ row, input }))
    .filter((x) => x.row.time !== null)
    .sort((a, b) => a.row.time!.key - b.row.time!.key || a.input - b.input);

  const moments: Moment[] = [];
  const placement = new Map<RecordId, Placement>();
  for (const { row } of dated) {
    let current = moments[moments.length - 1];
    if (!current || current.time.key !== row.time!.key) {
      current = { index: moments.length, time: row.time!, eventIds: [], recordIds: [], sharedTime: false };
      moments.push(current);
    }
    placement.set(row.recordId, { moment: current.index, order: current.recordIds.length });
    current.recordIds.push(row.recordId);
    current.eventIds.push(eventIdOf(row));
  }
  for (const m of moments) m.sharedTime = m.recordIds.length > 1;

  return { moments, ordered: dated.map((x) => x.row), placement };
}
