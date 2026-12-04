import { describe, expect, it } from "vitest";
import { CHECKS_SHOWN, overview, type OverviewFact } from "@/lib/datatheater/insights/overview";
import { evidence } from "@/lib/datatheater/model/evidence";
import type { Mapping, TheaterModel } from "@/lib/datatheater/model/types";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText } from "./helpers";

const texts = (m: TheaterModel) => overview(m).facts.map((f) => f.text);
const fact = (m: TheaterModel, key: string) => overview(m).facts.find((f) => f.key === key);
const refs = (m: TheaterModel, ids: string[]) => evidence(m, ids).map((r) => r.refLabel);

const employee = modelFromSample("employee-activity.csv", findSample("employee")!.mapping);
const trade = modelFromSample("trade-connections.csv", findSample("trade")!.mapping);
const supplies = modelFromSample("supplies-ledger.csv", findSample("supplies")!.mapping);
const partners = modelFromSample("partnerships.csv", findSample("partnerships")!.mapping);

const tx: Mapping = { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } };
const txUnits: Mapping = { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3, unit: 4 } };
const ev: Mapping = { type: "event", roles: { time: 0, actor: 1, action: 2, subject: 3 } };
const rel: Mapping = { type: "relationship", roles: { period: 0, source: 1, target: 2, weight: 3 }, directed: true };

const MIXED = "Date,From,To,Amount,Currency\n2026-01-01,Ada,Bo,5,USD\n2026-01-02,Ada,Bo,7,EUR\n2026-01-02,Cy,Bo,1,USD\n2026-01-03,Ada,Cy,2,\n";

describe("overview of the bundled samples", () => {
  it("describes the employee sample", () => {
    expect(texts(employee)).toEqual([
      "3 activities by 2 names in “Employee”, on 3 dates from Jan 1, 2026 to Jan 5, 2026.",
      "The “Activity” column has 2 different values. The most frequent is “Joined” (2 records).",
      "Most activities: Alice (2).",
    ]);
    expect(refs(employee, fact(employee, "actions")!.links[0].recordIds)).toEqual(["Record 2", "Record 3"]);
    expect(refs(employee, fact(employee, "actors")!.links[0].recordIds)).toEqual(["Record 2", "Record 4"]);
  });

  it("describes the trade sample and links to the largest recorded value", () => {
    expect(texts(trade)).toEqual([
      "3 records describe 2 connections between 3 names, in 2 years from 2024 to 2025.",
      "The file records 1 connection in 2024 and 2 in 2025.",
      "Most connected: Bangladesh (2 connections).",
      "Largest recorded value: Bangladesh → Germany, 230 crates in 2025.",
    ]);
    const largest = fact(trade, "largest")!;
    expect(largest.moment).toBe(1);
    expect(refs(trade, largest.links[0].recordIds)).toEqual(["Record 3"]);
    const periods = fact(trade, "first-last")!.links;
    expect(periods.map((l) => l.label)).toEqual(["2024 · 1 record", "2025 · 2 records"]);
    expect(refs(trade, periods[1].recordIds)).toEqual(["Record 3", "Record 4"]);
  });

  it("describes the supplies ledger in one sentence and says no unit is recorded", () => {
    expect(texts(supplies)).toEqual([
      "3 transfers among 3 names, on 3 dates from Jan 1, 2026 to Jan 3, 2026. No unit is recorded, so amounts are plain numbers.",
    ]);
    expect(overview(supplies).facts[0].links[0]).toMatchObject({ label: "Show all 3 records", title: "All transfers" });
  });

  it("describes the undated network with no dates, periods, or places to go", () => {
    expect(texts(partners)).toEqual([
      "4 records describe 3 connections between 4 names. The file has no dates, so the whole network is shown at once.",
      "Most connected: Lumen Labs and Quarry Cooperative (2 connections each).",
    ]);
    expect(overview(partners).facts.every((f) => f.moment === undefined)).toBe(true);
    expect(refs(partners, overview(partners).facts[0].links[0].recordIds)).toEqual(["Record 2", "Record 3", "Record 4", "Record 5"]);
  });
});

describe("overview rules", () => {
  it("names each unit, largest group first, links each group, and never adds units together", () => {
    const m = modelFromText(MIXED, txUnits);
    const units = fact(m, "units")!;
    expect(units.text).toBe("Amounts use 2 units (USD and EUR), and 1 transfer has no unit. Different units are never added together.");
    expect(units.links.map((l) => [l.label, l.title, refs(m, l.recordIds)])).toEqual([
      ["USD · 2", "Transfers in USD", ["Record 2", "Record 4"]],
      ["EUR · 1", "Transfers in EUR", ["Record 3"]],
      ["No unit · 1", "Transfers with no unit recorded", ["Record 5"]],
    ]);
    expect(texts(m)).toContain("Most transfers received: Bo (3).");
    expect(texts(m)).toContain("Most transfers sent: Ada (3).");
    expect(fact(m, "busiest")).toMatchObject({ text: "Busiest date: Jan 2, 2026 (2 transfers).", moment: 1 });
  });

  it("says where a single unit came from", () => {
    const header = modelFromSample("supplies-ledger.csv", { ...tx, unit: { text: "crates", origin: "header" } });
    expect(texts(header)[0]).toContain("All amounts are in crates, a unit taken from the column header.");
    const typed = modelFromSample("supplies-ledger.csv", { ...tx, unit: { text: "crates", origin: "user" } });
    expect(texts(typed)[0]).toContain("All amounts are in crates, the unit entered in the mapping.");
    const column = modelFromText("Date,From,To,Amount,Currency\n2026-01-01,Ada,Bo,5,USD\n", txUnits);
    expect(texts(column)[0]).toContain("All amounts are in USD.");
  });

  it("names up to three tied leaders, and none when everyone ties or more tie", () => {
    const tied = modelFromText("Date,From,To,Amount\n2026-01-01,Ada,Bo,1\n2026-01-02,Ada,Cy,1\n2026-01-03,Dee,Bo,1\n2026-01-04,Dee,Cy,1\n2026-01-05,Ed,Fay,1\n", tx);
    expect(texts(tied)).toContain("Most transfers received: Bo and Cy (2 each).");
    expect(texts(tied)).toContain("Most transfers sent: Ada and Dee (2 each).");
    // Every date has one record: no date stands out.
    expect(fact(tied, "busiest")).toBeUndefined();
    const even = modelFromText("Date,From,To,Amount\n2026-01-01,Ada,Bo,1\n2026-01-02,Bo,Ada,1\n2026-01-02,Ada,Bo,1\n2026-01-01,Bo,Ada,1\n", tx);
    expect(fact(even, "most-received")).toBeUndefined();
    expect(fact(even, "busiest")).toBeUndefined();
    const four = modelFromText(
      "Date,From,To,Amount\n" + ["A", "B", "C", "D"].flatMap((n) => [`2026-01-01,${n},Z,1`, `2026-01-02,${n},Z,1`]).join("\n") + "\n2026-01-03,E,Z,1\n",
      tx,
    );
    expect(fact(four, "most-sent")).toBeUndefined();
  });

  it("counts missing weights instead of treating them as 0, and needs two values for a largest one", () => {
    const m = modelFromText("Year,From,To,Qty\n2024,A,B,10\n2024,C,D,\n2025,A,B,\n", rel);
    expect(fact(m, "missing")!.text).toBe("2 records have no “Qty” value, shown as “not recorded” rather than 0.");
    expect(refs(m, fact(m, "missing")!.links[0].recordIds)).toEqual(["Record 3", "Record 4"]);
    expect(fact(m, "largest")).toBeUndefined();
    const ties = modelFromText("Year,From,To,Qty\n2024,A,B,10\n2025,C,D,10\n2025,E,F,3\n", rel);
    expect(fact(ties, "largest")).toMatchObject({ text: "Largest recorded value: 10, in 2 records." });
    expect(fact(ties, "largest")!.moment).toBeUndefined();
  });

  it("reports blank subjects and a column with one value", () => {
    const m = modelFromText("Date,Employee,Activity,Department\n2026-01-01,Ada,Joined,Sales\n2026-01-02,Bo,Joined,\n2026-01-03,Ada,Joined,Sales\n", ev);
    expect(texts(m)).toEqual([
      "3 activities by 2 names in “Employee”, on 3 dates from Jan 1, 2026 to Jan 3, 2026.",
      "The “Activity” column has one value: “Joined” (3 records).",
      "The “Department” column has one value: Sales (2 records).",
      "1 record leaves “Department” blank.",
      "Most activities: Ada (2).",
    ]);
    expect(refs(m, fact(m, "subjects-blank")!.links[0].recordIds)).toEqual(["Record 3"]);
  });

  it("uses years in the span when the time column holds years", () => {
    const m = modelFromText("Year,Employee,Activity\n2024,Ada,Joined\n2025,Bo,Joined\n", { type: "event", roles: { time: 0, actor: 1, action: 2 } });
    expect(texts(m)[0]).toBe("2 activities by 2 names in “Employee”, in 2 years from 2024 to 2025.");
    const one = modelFromText("Date,Employee,Activity\n2026-03-01,Ada,Joined\n", { type: "event", roles: { time: 0, actor: 1, action: 2 } });
    // A one-record file gets only its first sentence: every other fact would restate it.
    expect(texts(one)).toEqual(["1 activity by 1 name in “Employee”, on Mar 1, 2026."]);
    expect(overview(one).facts[0].links[0].label).toBe("Show the record");
  });

  it("lists review flags with every record they concern", () => {
    const m = modelFromText("Date,Who,What\n2026-01-01,Alice,Joined\n2026-01-01,Alice,Joined\n2026-01-02,alice,Left\n", {
      type: "event",
      roles: { time: 0, actor: 1, action: 2 },
    });
    const { checks, moreChecks } = overview(m);
    expect(checks.map((c) => c.text)).toEqual([
      "“Alice”, “alice” differ only by capitalization. They are shown as separate names. If they are the same, make the spelling match in your file and upload it again.",
      "Record 2, record 3 have identical values. Each is kept and counted separately. If one is a mistake, remove it from your file. Two identical entries may both be real.",
    ]);
    expect(refs(m, checks[0].links[0].recordIds)).toEqual(["Record 2", "Record 3", "Record 4"]);
    expect(refs(m, checks[1].links[0].recordIds)).toEqual(["Record 2", "Record 3"]);
    expect(moreChecks).toBe(0);
  });

  it(`lists at most ${CHECKS_SHOWN} review flags and counts the rest`, () => {
    const rows = Array.from({ length: CHECKS_SHOWN + 2 }, (_, i) => `2026-01-0${i + 1},P${i},Joined\n2026-01-0${i + 1},P${i},Joined`).join("\n");
    const m = modelFromText(`Date,Who,What\n${rows}\n`, { type: "event", roles: { time: 0, actor: 1, action: 2 } });
    expect(overview(m).checks).toHaveLength(CHECKS_SHOWN);
    expect(overview(m).moreChecks).toBe(2);
  });

  it("cites only records in the model, each once, in every link", () => {
    const models = [employee, trade, supplies, partners, modelFromText(MIXED, txUnits)];
    for (const m of models) {
      const all: OverviewFact[] = [...overview(m).facts, ...overview(m).checks];
      for (const link of all.flatMap((f) => f.links)) {
        expect(link.recordIds.length).toBeGreaterThan(0);
        expect(new Set(link.recordIds).size).toBe(link.recordIds.length);
        for (const id of link.recordIds) expect(m.recordIndex[id]).toBeTypeOf("number");
      }
      for (const f of all) if (f.moment !== undefined) expect(m.moments[f.moment]).toBeDefined();
    }
  });

  it("is deterministic and does not depend on the file name", () => {
    expect(overview(modelFromText(MIXED, txUnits, "a.csv"))).toEqual(overview(modelFromText(MIXED, txUnits, "b.csv")));
    expect(overview(trade)).toEqual(overview(modelFromSample("trade-connections.csv", findSample("trade")!.mapping)));
  });
});
