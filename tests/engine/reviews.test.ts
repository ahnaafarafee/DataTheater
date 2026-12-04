import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import type { Mapping } from "@/lib/datatheater/model/types";
import { ISSUE_DISPLAY_LIMIT, validate } from "@/lib/datatheater/validate/validate";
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

  it("reports the total while the list is bounded by the UI", () => {
    const body = Array.from({ length: 30 }, () => "bad,Alice,Joined").join("\n");
    const v = validate(tableFromText(`D,Who,What\n${body}\n`), mapping);
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.total).toBe(30);
      expect(v.issues.length).toBeGreaterThan(ISSUE_DISPLAY_LIMIT);
    }
  });
});
