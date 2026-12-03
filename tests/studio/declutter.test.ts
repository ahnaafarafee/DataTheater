import { describe, expect, it } from "vitest";
import { BUSY_LINES, emphasisFor, isBusyStage, labelLengths } from "@/components/stage/declutter";
import { focusEntities } from "@/lib/datatheater/playback/focus";
import { frame } from "@/lib/datatheater/playback/frame";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText } from "../engine/helpers";

const busyAt = (model: ReturnType<typeof modelFromText>, cursor: number) => {
  const f = frame(model, cursor);
  return isBusyStage(model, f, focusEntities(model, f, null).drawn);
};

describe("busy stage", () => {
  it("keeps labels on the bundled samples", () => {
    const model = modelFromSample("supplies-ledger.csv", findSample("supplies")!.mapping);
    expect(model.moments.every((m) => !busyAt(model, m.index))).toBe(true);
  });

  it("turns busy only above the line limit", () => {
    const ledger = (n: number) =>
      "Date,Sender,Receiver,Amount\n" + Array.from({ length: n }, (_, i) => `2026-01-01,P${i},P${i + 1},5`).join("\n");
    const mapping = { type: "transaction", roles: { time: 0, sender: 1, receiver: 2, amount: 3 } } as const;
    expect(busyAt(modelFromText(ledger(BUSY_LINES), mapping), 0)).toBe(false);
    expect(busyAt(modelFromText(ledger(BUSY_LINES + 1), mapping), 0)).toBe(true);
  });

  it("labels lines that touch the selection and dims the rest", () => {
    expect(emphasisFor(false, "a", ["b", "c"])).toBe("normal");
    expect(emphasisFor(true, null, ["b", "c"])).toBe("quiet");
    expect(emphasisFor(true, "c", ["b", "c"])).toBe("related");
    expect(emphasisFor(true, "a", ["b", "c"])).toBe("dimmed");
  });
});

describe("figure label length", () => {
  it("shortens names to the gap between neighbors on the same row", () => {
    const layout = { a: { x: 100, y: 100 }, b: { x: 160, y: 100 }, c: { x: 600, y: 300 } };
    const lengths = labelLengths(layout, ["a", "b", "c"], 0.62);
    expect(lengths.a).toBe(8);
    expect(lengths.b).toBe(8);
    expect(lengths.c).toBe(16);
  });

  it("ignores figures that are not drawn", () => {
    const layout = { a: { x: 100, y: 100 }, b: { x: 160, y: 100 } };
    expect(labelLengths(layout, ["a"], 0.62).a).toBe(16);
  });
});
