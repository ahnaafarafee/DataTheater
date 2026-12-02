import { formatNumber } from "../model/format";
import type { EntityId, RecordId, StageEvent, TheaterModel } from "../model/types";

export interface UnitTotal {
  /** The unit as recorded, or null when none is recorded. Different units are never added together. */
  unit: string | null;
  received: number;
  sent: number;
  receivedRecords: RecordId[];
  sentRecords: RecordId[];
}

export interface EntityTotals {
  /** Moment index the totals run through (inclusive). */
  through: number;
  /** One group per unit, in first-seen order. */
  groups: UnitTotal[];
  /** True when the entity's transfers use more than one unit, so no combined figure exists. */
  mixedUnits: boolean;
}

export type Side = "received" | "sent";

/**
 * Sent and received totals for one participant, over transfers at or before the cursor.
 * These are sums of recorded transfers, not balances: an opening balance is unknown.
 * A self-transfer counts once on each side. Each record contributes at most once per side.
 */
export function totals(model: TheaterModel, entityId: EntityId, cursor: number): EntityTotals {
  const groups = new Map<string | null, UnitTotal>();
  const group = (unit: string | null) => {
    let g = groups.get(unit);
    if (!g) {
      g = { unit, received: 0, sent: 0, receivedRecords: [], sentRecords: [] };
      groups.set(unit, g);
    }
    return g;
  };
  for (const e of model.events) {
    if (e.kind !== "transfer" || e.moment > cursor || e.amount === undefined) continue;
    if (e.to === entityId) {
      const g = group(e.unit ?? null);
      g.received += e.amount;
      g.receivedRecords.push(e.recordId);
    }
    if (e.from === entityId) {
      const g = group(e.unit ?? null);
      g.sent += e.amount;
      g.sentRecords.push(e.recordId);
    }
  }
  const list = [...groups.values()];
  return { through: cursor, groups: list, mixedUnits: list.length > 1 };
}

/** Transfers naming the entity at or before the cursor, in timeline order. */
export function transfersOf(model: TheaterModel, entityId: EntityId, cursor: number): StageEvent[] {
  return model.events.filter((e) => e.kind === "transfer" && e.moment <= cursor && (e.from === entityId || e.to === entityId));
}

/** "100 + 60 + 20 = 180", or just "100" for one record. Long sums are shortened; every record stays listed. */
export function sumArithmetic(model: TheaterModel, recordIds: RecordId[], maxTerms = 12): string {
  const amounts = recordIds.map((id) => model.events.find((e) => e.recordId === id)?.amount ?? 0);
  const total = amounts.reduce((a, b) => a + b, 0);
  if (amounts.length <= 1) return formatNumber(total);
  if (amounts.length > maxTerms) {
    return `${amounts.slice(0, 3).map(formatNumber).join(" + ")} + … (${amounts.length} values) = ${formatNumber(total)}`;
  }
  return `${amounts.map(formatNumber).join(" + ")} = ${formatNumber(total)}`;
}
