"use client";

import { linkCaption } from "@/lib/datatheater/adapters/relationship";
import { refLabelOf } from "@/lib/datatheater/model/evidence";
import type { RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame } from "@/lib/datatheater/playback/frame";

interface Props {
  model: TheaterModel;
  frame: Frame;
  onOpenRecords: (title: string, recordIds: RecordId[]) => void;
  onOpenInsight: (id: string) => void;
}

/** Keep the caption readable; the cast list and inspector reach everything else. */
const MAX_LINES = 8;

function showLabel(model: TheaterModel, ids: RecordId[]): string {
  return ids.length === 1 ? `Show ${refLabelOf(model, ids[0])}` : `Show ${ids.length} records`;
}

/** Plain-language narration for the current moment. Every line opens its source records. */
export default function Caption({ model, frame, onOpenRecords, onOpenInsight }: Props) {
  const lines: { key: string; text: string; recordIds: RecordId[] }[] = [
    ...[...frame.activities, ...frame.transfers].map((e) => ({ key: e.id, text: e.caption, recordIds: [e.recordId] })),
  ];
  if (frame.cursor !== null) {
    for (const fl of frame.links) {
      const link = model.links.find((l) => l.id === fl.id)!;
      lines.push({ key: fl.id, text: linkCaption(model, link, fl.observations), recordIds: fl.observations.map((o) => o.recordId) });
    }
  }
  const shown = lines.slice(0, MAX_LINES);

  return (
    <section className="caption" aria-label="Caption">
      <div aria-live="polite">
        {frame.timeLabel && (
          <p className="caption__time">
            {frame.timeLabel}
            {frame.sharedTime && <span className="caption__shared"> · {lines.length} records share this {model.type === "relationship" ? "period" : "date"}</span>}
          </p>
        )}
        {frame.cursor === null && (
          <p className="caption__text">
            {model.links.length} connection{model.links.length === 1 ? "" : "s"} among {model.entities.length} names, shown at once
            because the file has no dates. Select a name or a line to see its records.
          </p>
        )}
        <ul className="caption__lines">
          {shown.map((line) => (
            <li key={line.key}>
              <span className="caption__text">{line.text}</span>
              <button type="button" className="link-button" onClick={() => onOpenRecords(line.text, line.recordIds)}>
                {showLabel(model, line.recordIds)}
              </button>
            </li>
          ))}
        </ul>
        {lines.length > shown.length && (
          <p className="muted">
            {lines.length - shown.length} more in this {model.type === "relationship" ? "period" : "moment"}. Select a name to see them.
          </p>
        )}
        {frame.insights.length > 0 && (
          <ul className="caption__lines caption__insights" aria-label="Insights">
            {frame.insights.map((insight) => (
              <li key={insight.id}>
                <span className="caption__insight">{insight.caption}</span>
                <button type="button" className="link-button" onClick={() => onOpenInsight(insight.id)}>
                  {insight.arithmetic.length > 0 ? "Show the calculation" : showLabel(model, insight.recordIds)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
