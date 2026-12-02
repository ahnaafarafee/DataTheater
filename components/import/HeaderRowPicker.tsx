"use client";

import { isBlankRow } from "@/lib/datatheater/import/table";
import { formatRef } from "@/lib/datatheater/model/format";
import type { RawGrid } from "@/lib/datatheater/model/types";

interface Props {
  grid: RawGrid;
  headerRow: number;
  onChoose: (index: number) => void;
}

const MAX_ROWS = 12;

/** For exports with title rows above the table: pick which row holds the column names. */
export default function HeaderRowPicker({ grid, headerRow, onChoose }: Props) {
  const candidates = grid.rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => !isBlankRow(row))
    .slice(0, MAX_ROWS);
  const current = grid.rows[headerRow];

  return (
    <details className="header-picker">
      <summary>
        Column names are in <strong>{current ? formatRef(current.ref) : "the first row"}</strong>. Change
      </summary>
      <fieldset>
        <legend className="sr-only">Which row holds the column names?</legend>
        {candidates.map(({ row, index }) => (
          <label key={index} className="header-picker__option">
            <input type="radio" name="header-row" checked={index === headerRow} onChange={() => onChoose(index)} />
            <span className="header-picker__ref">{formatRef(row.ref)}</span>
            <span className="header-picker__cells">
              {row.cells
                .map((c) => c.text.trim())
                .filter(Boolean)
                .slice(0, 6)
                .join(" | ")}
            </span>
          </label>
        ))}
      </fieldset>
    </details>
  );
}
