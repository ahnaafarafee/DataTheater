import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import { linkCaption } from "@/lib/datatheater/adapters/relationship";
import { evidence } from "@/lib/datatheater/model/evidence";
import type { Mapping } from "@/lib/datatheater/model/types";
import { connectionsOf } from "@/lib/datatheater/playback/connections";
import { frame } from "@/lib/datatheater/playback/frame";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText, tableFromText } from "./helpers";

const trade = modelFromSample("trade-connections.csv", findSample("trade")!.mapping);
const partners = modelFromSample("partnerships.csv", findSample("partnerships")!.mapping);
const weighted: Mapping = { type: "relationship", roles: { period: 0, source: 1, target: 2, weight: 3 }, directed: true };
const text = (rows: string) => `Year,From,To,Qty\n${rows}`;

describe("Fixture B: trade connections", () => {
  it("R12.B.1: 2024 shows Bangladesh → Germany at 100 crates, and Japan is not shown", () => {
    const f = frame(trade, 0);
    expect(f.scope).toBe("Observations in 2024");
    expect(f.visibleEntities).toEqual(["p:Bangladesh", "p:Germany"]);
    expect(f.links).toHaveLength(1);
    const link = trade.links.find((l) => l.id === f.links[0].id)!;
    expect(linkCaption(trade, link, f.links[0].observations)).toBe("Bangladesh → Germany · 100 crates");
  });

  it("R12.B.2: 2025 shows 230 and 80 crates, and Japan's link is first recorded here", () => {
    const f = frame(trade, 1);
    const captions = f.links.map((fl) => linkCaption(trade, trade.links.find((l) => l.id === fl.id)!, fl.observations));
    expect(captions).toEqual(["Bangladesh → Germany · 230 crates", "Bangladesh → Japan · 80 crates"]);
    expect(f.insights.map((i) => i.caption)).toContain("Bangladesh → Japan first recorded here (2025).");
  });

  it("R12.B.3: the change insight shows +130 crates (+130%) with records 2 and 3 and the arithmetic", () => {
    const change = frame(trade, 1).insights.find((i) => i.id.startsWith("change:"))!;
    expect(change.caption).toBe("Bangladesh → Germany rose from 100 to 230 crates (+130, +130%) between 2024 and 2025.");
    expect(change.values).toEqual({ earlier: 100, later: 230, delta: 130, pct: 130 });
    expect(change.arithmetic).toEqual(["230 − 100 = 130", "130 ÷ 100 × 100 = 130%"]);
    expect(evidence(trade, change.recordIds).map((r) => r.refLabel)).toEqual(["Record 2", "Record 3"]);
  });

  it("keeps a year's recorded value distinct from a sum across years", () => {
    const germany = frame(trade, 1).links.find((l) => l.id === "p:Bangladesh→p:Germany")!;
    expect(germany.observations.map((o) => o.weight)).toEqual([230]);
  });

  it("shows only the selected period's connections for a selected country", () => {
    expect(connectionsOf(trade, "p:Bangladesh", 0).map((c) => c.observations.map((o) => o.weight))).toEqual([[100]]);
    expect(connectionsOf(trade, "p:Bangladesh", 1).map((c) => c.observations.map((o) => o.weight))).toEqual([[230], [80]]);
    expect(connectionsOf(trade, "p:Japan", 0)).toEqual([]);
  });

  it("remembers every column that names an entity", () => {
    expect(partners.entities.find((e) => e.label === "Lumen Labs")!.roleLabels).toEqual(["Partner B", "Partner A"]);
    expect(trade.entities.find((e) => e.label === "Germany")!.roleLabels).toEqual(["Importer"]);
  });

  it("draws arrows only for directed links", () => {
    expect(trade.links.every((l) => l.directed)).toBe(true);
    expect(partners.links.every((l) => !l.directed)).toBe(true);
  });
});

describe("Fixture B2: undated partnerships", () => {
  it("has no moments, so no playback or growth claims", () => {
    expect(partners.moments).toEqual([]);
    expect(partners.insights).toEqual([]);
    const f = frame(partners, 0);
    expect(f.cursor).toBeNull();
    expect(f.scope).toBe("All recorded links (undated)");
    expect(f.visibleEntities).toHaveLength(4);
    expect(f.activeEntities).toEqual([]);
  });

  it("A–B and B–A resolve to one link that carries both records", () => {
    const link = partners.links.find((l) => l.observations.length === 2)!;
    expect(link.id).toBe("p:Harbor Works—p:Lumen Labs");
    expect(evidence(partners, link.observations.map((o) => o.recordId)).map((r) => r.refLabel)).toEqual(["Record 2", "Record 3"]);
    expect(linkCaption(partners, link, link.observations)).toBe("Harbor Works — Lumen Labs · 2 records");
    expect(partners.links).toHaveLength(3);
  });

  it("keeps A→B and B→A separate when the mapping is directed", () => {
    const m = modelFromText("Partner A,Partner B\nA,B\nB,A\n", { type: "relationship", roles: { source: 0, target: 1 }, directed: true });
    expect(m.links.map((l) => l.id)).toEqual(["p:A→p:B", "p:B→p:A"]);
  });
});

describe("weight comparisons", () => {
  const insightsAt = (rows: string, m: number) => frame(modelFromText(text(rows), weighted), m).insights;

  it("reports a change from a zero baseline without dividing by zero", () => {
    const [change] = insightsAt("2024,A,B,0\n2025,A,B,40\n", 1);
    expect(change.caption).toBe("A → B rose from 0 to 40 (+40) between 2024 and 2025.");
    expect(change.values.pct).toBeNull();
    expect(change.arithmetic[1]).toBe("The earlier value is 0, so no percentage is calculated.");
  });

  it("reports a fall", () => {
    const [change] = insightsAt("2024,A,B,200\n2025,A,B,150\n", 1);
    expect(change.caption).toBe("A → B fell from 200 to 150 (−50, −25%) between 2024 and 2025.");
  });

  it("lists several values in one period instead of combining them", () => {
    const insights = insightsAt("2024,A,B,100\n2025,A,B,120\n2025,A,B,30\n", 1);
    expect(insights.map((i) => i.id)).toEqual(["several:p:A→p:B:1"]);
    expect(insights[0].caption).toContain("2 recorded values in 2025 (120, 30)");
    expect(insights[0].values).toEqual({});
  });

  it("makes no comparison with a missing weight or a missing period", () => {
    expect(insightsAt("2024,A,B,\n2025,A,B,40\n", 1)).toEqual([]);
    // 2025 has no A→B observation, so 2026 is not compared with 2024.
    const m = modelFromText(text("2024,A,B,10\n2025,C,D,5\n2026,A,B,30\n"), weighted);
    expect(frame(m, 2).insights.filter((i) => i.rule === "weight_change")).toEqual([]);
    expect(frame(m, 2).links.map((l) => l.observations[0].weight)).toEqual([30]);
  });

  it("shows a missing weight as not recorded", () => {
    const m = modelFromText(text("2024,A,B,\n"), weighted);
    const fl = frame(m, 0).links[0];
    expect(linkCaption(m, m.links[0], fl.observations)).toBe("A → B · weight not recorded");
  });

  it("requires a period on every row once Period is assigned", () => {
    const r = buildTheater("t", tableFromText(text("2024,A,B,1\n,A,B,2\n")), weighted);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]).toMatchObject({ code: "missing_value", role: "period", ref: { record: 3 } });
  });

  it("reverses every link when source and target are swapped", () => {
    const m = modelFromSample("trade-connections.csv", { ...weighted, roles: { period: 0, source: 2, target: 1, weight: 3 } });
    expect(m.links.map((l) => l.id)).toEqual(["p:Germany→p:Bangladesh", "p:Japan→p:Bangladesh"]);
  });

  it("is deterministic", () => {
    expect(modelFromSample("trade-connections.csv", findSample("trade")!.mapping)).toEqual(trade);
  });
});
