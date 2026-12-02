"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { linkCaption, observationSummary } from "@/lib/datatheater/adapters/relationship";
import { formatAmount } from "@/lib/datatheater/model/format";
import { LARGE_CAST, STAGE } from "@/lib/datatheater/layout/layout";
import { linkId } from "@/lib/datatheater/model/ids";
import type { Entity, EntityId, Link, Point, RecordId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame, FrameLink } from "@/lib/datatheater/playback/frame";

/** Stage palette. The engine picks an index deterministically from each entity id. */
const PALETTE = ["#e8875b", "#6cb7c9", "#d9b44a", "#a98bd6", "#7cc08a", "#e07a9b", "#8fa3e0", "#c9a27c"];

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
  /** Participants to draw (all visible ones, or a focused subset for large casts). */
  drawn: EntityId[];
  selection: EntityId | null;
  onSelect: (id: EntityId) => void;
  onOpenRecords: (title: string, recordIds: RecordId[]) => void;
}

export default function Stage({ model, frame, drawn, selection, onSelect, onOpenRecords }: Props) {
  const visible = new Set(drawn);
  const visibleContexts = new Set(frame.visibleContexts);
  const active = new Set(frame.activeEntities);
  const activeContexts = new Set(frame.activeContexts);
  const at = (id: EntityId) => model.layout[id];
  const small = model.entities.length > LARGE_CAST;

  const figures = model.entities.filter((e) => visible.has(e.id));
  const areas = model.contexts.filter((e) => visibleContexts.has(e.id));
  // Lines and parcels are drawn only between figures that are on stage; captions and lists keep them all.
  const onStage: Frame = {
    ...frame,
    links: frame.links.filter((fl) => {
      const link = model.links.find((l) => l.id === fl.id);
      return link !== undefined && visible.has(link.a) && visible.has(link.b);
    }),
    transfers: frame.transfers.filter((t) => t.from !== undefined && t.to !== undefined && visible.has(t.from) && visible.has(t.to)),
  };

  return (
    <div className="stage">
      <svg
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        role="group"
        aria-label={`Stage showing ${figures.length} of ${model.entities.length} names`}
        className="stage__svg"
      >
        <defs>
          <radialGradient id="stage-wash" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#3a2a24" />
            <stop offset="100%" stopColor="#120d10" />
          </radialGradient>
          <linearGradient id="stage-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffe2a8" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#ffe2a8" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id="stage-curtain" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4a0f18" />
            <stop offset="100%" stopColor="#7a1c28" />
          </linearGradient>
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

        {/* Backdrop and proscenium. Decorative only. */}
        <g aria-hidden="true">
          <rect width={STAGE.width} height={STAGE.height} fill="url(#stage-wash)" />
          <ellipse cx={500} cy={600} rx={520} ry={120} fill="#2a1d18" opacity={0.7} />
          <path d="M0 0 H34 C30 200 40 420 22 600 H0 Z" fill="url(#stage-curtain)" />
          <path d="M1000 0 H966 C970 200 960 420 978 600 H1000 Z" fill="url(#stage-curtain)" />
          <path
            d="M0 0 H1000 V26 Q975 46 950 26 Q925 46 900 26 Q875 46 850 26 Q825 46 800 26 Q775 46 750 26 Q725 46 700 26 Q675 46 650 26 Q625 46 600 26 Q575 46 550 26 Q525 46 500 26 Q475 46 450 26 Q425 46 400 26 Q375 46 350 26 Q325 46 300 26 Q275 46 250 26 Q225 46 200 26 Q175 46 150 26 Q125 46 100 26 Q75 46 50 26 Q25 46 0 26 Z"
            fill="#5e1520"
          />
        </g>

        {/* Spotlights on whoever is active in this moment. */}
        <g aria-hidden="true">
          {figures
            .filter((e) => active.has(e.id))
            .map((e) => {
              const p = at(e.id);
              return (
                <polygon
                  key={`beam-${e.id}`}
                  className="stage__beam"
                  points={`${p.x - 26},30 ${p.x + 26},30 ${p.x + 70},${p.y + 48} ${p.x - 70},${p.y + 48}`}
                  fill="url(#stage-beam)"
                />
              );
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
              const from = at(a.actor!);
              const to = at(a.subject!);
              const mid = { x: (from.x + to.x) / 2, y: (from.y + 48 + to.y - 26) / 2 };
              return (
                <g key={`link-${a.id}`} className="stage__connector">
                  <line x1={from.x} y1={from.y + 48} x2={to.x} y2={to.y - 26} />
                  <text x={mid.x} y={mid.y} className="stage__connector-label">
                    {shortLabel(a.action ?? "", 20)}
                  </text>
                </g>
              );
            })}
        </g>

        {/* Connections recorded in this frame's scope. */}
        <LinkLayer model={model} frame={onStage} onOpenRecords={onOpenRecords} />

        {/* Transfers at this moment: a static trail and label carry the facts; the parcel is motion only. */}
        <TransferLayer model={model} frame={onStage} onOpenRecords={onOpenRecords} />

        <g>
          {figures.map((e) => (
            <Figure
              key={e.id}
              entity={e}
              x={at(e.id).x}
              y={at(e.id).y}
              active={active.has(e.id)}
              selected={selection === e.id}
              small={small}
              onSelect={() => onSelect(e.id)}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

/** Figures stand at their layout point; lines attach at mid-body. */
const BODY_Y = 12;
/** Keep line ends clear of the figure so arrowheads stay visible. */
const END_PAD = 48;
/** Half-width of a link's click and tap area. */
const HIT = 12;

function LinkLayer({ model, frame, onOpenRecords }: Pick<Props, "model" | "frame" | "onOpenRecords">) {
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
            from={model.layout[link.a]}
            to={model.layout[link.b]}
            // A→B and B→A both drawn: nudge each to its own side.
            offset={link.directed && present.has(linkId(link.b, link.a, true)) ? 8 : 0}
            maxWeight={maxWeight}
            firstHere={frame.cursor !== null && frame.cursor > 0 && Math.min(...link.observations.map((o) => o.moment ?? 0)) === frame.cursor}
            onOpen={() => onOpenRecords(linkCaption(model, link, fl.observations), fl.observations.map((o) => o.recordId))}
          />
        );
      })}
    </g>
  );
}

/** Seconds between parcels that share a moment, and each parcel's travel time. Kept in step with the studio's pacing. */
export const TRANSFER_STEP_S = 0.7;
const TRANSFER_TRAVEL_S = 0.9;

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

function TransferLayer({ model, frame, onOpenRecords }: Pick<Props, "model" | "frame" | "onOpenRecords">) {
  if (frame.transfers.length === 0) return null;
  const directions = new Set(frame.transfers.map((t) => `${t.from}→${t.to}`));
  const seen = new Map<string, number>();
  return (
    <g>
      {frame.transfers.map((t) => {
        if (!t.from || !t.to || t.from === t.to) return null; // self-transfers stay in captions and totals
        const pair = `${t.from}→${t.to}`;
        const repeat = seen.get(pair) ?? 0;
        seen.set(pair, repeat + 1);
        const s = segment(model.layout[t.from], model.layout[t.to], directions.has(`${t.to}→${t.from}`) ? 9 : 0);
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
          animationDelay: `${t.order * TRANSFER_STEP_S}s`,
          animationDuration: `${TRANSFER_TRAVEL_S}s`,
        } as CSSProperties;
        return (
          <g
            key={t.id}
            className="transfer"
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
  firstHere: boolean;
  onOpen: () => void;
}

function LinkLine({ model, link, frameLink, from, to, offset, maxWeight, firstHere, onOpen }: LinkLineProps) {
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
      className="link"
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
  /** Large casts draw smaller figures on a denser grid. */
  small?: boolean;
  onSelect: () => void;
}

function Figure({ entity, x, y, active, selected, small, onSelect }: FigureProps) {
  const color = PALETTE[entity.style.palette];
  const state = [active ? "active in this moment" : null, selected ? "selected" : null].filter(Boolean).join(", ");
  return (
    <g
      className={`figure${active ? " is-active" : ""}${selected ? " is-selected" : ""}`}
      transform={`translate(${x} ${y})${small ? " scale(0.62)" : ""}`}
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
      {selected && <circle className="figure__ring" cy={14} r={46} />}
      <path className="figure__body" d="M -24 44 Q -24 8 0 8 Q 24 8 24 44 Z" fill={color} />
      <circle className="figure__head" cy={-10} r={15} fill={color} />
      <text className="figure__label" y={72}>
        {shortLabel(entity.label, small ? 12 : 16)}
      </text>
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
