"use client";

import type { Dispatch } from "react";
import type { TheaterModel } from "@/lib/datatheater/model/types";
import type { StudioAction, ViewState } from "../studio/state";

interface Props {
  model: TheaterModel;
  view: ViewState;
  dispatch: Dispatch<StudioAction>;
}

/** Show a labeled tick for each moment when there are few enough to read. */
const MAX_TICKS = 12;

export default function Controls({ model, view, dispatch }: Props) {
  const count = model.moments.length;
  const last = count - 1;
  const current = model.moments[view.cursor];
  const position = `${current.time.label}, moment ${view.cursor + 1} of ${count}`;

  return (
    <div className="controls">
      <div className="controls__buttons" role="group" aria-label="Playback">
        <button type="button" className="button" onClick={() => dispatch({ type: "REPLAY" })} disabled={last === 0}>
          <span aria-hidden="true">⟲ </span>Replay
        </button>
        <button
          type="button"
          className="button"
          onClick={() => dispatch({ type: "PREV" })}
          disabled={view.cursor === 0}
          aria-label="Previous moment"
        >
          <span aria-hidden="true">◀</span>
        </button>
        <button
          type="button"
          className="button button--primary controls__play"
          onClick={() => dispatch({ type: view.playing ? "PAUSE" : "PLAY" })}
          disabled={last === 0}
        >
          {view.playing ? (
            <>
              <span aria-hidden="true">❚❚ </span>Pause
            </>
          ) : (
            <>
              <span aria-hidden="true">▶ </span>Play
            </>
          )}
        </button>
        <button
          type="button"
          className="button"
          onClick={() => dispatch({ type: "NEXT" })}
          disabled={view.cursor === last}
          aria-label="Next moment"
        >
          <span aria-hidden="true">▶</span>
        </button>
        <output className="controls__position" aria-live="polite">
          {current.time.label} · {view.cursor + 1} of {count}
        </output>
      </div>

      <label className="controls__timeline">
        <span className="sr-only">Timeline</span>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={view.cursor}
          disabled={last === 0}
          aria-valuetext={position}
          onChange={(e) => dispatch({ type: "SEEK", index: Number(e.target.value) })}
        />
      </label>

      {count <= MAX_TICKS && (
        <ol className="controls__ticks" aria-label="Moments">
          {model.moments.map((m) => (
            <li key={m.index}>
              <button
                type="button"
                className={`tick${m.index === view.cursor ? " is-current" : ""}`}
                aria-current={m.index === view.cursor ? "step" : undefined}
                onClick={() => dispatch({ type: "SEEK", index: m.index })}
              >
                {m.time.label}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
