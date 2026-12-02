import type { CellObject, WorkSheet } from "xlsx";
import type { RawCell, RawGrid } from "../model/types";
import { ImportError } from "./csv";

export interface SheetGrid {
  name: string;
  grid: RawGrid;
}

type SheetJS = typeof import("./sheetjs");

interface DateCode {
  y: number;
  m: number;
  d: number;
  H: number;
  M: number;
  S: number;
}

function toRawCell(cell: CellObject | undefined, X: SheetJS): RawCell {
  if (!cell) return { text: "" };
  const formula = cell.f ? `=${cell.f}` : undefined;
  const withFormula = (c: RawCell): RawCell => (formula ? { ...c, formula } : c);

  if (cell.v === undefined || cell.v === null || cell.t === "z") return withFormula({ text: "" });
  if (cell.t === "n" && typeof cell.v === "number") {
    if (cell.z !== undefined && X.SSF.is_date(cell.z)) {
      const code = X.SSF.parse_date_code(cell.v) as DateCode | null;
      // Whole-day dates become typed dates with no time zone. A time of day is not supported yet.
      if (code && code.H === 0 && code.M === 0 && code.S === 0) {
        return withFormula({ text: cell.w ?? String(cell.v), typed: { t: "date", y: code.y, m: code.m, d: code.d } });
      }
      return withFormula({ text: cell.w ?? String(cell.v) });
    }
    return withFormula({ text: cell.w ?? String(cell.v), typed: { t: "number", value: cell.v } });
  }
  if (cell.t === "b") return withFormula({ text: cell.w ?? (cell.v ? "TRUE" : "FALSE") });
  return withFormula({ text: cell.w ?? String(cell.v) });
}

function sheetToGrid(sheet: WorkSheet, name: string, file: string, X: SheetJS): RawGrid {
  const ref = sheet["!ref"];
  if (!ref) return { file, sheet: name, rows: [] };
  const range = X.utils.decode_range(ref);
  const rows: RawGrid["rows"] = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const cells: RawCell[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      cells.push(toRawCell(sheet[X.utils.encode_cell({ r, c })] as CellObject | undefined, X));
    }
    // Row numbers are the worksheet's own (1-based), including any offset of the used range.
    rows.push({ ref: { kind: "xlsx", file, sheet: name, row: r + 1 }, cells });
  }
  return { file, sheet: name, rows };
}

/** Read every worksheet of an .xlsx file into grids. Stored formula results are used, never recalculated. */
export async function readWorkbook(bytes: ArrayBuffer | Uint8Array, file: string): Promise<SheetGrid[]> {
  const X = await import("./sheetjs");
  let workbook;
  try {
    workbook = X.read(bytes, { type: "array", cellFormula: true, cellNF: true, cellDates: false, cellText: true });
  } catch {
    throw new ImportError("This file could not be read as an Excel workbook. Try saving it again as .xlsx or .csv.");
  }
  return workbook.SheetNames.map((name) => ({ name, grid: sheetToGrid(workbook.Sheets[name], name, file, X) }));
}
