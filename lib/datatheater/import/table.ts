import { recordId } from "../model/ids";
import type { Column, RawCell, RawGrid, RawGridRow, RawTable } from "../model/types";

export function isBlankRow(row: RawGridRow): boolean {
  return row.cells.every((c) => c.text.trim() === "" && !c.typed && !c.formula);
}

/** Index of the first non-blank row, used as the default header row. */
export function defaultHeaderRow(grid: RawGrid): number {
  const index = grid.rows.findIndex((r) => !isBlankRow(r));
  return index === -1 ? 0 : index;
}

/** Give blank and duplicate headers distinguishable labels without changing the header itself. */
export function columnDisplays(headers: string[]): string[] {
  const counts = new Map<string, number>();
  for (const h of headers) if (h !== "") counts.set(h, (counts.get(h) ?? 0) + 1);
  return headers.map((h, i) => {
    if (h === "") return `Column ${i + 1} (blank)`;
    if ((counts.get(h) ?? 0) > 1) return `${h} (column ${i + 1})`;
    return h;
  });
}

/**
 * Turn a grid into a table using `headerRow` (an index into `grid.rows`).
 * Rows above the header are dropped. Blank rows are skipped. Every record keeps its
 * original source reference, and every record has one cell per column.
 */
export function gridToTable(grid: RawGrid, headerRow = defaultHeaderRow(grid)): RawTable {
  const header = grid.rows[headerRow];
  if (!header) {
    return {
      file: grid.file,
      sheet: grid.sheet,
      headerRef: { kind: "csv", file: grid.file, record: 1 },
      columns: [],
      records: [],
    };
  }

  const body = grid.rows.slice(headerRow + 1).filter((r) => !isBlankRow(r));
  const width = Math.max(header.cells.length, ...body.map((r) => r.cells.length));

  const headers = Array.from({ length: width }, (_, i) => header.cells[i]?.text.trim() ?? "");
  const displays = columnDisplays(headers);
  const columns: Column[] = headers.map((h, index) => ({ index, header: h, display: displays[index] }));

  const blank: RawCell = { text: "" };
  return {
    file: grid.file,
    sheet: grid.sheet,
    headerRef: header.ref,
    columns,
    records: body.map((row, i) => ({
      id: recordId(i + 1),
      ref: row.ref,
      cells: Array.from({ length: width }, (_, c) => row.cells[c] ?? blank),
    })),
  };
}
