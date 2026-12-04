import { describe, expect, it } from "vitest";
import type { Mapping } from "@/lib/datatheater/model/types";
import { classifyTime, dayValue } from "@/lib/datatheater/validate/dates";
import { parseNumber } from "@/lib/datatheater/validate/numbers";
import { validate } from "@/lib/datatheater/validate/validate";
import { parseCsvBytes } from "@/lib/datatheater/import/csv";
import { gridToTable } from "@/lib/datatheater/import/table";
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

  it("asks for a century for two-digit years, once for the column, and never guesses one", () => {
    const text = "D,A,B\n04/03/24,x,y\n25/03/24,x,y\n";
    const r = validate(tableFromText(text), eventMapping);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.map((i) => i.code)).toEqual(["two_digit_year"]);
      expect(r.issues[0]).toMatchObject({ found: "04/03/24", recordIds: ["r1", "r2"], ref: { record: 2 } });
      expect(r.issues[0].message).toContain("24 could be 2024 or 1924");
    }
    const chosen = validate(tableFromText(text), { ...eventMapping, century: 20 });
    expect(chosen.ok && chosen.rows.map((x) => x.time!.label)).toEqual(["Mar 4, 2024", "Mar 25, 2024"]);
    const older = validate(tableFromText(text), { ...eventMapping, century: 19 });
    expect(older.ok && older.rows[0].time!.label).toBe("Mar 4, 1924");
  });

  it("reports a two-digit year and an unknown day/month order together", () => {
    expect(codes("D,A,B\n04/03/24,x,y\n")).toEqual(["ambiguous_date_order", "two_digit_year"]);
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

  it("keeps a currency symbol written before or after the number, with the sign on either side", () => {
    expect(parseNumber({ text: "£60,519.22" })).toEqual({ kind: "number", value: 60519.22, symbol: "£" });
    expect(parseNumber({ text: "-£32,434.80" })).toEqual({ kind: "number", value: -32434.8, symbol: "£" });
    expect(parseNumber({ text: "£-5" })).toEqual({ kind: "number", value: -5, symbol: "£" });
    expect(parseNumber({ text: "12 €" })).toEqual({ kind: "number", value: 12, symbol: "€" });
    expect(parseNumber({ text: "৳ 500" })).toEqual({ kind: "number", value: 500, symbol: "৳" });
    expect(parseNumber({ text: "£" }).kind).toBe("invalid");
    expect(parseNumber({ text: "£5£" }).kind).toBe("invalid");
  });
});

describe("opt-in choices", () => {
  const tx: Mapping = { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } };
  const LEDGER = "Date,Entity,Supplier,Amount\n2024-03-04,HMPPS,Brook,£100\n2024-03-05,HMPPS,Brook,-£40\n,,,£60\n";

  it("blocks a negative amount unless it is shown reversed, and lists every reversed record", () => {
    const blocked = validate(tableFromText(LEDGER), tx);
    expect(!blocked.ok && blocked.issues.map((i) => i.code)).toEqual(["missing_value", "negative_amount_unsupported", "missing_value", "missing_value"]);
    const r = validate(tableFromText(LEDGER), { ...tx, reverseNegatives: true, skipIncomplete: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.rows.map((row) => [row.num.amount, row.symbol])).toEqual([[100, "£"], [-40, "£"]]);
      const reversed = r.reviews.find((i) => i.code === "reversed_negative")!;
      expect(reversed).toMatchObject({ recordIds: ["r2"], message: "1 negative amount is shown as a transfer in the other direction." });
    }
  });

  it("leaves out records with a blank required value only when asked, and names them", () => {
    const r = validate(tableFromText(LEDGER), { ...tx, reverseNegatives: true, skipIncomplete: true });
    expect(r.ok && r.reviews.find((i) => i.code === "skipped_incomplete")).toMatchObject({
      recordIds: ["r3"],
      ref: { record: 4 },
      message: "1 record is left out because a required value is blank.",
    });
    const all = validate(tableFromText("Date,Entity,Supplier,Amount\n,,,5\n"), { ...tx, skipIncomplete: true });
    expect(!all.ok && all.issues.map((i) => i.code)).toEqual(["no_records"]);
  });

  it("flags a file that was read as Windows-1252", () => {
    const bytes = new Uint8Array([...new TextEncoder().encode("D,A,B\n2026-01-01,Ren"), 0xe9, ...new TextEncoder().encode(",joined\n")]);
    const r = validate(gridToTable(parseCsvBytes(bytes, "old.csv")), eventMapping);
    expect(r.ok && r.reviews.map((i) => i.code)).toEqual(["encoding_fallback"]);
    expect(r.ok && r.rows[0].text.actor).toBe("René");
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
