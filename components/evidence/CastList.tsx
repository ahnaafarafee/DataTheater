"use client";

import { useState } from "react";
import { momentLabel } from "@/lib/datatheater/model/lookup";
import type { Entity, EntityId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame } from "@/lib/datatheater/playback/frame";

interface Props {
  model: TheaterModel;
  frame: Frame;
  selection: EntityId | null;
  onSelect: (id: EntityId) => void;
}

/** Show this many names per group before asking the user to search. */
const MAX_LISTED = 60;

/** Every entity in the file, searchable, including ones not drawn on stage. */
export default function CastList({ model, frame, selection, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const visible = new Set([...frame.visibleEntities, ...frame.visibleContexts]);
  const needle = query.trim().toLocaleLowerCase("en-US");
  const matches = (e: Entity) => needle === "" || e.label.toLocaleLowerCase("en-US").includes(needle);

  const group = (title: string, all: Entity[]) => {
    if (all.length === 0) return null;
    const found = all.filter(matches);
    const shown = found.slice(0, MAX_LISTED);
    return (
      <section className="cast__group">
        <h3>
          {title}{" "}
          <span className="muted">({needle ? `${found.length} of ${all.length}` : all.length})</span>
        </h3>
        {found.length === 0 && <p className="muted">No names match.</p>}
        <ul>
          {shown.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                data-entity={e.id}
                className={`cast__item${selection === e.id ? " is-selected" : ""}${visible.has(e.id) ? "" : " is-future"}`}
                aria-pressed={selection === e.id}
                onClick={() => onSelect(e.id)}
              >
                <span className="cast__name">{e.label}</span>
                {!visible.has(e.id) && e.firstMoment !== null && (
                  <span className="cast__note">first recorded {momentLabel(model, e.firstMoment)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
        {found.length > shown.length && (
          <p className="muted">
            {found.length - shown.length} more. Type part of a name to narrow the list.
          </p>
        )}
      </section>
    );
  };

  // Use a column header only when every name in the group came from that one column.
  const titleFor = (list: Entity[], fallback: string) => {
    const labels = new Set(list.flatMap((e) => e.roleLabels));
    return labels.size === 1 ? [...labels][0] : fallback;
  };

  return (
    <div className="cast">
      <label className="cast__search">
        <span>Find a name</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type to filter" />
      </label>
      {group(titleFor(model.entities, "Names"), model.entities)}
      {group(titleFor(model.contexts, "Context"), model.contexts)}
    </div>
  );
}
