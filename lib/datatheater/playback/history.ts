import type { EntityId, StageEvent, TheaterModel } from "../model/types";

/** Activities that name the entity (as actor or subject) at or before the cursor, in timeline order. */
export function history(model: TheaterModel, entityId: EntityId, cursor: number): StageEvent[] {
  return model.events.filter(
    (e) => e.kind === "activity" && e.moment <= cursor && (e.actor === entityId || e.subject === entityId),
  );
}
