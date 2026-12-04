"use client";

import { useEffect, useRef, useState, type Dispatch } from "react";
import { linkCaption } from "@/lib/datatheater/adapters/relationship";
import { rankInsights } from "@/lib/datatheater/insights/digest";
import { evidence, momentOfRecord, refLabelOf } from "@/lib/datatheater/model/evidence";
import { findEntity, momentLabel } from "@/lib/datatheater/model/lookup";
import type { Insight, RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import { formatNumber } from "@/lib/datatheater/model/format";
import { connectionsOf } from "@/lib/datatheater/playback/connections";
import { history } from "@/lib/datatheater/playback/history";
import { sumArithmetic, totals, transfersOf, type Side } from "@/lib/datatheater/playback/totals";
import type { StudioAction, ViewState } from "../studio/state";
import RecordList from "./RecordList";

interface Props {
  model: TheaterModel;
  view: ViewState;
  dispatch: Dispatch<StudioAction>;
}

export default function Inspector({ model, view, dispatch }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const target = view.inspector;
  const selection = view.selection;
  const selectionRef = useRef(selection);
  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  // Remember what opened the inspector, and return focus there when it closes. If that element
  // is gone (e.g. the cast list re-rendered), fall back to the selected figure on stage.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      if (opener && opener.isConnected && opener !== document.body) {
        opener.focus();
        return;
      }
      const id = selectionRef.current;
      if (id) document.querySelector<HTMLElement>(`.stage [data-entity="${CSS.escape(id)}"]`)?.focus();
    };
  }, []);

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
        <RecordList key={target.recordIds.join(",")} rows={rows} />
      </div>
    );
  }

  if (target.kind === "total") {
    const entity = findEntity(model, target.id);
    if (!entity) return null;
    const now = momentLabel(model, view.cursor);
    const group = totals(model, entity.id, view.cursor).groups.find((g) => g.unit === target.unit);
    const ids = group ? (target.side === "received" ? group.receivedRecords : group.sentRecords) : [];
    const sideName = target.side === "received" ? "Received" : "Sent";
    const direction = target.side === "received" ? "to" : "from";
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
        <p className="inspector__kicker">Total recorded in this file</p>
        <h2 ref={heading} tabIndex={-1}>
          {entity.label} · {sideName} through {now}
          {target.unit ? ` (${target.unit})` : ""}
        </h2>
        <p className="muted">
          Scope: the {ids.length} recorded transfer{ids.length === 1 ? "" : "s"} {direction} {entity.label} on or before {now}
          {target.unit ? `, in ${target.unit}` : ""}. An opening balance is not recorded.
        </p>
        {ids.length > 0 && (
          <ol className="arithmetic" aria-label="Calculation">
            <li>{sumArithmetic(model, ids)}</li>
          </ol>
        )}
        <RecordList key={ids.join(",")} rows={evidence(model, ids)} heading={(row) => momentLabel(model, momentOfRecord(model, row.recordId))} />
      </div>
    );
  }

  if (target.kind === "insights") {
    const time = model.moments[view.cursor]?.time;
    const list = rankInsights(model.insights.filter((i) => i.moment === view.cursor));
    return (
      <div className="inspector">
        <div className="inspector__actions">{close}</div>
        <p className="inspector__kicker">Insights</p>
        <h2 ref={heading} tabIndex={-1}>
          {time ? `Insights ${time.precision === "year" ? "in" : "on"} ${time.label}` : "Insights"}{" "}
          <span className="muted">({formatNumber(list.length)})</span>
        </h2>
        <p className="muted">Largest changes first, then connections first recorded here, then connections with several values.</p>
        <InsightList key={view.cursor} model={model} insights={list} dispatch={dispatch} />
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
        <div className="inspector__actions">
          {target.back && (
            <button type="button" className="button" onClick={() => dispatch({ type: "INSPECTOR_BACK" })}>
              ← Back
            </button>
          )}
          {close}
        </div>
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
        <RecordList
          key={insight.id}
          rows={rows}
          heading={(row, i) => `${sides ? `${sides[i]} · ` : ""}${momentLabel(model, momentOfRecord(model, row.recordId)) ?? "Undated"}`}
        />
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
      ) : model.type === "transaction" ? (
        <TransactionSummary model={model} entityId={entity.id} label={entity.label} cursor={view.cursor} dispatch={dispatch} />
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

const showRecords = (model: TheaterModel, ids: RecordId[]) =>
  ids.length === 1 ? `Show ${refLabelOf(model, ids[0])}` : `Show ${formatNumber(ids.length)} records`;

const INSIGHT_PAGE = 20;

/** Every insight at a moment, paged. Each opens its calculation or records, with Back to this list. */
function InsightList({ model, insights, dispatch }: { model: TheaterModel; insights: Insight[]; dispatch: Dispatch<StudioAction> }) {
  const [page, setPage] = useState(0);
  if (insights.length === 0) return <p className="muted">No insight is recorded for this moment.</p>;
  const pages = Math.ceil(insights.length / INSIGHT_PAGE);
  const current = Math.min(page, pages - 1);
  const start = current * INSIGHT_PAGE;
  const shown = insights.slice(start, start + INSIGHT_PAGE);
  return (
    <>
      <ol className="history">
        {shown.map((insight) => (
          <li key={insight.id}>
            <span className="history__text">{insight.caption}</span>
            <button type="button" className="link-button" onClick={() => dispatch({ type: "OPEN_INSIGHT", id: insight.id })}>
              {insight.arithmetic.length > 0 ? "Show the calculation" : showRecords(model, insight.recordIds)}
            </button>
          </li>
        ))}
      </ol>
      {pages > 1 && (
        <nav className="pager" aria-label="Insight pages">
          <button type="button" className="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          <span aria-live="polite">
            {start + 1}–{start + shown.length} of {formatNumber(insights.length)}
          </span>
          <button type="button" className="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            Next
          </button>
        </nav>
      )}
    </>
  );
}

interface SummaryProps {
  model: TheaterModel;
  entityId: string;
  label: string;
  cursor: number;
  dispatch: Dispatch<StudioAction>;
}

/** Received and Sent totals through the current moment, per unit, each linked to its records. No balance. */
function TransactionSummary({ model, entityId, label, cursor, dispatch }: SummaryProps) {
  const now = momentLabel(model, cursor);
  const t = totals(model, entityId, cursor);
  const transfers = transfersOf(model, entityId, cursor);

  const figure = (side: Side, unit: string | null, value: number, ids: string[]) => {
    const name = side === "received" ? "Received" : "Sent";
    return (
      <div className="totals__row">
        <dt>
          {name}
          {t.mixedUnits ? ` (${unit ?? "no unit recorded"})` : ""}
        </dt>
        <dd>
          {ids.length === 0 ? (
            <span className="muted">None recorded</span>
          ) : (
            <>
              <span className="totals__value">
                {formatNumber(value)}
                {unit && !t.mixedUnits ? ` ${unit}` : ""}
              </span>
              <button type="button" className="link-button" onClick={() => dispatch({ type: "OPEN_TOTAL", id: entityId, side, unit })}>
                {ids.length === 1 ? `Show ${refLabelOf(model, ids[0])}` : `Show ${ids.length} records`}
              </button>
            </>
          )}
        </dd>
      </div>
    );
  };

  return (
    <>
      <section>
        <h3>Totals recorded in this file through {now}</h3>
        <p className="muted">These add up the transfers in this file. An opening balance is not recorded, so no balance is shown.</p>
        {t.mixedUnits && <p className="muted">These transfers use different units, so each unit is totaled separately and never combined.</p>}
        {t.groups.length === 0 ? (
          <p className="muted">No transfers are recorded for {label} through {now}.</p>
        ) : (
          t.groups.map((g) => (
            <dl key={g.unit ?? ""} className="totals">
              {figure("received", g.unit, g.received, g.receivedRecords)}
              {figure("sent", g.unit, g.sent, g.sentRecords)}
            </dl>
          ))
        )}
      </section>
      <section>
        <h3>
          Transfers through {now} <span className="muted">({transfers.length})</span>
        </h3>
        <ol className="history">
          {transfers.map((e) => (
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
    </>
  );
}
