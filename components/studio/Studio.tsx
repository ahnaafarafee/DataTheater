"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { buildTheater } from "@/lib/datatheater/build";
import { checkFileSize, ImportError, readSpreadsheet } from "@/lib/datatheater/import";
import { gridToTable } from "@/lib/datatheater/import/table";
import { findLargerSample, findSample, type LargerSample, type Sample } from "@/lib/datatheater/samples";
import DropZone from "../import/DropZone";
import { holdMs } from "../stage/pacing";
import ImportFlow from "./ImportFlow";
import { INITIAL_STATE, studioReducer, type StudioAction } from "./state";
import Theater from "./Theater";

/** A larger sample has no mapping. Fetched as a File, it takes the upload path from here on. */
async function fetchAsFile(sample: LargerSample): Promise<File> {
  const response = await fetch(sample.path);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new File([await response.blob()], sample.fileName, { type: "text/csv" });
}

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

/**
 * Every fresh visit starts from its URL: "Upload a spreadsheet" shows the upload screen and a sample
 * link opens that sample from its first moment, even if another theater was open earlier in the tab.
 * Next.js keeps visited routes mounted, so the workspace is keyed by the router's bfcacheId. It changes
 * on link and push navigations and stays the same for browser back and forward, which still return to
 * the theater the user left.
 */
export default function Studio() {
  const { bfcacheId } = useRouter();
  // The in-app reduced-motion choice is a preference, not part of one visit, so each new workspace starts with it.
  const [reducedMotion, setReducedMotion] = useState(false);
  return <Workspace key={bfcacheId} initialReducedMotion={reducedMotion} onReducedMotion={setReducedMotion} />;
}

interface WorkspaceProps {
  initialReducedMotion: boolean;
  onReducedMotion: (value: boolean) => void;
}

function Workspace({ initialReducedMotion, onReducedMotion }: WorkspaceProps) {
  const params = useSearchParams();
  const sample = findSample(params.get("sample"));
  const larger = sample ? undefined : findLargerSample(params.get("file"));
  const [state, dispatch] = useReducer(studioReducer, initialReducedMotion, (value) => ({ ...INITIAL_STATE, reducedMotion: value }));
  const { playing, cursor, selection } = state.view;
  const tokens = useRef(0);
  // Back and forward show a kept workspace again and re-run its effects; load each sample once per workspace.
  const loadedSample = useRef<string | null>(null);
  const loadedFile = useRef<string | null>(null);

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
  // A moment with several transfers stays up long enough for each parcel the stage draws to arrive.
  useEffect(() => {
    if (!playing || !state.theater) return;
    const timer = setTimeout(() => dispatch({ type: "NEXT" }), holdMs(state.theater, cursor, selection));
    return () => clearTimeout(timer);
  }, [playing, cursor, selection, state.theater]);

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

  // A larger sample opens exactly like an upload: size check, reader, then the mapping screen with the
  // profiler's suggestion. Nothing about it is preset.
  useEffect(() => {
    if (!larger || loadedFile.current === larger.id) return;
    let cancelled = false;
    fetchAsFile(larger).then(
      (file) => {
        if (cancelled) return;
        loadedFile.current = larger.id;
        openFile(file);
      },
      () => {
        if (!cancelled) dispatch({ type: "LOAD_FAILED", message: `${larger.fileName} could not be loaded.` });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [larger, openFile]);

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
        onReducedMotion={(value) => {
          dispatch({ type: "SET_REDUCED_MOTION", value });
          onReducedMotion(value);
        }}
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

  if (larger) {
    return (
      <main className="studio-message">
        {state.loadError ? <p role="alert">{state.loadError}</p> : <p role="status">Loading {larger.fileName}…</p>}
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
