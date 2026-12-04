import { ROLE_LABELS } from "../model/format";
import type { DatasetType, Issue, Mapping, RawTable, RecordId, Role, TimeValue, ValidRow, ValidateResult } from "../model/types";
import { analyzeTimeColumn, SKIP_HINT } from "./dates";
import { parseNumber } from "./numbers";

export const REQUIRED_ROLES: Record<DatasetType, Role[]> = {
  event: ["time", "actor", "action"],
  relationship: ["source", "target"],
  transaction: ["time", "sender", "receiver", "amount"],
};

export const OPTIONAL_ROLES: Record<DatasetType, Role[]> = {
  event: ["subject", "description"],
  relationship: ["period", "weight"],
  transaction: ["unit"],
};

const TIME_ROLES: Role[] = ["time", "period"];
const NUMBER_ROLES: Role[] = ["amount", "weight"];

export function rolesFor(type: DatasetType): Role[] {
  return [...REQUIRED_ROLES[type], ...OPTIONAL_ROLES[type]];
}

/** Roles whose values become characters or context areas. */
const NAME_ROLES: Role[] = ["actor", "subject", "source", "target", "sender", "receiver"];

/** Names that differ only by letter case are kept apart but flagged. */
function reviewNames(table: RawTable, mapping: Mapping, rows: ValidRow[]): Issue[] {
  const reviews: Issue[] = [];
  const nameRoles = NAME_ROLES.filter((r) => mapping.roles[r] !== undefined);
  // Participants share one namespace across roles; subjects are separate.
  const groups = [nameRoles.filter((r) => r !== "subject"), nameRoles.filter((r) => r === "subject")];
  for (const group of groups) {
    if (group.length === 0) continue;
    const byFolded = new Map<string, { variants: Set<string>; records: Set<RecordId> }>();
    for (const row of rows) {
      for (const role of group) {
        const name = row.text[role];
        if (!name) continue;
        const folded = name.toLocaleLowerCase("en-US");
        if (!byFolded.has(folded)) byFolded.set(folded, { variants: new Set(), records: new Set() });
        byFolded.get(folded)!.variants.add(name);
        byFolded.get(folded)!.records.add(row.recordId);
      }
    }
    for (const { variants, records } of byFolded.values()) {
      if (variants.size < 2) continue;
      const list = [...variants].map((v) => `“${v}”`).join(", ");
      reviews.push({
        code: "case_variant",
        blocking: false,
        role: group[0],
        column: mapping.roles[group[0]],
        recordIds: [...records],
        found: [...variants].join(" / "),
        message: `${list} differ only by capitalization. They are shown as separate names.`,
        fix: "If they are the same, make the spelling match in your file and upload it again.",
      });
    }
  }
  return reviews;
}

/** Records identical in every mapped value are flagged; both are kept. */
function reviewDuplicates(table: RawTable, rows: ValidRow[]): Issue[] {
  const groups = new Map<string, ValidRow[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.time?.key ?? null, row.time?.precision ?? null, row.text, row.num]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const byId = new Map(table.records.map((r) => [r.id, r]));
  const reviews: Issue[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const refs = group.map((r) => byId.get(r.recordId)!.ref);
    const labels = refs.map((ref) => (ref.kind === "csv" ? `record ${ref.record}` : `row ${ref.row}`));
    reviews.push({
      code: "duplicate_rows",
      blocking: false,
      recordId: group[0].recordId,
      recordIds: group.map((r) => r.recordId),
      ref: refs[0],
      message: `${labels.join(", ")} have identical values. Each is kept and counted separately.`,
      fix: "If one is a mistake, remove it from your file. Two identical entries may both be real.",
    });
  }
  return reviews;
}

/** Check a mapping against every record of the table. */
export function validate(table: RawTable, mapping: Mapping): ValidateResult {
  const required = new Set(REQUIRED_ROLES[mapping.type]);
  const roles = rolesFor(mapping.type).filter((r) => mapping.roles[r] !== undefined);
  let issues: Issue[] = [];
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

  if (table.records.length === 0) {
    const issue: Issue = {
      code: "no_records",
      blocking: true,
      message: "The table has column names but no data rows below them.",
      fix: "Check that the right row is chosen for column names, or add rows to the file.",
    };
    return { ok: false, issues: [issue], total: 1, reviews };
  }

  // Time.
  const timeRole = roles.find((r) => TIME_ROLES.includes(r));
  let times = new Map<string, TimeValue>();
  if (timeRole) {
    // An assigned period is required on every row: a dated theater cannot place an undated row.
    const result = analyzeTimeColumn(table.records, mapping.roles[timeRole]!, timeRole, mapping, true);
    times = result.values;
    issues.push(...result.issues);
  }

  // Every record, every mapped role.
  let rows: ValidRow[] = [];
  /** Records with a negative amount, accepted because the user chose to show them reversed. */
  const reversed: RecordId[] = [];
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
            issues.push({ ...base, code: "missing_value", blocking: true, message: `${ROLE_LABELS[role]} is blank.`, fix: `Enter a number such as 100.${SKIP_HINT}` });
          }
          row.num[role] = null;
        } else if (parsed.kind === "invalid") {
          issues.push({
            ...base,
            code: "invalid_number",
            blocking: true,
            message: `${ROLE_LABELS[role]} is not a number.`,
            fix: "Use digits, such as 100 or 1,250.5. A currency symbol such as £ or $ may come before the number.",
          });
        } else if (role === "amount" && parsed.value < 0 && !mapping.reverseNegatives) {
          issues.push({
            ...base,
            code: "negative_amount_unsupported",
            blocking: true,
            message: "Negative transfer amounts (refunds or reversals) are not supported yet.",
            fix: "Tick “Show negative amounts as transfers in the other direction”, or record the transfer the other way with a positive amount.",
          });
        } else {
          row.num[role] = parsed.value;
          if (parsed.symbol) row.symbol = parsed.symbol;
          if (role === "amount" && parsed.value < 0) reversed.push(record.id);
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
            fix: `Enter a value in ${table.columns[column].display}.${SKIP_HINT}`,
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
    const withFormula = table.records.filter((r) => r.cells[column].formula && (r.cells[column].text !== "" || r.cells[column].typed));
    const count = withFormula.length;
    if (count > 0) {
      reviews.push({
        code: "formula_result_used",
        blocking: false,
        role,
        column,
        recordIds: withFormula.map((r) => r.id),
        message:
          count === 1
            ? `1 value in ${table.columns[column].display} comes from a formula. Its saved result is used.`
            : `${count} values in ${table.columns[column].display} come from formulas. Their saved results are used.`,
        fix: "No change needed. Evidence marks these cells as formula results.",
      });
    }
  }

  // Opt-in: records with a blank required value are left out, and every one is listed.
  if (mapping.skipIncomplete) {
    const incomplete = new Set(issues.filter((i) => i.code === "missing_value" && i.recordId).map((i) => i.recordId!));
    if (incomplete.size > 0) {
      // A left-out record's other problems no longer matter; problems with the whole column still do.
      issues = issues.filter((i) => !i.recordId || !incomplete.has(i.recordId) || i.code === "two_digit_year");
      rows = rows.filter((r) => !incomplete.has(r.recordId));
      const left = table.records.filter((r) => incomplete.has(r.id));
      const ids = left.map((r) => r.id);
      reviews.push({
        code: "skipped_incomplete",
        blocking: false,
        recordId: ids[0],
        ref: left[0].ref,
        recordIds: ids,
        message:
          ids.length === 1
            ? "1 record is left out because a required value is blank."
            : `${ids.length.toLocaleString("en-US")} records are left out because a required value is blank.`,
        fix: "Fill in the blanks in your file to include them, or untick “Leave out records with a blank required value”.",
      });
      reversed.splice(0, reversed.length, ...reversed.filter((id) => !incomplete.has(id)));
      if (rows.length === 0) {
        issues.push({
          code: "no_records",
          blocking: true,
          message: "Every record has a blank required value, so nothing is left to show.",
          fix: "Check that each role points to the right column, or fill in the blanks in your file.",
        });
      }
    }
  }

  if (reversed.length > 0) {
    reviews.push({
      code: "reversed_negative",
      blocking: false,
      column: mapping.roles.amount,
      role: "amount",
      recordIds: reversed,
      message:
        reversed.length === 1
          ? "1 negative amount is shown as a transfer in the other direction."
          : `${reversed.length.toLocaleString("en-US")} negative amounts are shown as transfers in the other direction.`,
      fix: "Each record still shows the amount as written. Untick the option to treat negative amounts as errors instead.",
    });
  }

  reviews.push(...reviewNames(table, mapping, rows), ...reviewDuplicates(table, rows));

  if (table.encoding === "windows-1252") {
    reviews.unshift({
      code: "encoding_fallback",
      blocking: false,
      message: "This file isn't saved as UTF-8, so it was read as Windows-1252, the usual encoding of older Excel exports.",
      fix: "Check that names with accents and symbols such as £ look right. If they don't, save the file as CSV UTF-8 and upload it again.",
    });
  }

  const blocking = issues.filter((i) => i.blocking);
  if (blocking.length > 0) return { ok: false, issues: blocking, total: blocking.length, reviews };
  return { ok: true, rows, reviews };
}
