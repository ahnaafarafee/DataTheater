import type { EntityId, Point, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame } from "@/lib/datatheater/playback/frame";

/**
 * Presentation-only decisions for crowded frames. Nothing here changes what the frame
 * contains: every value stays in the caption, the record list, and each line's accessible name.
 */

/** Above this many lines on stage, value labels give way to the lines themselves. */
export const BUSY_LINES = 12;

/** The frame restricted to lines whose ends are both drawn. Captions and lists keep the full frame. */
export function onStageFrame(model: TheaterModel, frame: Frame, drawn: EntityId[]): Frame {
  const visible = new Set(drawn);
  const byId = new Map(model.links.map((l) => [l.id, l]));
  return {
    ...frame,
    links: frame.links.filter((fl) => {
      const link = byId.get(fl.id);
      return link !== undefined && visible.has(link.a) && visible.has(link.b);
    }),
    transfers: frame.transfers.filter((t) => t.from !== undefined && t.to !== undefined && visible.has(t.from) && visible.has(t.to)),
  };
}

/** Number of lines the stage draws for a frame already restricted by `onStageFrame`. */
export function stageLineCount(model: TheaterModel, onStage: Frame, drawn: EntityId[]): number {
  const visible = new Set(drawn);
  const byId = new Map(model.links.map((l) => [l.id, l]));
  const links = onStage.links.filter((fl) => {
    const link = byId.get(fl.id);
    return link !== undefined && link.a !== link.b;
  }).length;
  const transfers = onStage.transfers.filter((t) => t.from !== t.to).length;
  const connectors = onStage.activities.filter((a) => a.actor && a.subject && visible.has(a.actor)).length;
  return links + transfers + connectors;
}

export function isBusyStage(model: TheaterModel, frame: Frame, drawn: EntityId[]): boolean {
  return stageLineCount(model, onStageFrame(model, frame, drawn), drawn) > BUSY_LINES;
}

/**
 * normal: labeled as usual. quiet: busy stage, label shown on hover or focus.
 * related: busy stage, touches the selection, labeled. dimmed: busy stage, unrelated to the selection.
 */
export type Emphasis = "normal" | "quiet" | "related" | "dimmed";

export function emphasisFor(busy: boolean, selection: EntityId | null, ends: (EntityId | undefined)[]): Emphasis {
  if (!busy) return "normal";
  if (selection === null) return "quiet";
  return ends.includes(selection) ? "related" : "dimmed";
}

/** Bold 18px label: roughly this many stage units per character at scale 1. */
const CHAR_WIDTH = 10.4;
const LABEL_HEIGHT = 24;
const MIN_CHARS = 5;
const MAX_CHARS = 16;

/**
 * Longest name each drawn figure can show without reaching a neighbor's label.
 * Labels are centered, so a label must be narrower than the gap to the nearest figure on its line.
 */
export function labelLengths(layout: Record<EntityId, Point>, drawn: EntityId[], scale: number): Record<EntityId, number> {
  const points = drawn.map((id) => ({ id, p: layout[id] })).filter((x) => x.p !== undefined);
  const out: Record<EntityId, number> = {};
  for (const { id, p } of points) {
    let gap = Infinity;
    for (const other of points) {
      if (other.id === id || Math.abs(other.p.y - p.y) >= LABEL_HEIGHT * scale) continue;
      gap = Math.min(gap, Math.abs(other.p.x - p.x));
    }
    const chars = Math.floor((gap - 6) / (CHAR_WIDTH * scale));
    out[id] = Number.isFinite(chars) ? Math.max(MIN_CHARS, Math.min(MAX_CHARS, chars)) : MAX_CHARS;
  }
  return out;
}
