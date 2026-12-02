"use client";

import type { KeyboardEvent } from "react";
import { STAGE } from "@/lib/datatheater/layout/layout";
import type { Entity, EntityId, TheaterModel } from "@/lib/datatheater/model/types";
import type { Frame } from "@/lib/datatheater/playback/frame";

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
  selection: EntityId | null;
  onSelect: (id: EntityId) => void;
}

export default function Stage({ model, frame, selection, onSelect }: Props) {
  const visible = new Set(frame.visibleEntities);
  const visibleContexts = new Set(frame.visibleContexts);
  const active = new Set(frame.activeEntities);
  const activeContexts = new Set(frame.activeContexts);
  const at = (id: EntityId) => model.layout[id];

  const figures = model.entities.filter((e) => visible.has(e.id));
  const areas = model.contexts.filter((e) => visibleContexts.has(e.id));

  return (
    <div className="stage">
      <svg
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        role="group"
        aria-label={`Stage showing ${figures.length} of ${model.entities.length} characters`}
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

        <g>
          {figures.map((e) => (
            <Figure
              key={e.id}
              entity={e}
              x={at(e.id).x}
              y={at(e.id).y}
              active={active.has(e.id)}
              selected={selection === e.id}
              onSelect={() => onSelect(e.id)}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

interface FigureProps {
  entity: Entity;
  x: number;
  y: number;
  active: boolean;
  selected: boolean;
  onSelect: () => void;
}

function Figure({ entity, x, y, active, selected, onSelect }: FigureProps) {
  const color = PALETTE[entity.style.palette];
  const state = [active ? "active in this moment" : null, selected ? "selected" : null].filter(Boolean).join(", ");
  return (
    <g
      className={`figure${active ? " is-active" : ""}${selected ? " is-selected" : ""}`}
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      aria-label={`${entity.label}, ${entity.roleLabel}${state ? `, ${state}` : ""}`}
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
        {shortLabel(entity.label)}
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
