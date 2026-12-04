import { formatDay } from "../model/format";
import type { Issue, Mapping, RawCell, RawRecord, Role, TimeValue } from "../model/types";

type Parsed =
  | { kind: "blank" }
  | { kind: "day"; y: number; m: number; d: number }
  | { kind: "year"; y: number }
  /** `short`: the year was written with two digits (04/03/24), so its century must be chosen. */
  | { kind: "slash"; a: number; b: number; y: number; short: boolean }
  | { kind: "invalid" };

const ISO_DAY = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const YEAR = /^\d{4}$/;
const SLASHED = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4}|\d{2})$/;

function inYearRange(y: number): boolean {
  return y >= 1000 && y <= 2999;
}

export function classifyTime(cell: RawCell): Parsed {
  if (cell.typed?.t === "date") return { kind: "day", ...cell.typed };
  if (cell.typed?.t === "number" && Number.isInteger(cell.typed.value) && inYearRange(cell.typed.value)) {
    return { kind: "year", y: cell.typed.value };
  }
  const text = cell.text.trim();
  if (text === "") return { kind: "blank" };
  let m = ISO_DAY.exec(text);
  if (m) return { kind: "day", y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  if (YEAR.test(text) && inYearRange(Number(text))) return { kind: "year", y: Number(text) };
  m = SLASHED.exec(text);
  if (m) return { kind: "slash", a: Number(m[1]), b: Number(m[2]), y: Number(m[3]), short: m[3].length === 2 };
  return { kind: "invalid" };
}

/** Days since 1970-01-01, or null if the calendar date does not exist. No local time zone is involved. */
export function dayKey(y: number, m: number, d: number): number | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || !inYearRange(y)) return null;
  const ms = Date.UTC(y, m - 1, d);
  const date = new Date(ms);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return ms / 86_400_000;
}

export function dayValue(y: number, m: number, d: number): TimeValue | null {
  const key = dayKey(y, m, d);
  return key === null ? null : { precision: "day", key, label: formatDay(y, m, d) };
}

export function yearValue(y: number): TimeValue {
  return { precision: "year", key: y, label: String(y) };
}

export interface TimeColumnResult {
  values: Map<string, TimeValue>;
  issues: Issue[];
}

const TIME_FIX = "Use a date like 2026-01-05 or a four-digit year like 2025.";

/** Added to every "blank required value" fix: the mapping screen offers to leave such records out. */
export const SKIP_HINT = " Or tick “Leave out records with a blank required value”.";

/**
 * Normalize one time column across every record. All values must share one precision
 * (whole days or years). Slashed dates resolve their day/month order from the data,
 * or from `mapping.dateOrder` when the data cannot tell. A two-digit year needs
 * `mapping.century`: the century is never guessed. Problems that concern the whole
 * column are reported together, so the user sees every choice to make at once.
 */
export function analyzeTimeColumn(
  records: RawRecord[],
  column: number,
  role: Role,
  mapping: Mapping,
  required: boolean,
): TimeColumnResult {
  const issues: Issue[] = [];
  const values = new Map<string, TimeValue>();
  const parsed = records.map((r) => ({ record: r, cell: r.cells[column], p: classifyTime(r.cells[column]) }));

  type Slashed = { record: RawRecord; cell: RawCell; p: Extract<Parsed, { kind: "slash" }> };
  const slashed = parsed.filter((x): x is Slashed => x.p.kind === "slash");
  let order = mapping.dateOrder;
  if (slashed.length > 0) {
    const firstOver12 = slashed.some((x) => x.p.a > 12);
    const secondOver12 = slashed.some((x) => x.p.b > 12);
    if (firstOver12 && secondOver12) {
      issues.push({
        code: "conflicting_date_order",
        blocking: true,
        column,
        role,
        message: "This column mixes day-first and month-first dates.",
        fix: "Rewrite the dates in one style, ideally as 2026-01-05.",
      });
    } else if (firstOver12) order = "DMY";
    else if (secondOver12) order = "MDY";
    else if (!order) {
      issues.push({
        code: "ambiguous_date_order",
        blocking: true,
        column,
        role,
        message: "Dates like 03/04/2026 could mean 3 April or March 4.",
        fix: "Choose day/month or month/day, or rewrite the dates as 2026-04-03.",
      });
    }

    const short = slashed.filter((x) => x.p.short);
    if (short.length > 0 && !mapping.century) {
      const [first] = short;
      const text = first.cell.text.trim();
      const yy = text.slice(-2);
      issues.push({
        code: "two_digit_year",
        blocking: true,
        column,
        role,
        recordId: first.record.id,
        recordIds: short.map((x) => x.record.id),
        ref: first.record.ref,
        found: first.cell.text,
        message: `Dates like “${text}” have a two-digit year, so the century isn't written: ${yy} could be 20${yy} or 19${yy}.`,
        fix: `Choose a century under “Two-digit years”, or write the years with four digits, like ${text.slice(0, -2)}20${yy}.`,
      });
    }
    if (issues.length > 0) return { values, issues };
  }

  let precision: TimeValue["precision"] | null = null;
  for (const { record, cell, p } of parsed) {
    const base = { column, role, recordId: record.id, ref: record.ref, found: cell.text };
    if (p.kind === "blank") {
      if (required) {
        issues.push({
          ...base,
          code: "missing_value",
          blocking: true,
          message: role === "period" ? "This period is blank, so the row can't be placed in time." : "This time is blank.",
          fix:
            role === "period"
              ? `${TIME_FIX} Or set Period to “Not used” to show every connection at once.${SKIP_HINT}`
              : `${TIME_FIX}${SKIP_HINT}`,
        });
      }
      continue;
    }
    let value: TimeValue | null = null;
    if (p.kind === "day") value = dayValue(p.y, p.m, p.d);
    else if (p.kind === "year") value = yearValue(p.y);
    else if (p.kind === "slash") {
      const y = p.short ? mapping.century! * 100 + p.y : p.y;
      value = order === "DMY" ? dayValue(y, p.b, p.a) : dayValue(y, p.a, p.b);
    }

    if (!value) {
      issues.push({
        ...base,
        code: "invalid_time",
        blocking: true,
        message: p.kind === "invalid" ? "This is not a date or year DataTheater can read." : "This date does not exist.",
        fix: p.kind === "invalid" ? `${TIME_FIX} Dates like 04/03/2024 or 04/03/24 also work.` : TIME_FIX,
      });
      continue;
    }
    if (precision === null) precision = value.precision;
    else if (value.precision !== precision) {
      issues.push({
        ...base,
        code: "mixed_time_precision",
        blocking: true,
        message:
          precision === "year"
            ? "This column holds years, but this value is a full date."
            : "This column holds full dates, but this value is only a year.",
        fix: "Use the same kind of time in every row: all full dates or all years.",
      });
      continue;
    }
    values.set(record.id, value);
  }
  return { values, issues };
}
