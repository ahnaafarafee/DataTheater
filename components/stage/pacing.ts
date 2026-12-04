import type { EntityId, TheaterModel } from "@/lib/datatheater/model/types";
import { focusEntities, parcels } from "@/lib/datatheater/playback/focus";
import { frame } from "@/lib/datatheater/playback/frame";

/** How long each moment stays on stage during playback, at least. */
export const MOMENT_MS = 1600;
/** Seconds between parcels that share a moment. */
export const TRANSFER_STEP_S = 0.7;
/** Seconds each parcel takes to travel. */
export const TRANSFER_TRAVEL_S = 0.9;

/**
 * How long playback holds a moment: until the last parcel the stage draws has arrived, and at
 * least MOMENT_MS. Transfers a large-cast scene leaves out add no wait.
 */
export function holdMs(model: TheaterModel, cursor: number, selection: EntityId | null): number {
  const focus = focusEntities(model, frame(model, cursor), selection);
  const moving = parcels(focus.stage, focus.drawn).length;
  return Math.max(MOMENT_MS, TRANSFER_TRAVEL_S * 1000 + moving * TRANSFER_STEP_S * 1000);
}
