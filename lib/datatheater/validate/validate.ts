import { ROLE_LABELS } from "../model/format";
import type { DatasetType, Issue, Mapping, RawTable, Role, TimeValue, ValidRow, ValidateResult } from "../model/types";
import { analyzeTimeColumn } from "./dates";
import { parseNumber } from "./numbers";

export const REQUIRED_ROLES: Record<DatasetType, Role[]> = {
  event: ["time", "actor", "action"],
  relationship: ["source", "target"],
  transaction: ["time", "sender", "receiver", "amount"],
};

export const OPTIONAL_ROLES: Record<DatasetType, Role[]> = {
  event: ["subject", "description"],
  relationship: ["period", "weight"],
  transaction: [],
};

const TIME_ROLES: Role[] = ["time", "period"];
const NUMBER_ROLES: Role[] = ["amount", "weight"];

/** Show at most this many blocking issues; the total is reported separately. */
export const ISSUE_DISPLAY_LIMIT = 20;

export function rolesFor(type: DatasetType): Role[] {
  return [...REQUIRED_ROLES[type], ...OPTIONAL_ROLES[type]];
}

/** Check a mapping against every record of the table. */
export function validate(table: RawTable, mapping: Mapping): ValidateResult {
  const required = new Set(REQUIRED_ROLES[mapping.type]);
  const roles = rolesFor(mapping.type).filter((r) => mapping.roles[r] !== undefined);
  const issues: Issue[] = [];
  const reviews: Issue[] = [];

  // Structure: every required role mapped, each role on its own column.
  for (const role of REQUIRED_ROLES[mapping.type]) {
    if (mapping.roles[role] === undefined) {
      issues.push({
        code: "missing_role",
        blocking: true,
        role,
        message: `No column is assigned to ${ROLE_LABELS[role]}.`,
        fix: `Choose the column that holds the ${ROLE_LABELS[role].toLowerCase()}.`,
      });
    }
  }
  const byColumn = new Map<number, Role[]>();
  for (const role of roles) {
    const col = mapping.roles[role]!;
    byColumn.set(col, [...(byColumn.get(col) ?? []), role]);
  }
  for (const [column, shared] of byColumn) {
    if (column < 0 || column >= table.columns.length) {
      for (const role of shared) {
        issues.push({
          code: "missing_role",
          blocking: true,
          role,
          message: `${ROLE_LABELS[role]} points to a column this table does not have.`,
          fix: "Choose one of the listed columns.",
        });
      }
    } else if (shared.length > 1) {
      for (const role of shared) {
        issues.push({
          code: "role_conflict",
          blocking: true,
          role,
          column,
          message: `${table.columns[column].display} is assigned to both ${shared.map((r) => ROLE_LABELS[r]).join(" and ")}.`,
          fix: "Give each role its own column.",
        });
      }
    }
  }
  if (issues.length > 0) return { ok: false, issues, total: issues.length, reviews };

  // Time.
  const timeRole = roles.find((r) => TIME_ROLES.includes(r));
  let times = new Map<string, TimeValue>();
  if (timeRole) {
    const result = analyzeTimeColumn(table.records, mapping.roles[timeRole]!, timeRole, mapping, required.has(timeRole));
    times = result.values;
    issues.push(...result.issues);
  }

  // Every record, every mapped role.
  const rows: ValidRow[] = [];
  for (const record of table.records) {
    const row: ValidRow = { recordId: record.id, time: times.get(record.id) ?? null, text: {}, num: {} };
    for (const role of roles) {
      if (TIME_ROLES.includes(role)) continue;
      const column = mapping.roles[role]!;
      const cell = record.cells[column];
      const base = { role, column, recordId: record.id, ref: record.ref, found: cell.text };
      const isRequired = required.has(role);

      if (cell.formula && cell.text.trim() === "" && !cell.typed) {
        if (isRequired) {
          issues.push({
            ...base,
            code: "formula_without_result",
            blocking: true,
            message: "This cell has a formula but no saved result.",
            fix: "Open the file in your spreadsheet app and save or export it with values.",
          });
        }
        continue;
      }

      if (NUMBER_ROLES.includes(role)) {
        const parsed = parseNumber(cell);
        if (parsed.kind === "blank") {
          if (isRequired) {
            issues.push({ ...base, code: "missing_value", blocking: true, message: `${ROLE_LABELS[role]} is blank.`, fix: "Enter a number such as 100." });
          }
          row.num[role] = null;
        } else if (parsed.kind === "invalid") {
          issues.push({ ...base, code: "invalid_number", blocking: true, message: `${ROLE_LABELS[role]} is not a number.`, fix: "Use digits only, such as 100 or 1,250.5." });
        } else if (role === "amount" && parsed.value < 0) {
          issues.push({
            ...base,
            code: "negative_amount_unsupported",
            blocking: true,
            message: "Negative transfer amounts (refunds or reversals) are not supported yet.",
            fix: "Record the transfer in the other direction with a positive amount, or remove the row.",
          });
        } else {
          row.num[role] = parsed.value;
        }
        continue;
      }

      const text = cell.text.trim();
      if (text === "") {
        if (isRequired) {
          issues.push({
            ...base,
            code: "missing_value",
            blocking: true,
            message: `${ROLE_LABELS[role]} is blank.`,
            fix: `Enter a value in ${table.columns[column].display}.`,
          });
        }
        continue;
      }
      row.text[role] = text;
    }
    rows.push(row);
  }

  // Formula provenance is worth knowing but does not block.
  for (const role of roles) {
    const column = mapping.roles[role]!;
    const count = table.records.filter((r) => r.cells[column].formula && (r.cells[column].text !== "" || r.cells[column].typed)).length;
    if (count > 0) {
      reviews.push({
        code: "formula_result_used",
        blocking: false,
        role,
        column,
        message: `${count} value${count === 1 ? "" : "s"} in ${table.columns[column].display} come from formulas. Their saved results are used.`,
        fix: "No change needed. Evidence marks these cells as formula results.",
      });
    }
  }

  const blocking = issues.filter((i) => i.blocking);
  if (blocking.length > 0) return { ok: false, issues: blocking, total: blocking.length, reviews };
  return { ok: true, rows, reviews };
}
