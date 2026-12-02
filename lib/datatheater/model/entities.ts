import { styleFor } from "../layout/style";
import { contextId, participantId } from "./ids";
import type { Entity, EntityId, RecordId } from "./types";

/**
 * Registers entities in the order they are first named. Call `add` in timeline order
 * so `firstMoment` and `firstRecord` describe the earliest recorded appearance.
 */
export class EntityRegistry {
  private readonly byId = new Map<EntityId, Entity>();

  add(kind: Entity["kind"], label: string, roleLabel: string, moment: number | null, record: RecordId): EntityId {
    const id = kind === "participant" ? participantId(label) : contextId(label);
    const existing = this.byId.get(id);
    if (!existing) {
      this.byId.set(id, {
        id,
        label: label.trim(),
        kind,
        roleLabel,
        roleLabels: [roleLabel],
        firstMoment: moment,
        firstRecord: record,
        style: styleFor(id),
      });
    } else if (!existing.roleLabels.includes(roleLabel)) {
      existing.roleLabels.push(roleLabel);
    }
    return id;
  }

  list(): Entity[] {
    return [...this.byId.values()];
  }
}
