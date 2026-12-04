import { describe, expect, it } from "vitest";
import type { TheaterModel } from "@/lib/datatheater/model/types";
import { legend } from "@/lib/datatheater/playback/legend";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText } from "./helpers";

const items = (m: TheaterModel) => legend(m).map((i) => [i.mark, i.text]);

describe("legend", () => {
  it("names the event marks with the file's column names", () => {
    expect(items(modelFromSample("employee-activity.csv", findSample("employee")!.mapping))).toEqual([
      ["figure", "A name in “Employee”"],
      ["area", "A value in “Department”"],
      ["connector", "The “Activity” that links them"],
      ["spotlight", "Named on this date"],
    ]);
    const noSubject = modelFromText("Date,Staffer,What\n2026-01-01,Ada,Joined\n", { type: "event", roles: { time: 0, actor: 1, action: 2 } });
    expect(items(noSubject)).toEqual([
      ["figure", "A name in “Staffer”"],
      ["spotlight", "Named on this date"],
    ]);
  });

  it("shows arrows and thickness only when the mapping has direction and a weight", () => {
    expect(items(modelFromSample("trade-connections.csv", findSample("trade")!.mapping))).toEqual([
      ["figure", "A name in “Exporter” or “Importer”"],
      ["arrow", "A connection from “Exporter” to “Importer”"],
      ["weight", "Thicker: a larger “Crates” value"],
      ["spotlight", "Has a connection in this year"],
    ]);
    // Undated and undirected: plain lines, and no spotlight because nothing is active.
    expect(items(modelFromSample("partnerships.csv", findSample("partnerships")!.mapping))).toEqual([
      ["figure", "A name in “Partner A” or “Partner B”"],
      ["line", "A connection, with no direction"],
    ]);
  });

  it("explains transfers, and drops the spotlight for a large cast's scenes", () => {
    const mapping = findSample("supplies")!.mapping;
    expect(items(modelFromSample("supplies-ledger.csv", mapping))).toEqual([
      ["figure", "A name in “Sender” or “Receiver”"],
      ["trail", "A transfer from “Sender” to “Receiver”, labeled with its “Amount”"],
      ["parcel", "The same transfer, moving"],
      ["spotlight", "Sent or received on this date"],
    ]);
    const rows = Array.from({ length: 30 }, (_, i) => `2026-01-01,P${i},P${i + 1},1`).join("\n");
    const large = modelFromText(`Date,Sender,Receiver,Amount\n${rows}\n`, mapping);
    expect(legend(large).map((i) => i.mark)).toEqual(["figure", "trail", "parcel"]);
  });
});
