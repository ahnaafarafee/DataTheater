import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import type { Mapping } from "@/lib/datatheater/model/types";
import { focusEntities, STAGE_LIMIT } from "@/lib/datatheater/playback/focus";
import { frame } from "@/lib/datatheater/playback/frame";
import { narrationLines } from "@/lib/datatheater/playback/narration";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText, tableFromText } from "./helpers";

const tx: Mapping = { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } };

/** 60 people; on day d, person d pays person d+1. */
function bigLedger() {
  const rows = Array.from({ length: 59 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, "0")},P${i},P${i + 1},${i + 1}`);
  return modelFromText(`Date,Sender,Receiver,Amount\n${rows.join("\n")}\n`, tx);
}

describe("large-cast focus", () => {
  it("draws everyone in a small cast", () => {
    const m = modelFromSample("supplies-ledger.csv", findSample("supplies")!.mapping);
    expect(focusEntities(m, frame(m, 2), null)).toEqual({ drawn: ["p:Alice", "p:Bob", "p:Charlie"], visible: 3, partial: false });
  });

  it("limits a large cast and always includes the selection and whoever is active", () => {
    const m = bigLedger();
    const last = m.moments.length - 1;
    const f = frame(m, last);
    const focus = focusEntities(m, f, "p:P0");
    expect(f.visibleEntities.length).toBe(60);
    expect(focus.partial).toBe(true);
    expect(focus.drawn.length).toBe(STAGE_LIMIT);
    expect(focus.drawn).toContain("p:P0");
    for (const id of f.activeEntities) expect(focus.drawn).toContain(id);
  });

  it("keeps every entity's position fixed across frames", () => {
    const m = bigLedger();
    const ids = Object.keys(m.layout);
    expect(ids.length).toBe(60);
    const positions = new Set(ids.map((id) => `${m.layout[id].x},${m.layout[id].y}`));
    expect(positions.size).toBe(60);
  });
});

describe("narration", () => {
  it("uses direction words for links and keeps every record reachable", () => {
    const trade = modelFromSample("trade-connections.csv", findSample("trade")!.mapping);
    expect(narrationLines(trade).map((l) => l.text)).toEqual([
      "Bangladesh to Germany: 100 crates",
      "Bangladesh to Germany: 230 crates",
      "Bangladesh to Japan: 80 crates",
    ]);
    const partners = modelFromSample("partnerships.csv", findSample("partnerships")!.mapping);
    const lines = narrationLines(partners);
    expect(lines[0]).toMatchObject({ moment: null, text: "Harbor Works and Lumen Labs: 2 records" });
    expect(lines.flatMap((l) => l.recordIds).sort()).toEqual(["r1", "r2", "r3", "r4"]);
  });

  it("narrates transfers and activities in timeline order", () => {
    const m = modelFromSample("supplies-ledger.csv", findSample("supplies")!.mapping);
    expect(narrationLines(m).map((l) => l.text)).toEqual(["Alice sent 100 to Bob", "Bob sent 60 to Charlie", "Charlie sent 20 to Alice"]);
  });
});

it("explains a table with headers and no data rows", () => {
  const r = buildTheater("t", tableFromText("Date,Employee,Activity\n"), { type: "event", roles: { time: 0, actor: 1, action: 2 } });
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.issues[0].code).toBe("no_records");
});
