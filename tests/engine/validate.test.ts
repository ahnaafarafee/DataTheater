import { describe, expect, it } from "vitest";
import type { Mapping } from "@/lib/datatheater/model/types";
import { classifyTime, dayValue } from "@/lib/datatheater/validate/dates";
import { parseNumber } from "@/lib/datatheater/validate/numbers";
import { validate } from "@/lib/datatheater/validate/validate";
import { tableFromText } from "./helpers";

const eventMapping: Mapping = { type: "event", roles: { time: 0, actor: 1, action: 2 } };
const codes = (text: string, mapping: Mapping = eventMapping) => {
  const r = validate(tableFromText(text), mapping);
  return r.ok ? [] : r.issues.map((i) => i.code);
};

describe("dates", () => {
  it("never shifts a date by time zone", () => {
    expect(dayValue(2026, 1, 1)).toEqual({ precision: "day", key: 20454, label: "Jan 1, 2026" });
  });

  it("reads ISO days and years, and rejects impossible dates", () => {
    expect(classifyTime({ text: "2026-01-05" }).kind).toBe("day");
    expect(classifyTime({ text: "2025" }).kind).toBe("year");
    expect(dayValue(2026, 2, 30)).toBeNull();
    expect(dayValue(2024, 2, 29)).not.toBeNull();
  });

  it("asks for day/month order when slashed dates cannot settle it", () => {
    expect(codes("D,A,B\n03/04/2026,x,y\n")).toEqual(["ambiguous_date_order"]);
    expect(codes("D,A,B\n03/04/2026,x,y\n", { ...eventMapping, dateOrder: "DMY" })).toEqual([]);
  });

  it("infers day/month order from a value over 12, and rejects a mix", () => {
    const r = validate(tableFromText("D,A,B\n25/04/2026,x,y\n03/04/2026,x,y\n"), eventMapping);
    expect(r.ok && r.rows.map((x) => x.time!.label)).toEqual(["Apr 25, 2026", "Apr 3, 2026"]);
    expect(codes("D,A,B\n25/04/2026,x,y\n04/25/2026,x,y\n")).toEqual(["conflicting_date_order"]);
  });

  it("rejects a column that mixes years and full dates", () => {
    expect(codes("D,A,B\n2025,x,y\n2026-01-01,x,y\n")).toEqual(["mixed_time_precision"]);
  });
});

describe("numbers", () => {
  it("keeps blank distinct from zero", () => {
    expect(parseNumber({ text: "" })).toEqual({ kind: "blank" });
    expect(parseNumber({ text: "0" })).toEqual({ kind: "number", value: 0 });
  });

  it("accepts grouped thousands and rejects text", () => {
    expect(parseNumber({ text: "1,250.5" })).toEqual({ kind: "number", value: 1250.5 });
    expect(parseNumber({ text: "12 crates" }).kind).toBe("invalid");
    expect(parseNumber({ text: "1,25" }).kind).toBe("invalid");
  });
});

describe("validation", () => {
  it("blocks a blank required value and names the record", () => {
    const r = validate(tableFromText("D,A,B\n2026-01-01,,y\n"), eventMapping);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues[0]).toMatchObject({ code: "missing_value", role: "actor", ref: { record: 2 } });
    }
  });

  it("rejects two roles on one column", () => {
    expect(codes("D,A,B\n2026-01-01,x,y\n", { type: "event", roles: { time: 0, actor: 1, action: 1 } })).toEqual([
      "role_conflict",
      "role_conflict",
    ]);
  });

  it("reports an unmapped required role", () => {
    expect(codes("D,A,B\n2026-01-01,x,y\n", { type: "event", roles: { time: 0, actor: 1 } })).toEqual(["missing_role"]);
  });

  it("checks every record, not just a preview", () => {
    const body = Array.from({ length: 100 }, (_, i) => `2026-01-01,p${i},joined`).join("\n");
    expect(codes(`D,A,B\n${body}\nnot-a-date,x,y\n`)).toEqual(["invalid_time"]);
  });
});
