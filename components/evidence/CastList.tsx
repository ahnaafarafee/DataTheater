"use client";

import { momentLabel } from "@/lib/datatheater/model/lookup";
import type { Entity, EntityId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame } from "@/lib/datatheater/playback/frame";

interface Props {
  model: TheaterModel;
  frame: Frame;
  selection: EntityId | null;
  onSelect: (id: EntityId) => void;
}

export default function CastList({ model, frame, selection, onSelect }: Props) {
  const visible = new Set([...frame.visibleEntities, ...frame.visibleContexts]);

  const group = (title: string, list: Entity[]) =>
    list.length > 0 && (
      <section className="cast__group">
        <h3>
          {title} <span className="muted">({list.length})</span>
        </h3>
        <ul>
          {list.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className={`cast__item${selection === e.id ? " is-selected" : ""}${visible.has(e.id) ? "" : " is-future"}`}
                aria-pressed={selection === e.id}
                onClick={() => onSelect(e.id)}
              >
                <span className="cast__name">{e.label}</span>
                {!visible.has(e.id) && (
                  <span className="cast__note">first recorded {momentLabel(model, e.firstMoment)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );

  // Use a column header only when every name in the group came from that one column.
  const titleFor = (list: Entity[], fallback: string) => {
    const labels = new Set(list.flatMap((e) => e.roleLabels));
    return labels.size === 1 ? [...labels][0] : fallback;
  };
  const contextTitle = titleFor(model.contexts, "Context");
  const castTitle = titleFor(model.entities, "Names");
  return (
    <div className="cast">
      <h2>Cast</h2>
      <p className="muted">Select a name to see what the file records about it.</p>
      {group(castTitle, model.entities)}
      {group(contextTitle, model.contexts)}
    </div>
  );
}
