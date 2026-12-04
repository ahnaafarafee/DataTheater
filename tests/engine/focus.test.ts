import { describe, expect, it } from "vitest";
import { buildTheater } from "@/lib/datatheater/build";
import { SCENE_BOX } from "@/lib/datatheater/layout/scene";
import type { Mapping, TheaterModel } from "@/lib/datatheater/model/types";
import { focusEntities, parcels, SCENE_LINES, sceneEdges, type Focus } from "@/lib/datatheater/playback/focus";
import { frame } from "@/lib/datatheater/playback/frame";
import { narrationLines } from "@/lib/datatheater/playback/narration";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText, tableFromText } from "./helpers";

const tx: Mapping = { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } };
const ev: Mapping = { type: "event", roles: { time: 0, actor: 1, action: 2, subject: 3 } };

/** 60 people; on day d, person d pays person d+1. */
function bigLedger() {
  const rows = Array.from({ length: 59 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, "0")},P${i},P${i + 1},${i + 1}`);
  return modelFromText(`Date,Sender,Receiver,Amount\n${rows.join("\n")}\n`, tx);
}

/** Q0 pays Q1 on Dec 31; then n transfers between distinct pairs on Jan 1 (P0→P1, P2→P3, …). */
function pairsLedger(n: number) {
  const rows = ["2025-12-31,Q0,Q1,5", ...Array.from({ length: n }, (_, i) => `2026-01-01,P${2 * i},P${2 * i + 1},${i + 1}`)];
  return modelFromText(`Date,Sender,Receiver,Amount\n${rows.join("\n")}\n`, tx);
}

/** A chain P0→P1→…→P(n) on one day, plus enough one-off pairs on a later day to make the cast large. */
function bigLedgerOneDay(n: number) {
  const chain = Array.from({ length: n }, (_, i) => `2026-01-01,P${i},P${i + 1},${i + 1}`);
  const rest = Array.from({ length: 12 }, (_, i) => `2026-01-02,R${2 * i},R${2 * i + 1},1`);
  return modelFromText(`Date,Sender,Receiver,Amount\n${[...chain, ...rest].join("\n")}\n`, tx);
}

/** Figures inside the stage box, no two close enough for their name labels to touch, every line long enough to see. */
function expectReadable(m: TheaterModel, focus: Focus) {
  const p = focus.positions;
  for (const id of focus.drawn) {
    expect(p[id].x).toBeGreaterThanOrEqual(SCENE_BOX.left);
    expect(p[id].x).toBeLessThanOrEqual(SCENE_BOX.right);
    expect(p[id].y).toBeGreaterThanOrEqual(SCENE_BOX.top);
    expect(p[id].y).toBeLessThanOrEqual(SCENE_BOX.bottom);
  }
  for (const a of focus.drawn) {
    for (const b of focus.drawn) {
      if (a < b) expect(Math.abs(p[a].x - p[b].x) >= 160 || Math.abs(p[a].y - p[b].y) >= 100, `${a} and ${b} overlap`).toBe(true);
    }
  }
  if (m.type === "event") return;
  for (const e of sceneEdges(m, focus.stage)) {
    if (e.from !== e.to) expect(Math.hypot(p[e.from].x - p[e.to].x, p[e.from].y - p[e.to].y)).toBeGreaterThanOrEqual(170);
  }
}

describe("large-cast focus", () => {
  it("draws everyone in a small cast", () => {
    const m = modelFromSample("supplies-ledger.csv", findSample("supplies")!.mapping);
    expect(focusEntities(m, frame(m, 2), null)).toMatchObject({ drawn: ["p:Alice", "p:Bob", "p:Charlie"], visible: 3, partial: false });
  });

  it("limits a large cast to the selection and whoever is active", () => {
    const m = bigLedger();
    const last = m.moments.length - 1;
    const f = frame(m, last);
    const focus = focusEntities(m, f, "p:P0");
    expect(f.visibleEntities.length).toBe(60);
    expect(focus.partial).toBe(true);
    expect([...focus.drawn].sort()).toEqual(["p:P0", "p:P27", "p:P28", "p:P55", "p:P56"]);
    for (const id of f.activeEntities) expect(focus.drawn).toContain(id);
    expectReadable(m, focus);
  });

  it("draws a scene of the moment's first records, their names, and the selection", () => {
    const m = pairsLedger(20);
    const f = frame(m, 1);
    const focus = focusEntities(m, f, null);
    expect(focus.lines).toEqual({ total: 20, shown: SCENE_LINES });
    expect(focus.stage.transfers.map((t) => t.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(focus.drawn).toEqual(Array.from({ length: 16 }, (_, i) => `p:P${i}`));
    expect(focus.partial).toBe(true);
    // The full frame is untouched: captions and lists still see all 20.
    expect(f.transfers.length).toBe(20);
    expectReadable(m, focus);
  });

  it("puts the selection's records first and keeps a selection with no record on stage", () => {
    const m = pairsLedger(20);
    const late = focusEntities(m, frame(m, 1), "p:P39");
    // P38→P39 is the 20th transfer; selecting P39 brings it on stage. Drawn transfers keep input order for animation.
    expect(late.stage.transfers.map((t) => t.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 19]);
    expect(late.drawn).toContain("p:P39");
    expect(late.lines.shown).toBe(SCENE_LINES);
    const idle = focusEntities(m, frame(m, 1), "p:Q0");
    expect(idle.drawn).toContain("p:Q0");
    expect(idle.stage.transfers.some((t) => t.from === "p:Q0" || t.to === "p:Q0")).toBe(false);
    expectReadable(m, idle);
  });

  it("moves only the drawn parcels, one after another, so a selected name's transfer does not wait", () => {
    const m = pairsLedger(20);
    const late = focusEntities(m, frame(m, 1), "p:P39");
    const moving = parcels(late.stage, late.drawn);
    // Input order is kept, and the 20th transfer moves eighth, not twentieth.
    expect(moving.map((t) => t.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 19]);
    expect(moving.length).toBe(SCENE_LINES);
    const all = focusEntities(m, frame(m, 1), null);
    expect(parcels(all.stage, all.drawn).length).toBe(SCENE_LINES);
  });

  it("leaves self-transfers out of the parcels", () => {
    const m = modelFromText("Date,Sender,Receiver,Amount\n2026-01-01,Ada,Ada,5\n2026-01-01,Ada,Bo,3\n", tx);
    const focus = focusEntities(m, frame(m, 0), null);
    expect(parcels(focus.stage, focus.drawn).map((t) => t.caption)).toEqual(["Ada sent 3 to Bo"]);
  });

  it("wraps a long chain so every line stays long enough to read", () => {
    const m = bigLedgerOneDay(8);
    const focus = focusEntities(m, frame(m, 0), null);
    expect(focus.drawn.length).toBe(9);
    expectReadable(m, focus);
  });

  it("arranges the same scene the same way every time", () => {
    const m = pairsLedger(20);
    expect(focusEntities(m, frame(m, 1), "p:P5")).toEqual(focusEntities(pairsLedger(20), frame(m, 1), "p:P5"));
  });

  it("keeps small casts at their fixed positions", () => {
    const m = modelFromSample("supplies-ledger.csv", findSample("supplies")!.mapping);
    for (const index of [0, 1, 2]) expect(focusEntities(m, frame(m, index), null).positions).toBe(m.layout);
  });

  it("places large-cast event actors in rows above fixed context areas", () => {
    const rows = Array.from({ length: 30 }, (_, i) => `2026-01-0${(i % 3) + 1},E${i},Joined,${["Sales", "Legal", "Design"][i % 3]}`);
    const m = modelFromText(`Date,Employee,Activity,Department\n${rows.join("\n")}\n`, ev);
    const focus = focusEntities(m, frame(m, 0), null);
    expect(focus.drawn.length).toBe(SCENE_LINES);
    for (const c of m.contexts) expect(focus.positions[c.id]).toEqual(m.layout[c.id]);
    for (const id of focus.drawn) expect(focus.positions[id].y).toBeLessThan(400);
    expectReadable(m, focus);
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
