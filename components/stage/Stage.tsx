"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { linkCaption, observationSummary } from "@/lib/datatheater/adapters/relationship";
import { formatAmount } from "@/lib/datatheater/model/format";
import { LARGE_CAST, STAGE } from "@/lib/datatheater/layout/layout";
import { linkId } from "@/lib/datatheater/model/ids";
import type { Entity, EntityId, Link, Point, RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import { parcels } from "@/lib/datatheater/playback/focus";
import type { Frame, FrameLink } from "@/lib/datatheater/playback/frame";
import { legend } from "@/lib/datatheater/playback/legend";
import { emphasisFor, labelLengths, onStageFrame, type Emphasis } from "./declutter";
import Legend from "./Legend";
import { TRANSFER_STEP_S, TRANSFER_TRAVEL_S } from "./pacing";

/** Stage palette: mid-tone colors that read on the light stage. The engine picks an index deterministically from each entity id. */
const PALETTE = ["#e07856", "#3f9fd0", "#e3b23c", "#5fae80", "#d8668a", "#4f74b8", "#c4956a", "#97a83f"];

export function shortLabel(label: string, max = 16): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

function onActivate(handler: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handler();
    }
  };
}

interface Props {
  model: TheaterModel;
  frame: Frame;
  /** Participants to draw (all visible ones, or a large cast's scene). */
  drawn: EntityId[];
  /** Where each drawn participant and context area stands (see `focusEntities`). */
  positions: Record<EntityId, Point>;
  selection: EntityId | null;
  /** Too many lines to label them all (see `isBusyStage`). */
  busy: boolean;
  /** Name what each kind of mark means, under the drawing. The home page preview leaves it out. */
  showLegend?: boolean;
  onSelect: (id: EntityId) => void;
  onOpenRecords: (title: string, recordIds: RecordId[]) => void;
}

export default function Stage({ model, frame, drawn, positions, selection, busy, showLegend = false, onSelect, onOpenRecords }: Props) {
  const visible = new Set(drawn);
  const visibleContexts = new Set(frame.visibleContexts);
  const active = new Set(frame.activeEntities);
  const activeContexts = new Set(frame.activeContexts);
  const at = (id: EntityId) => positions[id];
  // A large cast's transfer or connection scene draws only active names, so spotlights would mark everyone.
  const spotlights = model.entities.length <= LARGE_CAST || model.type === "event";
  const idleTag = frame.cursor === null ? null : `no record in this ${model.type === "relationship" ? "period" : "moment"}`;

  const figures = model.entities.filter((e) => visible.has(e.id));
  const areas = model.contexts.filter((e) => visibleContexts.has(e.id));
  // Lines and parcels are drawn only between figures that are on stage; captions and lists keep them all.
  const onStage = onStageFrame(model, frame, drawn);
  // A busy stage drops line labels (hover, focus, or select a name to see them). The facts stay in captions and lists.
  const labelMax = labelLengths(positions, drawn, 1);
  const layer = { model, positions, drawn, busy, selection, onOpenRecords };

  return (
    <div className="stage">
      <svg
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        role="group"
        aria-label={`Stage showing ${figures.length} of ${model.entities.length} names`}
        className="stage__svg"
      >
        <defs>
          <pattern id="stage-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="12" cy="12" r="1.2" className="stage__dot" />
          </pattern>
          <marker
            id="stage-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerUnits="userSpaceOnUse"
            markerWidth="16"
            markerHeight="16"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" className="link__arrow" />
          </marker>
        </defs>

        {/* Backdrop: a plain canvas with a faint dot grid. Decorative only. */}
        <g aria-hidden="true">
          <rect width={STAGE.width} height={STAGE.height} className="stage__ground" />
          <rect width={STAGE.width} height={STAGE.height} fill="url(#stage-dots)" />
        </g>

        {/* A pool of light under whoever is active in this moment. */}
        <g aria-hidden="true">
          {figures
            .filter((e) => spotlights && active.has(e.id))
            .map((e) => {
              const p = at(e.id);
              return <ellipse key={`beam-${e.id}`} className="stage__beam" cx={p.x} cy={p.y + 46} rx={52} ry={13} />;
            })}
        </g>

        {/* Context areas (e.g. departments): highlighted only when a record at this moment names them. */}
        <g>
          {areas.map((c) => (
            <ContextArea
              key={c.id}
              entity={c}
              x={at(c.id).x}
              y={at(c.id).y}
              active={activeContexts.has(c.id)}
              selected={selection === c.id}
              onSelect={() => onSelect(c.id)}
            />
          ))}
        </g>

        {/* Connectors from actor to the context their record names, labeled with the exact action. */}
        <g aria-hidden="true">
          {frame.activities
            .filter((a) => a.actor && a.subject && visible.has(a.actor))
            .map((a) => {
              const emphasis = emphasisFor(busy, selection, [a.actor, a.subject]);
              const from = at(a.actor!);
              const to = at(a.subject!);
              // Start below the actor's name (and its "no record" tag), so the line never crosses the text.
              const startY = from.y + 100;
              const mid = { x: (from.x + to.x) / 2, y: (startY + to.y - 26) / 2 };
              return (
                <g key={`link-${a.id}`} className={`stage__connector${emphasisClass(emphasis)}`}>
                  <line x1={from.x} y1={startY} x2={to.x} y2={to.y - 26} />
                  <text x={mid.x} y={mid.y} className="stage__connector-label">
                    {shortLabel(a.action ?? "", 20)}
                  </text>
                </g>
              );
            })}
        </g>

        {/* Connections recorded in this frame's scope. */}
        <LinkLayer {...layer} frame={onStage} />

        {/* Transfers at this moment: a static trail and label carry the facts; the parcel is motion only. */}
        <TransferLayer {...layer} frame={onStage} />

        <g>
          {figures.map((e) => (
            <Figure
              key={e.id}
              entity={e}
              x={at(e.id).x}
              y={at(e.id).y}
              active={active.has(e.id)}
              selected={selection === e.id}
              idleTag={idleTag}
              labelMax={labelMax[e.id]}
              onSelect={() => onSelect(e.id)}
            />
          ))}
        </g>
      </svg>
      {showLegend && <Legend items={legend(model)} />}
    </div>
  );
}

const emphasisClass = (e: Emphasis) => (e === "normal" ? "" : ` is-${e}`);
type LayerProps = Pick<Props, "model" | "frame" | "positions" | "drawn" | "onOpenRecords" | "selection" | "busy">;
/** Figures stand at their layout point; lines attach at mid-body. */
const BODY_Y = 12;
/** Keep line ends clear of the figure so arrowheads stay visible. */
const END_PAD = 48;
/** Half-width of a link's click and tap area. */
const HIT = 12;

function LinkLayer({ model, frame, positions, busy, selection, onOpenRecords }: LayerProps) {
  if (frame.links.length === 0) return null;
  const byId = new Map(model.links.map((l) => [l.id, l]));
  const present = new Set(frame.links.map((l) => l.id));
  const maxWeight = Math.max(0, ...model.links.flatMap((l) => l.observations.map((o) => Math.abs(o.weight ?? 0))));
  return (
    <g>
      {frame.links.map((fl) => {
        const link = byId.get(fl.id)!;
        if (link.a === link.b) return null; // self-links stay in captions and evidence
        return (
          <LinkLine
            key={fl.id}
            model={model}
            link={link}
            frameLink={fl}
            from={positions[link.a]}
            to={positions[link.b]}
            // A→B and B→A both drawn: nudge each to its own side.
            offset={link.directed && present.has(linkId(link.b, link.a, true)) ? 8 : 0}
            maxWeight={maxWeight}
            emphasis={emphasisFor(busy, selection, [link.a, link.b])}
            firstHere={frame.cursor !== null && frame.cursor > 0 && Math.min(...link.observations.map((o) => o.moment ?? 0)) === frame.cursor}
            onOpen={() => onOpenRecords(linkCaption(model, link, fl.observations), fl.observations.map((o) => o.recordId))}
          />
        );
      })}
    </g>
  );
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ux: number;
  uy: number;
}

function segment(from: Point, to: Point, offset: number): Segment {
  const ax = from.x;
  const ay = from.y + BODY_Y;
  const bx = to.x;
  const by = to.y + BODY_Y;
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const nx = -uy * offset;
  const ny = ux * offset;
  return { x1: ax + ux * END_PAD + nx, y1: ay + uy * END_PAD + ny, x2: bx - ux * END_PAD + nx, y2: by - uy * END_PAD + ny, ux, uy };
}

/**
 * Clickable band around a segment. `plus` and `minus` are the widths on each side of the line
 * (along the normal (-uy, ux)), so the band can reach a label that sits off the line.
 */
function hitArea({ x1, y1, x2, y2, ux, uy }: Segment, plus = HIT, minus = HIT): string {
  return [
    [x1 - uy * plus, y1 + ux * plus],
    [x2 - uy * plus, y2 + ux * plus],
    [x2 + uy * minus, y2 - ux * minus],
    [x1 + uy * minus, y1 - ux * minus],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(" ");
}

function TransferLayer({ model, frame, positions, drawn, busy, selection, onOpenRecords }: LayerProps) {
  if (frame.transfers.length === 0) return null;
  const directions = new Set(frame.transfers.map((t) => `${t.from}→${t.to}`));
  const seen = new Map<string, number>();
  // Parcels leave in input order, one step apart, counting only the parcels drawn: a transfer left out
  // of a large-cast scene leaves no gap.
  const start = new Map(parcels(frame, drawn).map((t, i) => [t.id, i * TRANSFER_STEP_S]));
  return (
    <g>
      {frame.transfers.map((t) => {
        if (!t.from || !t.to || t.from === t.to) return null; // self-transfers stay in captions and totals
        const pair = `${t.from}→${t.to}`;
        const repeat = seen.get(pair) ?? 0;
        seen.set(pair, repeat + 1);
        const s = segment(positions[t.from], positions[t.to], directions.has(`${t.to}→${t.from}`) ? 9 : 0);
        const amount = formatAmount(t.amount ?? 0, t.unit);
        const side = directions.has(`${t.to}→${t.from}`) ? 1 : -1;
        // Labels sit clear of the parcel's path (half-height 12); repeated transfers between a pair stack them.
        const gap = 30 + repeat * 20;
        const mx = (s.x1 + s.x2) / 2 - s.uy * gap * side;
        const my = (s.y1 + s.y2) / 2 + s.ux * gap * side + (s.ux * side > 0 ? 6 : 0);
        const from = model.entities.find((e) => e.id === t.from)!.label;
        const to = model.entities.find((e) => e.id === t.to)!.label;
        const motion = {
          "--dx": `${s.x2 - s.x1}px`,
          "--dy": `${s.y2 - s.y1}px`,
          animationDelay: `${start.get(t.id) ?? 0}s`,
          animationDuration: `${TRANSFER_TRAVEL_S}s`,
        } as CSSProperties;
        return (
          <g
            key={t.id}
            className={`transfer${emphasisClass(emphasisFor(busy, selection, [t.from, t.to]))}`}
            role="button"
            tabIndex={0}
            aria-label={`${from} sent ${amount} to ${to}. Show record`}
            onClick={() => onOpenRecords(t.caption, [t.recordId])}
            onKeyDown={onActivate(() => onOpenRecords(t.caption, [t.recordId]))}
          >
            <title>{t.caption}</title>
            {/* The band covers the line and reaches the amount label, so either can be clicked. */}
            <polygon className="link__hit" points={side > 0 ? hitArea(s, gap + 10, HIT) : hitArea(s, HIT, gap + 10)} />
            <line className="transfer__trail" x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} markerEnd="url(#stage-arrow)" />
            <text className="link__label" x={mx} y={my}>
              {shortLabel(amount, 20)}
            </text>
            <g className="token" transform={`translate(${s.x1} ${s.y1})`} aria-hidden="true">
              <g className="token__mover" style={motion}>
                <rect x={-15} y={-12} width={30} height={24} rx={4} className="token__box" />
                <line x1={-15} y1={0} x2={15} y2={0} className="token__tape" />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}

interface LinkLineProps {
  model: TheaterModel;
  link: Link;
  frameLink: FrameLink;
  from: Point;
  to: Point;
  offset: number;
  maxWeight: number;
  emphasis: Emphasis;
  firstHere: boolean;
  onOpen: () => void;
}

function LinkLine({ model, link, frameLink, from, to, offset, maxWeight, emphasis, firstHere, onOpen }: LinkLineProps) {
  const seg = segment(from, to, offset);
  const { x1, y1, x2, y2, ux, uy } = seg;

  const single = frameLink.observations.length === 1 ? frameLink.observations[0].weight : null;
  const width = single !== null && maxWeight > 0 ? 2 + (6 * Math.abs(single)) / maxWeight : 2.5;
  const summary = observationSummary(model, frameLink.observations);
  const caption = linkCaption(model, link, frameLink.observations);
  // Label sits beside the midpoint, on the side away from the reverse link.
  const side = offset > 0 ? 1 : -1;
  const mx = (x1 + x2) / 2 - uy * 16 * side;
  const my = (y1 + y2) / 2 + ux * 16 * side;
  const spoken = link.directed ? caption.replace(" → ", " to ") : caption.replace(" — ", " and ");

  return (
    <g
      className={`link${emphasisClass(emphasis)}`}
      role="button"
      tabIndex={0}
      aria-label={`${spoken}${firstHere ? ", first recorded here" : ""}. Show records`}
      onClick={onOpen}
      onKeyDown={onActivate(onOpen)}
    >
      <title>{caption}</title>
      {/* A real hit area: a stroke alone gives a horizontal line a zero-height box. */}
      <polygon className="link__hit" points={hitArea(seg)} />
      <line
        className="link__line"
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        strokeWidth={width}
        markerEnd={link.directed ? "url(#stage-arrow)" : undefined}
      />
      {summary && (
        <text className="link__label" x={mx} y={my}>
          {shortLabel(summary, 24)}
        </text>
      )}
      {firstHere && (
        <text className="link__tag" x={mx} y={my + (summary ? 18 : 0)}>
          first recorded here
        </text>
      )}
    </g>
  );
}

interface FigureProps {
  entity: Entity;
  x: number;
  y: number;
  active: boolean;
  selected: boolean;
  /** Shown under a selected figure that has no record in this frame, e.g. "no record in this moment". */
  idleTag?: string | null;
  /** Longest label that fits beside the neighboring figures. */
  labelMax?: number;
  onSelect: () => void;
}

function Figure({ entity, x, y, active, selected, idleTag, labelMax, onSelect }: FigureProps) {
  const color = PALETTE[entity.style.palette];
  const idle = selected && !active && idleTag ? idleTag : null;
  const state = [active ? "active in this moment" : null, selected ? "selected" : null, idle].filter(Boolean).join(", ");
  return (
    <g
      className={`figure${active ? " is-active" : ""}${selected ? " is-selected" : ""}`}
      transform={`translate(${x} ${y})`}
      data-entity={entity.id}
      role="button"
      tabIndex={0}
      aria-label={`${entity.label}, ${entity.roleLabels.join(" and ")}${state ? `, ${state}` : ""}`}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={onActivate(onSelect)}
    >
      <title>{entity.label}</title>
      <ellipse className="figure__shadow" cy={46} rx={34} ry={9} />
      {/* Clear of the name below: the ring ends at y 52, the label starts near y 58. */}
      {selected && <circle className="figure__ring" cy={10} r={42} />}
      <path className="figure__body" d="M -24 44 Q -24 8 0 8 Q 24 8 24 44 Z" fill={color} />
      <circle className="figure__head" cy={-10} r={15} fill={color} />
      <text className="figure__label" y={72}>
        {shortLabel(entity.label, labelMax ?? 16)}
      </text>
      {idle && (
        <text className="figure__tag" y={92}>
          {idle}
        </text>
      )}
    </g>
  );
}

function ContextArea({ entity, x, y, active, selected, onSelect }: FigureProps) {
  return (
    <g
      className={`context${active ? " is-active" : ""}${selected ? " is-selected" : ""}`}
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      aria-label={`${entity.label}, ${entity.roleLabel}${active ? ", named in this moment" : ""}`}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={onActivate(onSelect)}
    >
      <title>{entity.label}</title>
      <rect x={-64} y={-24} width={128} height={48} rx={10} />
      <text className="context__label" y={5}>
        {shortLabel(entity.label, 15)}
      </text>
    </g>
  );
}
