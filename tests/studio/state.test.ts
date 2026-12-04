import { describe, expect, it } from "vitest";
import { INITIAL_STATE, studioReducer, type StudioAction, type StudioState } from "@/components/studio/state";
import { frame } from "@/lib/datatheater/playback/frame";
import { findSample } from "@/lib/datatheater/samples";
import { modelFromSample, modelFromText } from "../engine/helpers";

const model = modelFromSample("employee-activity.csv", findSample("employee")!.mapping);
const run = (actions: StudioAction[], from: StudioState = INITIAL_STATE) => actions.reduce(studioReducer, from);
const opened = run([{ type: "OPEN_THEATER", model }]);

describe("studio view state", () => {
  it("opens paused on the first moment", () => {
    expect(opened.view).toEqual({ cursor: 0, playing: false, selection: null, inspector: null });
  });

  it("stops playback on the last moment", () => {
    const s = run([{ type: "PLAY" }, { type: "NEXT" }, { type: "NEXT" }], opened);
    expect(s.view.cursor).toBe(2);
    expect(s.view.playing).toBe(false);
    expect(run([{ type: "NEXT" }], s).view.cursor).toBe(2);
  });

  it("restarts from the first moment when Play is pressed at the end", () => {
    const s = run([{ type: "SEEK", index: 2 }, { type: "PLAY" }], opened);
    expect(s.view).toMatchObject({ cursor: 0, playing: true });
  });

  it("pauses when an inspector opens and keeps the moment and selection", () => {
    const s = run(
      [{ type: "PLAY" }, { type: "NEXT" }, { type: "SELECT_ENTITY", id: "p:Alice" }, { type: "OPEN_RECORDS", title: "x", recordIds: ["r1"] }],
      opened,
    );
    expect(s.view).toMatchObject({ cursor: 1, playing: false, selection: "p:Alice" });
    const back = run([{ type: "INSPECTOR_BACK" }], s);
    expect(back.view.inspector).toEqual({ kind: "entity", id: "p:Alice" });
    const closed = run([{ type: "CLOSE_INSPECTOR" }], back);
    expect(closed.view).toMatchObject({ cursor: 1, selection: "p:Alice", inspector: null });
  });

  it("clears view state when a new dataset opens", () => {
    const busy = run([{ type: "SEEK", index: 2 }, { type: "SELECT_ENTITY", id: "p:Alice" }, { type: "PLAY" }], opened);
    const other = modelFromText("Date,Employee,Activity\n2026-03-01,Dana,Joined\n", { type: "event", roles: { time: 0, actor: 1, action: 2 } });
    const s = run([{ type: "OPEN_THEATER", model: other }], busy);
    expect(s.theater).toBe(other);
    expect(s.view).toEqual({ cursor: 0, playing: false, selection: null, inspector: null });
  });

  it("keeps the previous theater when a load fails", () => {
    const s = run([{ type: "LOAD_FAILED", message: "bad" }], opened);
    expect(s.theater).toBe(model);
    expect(s.loadError).toBe("bad");
  });

  it("opens a total from a character summary and goes back to it", () => {
    const s = run([{ type: "SELECT_ENTITY", id: "p:Alice" }, { type: "OPEN_TOTAL", id: "p:Alice", side: "sent", unit: null }], opened);
    expect(s.view.inspector).toMatchObject({ kind: "total", side: "sent", back: { kind: "entity", id: "p:Alice" } });
    expect(run([{ type: "INSPECTOR_BACK" }], s).view.inspector).toEqual({ kind: "entity", id: "p:Alice" });
  });

  it("opens every insight in the panel, and an insight from that list goes back to it", () => {
    const list = run([{ type: "PLAY" }, { type: "OPEN_INSIGHTS" }], opened);
    expect(list.view).toMatchObject({ playing: false, inspector: { kind: "insights" } });
    const one = run([{ type: "OPEN_INSIGHT", id: "change:x" }], list);
    expect(one.view.inspector).toEqual({ kind: "insight", id: "change:x", back: { kind: "insights" } });
    expect(run([{ type: "INSPECTOR_BACK" }], one).view.inspector).toEqual({ kind: "insights" });
    // From the caption there is nothing to go back to.
    const direct = run([{ type: "OPEN_INSIGHT", id: "change:x" }], opened);
    expect(direct.view.inspector).toEqual({ kind: "insight", id: "change:x" });
  });

  it("keeps the reduced-motion choice when a new dataset opens", () => {
    const s = run([{ type: "SET_REDUCED_MOTION", value: true }, { type: "OPEN_THEATER", model }], opened);
    expect(s.reducedMotion).toBe(true);
  });

  it("clamps seeking to the available moments", () => {
    expect(run([{ type: "SEEK", index: 99 }], opened).view.cursor).toBe(2);
    expect(run([{ type: "SEEK", index: -4 }], opened).view.cursor).toBe(0);
  });

  it("reaches the same frame by stepping or by seeking", () => {
    const stepped = run([{ type: "NEXT" }, { type: "NEXT" }, { type: "PREV" }, { type: "NEXT" }], opened);
    const sought = run([{ type: "SEEK", index: 2 }], opened);
    expect(frame(model, stepped.view.cursor)).toEqual(frame(model, sought.view.cursor));
  });
});
