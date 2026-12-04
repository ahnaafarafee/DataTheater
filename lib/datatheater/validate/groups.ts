import { formatNumber } from "../model/format";
import type { Issue, IssueCode, RecordId, Role, SourceRef } from "../model/types";

/** How many examples a group shows, each with its record and the value found. */
export const EXAMPLES_SHOWN = 3;

export interface IssueExample {
  ref?: SourceRef;
  found?: string;
}

/** Issues of one kind in one column, shown as one entry so every kind of problem is visible at once. */
export interface IssueGroup {
  code: IssueCode;
  column?: number;
  role?: Role;
  message: string;
  fix: string;
  /** Every record the group concerns, in the order the issues name them. */
  recordIds: RecordId[];
  /** The first few records with the value found. */
  examples: IssueExample[];
}

/** Kinds whose message lists its own records. When there are several, one entry counts them instead. */
const SUMMARIES: Partial<Record<IssueCode, (count: number) => string>> = {
  duplicate_rows: (count) =>
    `${formatNumber(count)} sets of records have identical values. Each record is kept and counted separately.`,
};

/**
 * Group issues that share a code, a column or role, and a message. Groups keep the order in which
 * their first issue appears, so the result is deterministic.
 */
export function groupIssues(issues: readonly Issue[]): IssueGroup[] {
  const groups = new Map<string, IssueGroup>();
  const seen = new Map<string, Set<RecordId>>();
  const counts = new Map<string, number>();
  for (const issue of issues) {
    const message = SUMMARIES[issue.code] ? "" : issue.message;
    const key = [issue.code, issue.column ?? "", issue.role ?? "", message].join("\u0000");
    counts.set(key, (counts.get(key) ?? 0) + 1);
    let group = groups.get(key);
    if (!group) {
      group = {
        code: issue.code,
        ...(issue.column !== undefined ? { column: issue.column } : {}),
        ...(issue.role !== undefined ? { role: issue.role } : {}),
        message: issue.message,
        fix: issue.fix,
        recordIds: [],
        examples: [],
      };
      groups.set(key, group);
      seen.set(key, new Set());
    }
    const ids = seen.get(key)!;
    for (const id of issue.recordIds ?? (issue.recordId ? [issue.recordId] : [])) {
      if (ids.has(id)) continue;
      ids.add(id);
      group.recordIds.push(id);
    }
    if (group.examples.length < EXAMPLES_SHOWN && (issue.ref || issue.found !== undefined)) {
      group.examples.push({ ...(issue.ref ? { ref: issue.ref } : {}), ...(issue.found !== undefined ? { found: issue.found } : {}) });
    }
  }
  return [...groups.entries()].map(([key, group]) => {
    const summary = SUMMARIES[group.code];
    const count = counts.get(key)!;
    return summary && count > 1 ? { ...group, message: summary(count) } : group;
  });
}
