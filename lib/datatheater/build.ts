import { ADAPTERS } from "./adapters";
import type { Issue, Mapping, RawTable, TheaterModel } from "./model/types";
import { validate } from "./validate/validate";

export type BuildResult =
  | { ok: true; model: TheaterModel }
  | { ok: false; issues: Issue[]; total: number; reviews: Issue[] };

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

export function isStageAvailable(type: Mapping["type"]): boolean {
  return ADAPTERS[type] !== undefined;
}

/**
 * Validate a table against a mapping and build the theater model.
 * Samples and uploads both come through here. The file name never affects the result.
 */
export function buildTheater(title: string, table: RawTable, mapping: Mapping): BuildResult {
  const result = validate(table, mapping);
  if (!result.ok) return result;

  const adapter = ADAPTERS[mapping.type];
  if (!adapter) {
    const issue: Issue = {
      code: "unsupported_structure",
      blocking: true,
      message: `The ${mapping.type} stage is not available in this build yet.`,
      fix: "Choose a different dataset type.",
    };
    return { ok: false, issues: [issue], total: 1, reviews: result.reviews };
  }

  const recordIndex: Record<string, number> = {};
  table.records.forEach((r, i) => (recordIndex[r.id] = i));

  const model: TheaterModel = {
    title,
    type: mapping.type,
    table,
    recordIndex,
    mapping,
    ...adapter({ table, mapping, rows: result.rows }),
    reviews: result.reviews,
  };
  return { ok: true, model: deepFreeze(model) };
}
