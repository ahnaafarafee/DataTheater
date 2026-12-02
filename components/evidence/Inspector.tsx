"use client";

import { useEffect, useRef, type Dispatch } from "react";
import { evidence, refLabelOf } from "@/lib/datatheater/model/evidence";
import { findEntity, momentLabel } from "@/lib/datatheater/model/lookup";
import type { TheaterModel } from "@/lib/datatheater/model/types";
import { history } from "@/lib/datatheater/playback/history";
import type { StudioAction, ViewState } from "../studio/state";
import RecordTable from "./RecordTable";

interface Props {
  model: TheaterModel;
  view: ViewState;
  dispatch: Dispatch<StudioAction>;
}

export default function Inspector({ model, view, dispatch }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const target = view.inspector;

  // Move focus to the panel heading whenever its content changes, so keyboard users land on it.
  useEffect(() => {
    heading.current?.focus();
  }, [target]);

  if (!target) return null;

  const close = (
    <button type="button" className="button" onClick={() => dispatch({ type: "CLOSE_INSPECTOR" })}>
      Close
    </button>
  );

  if (target.kind === "records") {
    const rows = evidence(model, target.recordIds);
    return (
      <div className="inspector">
        <div className="inspector__actions">
          {target.back && (
            <button type="button" className="button" onClick={() => dispatch({ type: "INSPECTOR_BACK" })}>
              ← Back
            </button>
          )}
          {close}
        </div>
        <p className="inspector__kicker">Source {rows.length === 1 ? "record" : "records"}</p>
        <h2 ref={heading} tabIndex={-1}>
          {target.title}
        </h2>
        {rows.map((row) => (
          <RecordTable key={row.recordId} row={row} />
        ))}
      </div>
    );
  }

  const entity = findEntity(model, target.id);
  if (!entity) return null;
  const now = momentLabel(model, view.cursor);
  const first = momentLabel(model, entity.firstMoment);
  const notYet = entity.firstMoment !== null && entity.firstMoment > view.cursor;
  const items = history(model, entity.id, view.cursor);

  return (
    <div className="inspector">
      <div className="inspector__actions">{close}</div>
      <p className="inspector__kicker">{entity.roleLabel}</p>
      <h2 ref={heading} tabIndex={-1} className="inspector__name">
        {entity.label}
      </h2>

      <p>
        First recorded {first ? `on ${first}` : "in this file"} ·{" "}
        <button
          type="button"
          className="link-button"
          onClick={() => dispatch({ type: "OPEN_RECORDS", title: `${entity.label}: first record`, recordIds: [entity.firstRecord] })}
        >
          Show {refLabelOf(model, entity.firstRecord)}
        </button>
      </p>

      {notYet ? (
        <p className="muted">Nothing is recorded for {entity.label} through {now}.</p>
      ) : (
        <section>
          <h3>
            Recorded activity through {now} <span className="muted">({items.length})</span>
          </h3>
          <ol className="history">
            {items.map((e) => (
              <li key={e.id}>
                <span className="history__time">{momentLabel(model, e.moment)}</span>
                <span className="history__text">{e.caption}</span>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => dispatch({ type: "OPEN_RECORDS", title: e.caption, recordIds: [e.recordId] })}
                >
                  Show {refLabelOf(model, e.recordId)}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
