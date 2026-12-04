import { formatNumber, listOf, ROLE_LABELS } from "../model/format";
import type { DatasetType, Mapping, RawTable, Role, UnitSetting } from "../model/types";
import { OPTIONAL_ROLES, REQUIRED_ROLES } from "../validate/validate";
import { DIRECTIONAL, GENERIC_QUANTITY, matchAlias, normalizeHeader, SIBLINGS } from "./aliases";
import { profileColumns, type ColumnProfile, type ValueKind } from "./valueKinds";

export type RoleSource = "alias" | "sibling" | "values";

export interface MappingCandidate {
  mapping: Mapping;
  /** How each mapped role was chosen. */
  sources: Partial<Record<Role, RoleSource>>;
  /** Plain-language reasons. The first one summarizes the structure. */
  reasons: string[];
  /** What the stage will do with this reading. */
  stageDescription: string;
  score: number;
}

export interface ProfileResult {
  /** `candidates`: at least one reading fits. `unresolved`: maybe, but roles must be assigned by hand. */
  status: "candidates" | "unresolved" | "unsupported";
  columns: ColumnProfile[];
  candidates: MappingCandidate[];
}

const TYPE_ORDER: DatasetType[] = ["transaction", "event", "relationship"];
const TIME_ROLES = new Set<Role>(["time", "period"]);
const NUMBER_ROLES = new Set<Role>(["amount", "weight"]);

/** Value kinds a role accepts when chosen from values alone. */
function kindFits(role: Role, kind: ValueKind): boolean {
  if (TIME_ROLES.has(role)) return kind === "date" || kind === "year";
  if (NUMBER_ROLES.has(role)) return kind === "number";
  return kind === "label";
}

/** Optional roles that may be filled from values alone (others need a matching header). */
const VALUE_FILLED_OPTIONAL = new Set<Role>(["period", "weight"]);

/** Unit from a quantity header: "Crates" → "crates", "Amount (USD)" → "USD". Generic words give none. */
export function unitFromHeader(header: string): UnitSetting | undefined {
  const paren = /\(([^)]+)\)/.exec(header);
  if (paren && paren[1].trim()) return { text: paren[1].trim(), origin: "header" };
  const trimmed = header.trim();
  const norm = normalizeHeader(trimmed);
  // "Amount", "Total Amount", or "amountPaid" are generic words only: they name no unit.
  if (!norm || norm.split(" ").every((w) => GENERIC_QUANTITY.has(w)) || /^column \d+/.test(norm)) return undefined;
  return { text: /^[A-Z][a-z]+$/.test(trimmed) ? trimmed.toLowerCase() : trimmed, origin: "header" };
}

function quote(text: string): string {
  return `“${text}”`;
}

/** A required role is never suggested from a column that is blank in more than this share of records. */
export const MAX_BLANK_SHARE = 0.1;

/** "a sender", "an actor". */
function withArticle(word: string): string {
  return `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
}

function buildCandidate(table: RawTable, columns: ColumnProfile[], type: DatasetType): MappingCandidate | null {
  const header = (i: number) => table.columns[i].display;
  // A column whose header matches any role is reserved for alias-based picks.
  const allRoles = Object.keys(ROLE_LABELS) as Role[];
  const aliased = new Set(columns.filter((c) => allRoles.some((r) => matchAlias(table.columns[c.index].header, r))).map((c) => c.index));

  const used = new Set<number>();
  const typeRoles = [...REQUIRED_ROLES[type], ...OPTIONAL_ROLES[type]];
  const roles: Partial<Record<Role, number>> = {};
  const sources: Partial<Record<Role, RoleSource>> = {};
  const usable = columns.filter((c) => c.kind !== "empty");
  const records = table.records.length;
  // A required role from a mostly blank column would block most of the file. One blank record, such
  // as a totals row at the bottom, never disqualifies a column, however short the file.
  const complete = (c: ColumnProfile) => c.blank <= Math.max(1, records * MAX_BLANK_SHARE);
  /** Columns that could fill a required role from their values alone, when there was more than one. */
  const ambiguous: Partial<Record<Role, number[]>> = {};
  /** Header matches left out because the column is mostly blank. */
  const blankNotes: string[] = [];

  const pick = (role: Role, required: boolean): boolean => {
    const free = usable.filter((c) => !used.has(c.index));
    const fits = (c: ColumnProfile) => !required || complete(c);
    const name = ROLE_LABELS[role].toLowerCase();
    const sibling = SIBLINGS[role];
    let chosen: { col: ColumnProfile; source: RoleSource } | undefined;
    const named = free.filter((c) => matchAlias(table.columns[c.index].header, role));
    const direct = named.find(fits);
    if (direct) chosen = { col: direct, source: "alias" };
    else {
      for (const c of named) {
        blankNotes.push(
          `${quote(header(c.index))} reads like ${withArticle(name)}, but ${formatNumber(c.blank)} of ${formatNumber(records)} records leave it blank, so it isn't suggested.`,
        );
      }
    }
    if (!chosen && sibling) {
      // A sibling hint never takes a column that directly names another role of this structure:
      // "Supplier" is a relationship source, but in a transaction it names the receiver.
      const namesOtherRole = (c: ColumnProfile) =>
        typeRoles.some((r) => r !== role && matchAlias(table.columns[c.index].header, r));
      const viaSibling = free.find(
        (c) => matchAlias(table.columns[c.index].header, sibling) && kindFits(role, c.kind) && !namesOtherRole(c) && fits(c),
      );
      if (viaSibling) chosen = { col: viaSibling, source: "sibling" };
    }
    if (!chosen && (required || VALUE_FILLED_OPTIONAL.has(role))) {
      // Values alone only say what kind of thing a column holds. They decide a role only when exactly
      // one column fits; with several, choosing would be a guess, so the user chooses.
      const byValue = free.filter((c) => !aliased.has(c.index) && kindFits(role, c.kind) && fits(c));
      if (byValue.length === 1) chosen = { col: byValue[0], source: "values" };
      else if (byValue.length > 1 && required) ambiguous[role] = byValue.map((c) => c.index);
    }
    if (!chosen) return false;
    used.add(chosen.col.index);
    roles[role] = chosen.col.index;
    sources[role] = chosen.source;
    return true;
  };

  for (const role of REQUIRED_ROLES[type]) pick(role, true);
  for (const role of OPTIONAL_ROLES[type]) pick(role, false);

  // A reading may leave one required role for the user, never more, and needs a header that names
  // at least one required role: a reading built only from value kinds is a guess.
  const missing = REQUIRED_ROLES[type].filter((r) => roles[r] === undefined);
  if (missing.length > 1) return null;
  if (!REQUIRED_ROLES[type].some((r) => sources[r] === "alias")) return null;

  const mapping: Mapping = { type, roles };
  // Required roles carry the reading; optional ones add half as much, so extra columns such as a
  // Description cannot outvote a structure whose required roles fit better. A role left open costs 1.
  const required = new Set(REQUIRED_ROLES[type]);
  let score = (Object.entries(sources) as [Role, RoleSource][]).reduce(
    (n, [role, s]) => n + (s === "alias" ? 2 : s === "sibling" ? 1 : 0) * (required.has(role) ? 1 : 0.5),
    -missing.length,
  );
  const timeRole = type === "relationship" ? "period" : "time";
  const timeKind = roles[timeRole] !== undefined ? columns[roles[timeRole]!].kind : undefined;
  if (type === "transaction" && timeKind === "year") score -= 1; // yearly totals read more like a measured connection
  if (type === "relationship" && timeKind === "year") score += 1;

  const quantityRole = type === "transaction" ? "amount" : type === "relationship" ? "weight" : undefined;
  // A Unit column states each row's unit, so no single unit is taken from the quantity header.
  if (quantityRole && roles[quantityRole] !== undefined && roles.unit === undefined) {
    const unit = unitFromHeader(table.columns[roles[quantityRole]!].header);
    if (unit) mapping.unit = unit;
  }
  if (type === "relationship") {
    const ends = [roles.source, roles.target].filter((i): i is number => i !== undefined);
    const words = ends.map((i) => normalizeHeader(table.columns[i].header));
    mapping.directed = words.some((w) => w.split(" ").some((token) => DIRECTIONAL.has(token)));
  }

  const reasons: string[] = [];
  const h = (role: Role) => quote(header(roles[role]!));
  const has = (role: Role) => roles[role] !== undefined;
  const open = missing[0];
  const choose = open ? ` Choose the column for ${ROLE_LABELS[open]}.` : "";
  if (type === "transaction") {
    reasons.push(
      (has("sender") && has("receiver")
        ? `${h("sender")} and ${h("receiver")} look like the two sides of a transfer.`
        : `${h(has("sender") ? "sender" : "receiver")} looks like one side of a transfer.`) + choose,
    );
  }
  if (type === "event") {
    const present = (["actor", "action", "time"] as Role[]).filter(has);
    reasons.push(
      (present.length === 3
        ? `${h("actor")}, ${h("action")}, and ${h("time")} look like who did what, and when.`
        : `${listOf(present.map(h))} look like part of who did what, and when.`) + choose,
    );
  }
  if (type === "relationship") {
    const per = roles.period !== undefined ? ` recorded per ${timeKind === "year" ? "year" : "date"}` : "";
    reasons.push(
      (has("source") && has("target")
        ? `${h("source")} and ${h("target")} look like the two ends of a connection${per}.`
        : `${h(has("source") ? "source" : "target")} looks like one end of a connection${per}.`) + choose,
    );
  }
  for (const [role, source] of Object.entries(sources) as [Role, RoleSource][]) {
    const name = ROLE_LABELS[role].toLowerCase();
    if (source === "alias") reasons.push(`${h(role)}: the header reads like ${withArticle(name)}.`);
    else if (source === "sibling") reasons.push(`${h(role)}: the header suggests ${withArticle(name)}.`);
    else {
      const kind = columns[roles[role]!].kind;
      const what = kind === "number" ? "numbers" : kind === "date" ? "dates" : kind === "year" ? "years" : "names";
      reasons.push(`${h(role)}: the only column that holds ${what}, so it can be the ${name}.`);
    }
  }
  if (open) {
    const options = ambiguous[open] ?? [];
    const listed = options.slice(0, 4).map((i) => quote(header(i)));
    reasons.push(
      options.length > 1
        ? `${ROLE_LABELS[open]}: no header reads like ${withArticle(ROLE_LABELS[open].toLowerCase())}, and ${options.length} columns could fit (${listOf(listed)}${options.length > 4 ? ", and more" : ""}), so choose one.`
        : `${ROLE_LABELS[open]}: no column fits, so choose one.`,
    );
  }
  reasons.push(...blankNotes);
  if (mapping.unit) reasons.push(`The unit ${quote(mapping.unit.text)} comes from the header. You can change it.`);

  const hd = (role: Role) => (has(role) ? header(roles[role]!) : `the ${ROLE_LABELS[role].toLowerCase()}`);
  let stageDescription: string;
  if (type === "event") {
    stageDescription = `Each row highlights the ${hd("actor")} and shows the recorded ${hd("action")} on its date.`;
  } else if (type === "transaction") {
    stageDescription = `A parcel moves from ${hd("sender")} to ${hd("receiver")} on each date, labeled with ${hd("amount")}.`;
  } else if (roles.period !== undefined) {
    stageDescription = `Lines connect ${hd("source")} and ${hd("target")}, showing one ${timeKind === "year" ? "year" : "date"} at a time.`;
  } else {
    stageDescription = `Lines connect ${hd("source")} and ${hd("target")}. With no time column, the whole network is shown at once.`;
  }

  return { mapping, sources, reasons, stageDescription, score };
}

/** Suggest how to read a table from its headers, sampled values, and column combinations. */
export function profileTable(table: RawTable): ProfileResult {
  const columns = profileColumns(table);
  const candidates = TYPE_ORDER.map((t) => buildCandidate(table, columns, t))
    .filter((c): c is MappingCandidate => c !== null)
    .sort((a, b) => b.score - a.score || TYPE_ORDER.indexOf(a.mapping.type) - TYPE_ORDER.indexOf(b.mapping.type));

  if (candidates.length > 0) return { status: "candidates", columns, candidates };
  const labelColumns = columns.filter((c) => c.kind === "label").length;
  const filled = columns.filter((c) => c.kind !== "empty").length;
  return { status: labelColumns >= 2 || filled >= 2 ? "unresolved" : "unsupported", columns, candidates };
}
