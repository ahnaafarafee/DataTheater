import type { EntityId, RecordId, TheaterModel } from "@/lib/datatheater/model/types";

/** What the side panel shows. `back` lets evidence return to the summary that opened it. */
export type InspectorTarget =
  | { kind: "entity"; id: EntityId }
  | { kind: "records"; title: string; recordIds: RecordId[]; back?: InspectorTarget };

export interface ViewState {
  /** Moment index. The only playback cursor. */
  cursor: number;
  playing: boolean;
  selection: EntityId | null;
  inspector: InspectorTarget | null;
}

export interface StudioState {
  theater: TheaterModel | null;
  loadError: string | null;
  view: ViewState;
}

export type StudioAction =
  | { type: "OPEN_THEATER"; model: TheaterModel }
  | { type: "LOAD_FAILED"; message: string }
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "NEXT" }
  | { type: "PREV" }
  | { type: "SEEK"; index: number }
  | { type: "REPLAY" }
  | { type: "SELECT_ENTITY"; id: EntityId }
  | { type: "OPEN_RECORDS"; title: string; recordIds: RecordId[] }
  | { type: "INSPECTOR_BACK" }
  | { type: "CLOSE_INSPECTOR" };

export const INITIAL_VIEW: ViewState = { cursor: 0, playing: false, selection: null, inspector: null };
export const INITIAL_STATE: StudioState = { theater: null, loadError: null, view: INITIAL_VIEW };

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
      // A new dataset clears cast selection, inspector, playback, and the cursor.
      return { theater: action.model, loadError: null, view: INITIAL_VIEW };
    case "LOAD_FAILED":
      // The previous theater, if any, stays available.
      return { ...state, loadError: action.message };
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
    case "OPEN_RECORDS": {
      const back = state.view.inspector?.kind === "entity" ? state.view.inspector : undefined;
      return withView(state, {
        inspector: { kind: "records", title: action.title, recordIds: action.recordIds, back },
        playing: false,
      });
    }
    case "INSPECTOR_BACK": {
      const current = state.view.inspector;
      return withView(state, { inspector: current?.kind === "records" ? (current.back ?? null) : null });
    }
    case "CLOSE_INSPECTOR":
      return withView(state, { inspector: null });
  }
}
