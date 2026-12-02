import type { DatasetType } from "../model/types";
import { buildEventTheater } from "./event";
import { buildRelationshipTheater } from "./relationship";
import type { AdapterInput, AdapterOutput } from "./types";

type Adapter = (input: AdapterInput) => AdapterOutput;

/** Adapters not listed here are not available in this build yet. */
export const ADAPTERS: Partial<Record<DatasetType, Adapter>> = {
  event: buildEventTheater,
  relationship: buildRelationshipTheater,
};

export type { AdapterInput, AdapterOutput } from "./types";
