"use client";

import Link from "next/link";
import type { Dispatch } from "react";
import { buildTheater } from "@/lib/datatheater/build";
import DropZone from "../import/DropZone";
import HeaderRowPicker from "../import/HeaderRowPicker";
import SheetPicker from "../import/SheetPicker";
import TablePreview from "../import/TablePreview";
import MappingPanel from "../mapping/MappingPanel";
import type { PendingImport } from "./importState";
import type { StudioAction } from "./state";

interface Props {
  pending: PendingImport;
  hasTheater: boolean;
  dispatch: Dispatch<StudioAction>;
  onFile: (file: File) => void;
}

export default function ImportFlow({ pending, hasTheater, dispatch, onFile }: Props) {
  const sheet = pending.sheetIndex !== null ? pending.sheets[pending.sheetIndex] : undefined;
  const back = hasTheater && (
    <button type="button" className="button" onClick={() => dispatch({ type: "CANCEL_IMPORT" })}>
      ← Back to the current theater
    </button>
  );

  return (
    <main className="import">
      <header className="import__bar">
        <Link href="/" className="brand theater__home">
          <span className="mark" aria-hidden="true">
            D
          </span>
          DataTheater
        </Link>
        <h1 className="import__title">
          {pending.fileName}
          {sheet && pending.sheets.length > 1 ? ` · ${sheet.name}` : ""}
        </h1>
        <p className="muted">Data stays in this tab.</p>
        <div className="import__bar-actions">{back}</div>
      </header>

      {pending.step === "reading" && <p role="status">Reading {pending.fileName}…</p>}

      {pending.step === "error" && (
        <div className="import__error">
          <p role="alert" className="notice notice--error">
            {pending.error}
          </p>
          {hasTheater && <p className="muted">The theater you had open is still available.</p>}
          <DropZone onFile={onFile} />
        </div>
      )}

      {pending.step === "sheet" && (
        <SheetPicker sheets={pending.sheets} onChoose={(index) => dispatch({ type: "CHOOSE_SHEET", index })} />
      )}

      {pending.step === "map" && pending.table && pending.profile && pending.mapping && (
        <div className="import__map">
          <section className="import__controls" aria-label="Mapping">
            <h2>Understand the table</h2>
            {pending.sheets.length > 1 && (
              <button type="button" className="link-button" onClick={() => dispatch({ type: "BACK_TO_SHEETS" })}>
                Choose a different worksheet
              </button>
            )}
            {pending.grid && pending.headerRow !== null && (
              <HeaderRowPicker
                grid={pending.grid}
                headerRow={pending.headerRow}
                onChoose={(index) => dispatch({ type: "CHOOSE_HEADER_ROW", index })}
              />
            )}
            <MappingPanel
              table={pending.table}
              profile={pending.profile}
              mapping={pending.mapping}
              suggested={pending.suggested}
              onChange={(mapping) => dispatch({ type: "SET_MAPPING", mapping })}
              onOpen={() => {
                const result = buildTheater(pending.title, pending.table!, pending.mapping!);
                if (result.ok) dispatch({ type: "OPEN_THEATER", model: result.model });
              }}
            />
          </section>
          <section className="import__preview" aria-label="Preview">
            <h2>Preview</h2>
            <TablePreview table={pending.table} mapping={pending.mapping} />
            <p className="muted">Columns you don’t assign stay visible in the evidence for each record.</p>
          </section>
        </div>
      )}
    </main>
  );
}
