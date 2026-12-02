import type { EntityId, TheaterModel } from "../model/types";
import type { Frame } from "./frame";

/** Above this many participants, the stage draws a focused subset. The cast list always has everyone. */
export const STAGE_LIMIT = 24;

export interface Focus {
  /** Participants to draw, in first-appearance order. */
  drawn: EntityId[];
  /** Participants that exist at this moment (visible), drawn or not. */
  visible: number;
  /** True when some visible participants are not drawn. */
  partial: boolean;
}

/** Entities connected to `id` in this frame: links, transfers, or a shared activity. */
function neighbors(model: TheaterModel, frame: Frame, id: EntityId): EntityId[] {
  const out = new Set<EntityId>();
  for (const fl of frame.links) {
    const link = model.links.find((l) => l.id === fl.id);
    if (!link) continue;
    if (link.a === id) out.add(link.b);
    if (link.b === id) out.add(link.a);
  }
  for (const t of frame.transfers) {
    if (t.from === id && t.to) out.add(t.to);
    if (t.to === id && t.from) out.add(t.from);
  }
  out.delete(id);
  return [...out];
}

/**
 * Which participants to draw. Small casts are drawn in full. Large casts draw, in priority order:
 * the selected entity, whoever is active in this moment, the selection's neighbors, then the
 * earliest-appearing visible entities, up to STAGE_LIMIT. Positions come from the model layout,
 * so an entity never moves between frames.
 */
export function focusEntities(model: TheaterModel, frame: Frame, selection: EntityId | null, limit = STAGE_LIMIT): Focus {
  const visible = frame.visibleEntities;
  if (visible.length <= limit) return { drawn: visible, visible: visible.length, partial: false };

  const isVisible = new Set(visible);
  const chosen = new Set<EntityId>();
  const add = (id: EntityId) => {
    if (chosen.size < limit && isVisible.has(id)) chosen.add(id);
  };
  if (selection) add(selection);
  frame.activeEntities.forEach(add);
  if (selection) neighbors(model, frame, selection).forEach(add);
  visible.forEach(add);

  const drawn = visible.filter((id) => chosen.has(id));
  return { drawn, visible: visible.length, partial: true };
}
