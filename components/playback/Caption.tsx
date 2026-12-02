"use client";

import { refLabelOf } from "@/lib/datatheater/model/evidence";
import type { RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame } from "@/lib/datatheater/playback/frame";

interface Props {
  model: TheaterModel;
  frame: Frame;
  onOpenRecords: (title: string, recordIds: RecordId[]) => void;
}

/** Plain-language narration for the current moment. Every line opens its source record. */
export default function Caption({ model, frame, onOpenRecords }: Props) {
  const lines = [...frame.activities, ...frame.transfers];
  return (
    <section className="caption" aria-label="Caption">
      <div aria-live="polite">
        {frame.timeLabel && (
          <p className="caption__time">
            {frame.timeLabel}
            {frame.sharedTime && <span className="caption__shared"> · {lines.length} records share this date</span>}
          </p>
        )}
        <ul className="caption__lines">
          {lines.map((e) => (
            <li key={e.id}>
              <span className="caption__text">{e.caption}</span>
              <button type="button" className="link-button" onClick={() => onOpenRecords(e.caption, [e.recordId])}>
                Show {refLabelOf(model, e.recordId)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
