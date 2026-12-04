import { describe, expect, it } from "vitest";
import { holdMs, MOMENT_MS } from "@/components/stage/pacing";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText } from "../engine/helpers";

const mapping = findSample("supplies")!.mapping;

describe("playback hold time", () => {
  it("holds a quiet moment for the minimum time", () => {
    expect(holdMs(modelFromSample("supplies-ledger.csv", mapping), 0, null)).toBe(MOMENT_MS);
    expect(holdMs(modelFromSample("employee-activity.csv", findSample("employee")!.mapping), 0, null)).toBe(MOMENT_MS);
  });

  it("waits for every parcel in a small cast: 0.9 s of travel plus 0.7 s per parcel", () => {
    const rows = Array.from({ length: 5 }, (_, i) => `2026-01-01,P${i},P${i + 1},1`).join("\n");
    expect(holdMs(modelFromText(`Date,Sender,Receiver,Amount\n${rows}\n`, mapping), 0, null)).toBe(4400);
  });

  it("waits only for the 8 parcels a large-cast scene draws, with or without a selection", () => {
    const rows = Array.from({ length: 85 }, (_, i) => `2026-01-28,P${2 * i},P${2 * i + 1},1`).join("\n");
    const m = modelFromText(`Date,Sender,Receiver,Amount\n${rows}\n`, mapping);
    // Counting all 85 transfers held this moment for 60.4 s.
    expect(holdMs(m, 0, null)).toBe(6500);
    expect(holdMs(m, 0, "p:P169")).toBe(6500);
  });
});
