import { computeLayout } from "../layout/layout";
import { EntityRegistry } from "../model/entities";
import { formatAmount } from "../model/format";
import { buildTimeline } from "../model/timeline";
import type { StageEvent, ValidRow } from "../model/types";
import type { AdapterInput, AdapterOutput } from "./types";

const eventId = (row: ValidRow) => `t:${row.recordId}`;

export function transferCaption(sender: string, receiver: string, amount: number, unit?: string): string {
  return `${sender} sent ${formatAmount(amount, unit)} to ${receiver}`;
}

/** A negative record shown the other way: "B sent £50 to A (recorded as −£50 from A to B)". */
export function reversedCaption(sender: string, receiver: string, amount: number, unit?: string): string {
  return `${transferCaption(receiver, sender, amount, unit)} (recorded as ${formatAmount(-amount, unit)} from ${sender} to ${receiver})`;
}

/**
 * Time + sender + receiver + amount (+ optional unit) → transfers that move on stage.
 * Amounts are what the file records; no balance or currency is inferred. A currency symbol written
 * in the amount cell is that transfer's unit. With `reverseNegatives`, a negative amount is shown as
 * the positive amount moving the other way, and its caption says so.
 */
export function buildTransactionTheater({ table, mapping, rows }: AdapterInput): AdapterOutput {
  const header = (role: "sender" | "receiver") => table.columns[mapping.roles[role]!].display;
  const unitColumn = mapping.roles.unit !== undefined;
  // With a Unit column, each row states its own unit (blank means not recorded).
  // Without one, the unit typed in the mapping applies to every row.
  const fixedUnit = unitColumn ? undefined : mapping.unit?.text.trim() || undefined;

  const timeline = buildTimeline(rows, eventId);
  const participants = new EntityRegistry();

  const events: StageEvent[] = timeline.ordered.map((row) => {
    const { moment, order } = timeline.placement.get(row.recordId)!;
    const sender = participants.add("participant", row.text.sender!, header("sender"), moment, row.recordId);
    const receiver = participants.add("participant", row.text.receiver!, header("receiver"), moment, row.recordId);
    const recorded = row.num.amount!;
    const reversed = recorded < 0;
    const amount = Math.abs(recorded);
    // A unit column wins; then a symbol written in the amount; then the unit set in the mapping.
    const written = !unitColumn && row.symbol !== undefined;
    const unit = unitColumn ? row.text.unit : (row.symbol ?? fixedUnit);
    return {
      id: eventId(row),
      recordId: row.recordId,
      moment,
      order,
      kind: "transfer",
      from: reversed ? receiver : sender,
      to: reversed ? sender : receiver,
      amount,
      ...(unit ? { unit } : {}),
      ...(written ? { unitWritten: true as const } : {}),
      ...(reversed ? { reversed: true as const } : {}),
      caption: reversed
        ? reversedCaption(row.text.sender!, row.text.receiver!, amount, unit)
        : transferCaption(row.text.sender!, row.text.receiver!, amount, unit),
    };
  });

  const entities = participants.list();
  return {
    entities,
    contexts: [],
    links: [],
    events,
    moments: timeline.moments,
    insights: [],
    layout: computeLayout("transaction", entities, []),
  };
}
