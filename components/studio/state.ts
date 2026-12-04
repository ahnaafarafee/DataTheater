import type { SheetGrid } from "@/lib/datatheater/import";
import type { EntityId, Mapping, RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Side } from "@/lib/datatheater/playback/totals";
import { editExisting, failImport, startImport, withHeaderRow, withSheet, withSheets, type PendingImport } from "./importState";

/** What the side panel shows. `back` lets evidence return to the summary that opened it. */
export type InspectorTarget =
  | { kind: "entity"; id: EntityId }
  | { kind: "insight"; id: string; back?: InspectorTarget }
  /** Every insight at the current moment, largest changes first. */
  | { kind: "insights" }
  | { kind: "total"; id: EntityId; side: Side; unit: string | null; back?: InspectorTarget }
  | { kind: "records"; title: string; recordIds: RecordId[]; back?: InspectorTarget };

export interface ViewState {
  /** Moment index. The only playback cursor. */
  cursor: number;
  playing: boolean;
  selection: EntityId | null;
  inspector: InspectorTarget | null;
}

export interface StudioState {
  /** The last theater built successfully. A pending import never replaces it until it opens. */
  theater: TheaterModel | null;
  loadError: string | null;
  pending: PendingImport | null;
  /** In-app reduced motion. The OS setting is honored separately in CSS. Survives dataset changes. */
  reducedMotion: boolean;
  view: ViewState;
}

export type StudioAction =
  | { type: "OPEN_THEATER"; model: TheaterModel }
  | { type: "IMPORT_START"; token: number; fileName: string }
  | { type: "IMPORT_READ"; token: number; sheets: SheetGrid[] }
  | { type: "IMPORT_FAILED"; token: number; message: string }
  | { type: "CHOOSE_SHEET"; index: number }
  | { type: "BACK_TO_SHEETS" }
  | { type: "CHOOSE_HEADER_ROW"; index: number }
  | { type: "SET_MAPPING"; mapping: Mapping }
  | { type: "EDIT_MAPPING"; token: number }
  | { type: "CANCEL_IMPORT" }
  | { type: "LOAD_FAILED"; message: string }
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "NEXT" }
  | { type: "PREV" }
  | { type: "SEEK"; index: number }
  | { type: "REPLAY" }
  | { type: "SELECT_ENTITY"; id: EntityId }
  | { type: "OPEN_RECORDS"; title: string; recordIds: RecordId[] }
  | { type: "OPEN_INSIGHT"; id: string }
  | { type: "OPEN_INSIGHTS" }
  | { type: "OPEN_TOTAL"; id: EntityId; side: Side; unit: string | null }
  | { type: "SET_REDUCED_MOTION"; value: boolean }
  | { type: "INSPECTOR_BACK" }
  | { type: "CLOSE_INSPECTOR" };

export const INITIAL_VIEW: ViewState = { cursor: 0, playing: false, selection: null, inspector: null };
export const INITIAL_STATE: StudioState = { theater: null, loadError: null, pending: null, reducedMotion: false, view: INITIAL_VIEW };

function lastIndex(state: StudioState): number {
  return Math.max(0, (state.theater?.moments.length ?? 0) - 1);
}

function withView(state: StudioState, view: Partial<ViewState>): StudioState {
  return { ...state, view: { ...state.view, ...view } };
}

/** View state only. Nothing here changes model facts. */
export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  const last = lastIndex(state);
  const dated = (state.theater?.moments.length ?? 0) > 0;

  switch (action.type) {
    case "OPEN_THEATER":
      // A new dataset clears the import, cast selection, inspector, playback, and the cursor.
      return { ...state, theater: action.model, loadError: null, pending: null, view: INITIAL_VIEW };
    case "LOAD_FAILED":
      // The previous theater, if any, stays available.
      return { ...state, loadError: action.message };

    case "IMPORT_START":
      return { ...state, pending: startImport(action.token, action.fileName), view: { ...state.view, playing: false } };
    case "IMPORT_READ":
      if (state.pending?.token !== action.token) return state; // an older upload finished late
      return { ...state, pending: withSheets(state.pending, action.sheets) };
    case "IMPORT_FAILED":
      if (state.pending?.token !== action.token) return state;
      return { ...state, pending: failImport(state.pending, action.message) };
    case "CHOOSE_SHEET":
      if (!state.pending) return state;
      return { ...state, pending: withSheet(state.pending, action.index) };
    case "BACK_TO_SHEETS":
      if (!state.pending || state.pending.sheets.length < 2) return state;
      return { ...state, pending: { ...state.pending, step: "sheet" } };
    case "CHOOSE_HEADER_ROW":
      if (!state.pending?.grid) return state;
      return { ...state, pending: withHeaderRow(state.pending, state.pending.grid, action.index) };
    case "SET_MAPPING":
      if (!state.pending || state.pending.step !== "map") return state;
      return { ...state, pending: { ...state.pending, mapping: action.mapping } };
    case "EDIT_MAPPING":
      if (!state.theater) return state;
      return {
        ...state,
        pending: editExisting(action.token, state.theater.title, state.theater.table, state.theater.mapping),
        view: { ...state.view, playing: false },
      };
    case "CANCEL_IMPORT":
      return { ...state, pending: null };
    case "PLAY":
      if (!dated || last === 0) return state;
      return withView(state, {
        playing: true,
        cursor: state.view.cursor >= last ? 0 : state.view.cursor,
        inspector: null,
      });
    case "PAUSE":
      return withView(state, { playing: false });
    case "NEXT": {
      const cursor = Math.min(state.view.cursor + 1, last);
      // Playback ends on the last moment.
      return withView(state, { cursor, playing: state.view.playing && cursor < last });
    }
    case "PREV":
      return withView(state, { cursor: Math.max(0, state.view.cursor - 1), playing: false });
    case "SEEK":
      return withView(state, { cursor: Math.min(Math.max(0, Math.trunc(action.index)), last), playing: false });
    case "REPLAY":
      if (!dated) return state;
      return withView(state, { cursor: 0, playing: last > 0, inspector: null });
    case "SELECT_ENTITY":
      return withView(state, { selection: action.id, inspector: { kind: "entity", id: action.id }, playing: false });
    case "OPEN_INSIGHT": {
      // From the full list, Back returns to the list.
      const back = state.view.inspector?.kind === "insights" ? state.view.inspector : undefined;
      return withView(state, { inspector: back ? { kind: "insight", id: action.id, back } : { kind: "insight", id: action.id }, playing: false });
    }
    case "OPEN_INSIGHTS":
      return withView(state, { inspector: { kind: "insights" }, playing: false });
    case "OPEN_TOTAL": {
      const back = state.view.inspector?.kind === "entity" ? state.view.inspector : undefined;
      return withView(state, {
        inspector: { kind: "total", id: action.id, side: action.side, unit: action.unit, back },
        playing: false,
      });
    }
    case "SET_REDUCED_MOTION":
      return { ...state, reducedMotion: action.value };
    case "OPEN_RECORDS": {
      const current = state.view.inspector;
      const back = current && current.kind !== "records" && current.kind !== "total" ? current : undefined;
      return withView(state, {
        inspector: { kind: "records", title: action.title, recordIds: action.recordIds, back },
        playing: false,
      });
    }
    case "INSPECTOR_BACK": {
      const current = state.view.inspector;
      const back = current && "back" in current ? current.back : undefined;
      return withView(state, { inspector: back ?? null });
    }
    case "CLOSE_INSPECTOR":
      return withView(state, { inspector: null });
  }
}
