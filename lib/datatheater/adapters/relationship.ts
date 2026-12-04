import { computeLayout } from "../layout/layout";
import { EntityRegistry } from "../model/entities";
import { formatAmount } from "../model/format";
import { linkId } from "../model/ids";
import { buildTimeline } from "../model/timeline";
import type { EntityId, Link, LinkId, TheaterModel, ValidRow } from "../model/types";
import { relationshipInsights } from "../insights/rules";
import type { AdapterInput, AdapterOutput } from "./types";

/**
 * Source + target (+ optional period, weight, direction) → connections.
 * With a period, each moment shows only that period's observations. Without one,
 * there are no moments: the network is shown at once, with no invented chronology.
 */
export function buildRelationshipTheater({ table, mapping, rows }: AdapterInput): AdapterOutput {
  const directed = mapping.directed ?? false;
  const unit = mapping.unit?.text.trim() || undefined;
  const header = (role: "source" | "target") => table.columns[mapping.roles[role]!].display;
  const dated = mapping.roles.period !== undefined;

  const timeline = dated ? buildTimeline(rows, (r) => `o:${r.recordId}`) : null;
  const ordered: ValidRow[] = timeline ? timeline.ordered : rows;

  const participants = new EntityRegistry();
  const links = new Map<LinkId, Link>();
  for (const row of ordered) {
    const moment = timeline ? timeline.placement.get(row.recordId)!.moment : null;
    const source = participants.add("participant", row.text.source!, header("source"), moment, row.recordId);
    const target = participants.add("participant", row.text.target!, header("target"), moment, row.recordId);
    const id = linkId(source, target, directed);
    let link = links.get(id);
    if (!link) {
      const [a, b] = directed || source <= target ? [source, target] : [target, source];
      link = { id, a, b, directed, observations: [] };
      links.set(id, link);
    }
    link.observations.push({
      recordId: row.recordId,
      moment,
      weight: mapping.roles.weight === undefined ? null : (row.num.weight ?? null),
      // A currency symbol written with the weight is that observation's unit.
      ...((row.symbol ?? unit) ? { unit: row.symbol ?? unit } : {}),
    });
  }

  const entities = participants.list();
  const linkList = [...links.values()];
  const moments = timeline?.moments ?? [];
  return {
    entities,
    contexts: [],
    links: linkList,
    events: [],
    moments,
    insights: relationshipInsights({ links: linkList, moments, entities, weightMapped: mapping.roles.weight !== undefined }),
    layout: computeLayout("relationship", entities, []),
  };
}

function labelOf(model: Pick<TheaterModel, "entities">, id: EntityId): string {
  return model.entities.find((e) => e.id === id)?.label ?? id;
}

/** "Bangladesh → Germany" or "Harbor Works — Lumen Labs". */
export function linkName(model: Pick<TheaterModel, "entities">, link: Pick<Link, "a" | "b" | "directed">): string {
  return `${labelOf(model, link.a)} ${link.directed ? "→" : "—"} ${labelOf(model, link.b)}`;
}

/** What a link's observations in one frame say, without combining anything the file does not combine. */
export function observationSummary(
  model: Pick<TheaterModel, "mapping">,
  observations: { weight: number | null; unit?: string }[],
): string | null {
  const weightMapped = model.mapping.roles.weight !== undefined;
  if (observations.length > 1) {
    if (!weightMapped) return `${observations.length} records`;
    const values = observations.map((o) => (o.weight === null ? "not recorded" : formatAmount(o.weight, o.unit)));
    return `${observations.length} records: ${values.join(", ")}`;
  }
  if (!weightMapped) return null;
  const [o] = observations;
  return o.weight === null ? "weight not recorded" : formatAmount(o.weight, o.unit);
}

export function linkCaption(
  model: Pick<TheaterModel, "entities" | "mapping">,
  link: Pick<Link, "a" | "b" | "directed">,
  observations: { weight: number | null; unit?: string }[],
): string {
  const summary = observationSummary(model, observations);
  return summary ? `${linkName(model, link)} · ${summary}` : linkName(model, link);
}
