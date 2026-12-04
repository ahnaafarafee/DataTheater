"use client";

import Link from "next/link";
import { useMemo } from "react";
import { isStageAvailable } from "@/lib/datatheater/build";
import { listOf, ROLE_LABELS } from "@/lib/datatheater/model/format";
import type { DatasetType, IssueCode, Mapping, RawTable, Role } from "@/lib/datatheater/model/types";
import { unitFromHeader, type ProfileResult } from "@/lib/datatheater/profile/candidates";
import type { ColumnProfile } from "@/lib/datatheater/profile/valueKinds";
import { symbolsIn } from "@/lib/datatheater/validate/numbers";
import { REQUIRED_ROLES, rolesFor, validate } from "@/lib/datatheater/validate/validate";
import { emptyMapping } from "../studio/importState";
import IssueList from "./IssueList";

const TYPES: { type: DatasetType; name: string; blurb: string }[] = [
  { type: "event", name: "Events", blurb: "Someone did something at a time." },
  { type: "relationship", name: "Relationships", blurb: "Connections between pairs, optionally per period." },
  { type: "transaction", name: "Transactions", blurb: "An amount moved from one party to another at a time." },
];

const ROLE_HELP: Partial<Record<Role, string>> = {
  time: "Date or year of the record",
  actor: "Who did it",
  action: "What they did, shown exactly as written",
  subject: "Where or what it involved (optional)",
  description: "Extra text (optional)",
  source: "One end of the connection",
  target: "The other end",
  period: "Date or year (optional; enables playback)",
  weight: "A number measured for the connection (optional)",
  sender: "Who sent it",
  receiver: "Who received it",
  amount: "How much moved",
  unit: "Unit or currency written on each row (optional)",
};

/** What a column holds, so a role can be chosen by looking: "6 different values, e.g. “physics”, “chemistry” · 270 blank". */
function describeColumn(column: ColumnProfile, records: number): string {
  if (column.distinct === 0) return "Every record is blank in this column.";
  const examples = column.samples.slice(0, 3).map((s) => `“${s.length > 24 ? `${s.slice(0, 24)}…` : s}”`);
  const count = column.distinct === 1 ? "1 value" : `${column.distinct.toLocaleString("en-US")} different values`;
  const blank = column.blank > 0 ? ` · blank in ${column.blank.toLocaleString("en-US")} of ${records.toLocaleString("en-US")}` : "";
  return `${count}, e.g. ${examples.join(", ")}${blank}`;
}

const ENDPOINTS: Partial<Record<DatasetType, [Role, Role]>> = {
  relationship: ["source", "target"],
  transaction: ["sender", "receiver"],
};

interface Props {
  table: RawTable;
  profile: ProfileResult;
  mapping: Mapping;
  suggested: Mapping | null;
  onChange: (mapping: Mapping) => void;
  onOpen: () => void;
}

export default function MappingPanel({ table, profile, mapping, suggested, onChange, onOpen }: Props) {
  const validation = useMemo(() => validate(table, mapping), [table, mapping]);
  const required = new Set(REQUIRED_ROLES[mapping.type]);
  const candidate = profile.candidates.find((c) => c.mapping.type === mapping.type);
  const conflicts = new Set(
    validation.ok ? [] : validation.issues.filter((i) => i.code === "role_conflict").map((i) => i.role),
  );
  const blockedBy = (code: IssueCode) => !validation.ok && validation.issues.some((i) => i.code === code);
  const askDateOrder = mapping.dateOrder !== undefined || blockedBy("ambiguous_date_order");
  // Opt-in choices appear when the file needs them, and stay while they are set.
  const askCentury = mapping.century !== undefined || blockedBy("two_digit_year");
  const askNegatives = mapping.type === "transaction" && (mapping.reverseNegatives === true || blockedBy("negative_amount_unsupported"));
  const askSkip = mapping.skipIncomplete === true || blockedBy("missing_value");
  const quantityRole: Role | null = mapping.type === "transaction" ? "amount" : mapping.type === "relationship" ? "weight" : null;
  const quantityColumn = quantityRole ? mapping.roles[quantityRole] : undefined;
  // Currency symbols written in the amounts, e.g. "£60,519.22": each amount keeps its own.
  const written = useMemo(
    () => (quantityColumn === undefined ? [] : symbolsIn(table.records.map((r) => r.cells[quantityColumn]))),
    [table, quantityColumn],
  );
  const available = isStageAvailable(mapping.type);

  const changeType = (type: DatasetType) => {
    const found = profile.candidates.find((c) => c.mapping.type === type);
    onChange(found ? found.mapping : emptyMapping(type));
  };

  const setRole = (role: Role, value: string) => {
    const roles = { ...mapping.roles };
    if (value === "") delete roles[role];
    else roles[role] = Number(value);
    const next: Mapping = { ...mapping, roles };
    // A unit pre-filled from a header follows the quantity column; a typed unit is kept.
    if (role === quantityRole && mapping.unit?.origin !== "user") {
      next.unit = value === "" ? undefined : unitFromHeader(table.columns[Number(value)].header);
      if (!next.unit) delete next.unit;
    }
    onChange(next);
  };

  const swap = () => {
    const pair = ENDPOINTS[mapping.type];
    if (!pair) return;
    const [a, b] = pair;
    const roles = { ...mapping.roles, [a]: mapping.roles[b], [b]: mapping.roles[a] };
    if (roles[a] === undefined) delete roles[a];
    if (roles[b] === undefined) delete roles[b];
    onChange({ ...mapping, roles });
  };

  const status = (role: Role): { text: string; tone: string } => {
    const column = mapping.roles[role];
    if (conflicts.has(role)) return { text: "Conflict", tone: "warn" };
    if (column === undefined) return required.has(role) ? { text: "Choose a role", tone: "warn" } : { text: "Optional", tone: "muted" };
    if (suggested?.type === mapping.type && suggested.roles[role] === column) return { text: "Suggested", tone: "ok" };
    return { text: "Ready", tone: "ok" };
  };

  return (
    <div className="mapping">
      {profile.status === "unresolved" && (
        <p className="notice">
          DataTheater couldn’t tell which columns play which roles, so it won’t guess. Choose a structure and assign the
          columns below; each choice shows what its column holds.
        </p>
      )}
      {profile.status === "unsupported" && (
        <div className="notice" role="note">
          <p>This table doesn’t look like any structure DataTheater supports yet:</p>
          <ul>
            <li>Events: a time, who did it, and what they did.</li>
            <li>Relationships: two columns naming the two ends of a connection.</li>
            <li>Transactions: a time, a sender, a receiver, and an amount.</li>
          </ul>
          <p>
            You can still assign columns below, or <Link href="/">download a sample</Link> to see the expected shape.
          </p>
        </div>
      )}

      <fieldset className="mapping__types">
        <legend>What does each row describe?</legend>
        {TYPES.map((t) => {
          const fit = profile.candidates.find((c) => c.mapping.type === t.type);
          const badge = fit ? (fit.mapping.type === suggested?.type ? "Suggested" : "Also fits") : null;
          return (
            <label key={t.type} className={`type-option${mapping.type === t.type ? " is-current" : ""}`}>
              <input type="radio" name="dataset-type" checked={mapping.type === t.type} onChange={() => changeType(t.type)} />
              <span className="type-option__name">
                {t.name}
                {badge && <span className={`status status--${badge === "Suggested" ? "ok" : "muted"}`}>{badge}</span>}
              </span>
              <span className="muted type-option__blurb">{t.blurb}</span>
            </label>
          );
        })}
      </fieldset>

      {candidate && (
        <section className="mapping__why" aria-label="Why this reading">
          <ul>
            <li>{candidate.reasons[0]}</li>
          </ul>
          <p className="muted">On stage: {candidate.stageDescription}</p>
          {candidate.reasons.length > 1 && (
            <details>
              <summary>How each column was matched</summary>
              <ul>
                {candidate.reasons.slice(1).map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <fieldset className="mapping__roles">
        <legend>Column roles</legend>
        {rolesFor(mapping.type).map((role) => {
          const s = status(role);
          const id = `role-${role}`;
          return (
            <div key={role} className="role-row">
              <label htmlFor={id} className="role-row__label">
                {ROLE_LABELS[role]}
                {required.has(role) && <span className="muted"> (required)</span>}
                <span className="muted role-row__help">{ROLE_HELP[role]}</span>
              </label>
              <select
                id={id}
                value={mapping.roles[role] ?? ""}
                onChange={(e) => setRole(role, e.target.value)}
                aria-describedby={mapping.roles[role] !== undefined ? `${id}-values` : undefined}
              >
                <option value="">Not used</option>
                {table.columns.map((c) => (
                  <option key={c.index} value={c.index}>
                    {c.display}
                  </option>
                ))}
              </select>
              <span className={`status status--${s.tone}`}>{s.text}</span>
              {mapping.roles[role] !== undefined && profile.columns[mapping.roles[role]!] && (
                <span id={`${id}-values`} className="muted role-row__values">
                  {describeColumn(profile.columns[mapping.roles[role]!], table.records.length)}
                </span>
              )}
            </div>
          );
        })}

        {ENDPOINTS[mapping.type] && (
          <button type="button" className="button" onClick={swap}>
            ⇄ Swap {ROLE_LABELS[ENDPOINTS[mapping.type]![0]].toLowerCase()} and{" "}
            {ROLE_LABELS[ENDPOINTS[mapping.type]![1]].toLowerCase()}
          </button>
        )}

        {mapping.type === "relationship" && (
          <label className="check-row">
            <input
              type="checkbox"
              checked={mapping.directed ?? false}
              onChange={(e) => onChange({ ...mapping, directed: e.target.checked })}
            />
            Connections have a direction (source → target). Leave unchecked if A–B is the same as B–A.
          </label>
        )}

        {quantityRole && mapping.roles.unit === undefined && (
          <div className="role-row">
            <label htmlFor="unit" className="role-row__label">
              {mapping.type === "transaction" ? "Unit for every row" : "Unit"} <span className="muted">(optional)</span>
              <span className="muted role-row__help">
                {mapping.unit?.origin === "header" ? "Taken from the column header. You can change it." : "For example crates or USD."}
              </span>
              {written.length > 0 && (
                <span className="muted role-row__help">
                  The values are written with {listOf(written.map((s) => `“${s}”`))}, so each one keeps the symbol written
                  with it. This unit applies only to values without one.
                </span>
              )}
            </label>
            <input
              id="unit"
              type="text"
              value={mapping.unit?.text ?? ""}
              onChange={(e) => {
                const text = e.target.value;
                const next: Mapping = { ...mapping, unit: { text, origin: "user" } };
                if (text.trim() === "") delete next.unit;
                onChange(next);
              }}
            />
            <span className="status status--muted">{mapping.unit?.origin === "header" ? "From header" : ""}</span>
          </div>
        )}

        {askDateOrder && (
          <div className="role-row">
            <label htmlFor="date-order" className="role-row__label">
              Date order
              <span className="muted role-row__help">Dates like 03/04/2026 can be read two ways.</span>
            </label>
            <select
              id="date-order"
              value={mapping.dateOrder ?? ""}
              onChange={(e) => {
                const next: Mapping = { ...mapping };
                if (e.target.value === "") delete next.dateOrder;
                else next.dateOrder = e.target.value as "DMY" | "MDY";
                onChange(next);
              }}
            >
              <option value="">Choose…</option>
              <option value="DMY">Day first (03/04 = 3 April)</option>
              <option value="MDY">Month first (03/04 = March 4)</option>
            </select>
            <span className="status status--muted" />
          </div>
        )}

        {askCentury && (
          <div className="role-row">
            <label htmlFor="century" className="role-row__label">
              Two-digit years
              <span className="muted role-row__help">Dates like 04/03/24 don’t say the century.</span>
            </label>
            <select
              id="century"
              value={mapping.century ?? ""}
              onChange={(e) => {
                const next: Mapping = { ...mapping };
                if (e.target.value === "") delete next.century;
                else next.century = Number(e.target.value) as 19 | 20;
                onChange(next);
              }}
            >
              <option value="">Choose…</option>
              <option value="20">2000s (24 = 2024)</option>
              <option value="19">1900s (24 = 1924)</option>
            </select>
            <span className="status status--muted" />
          </div>
        )}

        {askNegatives && (
          <label className="check-row">
            <input
              type="checkbox"
              checked={mapping.reverseNegatives ?? false}
              onChange={(e) => {
                const next: Mapping = { ...mapping };
                if (e.target.checked) next.reverseNegatives = true;
                else delete next.reverseNegatives;
                onChange(next);
              }}
            />
            <span>
              Show negative amounts as transfers in the other direction.{" "}
              <span className="muted">A refund of −50 from A to B appears as 50 from B to A. Its record still shows −50.</span>
            </span>
          </label>
        )}

        {askSkip && (
          <label className="check-row">
            <input
              type="checkbox"
              checked={mapping.skipIncomplete ?? false}
              onChange={(e) => {
                const next: Mapping = { ...mapping };
                if (e.target.checked) next.skipIncomplete = true;
                else delete next.skipIncomplete;
                onChange(next);
              }}
            />
            <span>
              Leave out records with a blank required value.{" "}
              <span className="muted">Each one is listed under “Worth checking”, such as a totals row at the bottom of a file.</span>
            </span>
          </label>
        )}
      </fieldset>

      {!validation.ok && (
        <IssueList table={table} issues={validation.issues} total={validation.total} title="Needs attention" tone="block" />
      )}
      <IssueList table={table} issues={validation.reviews} total={validation.reviews.length} title="Worth checking" tone="review" />

      <div className="mapping__open">
        <button type="button" className="button button--primary" disabled={!validation.ok || !available} onClick={onOpen}>
          Open theater
        </button>
        {validation.ok && available && <span className="status status--ok">Ready</span>}
        {validation.ok && !available && (
          <span className="muted">The {mapping.type} stage isn’t available in this build yet.</span>
        )}
        {!validation.ok && <span className="muted">Fix the items above to continue. Your file and choices are kept.</span>}
      </div>
    </div>
  );
}
