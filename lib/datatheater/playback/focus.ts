import { LARGE_CAST } from "../layout/layout";
import { scenePositions, type SceneEdge } from "../layout/scene";
import type { EntityId, Point, StageEvent, TheaterModel } from "../model/types";
import type { Frame } from "./frame";

/** Above this many participants, the stage draws one scene per moment. The cast list always has everyone. */
export const STAGE_LIMIT = LARGE_CAST;
/** Most lines a large-cast scene draws: the same number of records the caption lists. Fewer when they do not fit. */
export const SCENE_LINES = 8;

export interface Focus {
  /** The frame as the stage draws it. A large cast keeps only the scene's lines; captions use the full frame. */
  stage: Frame;
  /** Participants to draw, in first-appearance order. */
  drawn: EntityId[];
  /** Where each drawn participant and context area stands. */
  positions: Record<EntityId, Point>;
  /** Participants that exist at this moment (visible), drawn or not. */
  visible: number;
  /** Lines (activities, transfers, or connections) in the frame, and how many the stage draws. */
  lines: { total: number; shown: number };
  /** True when some visible participants or some lines are not drawn. */
  partial: boolean;
}

interface Line {
  id: string;
  ends: (EntityId | undefined)[];
}

/** The frame's lines in caption order: activities, transfers, then connections. */
function frameLines(model: TheaterModel, frame: Frame): Line[] {
  const byId = new Map(model.links.map((l) => [l.id, l]));
  return [
    ...frame.activities.map((e) => ({ id: e.id, ends: [e.actor, e.subject] })),
    ...frame.transfers.map((e) => ({ id: e.id, ends: [e.from, e.to] })),
    ...frame.links.map((fl) => ({ id: fl.id, ends: [byId.get(fl.id)?.a, byId.get(fl.id)?.b] })),
  ];
}

/**
 * Transfers the stage moves as parcels, in input order: both ends drawn, and not a self-transfer.
 * A parcel's place in this list sets when it starts, and the list's length sets how long playback
 * holds the moment, so transfers left out of a large-cast scene add no waiting.
 */
export function parcels(stage: Frame, drawn: readonly EntityId[]): StageEvent[] {
  const onStage = new Set(drawn);
  return stage.transfers
    .filter((t) => t.from !== undefined && t.to !== undefined && t.from !== t.to && onStage.has(t.from) && onStage.has(t.to))
    .sort((a, b) => a.order - b.order);
}

/** Lines the stage draws for a frame, from actor to context, sender to receiver, or between linked names. */
export function sceneEdges(model: TheaterModel, stage: Frame): SceneEdge[] {
  const byId = new Map(model.links.map((l) => [l.id, l]));
  const out: SceneEdge[] = [];
  for (const a of stage.activities) if (a.actor && a.subject) out.push({ from: a.actor, to: a.subject, directed: true });
  for (const t of stage.transfers) if (t.from && t.to) out.push({ from: t.from, to: t.to, directed: true });
  for (const fl of stage.links) {
    const link = byId.get(fl.id);
    if (link) out.push({ from: link.a, to: link.b, directed: link.directed });
  }
  return out;
}

/**
 * What the stage draws. Small casts draw every visible participant at its fixed position.
 * Large casts draw a scene: up to SCENE_LINES of the frame's lines in caption order (the selection's
 * own lines first), the names those lines connect, and the selection, arranged for that scene.
 */
export function focusEntities(model: TheaterModel, frame: Frame, selection: EntityId | null, limit = STAGE_LIMIT): Focus {
  const visible = frame.visibleEntities;
  const all = frameLines(model, frame);
  if (model.entities.length <= limit) {
    const lines = { total: all.length, shown: all.length };
    return { stage: frame, drawn: visible, positions: model.layout, visible: visible.length, lines, partial: false };
  }

  const touches = (l: Line) => selection !== null && l.ends.includes(selection);
  const ordered = [...all.filter(touches), ...all.filter((l) => !touches(l))];
  const isVisible = new Set(visible);

  const scene = (count: number) => {
    const chosen = ordered.slice(0, count);
    const keep = new Set(chosen.map((l) => l.id));
    const named = new Set<EntityId>(selection !== null && isVisible.has(selection) ? [selection] : []);
    for (const l of chosen) for (const id of l.ends) if (id !== undefined && isVisible.has(id)) named.add(id);
    const activities = frame.activities.filter((a) => keep.has(a.id));
    const stage: Frame = {
      ...frame,
      activities,
      transfers: frame.transfers.filter((t) => keep.has(t.id)),
      links: frame.links.filter((fl) => keep.has(fl.id)),
      // A context area lights up only for a record the stage draws.
      activeContexts: frame.activeContexts.filter((c) => activities.some((a) => a.subject === c)),
    };
    const drawn = visible.filter((id) => named.has(id));
    return { stage, drawn, shown: chosen.length, ...scenePositions(model, drawn, sceneEdges(model, stage)) };
  };

  // As many lines as fit without crowding the labels; the caption and lists keep the rest.
  let best = scene(Math.min(SCENE_LINES, ordered.length));
  while (!best.fits && best.shown > 1) best = scene(best.shown - 1);
  return {
    stage: best.stage,
    drawn: best.drawn,
    positions: best.positions,
    visible: visible.length,
    lines: { total: all.length, shown: best.shown },
    partial: best.drawn.length < visible.length || best.shown < all.length,
  };
}
