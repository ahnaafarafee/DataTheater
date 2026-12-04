import { describe, expect, it } from "vitest";
import { ImportError, parseCsv, parseCsvBytes } from "@/lib/datatheater/import/csv";
import { gridToTable } from "@/lib/datatheater/import/table";
import { formatRef } from "@/lib/datatheater/model/format";
import { tableFromText } from "./helpers";

describe("CSV import", () => {
  it("keeps quoted commas inside one field", () => {
    const table = tableFromText('Name,Note\nAlice,"Sales, North"\n');
    expect(table.records[0].cells.map((c) => c.text)).toEqual(["Alice", "Sales, North"]);
  });

  it("treats a quoted line break as part of one logical record", () => {
    const table = tableFromText('Name,Note\nAlice,"line one\nline two"\nBob,plain\n');
    expect(table.records).toHaveLength(2);
    expect(table.records[0].cells[1].text).toBe("line one\nline two");
    expect(formatRef(table.records[0].ref)).toBe("Record 2");
    expect(formatRef(table.records[1].ref)).toBe("Record 3");
  });

  it("strips a UTF-8 byte-order mark from bytes and from text", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("Date,Name\n2026-01-01,A\n")]);
    expect(gridToTable(parseCsvBytes(bytes, "bom.csv")).columns[0].header).toBe("Date");
    expect(gridToTable(parseCsv("\uFEFFDate,Name\n", "bom.csv")).columns[0].header).toBe("Date");
  });

  it("skips blank rows without shifting other record numbers", () => {
    const table = tableFromText("A,B\n1,2\n\n , \n3,4\n\n\n");
    expect(table.records.map((r) => formatRef(r.ref))).toEqual(["Record 2", "Record 5"]);
    expect(table.records.map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  it("keeps blank and duplicate headers distinguishable by position", () => {
    const table = tableFromText("Amount,,Amount\n1,2,3\n");
    expect(table.columns.map((c) => c.display)).toEqual(["Amount (column 1)", "Column 2 (blank)", "Amount (column 3)"]);
    expect(table.records[0].cells.map((c) => c.text)).toEqual(["1", "2", "3"]);
  });

  it("pads short rows so every record has one cell per column", () => {
    const table = tableFromText("A,B,C\n1\n");
    expect(table.records[0].cells.map((c) => c.text)).toEqual(["1", "", ""]);
  });

  it("reads bytes that are not valid UTF-8 as Windows-1252 and says so", () => {
    // "£" is 0xA3 in Windows-1252, an invalid byte on its own in UTF-8.
    const bytes = new Uint8Array([...new TextEncoder().encode("Amount,Note\n"), 0xa3, ...new TextEncoder().encode("5,caf"), 0xe9, 0x0a]);
    const table = gridToTable(parseCsvBytes(bytes, "old.csv"));
    expect(table.encoding).toBe("windows-1252");
    expect(table.records[0].cells.map((c) => c.text)).toEqual(["£5", "café"]);
    expect(gridToTable(parseCsvBytes(new TextEncoder().encode("A\n£5\n"), "new.csv")).encoding).toBeUndefined();
  });

  it("reports an unclosed quote", () => {
    expect(() => parseCsv('A,B\n1,"open\n', "bad.csv")).toThrow(ImportError);
  });
});
