"use client";

import { useEffect, useRef, type Dispatch } from "react";
import { linkCaption } from "@/lib/datatheater/adapters/relationship";
import { evidence, momentOfRecord, refLabelOf } from "@/lib/datatheater/model/evidence";
import { findEntity, momentLabel } from "@/lib/datatheater/model/lookup";
import type { TheaterModel } from "@/lib/datatheater/model/types";
import { connectionsOf } from "@/lib/datatheater/playback/connections";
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

  if (target.kind === "insight") {
    const insight = model.insights.find((i) => i.id === target.id);
    if (!insight) return null;
    const rows = evidence(model, insight.recordIds);
    const sides = insight.rule === "weight_change" && insight.values.delta !== undefined && rows.length === 2 ? ["Earlier", "Later"] : null;
    return (
      <div className="inspector">
        <div className="inspector__actions">{close}</div>
        <p className="inspector__kicker">Insight</p>
        <h2 ref={heading} tabIndex={-1}>
          {insight.caption}
        </h2>
        <p className="muted">Scope: {insight.scope}.</p>
        {insight.arithmetic.length > 0 && (
          <ol className="arithmetic" aria-label="Calculation">
            {insight.arithmetic.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        )}
        {rows.map((row, i) => (
          <section key={row.recordId}>
            <h3>
              {sides ? `${sides[i]} · ` : ""}
              {momentLabel(model, momentOfRecord(model, row.recordId)) ?? "Undated"}
            </h3>
            <RecordTable row={row} />
          </section>
        ))}
      </div>
    );
  }

  const entity = findEntity(model, target.id);
  if (!entity) return null;
  const dated = model.moments.length > 0;
  const now = momentLabel(model, view.cursor);
  const first = momentLabel(model, entity.firstMoment);
  const notYet = entity.firstMoment !== null && entity.firstMoment > view.cursor;
  const items = history(model, entity.id, view.cursor);
  const connections = model.type === "relationship" ? connectionsOf(model, entity.id, view.cursor) : [];

  return (
    <div className="inspector">
      <div className="inspector__actions">{close}</div>
      <p className="inspector__kicker">Named in {entity.roleLabels.join(" and ")}</p>
      <h2 ref={heading} tabIndex={-1} className="inspector__name">
        {entity.label}
      </h2>

      <p>
        First recorded{" "}
        {first ? `${model.moments[entity.firstMoment!].time.precision === "year" ? "in" : "on"} ${first}` : "in this file"} ·{" "}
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
      ) : model.type === "relationship" ? (
        <section>
          <h3>
            {dated ? `Connections recorded in ${now}` : "Connections"} <span className="muted">({connections.length})</span>
          </h3>
          {connections.length === 0 && <p className="muted">No connection is recorded for {entity.label} in {now}.</p>}
          <ol className="history">
            {connections.map(({ link, observations }) => {
              const caption = linkCaption(model, link, observations);
              const ids = observations.map((o) => o.recordId);
              return (
                <li key={link.id}>
                  <span className="history__text">{caption}</span>
                  <span className="history__time">
                    {link.directed ? (link.a === entity.id ? "Outgoing" : "Incoming") : "No direction recorded"}
                  </span>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => dispatch({ type: "OPEN_RECORDS", title: caption, recordIds: ids })}
                  >
                    {ids.length === 1 ? `Show ${refLabelOf(model, ids[0])}` : `Show ${ids.length} records`}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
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
