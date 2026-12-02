import { fnv1a } from "../model/ids";
import type { EntityId, StyleToken } from "../model/types";

/** Number of colors the stage palette provides. The renderer owns the actual colors. */
export const PALETTE_SIZE = 8;

export function styleFor(id: EntityId): StyleToken {
  return { palette: fnv1a(id) % PALETTE_SIZE };
}
