import { countOf, formatNumber, listOf } from "../model/format";
import type { Insight, RecordId, TheaterModel } from "../model/types";

/**
 * A short reading of a moment with many insights. The caption shows the digest; the side panel
 * lists every insight. Nothing is combined: each line counts insights and cites their records.
 */

/** A moment with more insights than this gets a digest in the caption. */
export const INSIGHTS_LISTED = 4;

export interface DigestLine {
  key: string;
  text: string;
  recordIds: RecordId[];
  /** Set when the line is a single insight, so its button opens the calculation. */
  insightId?: string;
}

/** A comparison between consecutive periods, as opposed to "first recorded" or "several values". */
export function isChange(insight: Insight): boolean {
  return insight.rule === "weight_change" && typeof insight.values.delta === "number";
}

const kindRank = (i: Insight) => (isChange(i) ? 0 : i.rule === "first_recorded_link" ? 1 : 2);
const size = (i: Insight) => Math.abs(i.values.delta ?? 0);

/** Every insight in reading order: largest changes first, then connections first recorded here, then several values. */
export function rankInsights(insights: readonly Insight[]): Insight[] {
  return insights
    .map((insight, index) => ({ insight, index }))
    .sort((a, b) => kindRank(a.insight) - kindRank(b.insight) || size(b.insight) - size(a.insight) || a.index - b.index)
    .map((x) => x.insight);
}

/** The largest rise or fall. Ties go to the first in model order. */
function largest(changes: Insight[]): Insight | undefined {
  return changes.reduce<Insight | undefined>((best, i) => (best === undefined || size(i) > size(best) ? i : best), undefined);
}

/** Null when the moment's insights are few enough to list in full. */
export function insightDigest(model: TheaterModel, insights: readonly Insight[]): DigestLine[] | null {
  if (insights.length <= INSIGHTS_LISTED) return null;
  const moment = insights[0].moment;
  const now = model.moments[moment].time.label;
  const lines: DigestLine[] = [];

  const changes = insights.filter(isChange);
  if (changes.length > 0 && moment > 0) {
    const before = model.moments[moment - 1].time.label;
    const rose = changes.filter((i) => i.values.delta! > 0);
    const fell = changes.filter((i) => i.values.delta! < 0);
    const same = changes.length - rose.length - fell.length;
    const parts = [`${formatNumber(rose.length)} rose`, `${formatNumber(fell.length)} fell`];
    if (same > 0) parts.push(`${formatNumber(same)} stayed the same`);
    lines.push({
      key: "changes",
      text: `${countOf(changes.length, "connection has", "connections have")} one recorded value in both ${before} and ${now}: ${listOf(parts)}.`,
      recordIds: changes.flatMap((i) => i.recordIds),
    });
    for (const [key, label, pick] of [
      ["rise", "Largest rise", largest(rose)],
      ["fall", "Largest fall", largest(fell)],
    ] as const) {
      if (pick) lines.push({ key, text: `${label}: ${pick.caption}`, recordIds: pick.recordIds, insightId: pick.id });
    }
  }

  const first = insights.filter((i) => i.rule === "first_recorded_link");
  if (first.length > 0) {
    lines.push({
      key: "first",
      text: `${countOf(first.length, "connection is", "connections are")} first recorded here (${now}).`,
      recordIds: first.flatMap((i) => i.recordIds),
    });
  }

  const several = insights.filter((i) => i.rule === "weight_change" && !isChange(i));
  if (several.length > 0) {
    lines.push({
      key: "several",
      text: `${countOf(several.length, "connection has", "connections have")} several values in ${now}, so no change is calculated for ${several.length === 1 ? "it" : "them"}.`,
      recordIds: several.flatMap((i) => i.recordIds),
    });
  }
  return lines;
}
