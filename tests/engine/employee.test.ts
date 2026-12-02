import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import { evidence } from "@/lib/datatheater/model/evidence";
import type { Mapping } from "@/lib/datatheater/model/types";
import { frame } from "@/lib/datatheater/playback/frame";
import { history } from "@/lib/datatheater/playback/history";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText, tableFromText } from "./helpers";

const mapping: Mapping = findSample("employee")!.mapping;
const model = modelFromSample("employee-activity.csv", mapping);

describe("Fixture A: employee activity", () => {
  it("casts the employees as characters and departments as context areas", () => {
    expect(model.entities.map((e) => e.label)).toEqual(["Alice", "Bob"]);
    expect(model.contexts.map((e) => e.label)).toEqual(["Sales", "Finance", "Research"]);
    expect(model.entities[0].roleLabels).toEqual(["Employee"]);
    expect(model.moments.map((m) => m.time.label)).toEqual(["Jan 1, 2026", "Jan 2, 2026", "Jan 5, 2026"]);
  });

  it("R12.A.1: Jan 1 highlights Alice and Sales with the recorded caption", () => {
    const f = frame(model, 0);
    expect(f.activeEntities).toEqual(["p:Alice"]);
    expect(f.activeContexts).toEqual(["c:Sales"]);
    expect(f.activities.map((a) => a.caption)).toEqual(["Alice · Joined · Sales"]);
    expect(f.visibleEntities).toEqual(["p:Alice"]);
    expect(f.visibleContexts).toEqual(["c:Sales"]);
  });

  it("R12.A.2: Jan 5 highlights Alice and Research, and the event opens record 4", () => {
    const f = frame(model, 2);
    expect(f.activeEntities).toEqual(["p:Alice"]);
    expect(f.activeContexts).toEqual(["c:Research"]);
    expect(f.activities[0].caption).toBe("Alice · Transferred · Research");
    const [row] = evidence(model, [f.activities[0].recordId]);
    expect(row.refLabel).toBe("Record 4");
    expect(row.cells.map((c) => c.text)).toEqual(["2026-01-05", "Alice", "Transferred", "Research"]);
    expect(row.cells.map((c) => c.role)).toEqual(["time", "actor", "action", "subject"]);
  });

  it("R12.A.3: at Jan 2, Alice's history shows only her Jan 1 activity", () => {
    const h = history(model, "p:Alice", 1);
    expect(h.map((e) => e.caption)).toEqual(["Alice · Joined · Sales"]);
  });

  it("R12.A.4: at Jan 5, Alice's history shows Jan 1 and Jan 5", () => {
    const h = history(model, "p:Alice", 2);
    expect(h.map((e) => model.moments[e.moment].time.label)).toEqual(["Jan 1, 2026", "Jan 5, 2026"]);
  });

  it("highlights a department only at the moment a record names it", () => {
    expect(frame(model, 1).activeContexts).toEqual(["c:Finance"]);
    expect(frame(model, 2).activeContexts).not.toContain("c:Sales");
  });

  it("hides later cast members again when seeking backward", () => {
    expect(frame(model, 2).visibleEntities).toEqual(["p:Alice", "p:Bob"]);
    expect(frame(model, 0).visibleEntities).toEqual(["p:Alice"]);
    expect(frame(model, 0).visibleContexts).toEqual(["c:Sales"]);
  });

  it("shows an unfamiliar action verbatim", () => {
    const m = modelFromText("Date,Employee,Activity,Department\n2026-02-01,Alice,Shadowed,Research\n", mapping);
    expect(frame(m, 0).activities[0].caption).toBe("Alice · Shadowed · Research");
  });

  it("keeps a person and a department with the same name distinct", () => {
    const m = modelFromText("Date,Employee,Activity,Department\n2026-02-01,Research,Joined,Research\n", mapping);
    expect(m.entities.map((e) => e.id)).toEqual(["p:Research"]);
    expect(m.contexts.map((e) => e.id)).toEqual(["c:Research"]);
  });

  it("is deterministic and ignores the filename", () => {
    const text = "Date,Employee,Activity,Department\n2026-01-01,Alice,Joined,Sales\n2026-01-02,Bob,Joined,Finance\n";
    const a = modelFromText(text, mapping, "one.csv");
    const b = modelFromText(text, mapping, "two.csv");
    expect(a.entities).toEqual(b.entities);
    expect(a.events).toEqual(b.events);
    expect(a.layout).toEqual(b.layout);
    expect(modelFromText(text, mapping)).toEqual(modelFromText(text, mapping));
  });

  it("orders rows by date but cites their positions in the uploaded file", () => {
    const m = modelFromText(
      "Date,Employee,Activity,Department\n2026-01-05,Alice,Transferred,Research\n2026-01-01,Alice,Joined,Sales\n",
      mapping,
    );
    expect(m.events.map((e) => e.caption)).toEqual(["Alice · Joined · Sales", "Alice · Transferred · Research"]);
    expect(evidence(m, [m.events[0].recordId])[0].refLabel).toBe("Record 3");
  });

  it("groups same-day records into one moment in input order", () => {
    const m = modelFromText(
      "Date,Employee,Activity,Department\n2026-01-01,Bob,Joined,Finance\n2026-01-01,Alice,Joined,Sales\n",
      mapping,
    );
    expect(m.moments).toHaveLength(1);
    expect(m.moments[0].sharedTime).toBe(true);
    expect(frame(m, 0).activities.map((a) => a.caption)).toEqual(["Bob · Joined · Finance", "Alice · Joined · Sales"]);
  });

  it("does not let frames mutate the model", () => {
    expect(Object.isFrozen(model)).toBe(true);
    expect(Object.isFrozen(model.events[0])).toBe(true);
  });

  it("blocks a bad date and names its record", () => {
    const result = buildTheater(
      "Test",
      tableFromText("Date,Employee,Activity,Department\n2026-01-01,Alice,Joined,Sales\n2026-02-30,Bob,Joined,Finance\n"),
      mapping,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].code).toBe("invalid_time");
    expect(result.issues[0].ref).toEqual({ kind: "csv", file: "test.csv", record: 3 });
    expect(result.issues[0].found).toBe("2026-02-30");
  });
});
