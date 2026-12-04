import { LARGE_CAST } from "../layout/layout";
import { quoted } from "../model/format";
import type { Role, TheaterModel } from "../model/types";

/** The stage's visual grammar for one model, in the file's own column names. */
export type LegendMark = "figure" | "area" | "connector" | "spotlight" | "line" | "arrow" | "weight" | "trail" | "parcel";

export interface LegendItem {
  mark: LegendMark;
  text: string;
}

export function legend(model: TheaterModel): LegendItem[] {
  const header = (role: Role) => {
    const column = model.mapping.roles[role];
    return column === undefined ? "" : quoted(model.table.columns[column].display);
  };
  const dated = model.moments.length > 0;
  const now = model.moments[0]?.time.precision === "year" ? "in this year" : "on this date";
  // A large cast's transfer or connection scene draws only active names, so it has no spotlights.
  const spotlights = dated && (model.type === "event" || model.entities.length <= LARGE_CAST);
  const items: LegendItem[] = [];

  if (model.type === "event") {
    items.push({ mark: "figure", text: `A name in ${header("actor")}` });
    if (model.mapping.roles.subject !== undefined) {
      items.push({ mark: "area", text: `A value in ${header("subject")}` }, { mark: "connector", text: `The ${header("action")} that links them` });
    }
    if (spotlights) items.push({ mark: "spotlight", text: `Named ${now}` });
    return items;
  }

  if (model.type === "transaction") {
    items.push(
      { mark: "figure", text: `A name in ${header("sender")} or ${header("receiver")}` },
      { mark: "trail", text: `A transfer from ${header("sender")} to ${header("receiver")}, labeled with its ${header("amount")}` },
      { mark: "parcel", text: "The same transfer, moving" },
    );
    if (spotlights) items.push({ mark: "spotlight", text: `Sent or received ${now}` });
    return items;
  }

  items.push({ mark: "figure", text: `A name in ${header("source")} or ${header("target")}` });
  items.push(
    model.mapping.directed
      ? { mark: "arrow", text: `A connection from ${header("source")} to ${header("target")}` }
      : { mark: "line", text: "A connection, with no direction" },
  );
  if (model.mapping.roles.weight !== undefined) items.push({ mark: "weight", text: `Thicker: a larger ${header("weight")} value` });
  if (spotlights) items.push({ mark: "spotlight", text: `Has a connection ${now}` });
  return items;
}
