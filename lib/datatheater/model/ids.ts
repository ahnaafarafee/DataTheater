import type { EntityId, LinkId, RecordId } from "./types";

/** Identity key for a name: surrounding whitespace removed, case preserved. */
export function identityKey(label: string): string {
  return label.trim();
}

export function participantId(label: string): EntityId {
  return `p:${identityKey(label)}`;
}

export function contextId(label: string): EntityId {
  return `c:${identityKey(label)}`;
}

export function recordId(ordinal: number): RecordId {
  return `r${ordinal}`;
}

/** Undirected links sort endpoints by code-unit order so A–B and B–A share one id. */
export function linkId(a: EntityId, b: EntityId, directed: boolean): LinkId {
  if (directed) return `${a}→${b}`;
  return a <= b ? `${a}—${b}` : `${b}—${a}`;
}

/** 32-bit FNV-1a hash. Deterministic across runs and platforms. */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
