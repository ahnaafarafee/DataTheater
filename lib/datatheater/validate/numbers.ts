import type { RawCell } from "../model/types";

export type ParsedNumber = { kind: "blank" } | { kind: "number"; value: number } | { kind: "invalid" };

const PLAIN = /^-?\d+(\.\d+)?$/;
const GROUPED = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;

/** Accept typed numbers, plain decimals, and comma-grouped thousands. Blank stays blank, never zero. */
export function parseNumber(cell: RawCell): ParsedNumber {
  if (cell.typed?.t === "number") {
    return Number.isFinite(cell.typed.value) ? { kind: "number", value: cell.typed.value } : { kind: "invalid" };
  }
  const text = cell.text.trim();
  if (text === "") return { kind: "blank" };
  if (!PLAIN.test(text) && !GROUPED.test(text)) return { kind: "invalid" };
  const value = Number(text.replace(/,/g, ""));
  return Number.isFinite(value) ? { kind: "number", value } : { kind: "invalid" };
}
