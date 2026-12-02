"use client";

import { useState } from "react";
import type { EvidenceRow } from "@/lib/datatheater/model/evidence";
import RecordTable from "./RecordTable";

const PAGE_SIZE = 10;

/** Every contributing record, paged so long lists stay usable. */
export default function RecordList({ rows, heading }: { rows: EvidenceRow[]; heading?: (row: EvidenceRow, index: number) => string | null }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const start = current * PAGE_SIZE;
  const shown = rows.slice(start, start + PAGE_SIZE);
  return (
    <div className="record-list">
      {shown.map((row, i) => {
        const title = heading?.(row, start + i);
        return (
          <section key={row.recordId}>
            {title && <h3>{title}</h3>}
            <RecordTable row={row} />
          </section>
        );
      })}
      {pages > 1 && (
        <nav className="pager" aria-label="Record pages">
          <button type="button" className="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          <span aria-live="polite">
            Records {start + 1}–{start + shown.length} of {rows.length}
          </span>
          <button type="button" className="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
