import type { Entity, EntityId, TheaterModel } from "./types";

export function findEntity(model: TheaterModel, id: EntityId): Entity | undefined {
  return model.entities.find((e) => e.id === id) ?? model.contexts.find((e) => e.id === id);
}

export function momentLabel(model: TheaterModel, index: number | null): string | null {
  return index === null ? null : (model.moments[index]?.time.label ?? null);
}
