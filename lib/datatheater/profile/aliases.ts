import type { Role } from "../model/types";

/** camelCase split into words, then lowercase, punctuation and underscores to spaces, whitespace collapsed. */
export function normalizeHeader(header: string): string {
  return header
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Header words that suggest each role. Matched as whole words or phrases. */
export const ALIASES: Record<Role, string[]> = {
  time: ["date", "timestamp", "time", "day", "when", "year", "period", "month", "fy"],
  period: ["year", "period", "date", "month", "quarter", "fy"],
  actor: ["employee", "actor", "person", "player", "member", "user", "staff", "staffer", "name", "who", "worker"],
  action: ["action", "activity", "event", "status", "change", "what", "type", "move"],
  subject: ["department", "dept", "team", "subject", "group", "location", "project", "division", "context", "office"],
  description: ["description", "note", "notes", "details", "comment", "comments", "remarks"],
  source: ["source", "exporter", "origin", "partner a", "partner 1", "seller", "supplier", "from", "endpoint a", "node a", "parent"],
  target: ["target", "importer", "destination", "partner b", "partner 2", "buyer", "customer", "to", "endpoint b", "node b", "child"],
  weight: ["weight", "volume", "quantity", "qty", "value", "count", "total", "amount", "strength", "units"],
  // In a payment ledger money moves from the buyer to the supplier, the reverse of how goods move
  // between a supplier (source) and a buyer (target) in a relationship.
  sender: ["sender", "from", "payer", "giver", "donor", "sent by", "transferor", "shipper", "buyer", "customer", "purchaser"],
  receiver: ["receiver", "to", "recipient", "payee", "sent to", "beneficiary", "consignee", "supplier", "vendor", "seller", "merchant"],
  amount: ["amount", "quantity", "qty", "value", "total", "sum", "units", "count", "paid"],
  unit: ["unit", "currency", "ccy", "uom", "measure"],
};

/**
 * Roles that describe the same idea in another structure. A header matching a sibling's
 * alias is a weaker hint for this role (e.g. "Exporter" as a transaction sender).
 */
export const SIBLINGS: Partial<Record<Role, Role>> = {
  time: "period",
  period: "time",
  source: "sender",
  sender: "source",
  target: "receiver",
  receiver: "target",
  weight: "amount",
  amount: "weight",
};

/** Endpoint words that establish direction. "Partner A/B" or opaque headers do not. */
export const DIRECTIONAL = new Set([
  "source", "exporter", "origin", "seller", "supplier", "from", "parent",
  "target", "importer", "destination", "buyer", "customer", "to", "child",
  "sender", "receiver", "payer", "payee", "recipient", "shipper", "consignee",
]);

/** Quantity headers that do not name a unit. */
export const GENERIC_QUANTITY = new Set([
  "amount", "value", "quantity", "qty", "total", "count", "weight", "sum", "number", "num", "units", "volume", "paid",
]);

/** The alias of `role` the header matches, if any. */
export function matchAlias(header: string, role: Role): string | undefined {
  const padded = ` ${normalizeHeader(header)} `;
  return ALIASES[role].find((alias) => padded.includes(` ${alias} `));
}
