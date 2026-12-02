import { formatAmount, formatNumber } from "../model/format";
import type { Entity, Insight, Link, Moment, Observation } from "../model/types";

interface RelationshipInput {
  links: Link[];
  moments: Moment[];
  entities: Entity[];
  weightMapped: boolean;
}

/** Round a percentage for display: at most one decimal. */
function pct(value: number): number {
  return Math.round(value * 10) / 10;
}

function signed(value: number): string {
  return value > 0 ? `+${formatNumber(value)}` : value < 0 ? `−${formatNumber(-value)}` : "0";
}

/**
 * Insight rules for dated relationships. Every insight lists the records it was computed from.
 * - first_recorded_link: a link's earliest period in this file (after the first period).
 * - weight_change: one observation in each of two consecutive periods, both with a weight.
 *   Several observations in a period are listed, never combined. A zero baseline gets no percentage.
 */
export function relationshipInsights({ links, moments, entities, weightMapped }: RelationshipInput): Insight[] {
  if (moments.length === 0) return [];
  const label = (id: string) => entities.find((e) => e.id === id)?.label ?? id;
  const name = (l: Link) => `${label(l.a)} ${l.directed ? "→" : "—"} ${label(l.b)}`;
  const insights: Insight[] = [];

  for (const link of links) {
    const byMoment = new Map<number, Observation[]>();
    for (const o of link.observations) {
      if (o.moment === null) continue;
      byMoment.set(o.moment, [...(byMoment.get(o.moment) ?? []), o]);
    }
    const first = Math.min(...byMoment.keys());

    if (first > 0) {
      const obs = byMoment.get(first)!;
      insights.push({
        id: `first:${link.id}`,
        rule: "first_recorded_link",
        moment: first,
        caption: `${name(link)} first recorded here (${moments[first].time.label}).`,
        scope: `Earliest period in this file with a record of this link. Earlier periods have none.`,
        values: {},
        arithmetic: [],
        recordIds: obs.map((o) => o.recordId),
      });
    }

    if (!weightMapped) continue;
    for (const [m, later] of byMoment) {
      if (later.length > 1) {
        const values = later.map((o) => (o.weight === null ? "not recorded" : formatAmount(o.weight, o.unit)));
        insights.push({
          id: `several:${link.id}:${m}`,
          rule: "weight_change",
          moment: m,
          caption: `${name(link)} has ${later.length} recorded values in ${moments[m].time.label} (${values.join(", ")}). They are not combined, so no change is calculated.`,
          scope: `Observations in ${moments[m].time.label}`,
          values: {},
          arithmetic: [],
          recordIds: later.map((o) => o.recordId),
        });
        continue;
      }
      const earlierObs = byMoment.get(m - 1);
      if (!earlierObs || earlierObs.length !== 1) continue; // missing is unknown; several are not combined
      const [e] = earlierObs;
      const [l] = later;
      if (e.weight === null || l.weight === null || e.unit !== l.unit) continue;

      const delta = l.weight - e.weight;
      const unit = l.unit;
      const arithmetic = [`${formatNumber(l.weight)} − ${formatNumber(e.weight)} = ${formatNumber(delta)}`];
      let percent: number | null = null;
      if (e.weight !== 0) {
        percent = pct((delta / e.weight) * 100);
        arithmetic.push(`${formatNumber(delta)} ÷ ${formatNumber(e.weight)} × 100 = ${formatNumber(percent)}%`);
      } else {
        arithmetic.push("The earlier value is 0, so no percentage is calculated.");
      }
      const verb = delta > 0 ? "rose" : delta < 0 ? "fell" : "stayed";
      const change =
        delta === 0
          ? `at ${formatAmount(l.weight, unit)}`
          : `from ${formatNumber(e.weight)} to ${formatAmount(l.weight, unit)} (${signed(delta)}${percent !== null ? `, ${signed(percent)}%` : ""})`;
      insights.push({
        id: `change:${link.id}:${m}`,
        rule: "weight_change",
        moment: m,
        caption: `${name(link)} ${verb} ${change} between ${moments[m - 1].time.label} and ${moments[m].time.label}.`,
        scope: `Recorded values in ${moments[m - 1].time.label} and ${moments[m].time.label}, one record each`,
        values: { earlier: e.weight, later: l.weight, delta, pct: percent },
        arithmetic,
        recordIds: [e.recordId, l.recordId],
      });
    }
  }
  return insights.sort((a, b) => a.moment - b.moment);
}
