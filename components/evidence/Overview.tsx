"use client";

import { useMemo } from "react";
import { overview, type OverviewFact, type OverviewLink } from "@/lib/datatheater/insights/overview";
import { refLabelOf } from "@/lib/datatheater/model/evidence";
import { countOf, formatNumber } from "@/lib/datatheater/model/format";
import { momentLabel } from "@/lib/datatheater/model/lookup";
import type { RecordId, TheaterModel } from "@/lib/datatheater/model/types";

interface Props {
  model: TheaterModel;
  onOpenRecords: (title: string, recordIds: RecordId[]) => void;
  onSeek: (index: number) => void;
}

/** The whole file in a few sentences. Each sentence opens the records it was counted from. */
export default function Overview({ model, onOpenRecords, onSeek }: Props) {
  const { facts, checks, moreChecks } = useMemo(() => overview(model), [model]);
  const fact = (f: OverviewFact) => <Fact key={f.key} model={model} fact={f} onOpenRecords={onOpenRecords} onSeek={onSeek} />;
  return (
    <div className="overview">
      <section>
        <h3>What this file records</h3>
        <ul className="overview__facts">{facts.map(fact)}</ul>
      </section>
      {checks.length > 0 && (
        <section>
          <h3>Worth checking</h3>
          <ul className="overview__facts">{checks.map(fact)}</ul>
          {moreChecks > 0 && <p className="muted">{countOf(moreChecks, "more is", "more are")} listed under Change mapping.</p>}
        </section>
      )}
    </div>
  );
}

function linkText(model: TheaterModel, link: OverviewLink): string {
  if (link.label) return link.label;
  return link.recordIds.length === 1 ? `Show ${refLabelOf(model, link.recordIds[0])}` : `Show ${formatNumber(link.recordIds.length)} records`;
}

interface FactProps {
  model: TheaterModel;
  fact: OverviewFact;
  onOpenRecords: Props["onOpenRecords"];
  onSeek: Props["onSeek"];
}

function Fact({ model, fact, onOpenRecords, onSeek }: FactProps) {
  return (
    <li>
      <p className="overview__text">{fact.text}</p>
      {(fact.moment !== undefined || fact.links.length > 0) && (
        <div className="overview__actions">
          {fact.moment !== undefined && (
            <button type="button" className="link-button" onClick={() => onSeek(fact.moment!)}>
              Go to {momentLabel(model, fact.moment)}
            </button>
          )}
          {fact.links.map((link) => {
            const text = linkText(model, link);
            return (
              <button
                key={link.title}
                type="button"
                className="link-button"
                // A group label such as "USD · 1,751" also says what opening it shows; the visible text stays first.
                aria-label={text.startsWith("Show") ? undefined : `${text}, ${link.title}`}
                onClick={() => onOpenRecords(link.title, link.recordIds)}
              >
                {text}
              </button>
            );
          })}
        </div>
      )}
    </li>
  );
}
