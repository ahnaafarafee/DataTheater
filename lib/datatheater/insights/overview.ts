import { linkName } from "../adapters/relationship";
import { countOf, formatAmount, formatNumber, listOf, quoted } from "../model/format";
import type { EntityId, Issue, Link, RecordId, Role, StageEvent, TheaterModel } from "../model/types";

/**
 * A short written description of the whole file. It states counts and leaders that the records
 * show, never a judgment, and every fact lists the records it was counted from.
 */

/** A button that opens the records behind a fact, or behind one part of it. */
export interface OverviewLink {
  /** Button text when the link names a group, e.g. "USD · 1,751". Otherwise the usual "Show N records". */
  label?: string;
  /** Heading of the records view. */
  title: string;
  recordIds: RecordId[];
}

export interface OverviewFact {
  key: string;
  text: string;
  links: OverviewLink[];
  /** The one moment the fact is about, so the reader can go there. */
  moment?: number;
}

export interface Overview {
  facts: OverviewFact[];
  /** Review flags from validation, with their records. They never block. */
  checks: OverviewFact[];
  /** Review flags not listed here. The mapping screen lists them all. */
  moreChecks: number;
}

/** A "most" fact names at most this many tied leaders. */
const MAX_TIED = 3;
/** Review flags listed in the overview. */
export const CHECKS_SHOWN = 5;

interface Context {
  model: TheaterModel;
  /** Every record in timeline order (file order when undated). */
  all: RecordId[];
  label: (id: EntityId) => string;
  /** Display name of the column mapped to a role. */
  header: (role: Role) => string | null;
  /** Record ids without repeats, in timeline order. */
  order: (ids: Iterable<RecordId>) => RecordId[];
}

function context(model: TheaterModel): Context {
  const labels = new Map<EntityId, string>([...model.entities, ...model.contexts].map((e) => [e.id, e.label]));
  const all =
    model.moments.length > 0
      ? model.moments.flatMap((m) => m.recordIds)
      : model.links.flatMap((l) => l.observations.map((o) => o.recordId)).sort((a, b) => model.recordIndex[a] - model.recordIndex[b]);
  const rank = new Map(all.map((id, i) => [id, i]));
  return {
    model,
    all,
    label: (id) => labels.get(id) ?? id,
    header: (role) => {
      const column = model.mapping.roles[role];
      return column === undefined ? null : model.table.columns[column].display;
    },
    order: (ids) => [...new Set(ids)].sort((a, b) => (rank.get(a) ?? all.length) - (rank.get(b) ?? all.length)),
  };
}

/** Group items by key. Keys and items keep first-seen order. An undefined key is skipped. */
function groupBy<K, T>(items: readonly T[], keyOf: (item: T) => K | undefined): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === undefined) continue;
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * The keys with the largest group, in first-seen order. None when the largest group has one member,
 * when more than MAX_TIED keys share it, or when every key ties (then no one stands out).
 */
function leaders<K, T>(groups: Map<K, T[]>): { keys: K[]; count: number } | null {
  let count = 0;
  for (const items of groups.values()) count = Math.max(count, items.length);
  if (count < 2) return null;
  const keys = [...groups].filter(([, items]) => items.length === count).map(([key]) => key);
  if (keys.length > MAX_TIED || (groups.size > 1 && keys.length === groups.size)) return null;
  return { keys, count };
}

const each = (keys: readonly unknown[]) => (keys.length > 1 ? " each" : "");
const ids = (events: readonly StageEvent[]) => events.map((e) => e.recordId);

/** "in 2025" or "on Jan 5, 2026". */
function at(model: TheaterModel, moment: number): string {
  const { time } = model.moments[moment];
  return `${time.precision === "year" ? "in" : "on"} ${time.label}`;
}

/** "on 591 dates from Jan 22, 2024 to Mar 28, 2026", "in 12 years from 2014 to 2025", or "on Jan 1, 2026". */
function span(model: TheaterModel): string {
  const { moments } = model;
  if (moments.length === 1) return at(model, 0);
  const first = moments[0].time;
  const last = moments[moments.length - 1].time;
  const years = first.precision === "year";
  return `${years ? "in" : "on"} ${countOf(moments.length, years ? "year" : "date", years ? "years" : "dates")} from ${first.label} to ${last.label}`;
}

function allLink(c: Context, title: string): OverviewLink {
  const n = c.all.length;
  return { label: n === 1 ? "Show the record" : `Show all ${formatNumber(n)} records`, title, recordIds: c.all };
}

/** The date (or year) with the most records, if one stands out. */
function busiestFact(c: Context, one: string, many: string): OverviewFact | null {
  const { model } = c;
  if (model.moments.length < 2) return null;
  const byMoment = new Map<number, RecordId[]>(model.moments.map((m) => [m.index, m.recordIds]));
  const top = leaders(byMoment);
  if (!top) return null;
  const years = model.moments[0].time.precision === "year";
  const several = top.keys.length > 1;
  const when = listOf(top.keys.map((i) => model.moments[i].time.label));
  const noun = years ? (several ? "Busiest years" : "Busiest year") : several ? "Busiest dates" : "Busiest date";
  return {
    key: "busiest",
    text: `${noun}: ${when} (${countOf(top.count, one, many)}${each(top.keys)}).`,
    links: [{ title: `Records ${years ? "in" : "on"} ${when}`, recordIds: top.keys.flatMap((i) => byMoment.get(i)!) }],
    ...(several ? {} : { moment: top.keys[0] }),
  };
}

/** "The “Activity” column has 15 different values. The most frequent is “Presented” (128 records)." */
function valuesFact(c: Context, key: string, header: string, groups: Map<string, StageEvent[]>, show: (value: string) => string): OverviewFact[] {
  const column = quoted(header);
  if (groups.size === 1) {
    const [[only, events]] = groups;
    // With a single record, "one value" says nothing the first sentence does not.
    if (events.length < 2) return [];
    const text = `The ${column} column has one value: ${show(only)} (${countOf(events.length, "record", "records")}).`;
    return [{ key, text, links: [{ title: `${column}: ${show(only)}`, recordIds: c.order(ids(events)) }] }];
  }
  const top = leaders(groups);
  if (!top) return [];
  const values = listOf(top.keys.map(show));
  return [
    {
      key,
      text: `The ${column} column has ${formatNumber(groups.size)} different values. The most frequent ${top.keys.length > 1 ? "are" : "is"} ${values} (${countOf(top.count, "record", "records")}${each(top.keys)}).`,
      links: [{ title: `${column}: ${values}`, recordIds: c.order(top.keys.flatMap((k) => ids(groups.get(k)!))) }],
    },
  ];
}

function eventFacts(c: Context): OverviewFact[] {
  const { model } = c;
  const events = model.events;
  const facts: OverviewFact[] = [
    {
      key: "scope",
      text: `${countOf(events.length, "activity", "activities")} by ${countOf(model.entities.length, "name", "names")} in ${quoted(c.header("actor")!)}, ${span(model)}.`,
      links: [allLink(c, "All activities")],
    },
    ...valuesFact(c, "actions", c.header("action")!, groupBy(events, (e) => e.action), quoted),
  ];

  const subject = c.header("subject");
  if (subject) {
    facts.push(...valuesFact(c, "subjects", subject, groupBy(events, (e) => e.subject), c.label));
    const blank = ids(events.filter((e) => e.subject === undefined));
    if (blank.length > 0) {
      facts.push({
        key: "subjects-blank",
        text: `${countOf(blank.length, "record leaves", "records leave")} ${quoted(subject)} blank.`,
        links: [{ title: `Records with no ${quoted(subject)}`, recordIds: blank }],
      });
    }
  }

  const byActor = groupBy(events, (e) => e.actor);
  const top = leaders(byActor);
  if (top) {
    const names = listOf(top.keys.map(c.label));
    facts.push({
      key: "actors",
      text: `Most activities: ${names} (${formatNumber(top.count)}${each(top.keys)}).`,
      links: [{ title: `Activities by ${names}`, recordIds: c.order(top.keys.flatMap((k) => ids(byActor.get(k)!))) }],
    });
  }
  const busy = busiestFact(c, "activity", "activities");
  if (busy) facts.push(busy);
  return facts;
}

/** One unit for every transfer: say which, and where it came from. */
function unitSentence(model: TheaterModel, unit: string | null): string {
  if (unit === null) return "No unit is recorded, so amounts are plain numbers.";
  if (model.mapping.roles.unit !== undefined) return `All amounts are in ${unit}.`;
  if (model.events.every((e) => e.unitWritten)) return `All amounts are in ${unit}, as written with each amount.`;
  return model.mapping.unit?.origin === "header"
    ? `All amounts are in ${unit}, a unit taken from the column header.`
    : `All amounts are in ${unit}, the unit entered in the mapping.`;
}

/** Several units: name them, largest group first, with a link to each group. */
function unitsFact(units: Map<string | null, StageEvent[]>): OverviewFact {
  // Sorting is stable, so groups of equal size keep first-seen order.
  const groups = [...units].sort((a, b) => b[1].length - a[1].length);
  const named = groups.flatMap(([unit]) => (unit === null ? [] : [unit]));
  const none = units.get(null)?.length ?? 0;
  const text =
    named.length === 1
      ? `${countOf(units.get(named[0])!.length, "transfer is", "transfers are")} in ${named[0]}, and ${countOf(none, "has", "have")} no unit recorded. They are never added together.`
      : `Amounts use ${formatNumber(named.length)} units (${listOf(named)})${none > 0 ? `, and ${countOf(none, "transfer has", "transfers have")} no unit` : ""}. Different units are never added together.`;
  return {
    key: "units",
    text,
    links: groups.map(([unit, events]) => ({
      label: `${unit ?? "No unit"} · ${formatNumber(events.length)}`,
      title: unit === null ? "Transfers with no unit recorded" : `Transfers in ${unit}`,
      recordIds: ids(events),
    })),
  };
}

function transactionFacts(c: Context): OverviewFact[] {
  const { model } = c;
  const transfers = model.events;
  const units = groupBy(transfers, (e) => e.unit ?? null);
  const scope = `${countOf(transfers.length, "transfer", "transfers")} among ${countOf(model.entities.length, "name", "names")}, ${span(model)}.`;
  const facts: OverviewFact[] =
    units.size === 1
      ? [{ key: "scope", text: `${scope} ${unitSentence(model, [...units.keys()][0])}`, links: [allLink(c, "All transfers")] }]
      : [{ key: "scope", text: scope, links: [allLink(c, "All transfers")] }, unitsFact(units)];

  // Counts of transfers, not sums: amounts in different units cannot be compared.
  for (const side of ["received", "sent"] as const) {
    const bySide = groupBy(transfers, (e) => (side === "received" ? e.to : e.from));
    const top = leaders(bySide);
    if (!top) continue;
    const names = listOf(top.keys.map(c.label));
    facts.push({
      key: `most-${side}`,
      text: `Most transfers ${side}: ${names} (${formatNumber(top.count)}${each(top.keys)}).`,
      links: [{ title: `Transfers ${side} by ${names}`, recordIds: c.order(top.keys.flatMap((k) => ids(bySide.get(k)!))) }],
    });
  }
  const busy = busiestFact(c, "transfer", "transfers");
  if (busy) facts.push(busy);
  return facts;
}

function relationshipFacts(c: Context): OverviewFact[] {
  const { model } = c;
  const scope = `${countOf(c.all.length, "record describes", "records describe")} ${countOf(model.links.length, "connection", "connections")} between ${countOf(model.entities.length, "name", "names")}`;
  const facts: OverviewFact[] = [
    {
      key: "scope",
      text: model.moments.length > 0 ? `${scope}, ${span(model)}.` : `${scope}. The file has no dates, so the whole network is shown at once.`,
      links: [allLink(c, "All records")],
    },
  ];

  if (model.moments.length > 1) {
    const last = model.moments.length - 1;
    const linksAt = (m: number) => model.links.filter((l) => l.observations.some((o) => o.moment === m)).length;
    facts.push({
      key: "first-last",
      text: `The file records ${countOf(linksAt(0), "connection", "connections")} ${at(model, 0)} and ${formatNumber(linksAt(last))} ${at(model, last)}.`,
      links: [model.moments[0], model.moments[last]].map((m) => ({
        label: `${m.time.label} · ${countOf(m.recordIds.length, "record", "records")}`,
        title: `Records ${at(model, m.index)}`,
        recordIds: [...m.recordIds],
      })),
    });
  }

  // Each link counts once for each of its ends.
  const byName = new Map<EntityId, Link[]>(model.entities.map((e) => [e.id, []]));
  for (const link of model.links) for (const id of new Set([link.a, link.b])) byName.get(id)?.push(link);
  const top = leaders(byName);
  if (top) {
    const names = listOf(top.keys.map(c.label));
    const links = new Set(top.keys.flatMap((k) => byName.get(k)!));
    facts.push({
      key: "most-connected",
      text: `Most connected: ${names} (${countOf(top.count, "connection", "connections")}${each(top.keys)}).`,
      links: [{ title: `Connections of ${names}`, recordIds: c.order([...links].flatMap((l) => l.observations.map((o) => o.recordId))) }],
    });
  }

  const weight = c.header("weight");
  if (weight) {
    const observed = model.links.flatMap((link) => link.observations.map((o) => ({ link, o })));
    const weighted = observed.filter((x) => x.o.weight !== null);
    if (weighted.length > 1) {
      const max = weighted.reduce((m, x) => Math.max(m, x.o.weight!), -Infinity);
      const largest = weighted.filter((x) => x.o.weight === max);
      if (largest.length === 1) {
        const [{ link, o }] = largest;
        const name = linkName(model, link);
        facts.push({
          key: "largest",
          text: `Largest recorded value: ${name}, ${formatAmount(max, o.unit)}${o.moment === null ? "" : ` ${at(model, o.moment)}`}.`,
          links: [{ title: `${name} · ${formatAmount(max, o.unit)}`, recordIds: [o.recordId] }],
          ...(o.moment === null ? {} : { moment: o.moment }),
        });
      } else if (largest.length <= MAX_TIED) {
        const amount = formatAmount(max, largest[0].o.unit);
        facts.push({
          key: "largest",
          text: `Largest recorded value: ${amount}, in ${countOf(largest.length, "record", "records")}.`,
          links: [{ title: `Records of ${amount}`, recordIds: c.order(largest.map((x) => x.o.recordId)) }],
        });
      }
    }
    const missing = observed.filter((x) => x.o.weight === null).map((x) => x.o.recordId);
    if (missing.length > 0) {
      facts.push({
        key: "missing",
        text: `${countOf(missing.length, "record has", "records have")} no ${quoted(weight)} value, shown as “not recorded” rather than 0.`,
        links: [{ title: `Records with no ${quoted(weight)} value`, recordIds: c.order(missing) }],
      });
    }
  }
  return facts;
}

/** A review flag as a sentence, with the records it concerns. */
function checkFact(c: Context, issue: Issue, index: number): OverviewFact {
  const records = issue.recordIds ?? (issue.recordId ? [issue.recordId] : []);
  const message = issue.message.charAt(0).toUpperCase() + issue.message.slice(1);
  return {
    key: `check-${index}`,
    text: `${message} ${issue.fix}`,
    links: records.length > 0 ? [{ title: "Records to check", recordIds: c.order(records) }] : [],
  };
}

/** The file in a few sentences. Deterministic: the same model always gives the same overview. */
export function overview(model: TheaterModel): Overview {
  const c = context(model);
  const facts = model.type === "event" ? eventFacts(c) : model.type === "transaction" ? transactionFacts(c) : relationshipFacts(c);
  return {
    facts,
    checks: model.reviews.slice(0, CHECKS_SHOWN).map((issue, i) => checkFact(c, issue, i)),
    moreChecks: Math.max(0, model.reviews.length - CHECKS_SHOWN),
  };
}
