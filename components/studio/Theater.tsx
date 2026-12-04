"use client";

import Link from "next/link";
import { useMemo, useState, type Dispatch } from "react";
import type { RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import { focusEntities } from "@/lib/datatheater/playback/focus";
import { frame as buildFrame } from "@/lib/datatheater/playback/frame";
import CastList from "../evidence/CastList";
import EventList from "../evidence/EventList";
import Inspector from "../evidence/Inspector";
import Overview from "../evidence/Overview";
import FileButton from "../import/FileButton";
import Caption from "../playback/Caption";
import Controls from "../playback/Controls";
import { isBusyStage } from "../stage/declutter";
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

type Tab = "overview" | "cast" | "events";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "cast", label: "Cast" },
  { id: "events", label: "Event list" },
];

export default function Theater({ model, view, dispatch, onFile, onEditMapping, reducedMotion, onReducedMotion }: Props) {
  const frame = useMemo(() => buildFrame(model, view.cursor), [model, view.cursor]);
  const focus = useMemo(() => focusEntities(model, frame, view.selection), [model, frame, view.selection]);
  const busy = useMemo(() => isBusyStage(model, focus.stage, focus.drawn), [model, focus.stage, focus.drawn]);
  const lineNoun = model.type === "relationship" ? "connections" : "records";
  // Each newly opened file starts on its overview; the chosen tab is remembered per model.
  const [panel, setPanel] = useState<{ model: TheaterModel; tab: Tab }>({ model, tab: "overview" });
  const tab = panel.model === model ? panel.tab : "overview";
  const setTab = (next: Tab) => setPanel({ model, tab: next });
  const select = (id: string) => dispatch({ type: "SELECT_ENTITY", id });
  const openRecords = (title: string, recordIds: RecordId[]) => dispatch({ type: "OPEN_RECORDS", title, recordIds });

  return (
    <main className={`theater${reducedMotion ? " reduce-motion" : ""}${view.inspector ? " has-sheet" : ""}`}>
      <header className="theater__bar">
        <Link href="/" className="brand theater__home">
          <span className="mark" aria-hidden="true">
            D
          </span>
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
            frame={focus.stage}
            drawn={focus.drawn}
            positions={focus.positions}
            selection={view.selection}
            busy={busy}
            showLegend
            onSelect={select}
            onOpenRecords={openRecords}
          />
          <p className="scope-label">
            {frame.scope}
            {focus.partial && (
              <span className="scope-label__focus">
                {" "}
                · Showing {focus.drawn.length} of {focus.visible} names
                {focus.lines.shown < focus.lines.total
                  ? ` and ${focus.lines.shown} of ${focus.lines.total} ${lineNoun}. Select a name to put its ${lineNoun} first.`
                  : `. Find anyone in the cast list to focus them.`}
              </span>
            )}
            {busy && (
              <span className="scope-label__focus">
                {" "}
                · {view.selection ? "Values shown for the selected name only." : "Busy moment: select a name or point at a line to see its values."}
              </span>
            )}
          </p>
          {model.moments.length > 0 && <Controls model={model} view={view} dispatch={dispatch} />}
          <Caption
            model={model}
            frame={frame}
            onOpenRecords={openRecords}
            onOpenInsight={(id) => dispatch({ type: "OPEN_INSIGHT", id })}
            onOpenInsights={() => dispatch({ type: "OPEN_INSIGHTS" })}
          />
        </section>

        <aside className={`theater__panel${view.inspector ? " has-inspector" : ""}`} aria-label="Details">
          {view.inspector ? (
            <Inspector model={model} view={view} dispatch={dispatch} />
          ) : (
            <>
              <div className="tabs" role="group" aria-label="Panel view">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`tab${tab === t.id ? " is-current" : ""}`}
                    aria-pressed={tab === t.id}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {tab === "overview" ? (
                <Overview model={model} onOpenRecords={openRecords} onSeek={(index) => dispatch({ type: "SEEK", index })} />
              ) : tab === "cast" ? (
                <CastList model={model} frame={frame} selection={view.selection} onSelect={select} />
              ) : (
                <EventList model={model} cursor={view.cursor} onSeek={(index) => dispatch({ type: "SEEK", index })} onOpenRecords={openRecords} />
              )}
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
