"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { buildTheater } from "@/lib/datatheater/build";
import { checkFileSize, ImportError, readSpreadsheet } from "@/lib/datatheater/import";
import { gridToTable } from "@/lib/datatheater/import/table";
import { findSample, type Sample } from "@/lib/datatheater/samples";
import DropZone from "../import/DropZone";
import { TRANSFER_STEP_S } from "../stage/Stage";
import ImportFlow from "./ImportFlow";
import { INITIAL_STATE, studioReducer, type StudioAction } from "./state";
import Theater from "./Theater";

/** How long each moment stays on stage during playback. */
const MOMENT_MS = 1600;

async function loadSample(sample: Sample): Promise<StudioAction> {
  try {
    const response = await fetch(sample.path);
    if (!response.ok) return { type: "LOAD_FAILED", message: `The sample "${sample.title}" could not be loaded.` };
    // Same reader as an upload; the sample only adds a title and a preconfirmed mapping.
    const [first] = await readSpreadsheet(await response.arrayBuffer(), sample.fileName);
    const table = gridToTable(first.grid);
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
  const tokens = useRef(0);
  // Next.js keeps hidden routes mounted and re-runs effects when they reappear; load each sample once.
  const loadedSample = useRef<string | null>(null);

  useEffect(() => {
    if (!sample || loadedSample.current === sample.id) return;
    let cancelled = false;
    loadSample(sample).then((action) => {
      if (cancelled) return;
      loadedSample.current = sample.id;
      dispatch(action);
    });
    return () => {
      cancelled = true;
    };
  }, [sample]);

  // One timer at a time, cleared on every cursor change, dataset change, and unmount.
  // A moment with several transfers stays up long enough for each parcel to arrive.
  useEffect(() => {
    if (!playing || !state.theater) return;
    const transfers = state.theater.type === "transaction" ? (state.theater.moments[cursor]?.eventIds.length ?? 1) : 1;
    const duration = Math.max(MOMENT_MS, 900 + transfers * TRANSFER_STEP_S * 1000);
    const timer = setTimeout(() => dispatch({ type: "NEXT" }), duration);
    return () => clearTimeout(timer);
  }, [playing, cursor, state.theater]);

  /** Read a file in the tab. A newer file's token makes any older result stale. */
  const openFile = useCallback(async (file: File) => {
    const token = ++tokens.current;
    dispatch({ type: "IMPORT_START", token, fileName: file.name });
    const tooBig = checkFileSize(file.size);
    if (tooBig) {
      dispatch({ type: "IMPORT_FAILED", token, message: tooBig });
      return;
    }
    try {
      const sheets = await readSpreadsheet(await file.arrayBuffer(), file.name);
      dispatch({ type: "IMPORT_READ", token, sheets });
    } catch (error) {
      const message = error instanceof ImportError ? error.message : "This file could not be read.";
      dispatch({ type: "IMPORT_FAILED", token, message });
    }
  }, []);

  if (state.pending) {
    return <ImportFlow pending={state.pending} hasTheater={state.theater !== null} dispatch={dispatch} onFile={openFile} />;
  }

  if (state.theater) {
    return (
      <Theater
        model={state.theater}
        view={state.view}
        dispatch={dispatch}
        onFile={openFile}
        onEditMapping={() => dispatch({ type: "EDIT_MAPPING", token: ++tokens.current })}
        reducedMotion={state.reducedMotion}
        onReducedMotion={(value) => dispatch({ type: "SET_REDUCED_MOTION", value })}
      />
    );
  }

  if (sample) {
    return (
      <main className="studio-message">
        {state.loadError ? <p role="alert">{state.loadError}</p> : <p role="status">Loading {sample.title}…</p>}
        <Link className="button" href="/">
          Back to samples
        </Link>
      </main>
    );
  }

  return (
    <main className="studio-message studio-message--wide">
      <Link href="/" className="brand theater__home">
        <span className="mark" aria-hidden="true">
          D
        </span>
        DataTheater
      </Link>
      <h1>Upload a spreadsheet</h1>
      <DropZone onFile={openFile} />
      <p>
        No file handy? <Link href="/">Play or download a sample</Link>.
      </p>
    </main>
  );
}
