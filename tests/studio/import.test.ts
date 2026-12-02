import { describe, expect, it } from "vitest";
import { INITIAL_STATE, studioReducer, type StudioAction, type StudioState } from "@/components/studio/state";
import { parseCsv } from "@/lib/datatheater/import/csv";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample } from "../engine/helpers";

const model = modelFromSample("employee-activity.csv", findSample("employee")!.mapping);
const run = (actions: StudioAction[], from: StudioState = INITIAL_STATE) => actions.reduce(studioReducer, from);
const opened = run([{ type: "OPEN_THEATER", model }, { type: "SEEK", index: 2 }, { type: "SELECT_ENTITY", id: "p:Alice" }]);

const csv = (text: string, file = "up.csv") => [{ name: "", grid: parseCsv(text, file) }];

describe("import flow state", () => {
  it("goes straight to mapping for a CSV and suggests a reading", () => {
    const s = run([
      { type: "IMPORT_START", token: 1, fileName: "up.csv" },
      { type: "IMPORT_READ", token: 1, sheets: csv("When,Staffer,What\n2026-01-01,Ada,Joined\n") },
    ]);
    expect(s.pending?.step).toBe("map");
    expect(s.pending?.mapping).toEqual({ type: "event", roles: { time: 0, actor: 1, action: 2 } });
  });

  it("discards a result from an older upload", () => {
    const s = run([
      { type: "IMPORT_START", token: 1, fileName: "old.csv" },
      { type: "IMPORT_START", token: 2, fileName: "new.csv" },
      { type: "IMPORT_READ", token: 1, sheets: csv("A,B\nx,y\n", "old.csv") },
    ]);
    expect(s.pending).toMatchObject({ token: 2, fileName: "new.csv", step: "reading" });
  });

  it("keeps the current theater and its place while an import fails or is cancelled", () => {
    const failed = run([{ type: "IMPORT_START", token: 5, fileName: "bad.csv" }, { type: "IMPORT_FAILED", token: 5, message: "nope" }], opened);
    expect(failed.theater).toBe(model);
    expect(failed.pending).toMatchObject({ step: "error", error: "nope" });
    const back = run([{ type: "CANCEL_IMPORT" }], failed);
    expect(back.pending).toBeNull();
    expect(back.view).toMatchObject({ cursor: 2, selection: "p:Alice" });
  });

  it("asks for a worksheet when a workbook has several, and remembers the choice", () => {
    const sheets = [
      { name: "One", grid: parseCsv("Date,Employee,Activity\n2026-01-01,Ada,Joined\n", "w.xlsx") },
      { name: "Two", grid: parseCsv("Date,Employee,Activity\n2026-01-01,Bo,Joined\n", "w.xlsx") },
    ];
    const s = run([{ type: "IMPORT_START", token: 1, fileName: "w.xlsx" }, { type: "IMPORT_READ", token: 1, sheets }]);
    expect(s.pending?.step).toBe("sheet");
    const chosen = run([{ type: "CHOOSE_SHEET", index: 1 }], s);
    expect(chosen.pending).toMatchObject({ step: "map", sheetIndex: 1 });
    expect(chosen.pending?.table?.records[0].cells[1].text).toBe("Bo");
    expect(run([{ type: "BACK_TO_SHEETS" }], chosen).pending?.step).toBe("sheet");
  });

  it("re-reads columns when a different header row is chosen", () => {
    const s = run([
      { type: "IMPORT_START", token: 1, fileName: "t.csv" },
      { type: "IMPORT_READ", token: 1, sheets: csv("Export of activity,,\n,,\nDate,Employee,Activity\n2026-01-01,Ada,Joined\n") },
      { type: "CHOOSE_HEADER_ROW", index: 2 },
    ]);
    expect(s.pending?.table?.columns.map((c) => c.header)).toEqual(["Date", "Employee", "Activity"]);
    expect(s.pending?.table?.records).toHaveLength(1);
    expect(s.pending?.mapping?.type).toBe("event");
  });

  it("preserves the file and mapping while the user edits roles", () => {
    const s = run([
      { type: "IMPORT_START", token: 1, fileName: "up.csv" },
      { type: "IMPORT_READ", token: 1, sheets: csv("X1,X2\nAda,Bo\n") },
      { type: "SET_MAPPING", mapping: { type: "relationship", roles: { source: 0 }, directed: false } },
    ]);
    expect(s.pending?.table?.records).toHaveLength(1);
    expect(s.pending?.mapping?.roles).toEqual({ source: 0 });
  });

  it("reopens mapping for the open theater without losing it", () => {
    const s = run([{ type: "EDIT_MAPPING", token: 9 }], opened);
    expect(s.pending?.mapping).toEqual(model.mapping);
    expect(s.pending?.table).toBe(model.table);
    expect(s.theater).toBe(model);
  });
});
