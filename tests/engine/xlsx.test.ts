import { describe, expect, it } from "vitest";
import { utils, write, type WorkSheet } from "xlsx";
import { buildTheater } from "@/lib/datatheater/build";
import { ImportError, readSpreadsheet } from "@/lib/datatheater/import";
import { defaultHeaderRow, gridToTable } from "@/lib/datatheater/import/table";
import { evidence } from "@/lib/datatheater/model/evidence";
import { formatRef } from "@/lib/datatheater/model/format";
import type { Mapping } from "@/lib/datatheater/model/types";
import { validate } from "@/lib/datatheater/validate/validate";
import { sampleBytes } from "./helpers";

const mapping: Mapping = { type: "event", roles: { time: 0, actor: 1, action: 2, subject: 3 } };

function toBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function workbook(sheets: Record<string, WorkSheet>): ArrayBuffer {
  const wb = utils.book_new();
  for (const [name, ws] of Object.entries(sheets)) utils.book_append_sheet(wb, ws, name);
  return write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

describe("XLSX import", () => {
  it("lists every worksheet and keeps their tables separate", async () => {
    const sheets = await readSpreadsheet(toBuffer(sampleBytes("two-sheets.xlsx")), "two-sheets.xlsx");
    expect(sheets.map((s) => s.name)).toEqual(["Team A", "Team B"]);

    const a = gridToTable(sheets[0].grid, 2);
    const b = gridToTable(sheets[1].grid);
    expect(a.records.map((r) => formatRef(r.ref))).toEqual(["Team A · row 4", "Team A · row 5", "Team A · row 6"]);
    expect(b.records.map((r) => formatRef(r.ref))).toEqual(["Team B · row 2", "Team B · row 3"]);
  });

  it("choosing a different worksheet changes the cast and the evidence labels", async () => {
    const sheets = await readSpreadsheet(toBuffer(sampleBytes("two-sheets.xlsx")), "two-sheets.xlsx");
    const a = buildTheater("A", gridToTable(sheets[0].grid, 2), mapping);
    const b = buildTheater("B", gridToTable(sheets[1].grid), mapping);
    if (!a.ok || !b.ok) throw new Error("build failed");
    expect(a.model.entities.map((e) => e.label)).toEqual(["Alice", "Bob"]);
    expect(b.model.entities.map((e) => e.label)).toEqual(["Carmen", "Dev"]);
    expect(evidence(b.model, [b.model.events[1].recordId])[0].refLabel).toBe("Team B · row 3");
    expect(b.model.events[1].caption).toBe("Dev · Shadowed · Design");
  });

  it("reads typed Excel dates as calendar days with no time-zone shift", async () => {
    const sheets = await readSpreadsheet(toBuffer(sampleBytes("two-sheets.xlsx")), "two-sheets.xlsx");
    const result = buildTheater("A", gridToTable(sheets[0].grid, 2), mapping);
    if (!result.ok) throw new Error("build failed");
    expect(result.model.moments.map((m) => m.time.label)).toEqual(["Jan 1, 2026", "Jan 2, 2026", "Jan 5, 2026"]);
  });

  it("uses a formula's stored result and says so in evidence", async () => {
    const sheets = await readSpreadsheet(toBuffer(sampleBytes("two-sheets.xlsx")), "two-sheets.xlsx");
    const table = gridToTable(sheets[0].grid, 2);
    const v = validate(table, mapping);
    expect(v.ok).toBe(true);
    expect(v.reviews.map((r) => r.code)).toContain("formula_result_used");
    const result = buildTheater("A", table, mapping);
    if (!result.ok) throw new Error("build failed");
    const row = evidence(result.model, ["r3"])[0];
    expect(row.cells[3]).toMatchObject({ text: "Research", formula: '=CONCAT("Re","search")' });
  });

  it("blocks a required formula cell with no stored result and names the cell", async () => {
    const ws = utils.aoa_to_sheet([
      ["Date", "Employee", "Activity"],
      ["2026-01-01", "Alice", null],
    ]);
    // A formula whose saved value is empty (SheetJS drops a formula cell with no value at all when writing).
    ws.C2 = { t: "s", v: "", f: 'IF(1,"Joined","")' } as WorkSheet[string];
    const sheets = await readSpreadsheet(workbook({ Log: ws }), "f.xlsx");
    const v = validate(gridToTable(sheets[0].grid), { type: "event", roles: { time: 0, actor: 1, action: 2 } });
    expect(v.ok).toBe(false);
    if (!v.ok) {
      expect(v.issues[0]).toMatchObject({ code: "formula_without_result", ref: { sheet: "Log", row: 2 } });
    }
  });

  it("keeps worksheet row numbers when the table does not start at A1", async () => {
    const ws = utils.sheet_add_aoa(utils.aoa_to_sheet([]), [["Date", "Employee", "Activity"], ["2026-01-01", "Alice", "Joined"]], {
      origin: "C5",
    });
    const sheets = await readSpreadsheet(workbook({ Offset: ws }), "o.xlsx");
    const table = gridToTable(sheets[0].grid, defaultHeaderRow(sheets[0].grid));
    expect(table.columns.map((c) => c.header)).toEqual(["Date", "Employee", "Activity"]);
    expect(formatRef(table.records[0].ref)).toBe("Offset · row 6");
  });

  it("keeps identifier text such as 0017 as written", async () => {
    const ws = utils.aoa_to_sheet([["Date", "Employee", "Activity"], ["2026-01-01", null, "Joined"]]);
    ws.B2 = { t: "n", v: 17, z: "0000" };
    const sheets = await readSpreadsheet(workbook({ Ids: ws }), "ids.xlsx");
    expect(gridToTable(sheets[0].grid).records[0].cells[1].text).toBe("0017");
  });

  it("rejects an old binary .xls and non-text files", async () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    await expect(readSpreadsheet(ole.buffer, "old.xls")).rejects.toThrow(ImportError);
    await expect(readSpreadsheet(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1]).buffer, "x.csv")).rejects.toThrow(ImportError);
  });
});
