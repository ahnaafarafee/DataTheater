"use client";

import type { SheetGrid } from "@/lib/datatheater/import";
import { isBlankRow } from "@/lib/datatheater/import/table";

interface Props {
  sheets: SheetGrid[];
  onChoose: (index: number) => void;
}

/** Workbooks are processed one worksheet at a time. */
export default function SheetPicker({ sheets, onChoose }: Props) {
  return (
    <section aria-labelledby="sheet-heading" className="sheet-picker">
      <h2 id="sheet-heading">Choose a worksheet</h2>
      <p className="muted">This workbook has {sheets.length} worksheets. DataTheater opens one at a time.</p>
      <ul className="sheet-list">
        {sheets.map((s, i) => {
          const rows = s.grid.rows.filter((r) => !isBlankRow(r));
          return (
            <li key={s.name} className="sheet-card">
              <h3>{s.name}</h3>
              <p className="muted">{rows.length.toLocaleString("en-US")} non-empty rows</p>
              <table className="preview__table preview__table--small">
                <tbody>
                  {rows.slice(0, 4).map((r) => (
                    <tr key={r.ref.kind === "xlsx" ? r.ref.row : 0}>
                      {r.cells.slice(0, 6).map((c, j) => (
                        <td key={j}>{c.text}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="button button--primary" onClick={() => onChoose(i)}>
                Use “{s.name}”
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
