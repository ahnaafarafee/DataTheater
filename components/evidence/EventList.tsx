"use client";

import { useMemo, useState } from "react";
import { refLabelOf } from "@/lib/datatheater/model/evidence";
import { momentLabel } from "@/lib/datatheater/model/lookup";
import type { RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import { narrationLines } from "@/lib/datatheater/playback/narration";

interface Props {
  model: TheaterModel;
  cursor: number;
  onSeek: (index: number) => void;
  onOpenRecords: (title: string, recordIds: RecordId[]) => void;
}

const PAGE_SIZE = 40;

/** A text equivalent of the whole stage, in timeline order, with direction in words. */
export default function EventList({ model, cursor, onSeek, onOpenRecords }: Props) {
  const lines = useMemo(() => narrationLines(model), [model]);
  const dated = model.moments.length > 0;
  const currentIndex = dated ? lines.findIndex((l) => l.moment === cursor) : 0;
  const [page, setPage] = useState(() => Math.max(0, Math.floor(Math.max(0, currentIndex) / PAGE_SIZE)));
  const pages = Math.max(1, Math.ceil(lines.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = lines.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="event-list">
      <p className="muted">Everything on stage, as text. {dated ? "Choose a date to move the stage there." : ""}</p>
      <ol>
        {shown.map((line) => {
          const here = dated && line.moment === cursor;
          return (
            <li key={line.key} className={here ? "is-current" : undefined} aria-current={here ? "step" : undefined}>
              {dated && line.moment !== null && (
                <button type="button" className="link-button event-list__time" onClick={() => onSeek(line.moment!)}>
                  {momentLabel(model, line.moment)}
                </button>
              )}
              <span>{line.text}</span>
              <button type="button" className="link-button" onClick={() => onOpenRecords(line.text, line.recordIds)}>
                {line.recordIds.length === 1 ? `Show ${refLabelOf(model, line.recordIds[0])}` : `Show ${line.recordIds.length} records`}
              </button>
            </li>
          );
        })}
      </ol>
      {pages > 1 && (
        <nav className="pager" aria-label="Event list pages">
          <button type="button" className="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          <span>
            {current * PAGE_SIZE + 1}–{current * PAGE_SIZE + shown.length} of {lines.length}
          </span>
          <button type="button" className="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
