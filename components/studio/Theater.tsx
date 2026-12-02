"use client";

import Link from "next/link";
import { useMemo, type Dispatch } from "react";
import type { TheaterModel } from "@/lib/datatheater/model/types";
import { frame as buildFrame } from "@/lib/datatheater/playback/frame";
import CastList from "../evidence/CastList";
import FileButton from "../import/FileButton";
import Inspector from "../evidence/Inspector";
import Caption from "../playback/Caption";
import Controls from "../playback/Controls";
import Stage from "../stage/Stage";
import type { StudioAction, ViewState } from "./state";

interface Props {
  model: TheaterModel;
  view: ViewState;
  dispatch: Dispatch<StudioAction>;
  onFile: (file: File) => void;
  onEditMapping: () => void;
  reducedMotion: boolean;
  onReducedMotion: (value: boolean) => void;
}

export default function Theater({ model, view, dispatch, onFile, onEditMapping, reducedMotion, onReducedMotion }: Props) {
  const frame = useMemo(() => buildFrame(model, view.cursor), [model, view.cursor]);
  const select = (id: string) => dispatch({ type: "SELECT_ENTITY", id });

  return (
    <main className={`theater${reducedMotion ? " reduce-motion" : ""}`}>
      <header className="theater__bar">
        <Link href="/" className="theater__home">
          DataTheater
        </Link>
        <h1 className="theater__title">{model.title}</h1>
        <p className="theater__file">
          {model.table.file}
          {model.table.sheet ? ` · ${model.table.sheet}` : ""} · data stays in this tab
        </p>
        <div className="theater__bar-actions">
          <label className="motion-toggle">
            <input type="checkbox" checked={reducedMotion} onChange={(e) => onReducedMotion(e.target.checked)} />
            Reduce motion
          </label>
          <button type="button" className="button" onClick={onEditMapping}>
            Change mapping
          </button>
          <FileButton onFile={onFile} label="Open another file" />
        </div>
      </header>

      <div className="theater__main">
        <section className="theater__stage-column" aria-label="Stage and playback">
          <Stage
            model={model}
            frame={frame}
            selection={view.selection}
            onSelect={select}
            onOpenRecords={(title, recordIds) => dispatch({ type: "OPEN_RECORDS", title, recordIds })}
          />
          <p className="scope-label">{frame.scope}</p>
          <Caption
            model={model}
            frame={frame}
            onOpenRecords={(title, recordIds) => dispatch({ type: "OPEN_RECORDS", title, recordIds })}
            onOpenInsight={(id) => dispatch({ type: "OPEN_INSIGHT", id })}
          />
          {model.moments.length > 0 && <Controls model={model} view={view} dispatch={dispatch} />}
        </section>

        <aside className="theater__panel" aria-label="Details">
          {view.inspector ? (
            <Inspector model={model} view={view} dispatch={dispatch} />
          ) : (
            <CastList model={model} frame={frame} selection={view.selection} onSelect={select} />
          )}
        </aside>
      </div>
    </main>
  );
}
