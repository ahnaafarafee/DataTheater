import { ROLE_LABELS } from "../model/format";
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
  if (!norm || GENERIC_QUANTITY.has(norm) || /^column \d+/.test(norm)) return undefined;
  return { text: /^[A-Z][a-z]+$/.test(trimmed) ? trimmed.toLowerCase() : trimmed, origin: "header" };
}

function quote(text: string): string {
  return `“${text}”`;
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

  const pick = (role: Role, required: boolean): boolean => {
    const free = usable.filter((c) => !used.has(c.index));
    const sibling = SIBLINGS[role];
    let chosen: { col: ColumnProfile; source: RoleSource } | undefined;
    const direct = free.find((c) => matchAlias(table.columns[c.index].header, role));
    if (direct) chosen = { col: direct, source: "alias" };
    if (!chosen && sibling) {
      // A sibling hint never takes a column that directly names another role of this structure:
      // "Supplier" is a relationship source, but in a transaction it names the receiver.
      const namesOtherRole = (c: ColumnProfile) =>
        typeRoles.some((r) => r !== role && matchAlias(table.columns[c.index].header, r));
      const viaSibling = free.find(
        (c) => matchAlias(table.columns[c.index].header, sibling) && kindFits(role, c.kind) && !namesOtherRole(c),
      );
      if (viaSibling) chosen = { col: viaSibling, source: "sibling" };
    }
    if (!chosen && (required || VALUE_FILLED_OPTIONAL.has(role))) {
      const byValue = free.find((c) => !aliased.has(c.index) && kindFits(role, c.kind));
      if (byValue) chosen = { col: byValue, source: "values" };
    }
    if (!chosen) return false;
    used.add(chosen.col.index);
    roles[role] = chosen.col.index;
    sources[role] = chosen.source;
    return true;
  };

  for (const role of REQUIRED_ROLES[type]) if (!pick(role, true)) return null;
  for (const role of OPTIONAL_ROLES[type]) pick(role, false);

  // A reading built only from value kinds is a guess; leave it to manual mapping.
  const sourceList = Object.values(sources);
  if (!sourceList.some((s) => s === "alias")) return null;

  const mapping: Mapping = { type, roles };
  // Required roles carry the reading; optional ones add half as much, so extra columns such as a
  // Description cannot outvote a structure whose required roles fit better.
  const required = new Set(REQUIRED_ROLES[type]);
  let score = (Object.entries(sources) as [Role, RoleSource][]).reduce(
    (n, [role, s]) => n + (s === "alias" ? 2 : s === "sibling" ? 1 : 0) * (required.has(role) ? 1 : 0.5),
    0,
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
    const words = [roles.source!, roles.target!].map((i) => normalizeHeader(table.columns[i].header));
    mapping.directed = words.some((w) => w.split(" ").some((token) => DIRECTIONAL.has(token)));
  }

  const reasons: string[] = [];
  const h = (role: Role) => quote(header(roles[role]!));
  if (type === "transaction") reasons.push(`${h("sender")} and ${h("receiver")} look like the two sides of a transfer.`);
  if (type === "event") reasons.push(`${h("actor")}, ${h("action")}, and ${h("time")} look like who did what, and when.`);
  if (type === "relationship") {
    reasons.push(
      roles.period !== undefined
        ? `${h("source")} and ${h("target")} look like the two ends of a connection recorded per ${timeKind === "year" ? "year" : "date"}.`
        : `${h("source")} and ${h("target")} look like the two ends of a connection.`,
    );
  }
  for (const [role, source] of Object.entries(sources) as [Role, RoleSource][]) {
    const name = ROLE_LABELS[role].toLowerCase();
    if (source === "alias") reasons.push(`${h(role)}: the header reads like a ${name}.`);
    else if (source === "sibling") reasons.push(`${h(role)}: the header suggests a ${name}.`);
    else {
      const kind = columns[roles[role]!].kind;
      const what = kind === "number" ? "numbers" : kind === "date" ? "dates" : kind === "year" ? "years" : "names";
      reasons.push(`${h(role)}: holds ${what}, so it can be the ${name}.`);
    }
  }
  if (mapping.unit) reasons.push(`The unit ${quote(mapping.unit.text)} comes from the header. You can change it.`);

  let stageDescription: string;
  if (type === "event") {
    stageDescription = `Each row highlights the ${header(roles.actor!)} and shows the recorded ${header(roles.action!)} on its date.`;
  } else if (type === "transaction") {
    stageDescription = `A parcel moves from ${header(roles.sender!)} to ${header(roles.receiver!)} on each date, labeled with ${header(roles.amount!)}.`;
  } else if (roles.period !== undefined) {
    stageDescription = `Lines connect ${header(roles.source!)} and ${header(roles.target!)}, showing one ${timeKind === "year" ? "year" : "date"} at a time.`;
  } else {
    stageDescription = `Lines connect ${header(roles.source!)} and ${header(roles.target!)}. With no time column, the whole network is shown at once.`;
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
