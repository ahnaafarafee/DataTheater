import type { EntityId, Link, Observation, TheaterModel } from "../model/types";

export interface Connection {
  link: Link;
  /** Observations in the current frame's scope: the selected period, or all of them when undated. */
  observations: Observation[];
}

/** Links touching an entity, limited to the same scope the stage shows. */
export function connectionsOf(model: TheaterModel, entityId: EntityId, cursor: number): Connection[] {
  const dated = model.moments.length > 0;
  const result: Connection[] = [];
  for (const link of model.links) {
    if (link.a !== entityId && link.b !== entityId) continue;
    const observations = dated ? link.observations.filter((o) => o.moment === cursor) : link.observations;
    if (observations.length > 0) result.push({ link, observations });
  }
  return result;
}
