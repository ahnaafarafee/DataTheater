import type { Entity, EntityId, Insight, LinkId, Observation, StageEvent, TheaterModel } from "../model/types";

export interface FrameLink {
  id: LinkId;
  observations: Observation[];
}

/** Everything the stage draws for one moment. Derived from the model and cursor only. */
export interface Frame {
  /** Moment index, or null for undated data. */
  cursor: number | null;
  timeLabel: string | null;
  /** What the frame shows, e.g. "Activity on Jan 5, 2026 · history through this date". */
  scope: string;
  visibleEntities: EntityId[];
  visibleContexts: EntityId[];
  activeEntities: EntityId[];
  activeContexts: EntityId[];
  activities: StageEvent[];
  transfers: StageEvent[];
  links: FrameLink[];
  insights: Insight[];
  sharedTime: boolean;
}

/** Clamp a cursor to the model's moments. */
export function clampCursor(model: TheaterModel, cursor: number): number {
  if (model.moments.length === 0) return 0;
  return Math.min(Math.max(0, Math.trunc(cursor)), model.moments.length - 1);
}

const appeared = (cursor: number | null) => (e: Entity) =>
  cursor === null || e.firstMoment === null || e.firstMoment <= cursor;

function scopeFor(model: TheaterModel, label: string | null): string {
  if (label === null) return "All recorded links (undated)";
  switch (model.type) {
    case "event":
      return `Activity on ${label} · history through this date`;
    case "transaction":
      return `Transfers on ${label} · totals through this date`;
    case "relationship":
      return `Observations in ${label}`;
  }
}

export function frame(model: TheaterModel, rawCursor: number): Frame {
  const dated = model.moments.length > 0;
  const cursor = dated ? clampCursor(model, rawCursor) : null;
  const moment = cursor === null ? null : model.moments[cursor];

  const atMoment = moment === null ? [] : model.events.filter((e) => e.moment === cursor);
  const activities = atMoment.filter((e) => e.kind === "activity");
  const transfers = atMoment.filter((e) => e.kind === "transfer");

  const active = new Set<EntityId>();
  const activeContexts = new Set<EntityId>();
  for (const e of activities) {
    if (e.actor) active.add(e.actor);
    if (e.subject) activeContexts.add(e.subject);
  }
  for (const e of transfers) {
    if (e.from) active.add(e.from);
    if (e.to) active.add(e.to);
  }

  const links: FrameLink[] = [];
  for (const link of model.links) {
    const observations = cursor === null ? link.observations : link.observations.filter((o) => o.moment === cursor);
    if (observations.length > 0) {
      links.push({ id: link.id, observations });
      if (cursor !== null) {
        active.add(link.a);
        active.add(link.b);
      }
    }
  }

  return {
    cursor,
    timeLabel: moment?.time.label ?? null,
    scope: scopeFor(model, moment?.time.label ?? null),
    visibleEntities: model.entities.filter(appeared(cursor)).map((e) => e.id),
    visibleContexts: model.contexts.filter(appeared(cursor)).map((e) => e.id),
    activeEntities: [...active],
    activeContexts: [...activeContexts],
    activities,
    transfers,
    links,
    insights: cursor === null ? model.insights : model.insights.filter((i) => i.moment === cursor),
    sharedTime: moment?.sharedTime ?? false,
  };
}
