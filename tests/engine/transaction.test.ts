import { describe, expect, it } from "vitest";
import { evidence } from "@/lib/datatheater/model/evidence";
import type { Mapping } from "@/lib/datatheater/model/types";
import { profileTable } from "@/lib/datatheater/profile/candidates";
import { frame } from "@/lib/datatheater/playback/frame";
import { sumArithmetic, totals, transfersOf } from "@/lib/datatheater/playback/totals";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText, tableFromText } from "./helpers";

const mapping: Mapping = findSample("supplies")!.mapping;
const ledger = modelFromSample("supplies-ledger.csv", mapping);
const HEADER = "Date,Sender,Receiver,Amount\n";
const DANA = `${HEADER}2026-01-01,Alice,Bob,100\n2026-01-02,Bob,Dana,90\n2026-01-03,Charlie,Alice,20\n`;
const refs = (m: typeof ledger, ids: string[]) => evidence(m, ids).map((r) => r.refLabel);

describe("Fixture C: supplies ledger", () => {
  it("has three characters and three transfers on three dates", () => {
    expect(ledger.entities.map((e) => e.label)).toEqual(["Alice", "Bob", "Charlie"]);
    expect(ledger.events.map((e) => e.caption)).toEqual(["Alice sent 100 to Bob", "Bob sent 60 to Charlie", "Charlie sent 20 to Alice"]);
    expect(ledger.moments.map((m) => m.time.label)).toEqual(["Jan 1, 2026", "Jan 2, 2026", "Jan 3, 2026"]);
  });

  it("R12.C.1: at Jan 2, Bob has received 100 (record 2) and sent 60 (record 3)", () => {
    const t = totals(ledger, "p:Bob", 1);
    expect(t.groups).toEqual([{ unit: null, received: 100, sent: 60, receivedRecords: ["r1"], sentRecords: ["r2"] }]);
    expect(refs(ledger, t.groups[0].receivedRecords)).toEqual(["Record 2"]);
    expect(refs(ledger, t.groups[0].sentRecords)).toEqual(["Record 3"]);
    expect(frame(ledger, 1).scope).toBe("Transfers on Jan 2, 2026 · totals through this date");
  });

  it("R12.C.2: the second transfer moves Bob → Charlie and opens record 3", () => {
    const [transfer] = frame(ledger, 1).transfers;
    expect(transfer).toMatchObject({ from: "p:Bob", to: "p:Charlie", amount: 60 });
    expect(refs(ledger, [transfer.recordId])).toEqual(["Record 3"]);
  });

  it("R12.C.3: the Dana edit changes the cast, the transfer, Bob's totals, and the evidence", () => {
    for (const file of ["supplies-ledger.csv", "dana.csv"]) {
      const m = modelFromText(DANA, mapping, file);
      expect(m.entities.map((e) => e.label)).toEqual(["Alice", "Bob", "Dana", "Charlie"]);
      expect(m.entities.find((e) => e.label === "Dana")!.firstMoment).toBe(1);
      expect(m.entities.find((e) => e.label === "Charlie")!.firstMoment).toBe(2);
      const [t] = frame(m, 1).transfers;
      expect(t).toMatchObject({ from: "p:Bob", to: "p:Dana", amount: 90, caption: "Bob sent 90 to Dana" });
      expect(totals(m, "p:Bob", 1).groups[0].sent).toBe(90);
      const [row] = evidence(m, [t.recordId]);
      expect(row.refLabel).toBe("Record 3");
      expect(row.file).toBe(file);
      expect(row.cells.map((c) => c.text)).toEqual(["2026-01-02", "Bob", "Dana", "90"]);
      expect(frame(m, 2).visibleEntities).toContain("p:Charlie");
      expect(totals(m, "p:Charlie", 2).groups[0]).toMatchObject({ received: 0, sent: 20 });
    }
  });

  it("filename does not affect any fact", () => {
    const a = modelFromText(DANA, mapping, "supplies-ledger.csv");
    const b = modelFromText(DANA, mapping, "dana.csv");
    expect(a.events).toEqual(b.events);
    expect(a.entities).toEqual(b.entities);
    expect(a.layout).toEqual(b.layout);
  });

  it("seeking backward removes later totals", () => {
    expect(totals(ledger, "p:Alice", 2).groups[0]).toMatchObject({ received: 20, sent: 100 });
    expect(totals(ledger, "p:Alice", 0).groups[0]).toMatchObject({ received: 0, sent: 100 });
    expect(frame(ledger, 0).visibleEntities).toEqual(["p:Alice", "p:Bob"]);
  });
});

describe("transfer totals", () => {
  it("counts a self-transfer once on each side", () => {
    const m = modelFromText(`${HEADER}2026-01-01,Ada,Ada,5\n`, mapping);
    expect(totals(m, "p:Ada", 0).groups[0]).toMatchObject({ received: 5, sent: 5, receivedRecords: ["r1"], sentRecords: ["r1"] });
  });

  it("keeps duplicate transfers as two records, counted once each", () => {
    const m = modelFromText(`${HEADER}2026-01-01,Ada,Bo,5\n2026-01-01,Ada,Bo,5\n`, mapping);
    const t = totals(m, "p:Bo", 0).groups[0];
    expect(t.received).toBe(10);
    expect(t.receivedRecords).toEqual(["r1", "r2"]);
    expect(m.moments[0].sharedTime).toBe(true);
    expect(frame(m, 0).transfers.map((e) => e.order)).toEqual([0, 1]);
  });

  it("orders by date but cites rows in the uploaded file after reordering", () => {
    const m = modelFromText(`${HEADER}2026-01-03,Charlie,Alice,20\n2026-01-01,Alice,Bob,100\n2026-01-02,Bob,Charlie,60\n`, mapping);
    expect(m.events.map((e) => e.caption)).toEqual(["Alice sent 100 to Bob", "Bob sent 60 to Charlie", "Charlie sent 20 to Alice"]);
    expect(refs(m, totals(m, "p:Bob", 1).groups[0].receivedRecords)).toEqual(["Record 3"]);
  });

  it("swapping sender and receiver reverses every transfer and the totals", () => {
    const swapped = modelFromSample("supplies-ledger.csv", { ...mapping, roles: { time: 0, sender: 2, receiver: 1, amount: 3 } });
    expect(swapped.events[0]).toMatchObject({ from: "p:Bob", to: "p:Alice", caption: "Bob sent 100 to Alice" });
    expect(totals(swapped, "p:Bob", 1).groups[0]).toMatchObject({ received: 60, sent: 100 });
  });

  it("keeps different units apart and never adds them together", () => {
    const m = modelFromText(
      "Date,From,To,Amount,Currency\n2026-01-01,Ada,Bo,5,USD\n2026-01-02,Ada,Bo,7,EUR\n2026-01-03,Ada,Bo,1,USD\n2026-01-04,Ada,Bo,2,\n",
      { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3, unit: 4 } },
    );
    const t = totals(m, "p:Bo", 3);
    expect(t.mixedUnits).toBe(true);
    expect(t.groups.map((g) => [g.unit, g.received])).toEqual([["USD", 6], ["EUR", 7], [null, 2]]);
    expect(m.events[1].caption).toBe("Ada sent 7 EUR to Bo");
  });

  it("applies a typed unit to every row when there is no unit column", () => {
    const m = modelFromSample("supplies-ledger.csv", { ...mapping, unit: { text: "crates", origin: "user" } });
    expect(m.events[0].caption).toBe("Alice sent 100 crates to Bob");
    expect(totals(m, "p:Bob", 1).groups[0].unit).toBe("crates");
  });

  it("shows the arithmetic behind a total", () => {
    const m = modelFromText(`${HEADER}2026-01-01,Ada,Bo,5\n2026-01-02,Cy,Bo,7.5\n`, mapping);
    expect(sumArithmetic(m, totals(m, "p:Bo", 1).groups[0].receivedRecords)).toBe("5 + 7.5 = 12.5");
    expect(sumArithmetic(m, ["r1"])).toBe("5");
  });

  it("lists an entity's transfers through the cursor", () => {
    expect(transfersOf(ledger, "p:Charlie", 1).map((e) => e.caption)).toEqual(["Bob sent 60 to Charlie"]);
  });

  it("uses a currency symbol written in the amount as that transfer's unit", () => {
    const m = modelFromText(`${HEADER}2026-01-01,Ada,Bo,£60519.22\n2026-01-02,Ada,Bo,$5\n2026-01-03,Ada,Bo,7\n`, mapping);
    expect(m.events.map((e) => [e.unit, e.unitWritten, e.caption])).toEqual([
      ["£", true, "Ada sent £60,519.22 to Bo"],
      ["$", true, "Ada sent $5 to Bo"],
      [undefined, undefined, "Ada sent 7 to Bo"],
    ]);
    // Different symbols are different units: never added together.
    expect(totals(m, "p:Bo", 2).groups.map((g) => [g.unit, g.received])).toEqual([["£", 60519.22], ["$", 5], [null, 7]]);
  });

  it("shows an opted-in negative amount as the positive amount moving the other way", () => {
    const m = modelFromText(`${HEADER}2026-01-01,HMPPS,Brook,£100\n2026-01-02,HMPPS,Brook,-£32434.80\n`, { ...mapping, reverseNegatives: true });
    const [, refund] = m.events;
    expect(refund).toMatchObject({ from: "p:Brook", to: "p:HMPPS", amount: 32434.8, unit: "£", reversed: true });
    expect(refund.caption).toBe("Brook sent £32,434.80 to HMPPS (recorded as −£32,434.80 from HMPPS to Brook)");
    expect(totals(m, "p:HMPPS", 1).groups[0]).toMatchObject({ sent: 100, received: 32434.8 });
    expect(evidence(m, [refund.recordId])[0].cells.map((c) => c.text)).toEqual(["2026-01-02", "HMPPS", "Brook", "-£32434.80"]);
  });

  it("profiles a Currency column as the unit role", () => {
    const p = profileTable(tableFromText("Date,Sender,Receiver,Amount,Currency\n2026-01-01,Ada,Bo,5,USD\n"));
    expect(p.candidates[0].mapping).toEqual({ type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3, unit: 4 } });
  });
});
