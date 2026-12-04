import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import type { Mapping } from "@/lib/datatheater/model/types";
import { EXAMPLES_SHOWN, groupIssues } from "@/lib/datatheater/validate/groups";
import { validate } from "@/lib/datatheater/validate/validate";
import { tableFromText } from "./helpers";

const mapping: Mapping = { type: "event", roles: { time: 0, actor: 1, action: 2 } };

describe("review flags", () => {
  it("flags names that differ only by case and keeps them apart", () => {
    const table = tableFromText("D,Who,What\n2026-01-01,Alice,Joined\n2026-01-02,alice,Left\n2026-01-03,  Alice ,Moved\n");
    const v = validate(table, mapping);
    expect(v.ok).toBe(true);
    expect(v.reviews.map((r) => r.code)).toEqual(["case_variant"]);
    // Every record naming either spelling can be inspected.
    expect(v.reviews[0].recordIds).toEqual(["r1", "r2", "r3"]);
    const result = buildTheater("t", table, mapping);
    if (!result.ok) throw new Error("build failed");
    // Surrounding whitespace is trimmed for identity; case is not folded.
    expect(result.model.entities.map((e) => e.id)).toEqual(["p:Alice", "p:alice"]);
  });

  it("flags identical rows and keeps both", () => {
    const table = tableFromText("D,Who,What\n2026-01-01,Alice,Joined\n2026-01-01,Alice,Joined\n");
    const v = validate(table, mapping);
    expect(v.ok && v.reviews.map((r) => r.code)).toEqual(["duplicate_rows"]);
    expect(v.ok && v.reviews[0].message).toContain("record 2, record 3");
    expect(v.reviews[0].recordIds).toEqual(["r1", "r2"]);
    const result = buildTheater("t", table, mapping);
    expect(result.ok && result.model.events).toHaveLength(2);
  });

  it("counts several sets of identical rows in one entry, and keeps one set's own message", () => {
    const one = validate(tableFromText("D,Who,What\n2026-01-01,Alice,Joined\n2026-01-01,Alice,Joined\n"), mapping);
    expect(groupIssues(one.reviews).map((g) => g.message)).toEqual(["record 2, record 3 have identical values. Each is kept and counted separately."]);
    const two = validate(tableFromText("D,Who,What\n2026-01-01,A,x\n2026-01-01,A,x\n2026-01-02,B,y\n2026-01-02,B,y\n2026-01-02,B,y\n"), mapping);
    const [group] = groupIssues(two.reviews);
    expect(group.message).toBe("2 sets of records have identical values. Each record is kept and counted separately.");
    expect(group.recordIds).toEqual(["r1", "r2", "r3", "r4", "r5"]);
  });

  it("reports the total and groups issues of one kind in one column", () => {
    const body = Array.from({ length: 30 }, () => "bad,Alice,Joined").join("\n");
    const v = validate(tableFromText(`D,Who,What\n${body}\n,,Left\n`), mapping);
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.total).toBe(32);
      const groups = groupIssues(v.issues);
      // The 30 unreadable dates are one entry; the blank time and the blank actor are their own.
      expect(groups.map((g) => [g.code, g.role, g.recordIds.length])).toEqual([
        ["invalid_time", "time", 30],
        ["missing_value", "time", 1],
        ["missing_value", "actor", 1],
      ]);
      expect(groups[0].examples).toHaveLength(EXAMPLES_SHOWN);
      expect(groups[0].examples[0]).toEqual({ ref: { kind: "csv", file: "test.csv", record: 2 }, found: "bad" });
    }
  });
});
