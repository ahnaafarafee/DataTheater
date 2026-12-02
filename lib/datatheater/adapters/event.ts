import { computeLayout } from "../layout/layout";
import { EntityRegistry } from "../model/entities";
import { buildTimeline } from "../model/timeline";
import type { StageEvent, ValidRow } from "../model/types";
import type { AdapterInput, AdapterOutput } from "./types";

const eventId = (row: ValidRow) => `e:${row.recordId}`;

/** Event caption: the recorded words, joined. "Alice · Joined · Sales". */
export function activityCaption(actor: string, action: string, subject?: string): string {
  return [actor, action, subject].filter((p) => p !== undefined && p !== "").join(" · ");
}

/** Time + actor + action (+ optional subject/description) → highlighted activities over time. */
export function buildEventTheater({ table, mapping, rows }: AdapterInput): AdapterOutput {
  const header = (role: keyof typeof mapping.roles) => {
    const column = mapping.roles[role];
    return column === undefined ? "" : table.columns[column].display;
  };
  const timeline = buildTimeline(rows, eventId);
  const participants = new EntityRegistry();
  const contexts = new EntityRegistry();

  const events: StageEvent[] = timeline.ordered.map((row) => {
    const { moment, order } = timeline.placement.get(row.recordId)!;
    const actorLabel = row.text.actor!;
    const action = row.text.action!;
    const subjectLabel = row.text.subject;
    const actor = participants.add("participant", actorLabel, header("actor"), moment, row.recordId);
    const subject = subjectLabel ? contexts.add("context", subjectLabel, header("subject"), moment, row.recordId) : undefined;
    return {
      id: eventId(row),
      recordId: row.recordId,
      moment,
      order,
      kind: "activity",
      actor,
      action,
      subject,
      description: row.text.description,
      caption: activityCaption(actorLabel.trim(), action, subjectLabel),
    };
  });

  const entities = participants.list();
  const contextList = contexts.list();
  return {
    entities,
    contexts: contextList,
    links: [],
    events,
    moments: timeline.moments,
    insights: [],
    layout: computeLayout("event", entities, contextList),
  };
}
