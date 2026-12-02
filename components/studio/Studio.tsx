"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useReducer } from "react";
import { buildTheater } from "@/lib/datatheater/build";
import { ImportError, parseCsvBytes } from "@/lib/datatheater/import/csv";
import { gridToTable } from "@/lib/datatheater/import/table";
import { findSample, type Sample } from "@/lib/datatheater/samples";
import { INITIAL_STATE, studioReducer, type StudioAction } from "./state";
import Theater from "./Theater";

/** How long each moment stays on stage during playback. */
const MOMENT_MS = 1600;

async function loadSample(sample: Sample): Promise<StudioAction> {
  try {
    const response = await fetch(sample.path);
    if (!response.ok) return { type: "LOAD_FAILED", message: `The sample "${sample.title}" could not be loaded.` };
    const table = gridToTable(parseCsvBytes(await response.arrayBuffer(), sample.fileName));
    const result = buildTheater(sample.title, table, sample.mapping);
    if (result.ok) return { type: "OPEN_THEATER", model: result.model };
    return { type: "LOAD_FAILED", message: result.issues[0]?.message ?? "The sample could not be opened." };
  } catch (error) {
    const message = error instanceof ImportError ? error.message : `The sample "${sample.title}" could not be loaded.`;
    return { type: "LOAD_FAILED", message };
  }
}

export default function Studio() {
  const sample = findSample(useSearchParams().get("sample"));
  const [state, dispatch] = useReducer(studioReducer, INITIAL_STATE);
  const { playing, cursor } = state.view;

  useEffect(() => {
    if (!sample) return;
    let cancelled = false;
    loadSample(sample).then((action) => {
      if (!cancelled) dispatch(action);
    });
    return () => {
      cancelled = true;
    };
  }, [sample]);

  // One timer at a time, cleared on every cursor change, dataset change, and unmount.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => dispatch({ type: "NEXT" }), MOMENT_MS);
    return () => clearTimeout(timer);
  }, [playing, cursor, state.theater]);

  if (state.theater) return <Theater model={state.theater} view={state.view} dispatch={dispatch} />;

  return (
    <main className="studio-message">
      {state.loadError ? (
        <p role="alert">{state.loadError}</p>
      ) : sample ? (
        <p>Loading {sample.title}…</p>
      ) : (
        <p>Choose a sample to open the theater.</p>
      )}
      <Link className="button" href="/">
        Back to samples
      </Link>
    </main>
  );
}
