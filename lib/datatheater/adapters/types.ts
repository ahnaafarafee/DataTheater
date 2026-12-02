import type { Mapping, RawTable, TheaterModel, ValidRow } from "../model/types";

export interface AdapterInput {
  table: RawTable;
  mapping: Mapping;
  rows: ValidRow[];
}

/** The part of the model an adapter is responsible for. */
export type AdapterOutput = Pick<TheaterModel, "entities" | "contexts" | "links" | "events" | "moments" | "insights" | "layout">;
