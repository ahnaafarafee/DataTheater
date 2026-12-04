import { describe, expect, it } from "vitest";
import { INSIGHTS_LISTED, insightDigest, rankInsights } from "@/lib/datatheater/insights/digest";
import type { Mapping } from "@/lib/datatheater/model/types";
import { frame } from "@/lib/datatheater/playback/frame";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText } from "./helpers";

const rel: Mapping = { type: "relationship", roles: { period: 0, source: 1, target: 2, weight: 3 }, directed: true };

/** 2025 has six insights: two rises (tied at +30), a fall, no change, a first record, and several values. */
const BUSY = `Year,From,To,Qty
2024,A,B,100
2024,C,D,50
2024,E,F,10
2024,G,H,70
2024,K,L,9
2025,A,B,130
2025,C,D,20
2025,E,F,40
2025,G,H,70
2025,I,J,5
2025,K,L,1
2025,K,L,2
`;
const busy = modelFromText(BUSY, rel);

describe("insight digest", () => {
  it("lists a moment's insights in full when there are few", () => {
    const trade = modelFromSample("trade-connections.csv", findSample("trade")!.mapping);
    const { insights } = frame(trade, 1);
    expect(insights.length).toBeLessThanOrEqual(INSIGHTS_LISTED);
    expect(insightDigest(trade, insights)).toBeNull();
  });

  it("counts the changes, names the largest rise and fall, and cites every record", () => {
    const { insights } = frame(busy, 1);
    expect(insights).toHaveLength(6);
    const digest = insightDigest(busy, insights)!;
    expect(digest.map((l) => l.text)).toEqual([
      "4 connections have one recorded value in both 2024 and 2025: 2 rose, 1 fell, and 1 stayed the same.",
      "Largest rise: A → B rose from 100 to 130 (+30, +30%) between 2024 and 2025.",
      "Largest fall: C → D fell from 50 to 20 (−30, −60%) between 2024 and 2025.",
      "1 connection is first recorded here (2025).",
      "1 connection has several values in 2025, so no change is calculated for it.",
    ]);
    expect(digest[0].recordIds).toEqual(["r1", "r6", "r2", "r7", "r3", "r8", "r4", "r9"]);
    expect(digest[1]).toMatchObject({ insightId: "change:p:A→p:B:1", recordIds: ["r1", "r6"] });
    expect(digest[2]).toMatchObject({ insightId: "change:p:C→p:D:1" });
    expect(digest[3].recordIds).toEqual(["r10"]);
    expect(digest[4].recordIds).toEqual(["r11", "r12"]);
    // Every insight's records are reachable from the digest.
    expect(new Set(digest.flatMap((l) => l.recordIds))).toEqual(new Set(insights.flatMap((i) => i.recordIds)));
  });

  it("ranks the full list: largest changes first, then first records, then several values", () => {
    expect(rankInsights(frame(busy, 1).insights).map((i) => i.id)).toEqual([
      "change:p:A→p:B:1",
      "change:p:C→p:D:1",
      "change:p:E→p:F:1",
      "change:p:G→p:H:1",
      "first:p:I→p:J",
      "several:p:K→p:L:1",
    ]);
  });

  it("leaves the model's insights untouched", () => {
    const before = frame(busy, 1).insights.map((i) => i.id);
    rankInsights(frame(busy, 1).insights);
    insightDigest(busy, frame(busy, 1).insights);
    expect(frame(busy, 1).insights.map((i) => i.id)).toEqual(before);
  });
});
