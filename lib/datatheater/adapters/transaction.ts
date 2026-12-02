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

/**
 * Time + sender + receiver + amount (+ optional unit) → transfers that move on stage.
 * Amounts are what the file records; no balance or currency is inferred.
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
    const from = participants.add("participant", row.text.sender!, header("sender"), moment, row.recordId);
    const to = participants.add("participant", row.text.receiver!, header("receiver"), moment, row.recordId);
    const amount = row.num.amount!;
    const unit = unitColumn ? row.text.unit : fixedUnit;
    return {
      id: eventId(row),
      recordId: row.recordId,
      moment,
      order,
      kind: "transfer",
      from,
      to,
      amount,
      ...(unit ? { unit } : {}),
      caption: transferCaption(row.text.sender!, row.text.receiver!, amount, unit),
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
