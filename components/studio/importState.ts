import type { SheetGrid } from "@/lib/datatheater/import";
import { MAX_RECORDS } from "@/lib/datatheater/import/limits";
import { defaultHeaderRow, gridToTable } from "@/lib/datatheater/import/table";
import type { Mapping, RawGrid, RawTable } from "@/lib/datatheater/model/types";
import { profileTable, type ProfileResult } from "@/lib/datatheater/profile/candidates";

/**
 * A file being imported. Kept apart from the open theater so a failed or abandoned
 * import never disturbs it.
 */
export interface PendingImport {
  /** Identifies the newest import. Results for older tokens are discarded. */
  token: number;
  fileName: string;
  title: string;
  step: "reading" | "sheet" | "map" | "error";
  error?: string;
  sheets: SheetGrid[];
  sheetIndex: number | null;
  /** Index into the grid's rows. Null when editing a mapping without the original grid. */
  headerRow: number | null;
  grid: RawGrid | null;
  table: RawTable | null;
  profile: ProfileResult | null;
  /** The suggestion the profiler made, to label roles as "Suggested". */
  suggested: Mapping | null;
  mapping: Mapping | null;
}

export function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.(csv|xlsx)$/i, "") || fileName;
}

export function startImport(token: number, fileName: string): PendingImport {
  return {
    token,
    fileName,
    title: titleFromFileName(fileName),
    step: "reading",
    sheets: [],
    sheetIndex: null,
    headerRow: null,
    grid: null,
    table: null,
    profile: null,
    suggested: null,
    mapping: null,
  };
}

export function failImport(pending: PendingImport, error: string): PendingImport {
  return { ...pending, step: "error", error };
}

/** An empty mapping for manual assignment. */
export function emptyMapping(type: Mapping["type"] = "relationship"): Mapping {
  return { type, roles: {}, ...(type === "relationship" ? { directed: false } : {}) };
}

/** Build the table for a header row, profile it, and pick the top suggestion. */
export function withHeaderRow(pending: PendingImport, grid: RawGrid, headerRow: number): PendingImport {
  const table = gridToTable(grid, headerRow);
  if (table.records.length > MAX_RECORDS) {
    return {
      ...pending,
      grid,
      headerRow,
      table: null,
      step: "error",
      error: `This table has ${table.records.length.toLocaleString("en-US")} data records. DataTheater currently opens up to ${MAX_RECORDS.toLocaleString("en-US")} per table (a product default).`,
    };
  }
  const profile = profileTable(table);
  const suggested = profile.candidates[0]?.mapping ?? null;
  return {
    ...pending,
    grid,
    headerRow,
    table,
    profile,
    suggested,
    mapping: suggested ?? emptyMapping(),
    step: "map",
    error: undefined,
  };
}

export function withSheet(pending: PendingImport, index: number): PendingImport {
  const sheet = pending.sheets[index];
  if (!sheet) return pending;
  return withHeaderRow({ ...pending, sheetIndex: index }, sheet.grid, defaultHeaderRow(sheet.grid));
}

/** After reading: one sheet goes straight to mapping, several ask the user to choose. */
export function withSheets(pending: PendingImport, sheets: SheetGrid[]): PendingImport {
  const next = { ...pending, sheets };
  if (sheets.length === 1) return withSheet(next, 0);
  return { ...next, step: "sheet" };
}

/** Reopen mapping for a theater that is already open. */
export function editExisting(token: number, title: string, table: RawTable, mapping: Mapping): PendingImport {
  const profile = profileTable(table);
  return {
    ...startImport(token, table.file),
    title,
    step: "map",
    table,
    profile,
    suggested: profile.candidates[0]?.mapping ?? null,
    mapping,
  };
}
