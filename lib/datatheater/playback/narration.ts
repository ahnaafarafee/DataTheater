import { observationSummary } from "../adapters/relationship";
import type { EntityId, Link, RecordId, TheaterModel } from "../model/types";

export interface NarrationLine {
  key: string;
  /** Moment index, or null for undated data. */
  moment: number | null;
  /** Plain text with direction in words, e.g. "Alice sent 100 to Bob" or "Bangladesh to Germany: 230 crates". */
  text: string;
  recordIds: RecordId[];
}

function label(model: TheaterModel, id: EntityId): string {
  return model.entities.find((e) => e.id === id)?.label ?? id;
}

/** "Bangladesh to Germany" for a directed link, "Harbor Works and Lumen Labs" when no direction is recorded. */
export function spokenLinkName(model: TheaterModel, link: Pick<Link, "a" | "b" | "directed">): string {
  return `${label(model, link.a)} ${link.directed ? "to" : "and"} ${label(model, link.b)}`;
}

/**
 * The whole theater as text, in timeline order: a screen-reader and keyboard equivalent of the stage.
 * Every line cites its records.
 */
export function narrationLines(model: TheaterModel): NarrationLine[] {
  if (model.type !== "relationship") {
    return model.events.map((e) => ({ key: e.id, moment: e.moment, text: e.caption, recordIds: [e.recordId] }));
  }
  const lines: NarrationLine[] = [];
  const dated = model.moments.length > 0;
  const moments: (number | null)[] = dated ? model.moments.map((m) => m.index) : [null];
  for (const moment of moments) {
    for (const link of model.links) {
      const observations = link.observations.filter((o) => o.moment === moment);
      if (observations.length === 0) continue;
      const summary = observationSummary(model, observations);
      lines.push({
        key: `${link.id}@${moment ?? "all"}`,
        moment,
        text: summary ? `${spokenLinkName(model, link)}: ${summary}` : spokenLinkName(model, link),
        recordIds: observations.map((o) => o.recordId),
      });
    }
  }
  return lines;
}
