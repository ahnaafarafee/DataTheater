/**
 * Shared DataTheater types. Plain TypeScript: no React, Next.js, or parser imports.
 */

export type RecordId = string;
export type EntityId = string;
export type LinkId = string;

// ---------- Source data ----------

export type SourceRef =
  /** Logical CSV record. The first line of the file is record 1. */
  | { kind: "csv"; file: string; record: number }
  /** Actual 1-based worksheet row. */
  | { kind: "xlsx"; file: string; sheet: string; row: number };

/** A value the source format typed for us (e.g. an Excel number or date). */
export type TypedCell =
  | { t: "number"; value: number }
  /** Calendar date with no time zone attached. */
  | { t: "date"; y: number; m: number; d: number };

export interface RawCell {
  /** Text exactly as the user would see it in the spreadsheet. Rendered as text only. */
  text: string;
  typed?: TypedCell;
  /** Present when the cell holds a formula; `text`/`typed` are its stored result (may be blank). */
  formula?: string;
}

export interface RawGridRow {
  ref: SourceRef;
  cells: RawCell[];
}

/** Set when a CSV's bytes were not valid UTF-8 and were read as Windows-1252 instead. */
export type TextEncoding = "windows-1252";

/** Every parsed row of one CSV file or one worksheet, before a header row is chosen. */
export interface RawGrid {
  file: string;
  sheet?: string;
  encoding?: TextEncoding;
  rows: RawGridRow[];
}

export interface Column {
  index: number;
  /** Header text as written (trimmed). May be blank or duplicated. */
  header: string;
  /** Distinguishable label, e.g. "Column 3 (blank)" or "Amount (column 4)". */
  display: string;
}

export interface RawRecord {
  id: RecordId;
  ref: SourceRef;
  /** One cell per column, padded with blanks. Unmapped values are kept. */
  cells: RawCell[];
}

export interface RawTable {
  file: string;
  sheet?: string;
  encoding?: TextEncoding;
  headerRef: SourceRef;
  columns: Column[];
  records: RawRecord[];
}

// ---------- Mapping ----------

export type DatasetType = "event" | "relationship" | "transaction";

export type Role =
  | "time"
  | "actor"
  | "action"
  | "subject"
  | "description"
  | "source"
  | "target"
  | "period"
  | "weight"
  | "sender"
  | "receiver"
  | "amount"
  /** Per-row unit or currency text (transactions). */
  | "unit";

export interface UnitSetting {
  text: string;
  origin: "header" | "user";
}

export interface Mapping {
  type: DatasetType;
  /** Role → column index. */
  roles: Partial<Record<Role, number>>;
  /** Relationship only. */
  directed?: boolean;
  unit?: UnitSetting;
  /** Only needed when slashed dates cannot be resolved from the data. */
  dateOrder?: "DMY" | "MDY";
  /** Only needed for two-digit years such as 04/03/24: 20 reads "24" as 2024, 19 as 1924. Never guessed. */
  century?: 19 | 20;
  /** Transactions: show a negative amount as a transfer of the positive amount in the other direction. Opt-in. */
  reverseNegatives?: boolean;
  /** Leave out records with a blank required value instead of blocking. Each one is listed for review. Opt-in. */
  skipIncomplete?: boolean;
}

// ---------- Validation ----------

export type IssueCode =
  | "role_conflict"
  | "missing_role"
  | "missing_value"
  | "invalid_time"
  | "mixed_time_precision"
  | "ambiguous_date_order"
  | "conflicting_date_order"
  | "two_digit_year"
  | "invalid_number"
  | "negative_amount_unsupported"
  | "formula_without_result"
  | "formula_result_used"
  | "duplicate_rows"
  | "case_variant"
  | "encoding_fallback"
  | "reversed_negative"
  | "skipped_incomplete"
  | "unsupported_structure"
  | "no_records";

export interface Issue {
  code: IssueCode;
  blocking: boolean;
  /** Plain-language description of what is wrong. */
  message: string;
  /** How to fix it, with an example where useful. */
  fix: string;
  column?: number;
  role?: Role;
  recordId?: RecordId;
  /** Every record a review concerns (e.g. both rows of a duplicate pair), so it can be inspected. */
  recordIds?: RecordId[];
  ref?: SourceRef;
  found?: string;
}

export interface TimeValue {
  precision: "day" | "year";
  /** Days since 1970-01-01 for "day"; the year for "year". Comparable within one precision. */
  key: number;
  /** Display label, e.g. "Jan 5, 2026" or "2025". */
  label: string;
}

/** One record after validation: normalized values keyed by role. */
export interface ValidRow {
  recordId: RecordId;
  time: TimeValue | null;
  /** Trimmed text for label roles. */
  text: Partial<Record<Role, string>>;
  /** Parsed numbers for numeric roles. `null` means missing, never zero. */
  num: Partial<Record<Role, number | null>>;
  /** A currency symbol written with the amount or weight, e.g. "£" in "£60,519.22". It is that row's unit. */
  symbol?: string;
}

export type ValidateResult =
  | { ok: true; rows: ValidRow[]; reviews: Issue[] }
  | { ok: false; issues: Issue[]; total: number; reviews: Issue[] };

// ---------- Theater model ----------

export interface StyleToken {
  /** Index into the stage palette. */
  palette: number;
}

export interface Entity {
  id: EntityId;
  label: string;
  kind: "participant" | "context";
  /** Header of the column that first named this entity, e.g. "Employee". */
  roleLabel: string;
  /** Every column header that names this entity, in first-seen order (e.g. ["Exporter", "Importer"]). */
  roleLabels: string[];
  /** Moment index of the first record naming it; null when the data is undated. */
  firstMoment: number | null;
  firstRecord: RecordId;
  style: StyleToken;
}

export interface Observation {
  recordId: RecordId;
  moment: number | null;
  weight: number | null;
  unit?: string;
}

export interface Link {
  id: LinkId;
  a: EntityId;
  b: EntityId;
  directed: boolean;
  observations: Observation[];
}

export interface StageEvent {
  id: string;
  recordId: RecordId;
  moment: number;
  /** Input order within the moment, starting at 0. */
  order: number;
  kind: "activity" | "transfer";
  actor?: EntityId;
  action?: string;
  subject?: EntityId;
  description?: string;
  from?: EntityId;
  to?: EntityId;
  amount?: number;
  unit?: string;
  /** The unit is the currency symbol written in the amount cell. */
  unitWritten?: true;
  /** The record's amount was negative, so the transfer is shown the other way (only with `reverseNegatives`). */
  reversed?: true;
  caption: string;
}

export interface Moment {
  index: number;
  time: TimeValue;
  eventIds: string[];
  recordIds: RecordId[];
  /** True when several records share this time. */
  sharedTime: boolean;
}

export interface Insight {
  id: string;
  rule: "first_recorded_link" | "weight_change";
  moment: number;
  caption: string;
  scope: string;
  values: Record<string, number | null>;
  arithmetic: string[];
  recordIds: RecordId[];
}

export interface Point {
  x: number;
  y: number;
}

export interface TheaterModel {
  title: string;
  type: DatasetType;
  /** Raw records, stored once. */
  table: RawTable;
  recordIndex: Record<RecordId, number>;
  mapping: Mapping;
  /** Participants, in order of first appearance. */
  entities: Entity[];
  /** Event subjects (e.g. departments). Separate namespace from participants. */
  contexts: Entity[];
  links: Link[];
  /** Event and transaction types, in timeline order. */
  events: StageEvent[];
  /** Empty when the data is undated. */
  moments: Moment[];
  insights: Insight[];
  layout: Record<EntityId, Point>;
  reviews: Issue[];
}
