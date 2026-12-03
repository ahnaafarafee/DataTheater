import type { EntityId, Point, TheaterModel } from "../model/types";
import { LARGE_CAST, rows } from "./layout";

/**
 * Positions for one large-cast scene. A cast above LARGE_CAST cannot give every name a readable
 * fixed seat, so each moment is arranged from what it draws: the same model, names, and lines
 * always give the same positions. Small casts keep the model's fixed layout.
 */

/** One line the scene draws. For events, `to` is a context area. */
export interface SceneEdge {
  from: EntityId;
  to: EntityId;
  directed: boolean;
}

/** Figure centers stay inside this box, so heads, name labels, and the curtains never meet. */
export const SCENE_BOX = { left: 115, right: 885, top: 90, bottom: 505 } as const;
/** Center-to-center distance between steps of a flow, and between figures stacked in one step. */
export const SCENE_COL = 250;
export const SCENE_ROW = 125;
/** Steps in one band before a long flow wraps back on itself. 4 steps fit the box width. */
const MAX_COLS = 4;
/** Space between wrapped bands of one group (the line between them runs straight down), and between rows of separate groups. */
const BAND_GAP = 190;
const SHELF_GAP = SCENE_ROW;
/** Space between separate groups side by side: room for a name label. */
const GROUP_GAP = 190;

const round = (n: number) => Math.round(n * 10) / 10;

export interface SceneLayout {
  positions: Record<EntityId, Point>;
  /** False when the scene only fit by squeezing figures closer than their labels need. */
  fits: boolean;
}

export function scenePositions(model: TheaterModel, drawn: EntityId[], edges: SceneEdge[]): SceneLayout {
  if (model.entities.length <= LARGE_CAST) return { positions: model.layout, fits: true };
  const positions: Record<EntityId, Point> = {};
  for (const c of model.contexts) positions[c.id] = model.layout[c.id];
  if (model.type === "event") {
    Object.assign(positions, actorScene(model, drawn, edges));
    return { positions, fits: drawn.length <= 2 * ACTORS_PER_ROW };
  }
  const flow = flowScene(drawn, edges);
  Object.assign(positions, flow.positions);
  return { positions, fits: flow.fits };
}

/** Actors per row in an event scene: fewer than the fixed layout's 8, so full names fit. */
const ACTORS_PER_ROW = 5;

/** Event actors in rows, each placed toward the context areas its records name, so connectors rarely cross. */
function actorScene(model: TheaterModel, drawn: EntityId[], edges: SceneEdge[]): Record<EntityId, Point> {
  const xs = new Map<EntityId, number[]>();
  for (const e of edges) {
    const p = model.layout[e.to];
    if (p) xs.set(e.from, [...(xs.get(e.from) ?? []), p.x]);
  }
  const key = (id: EntityId) => {
    const v = xs.get(id);
    return v ? v.reduce((a, b) => a + b, 0) / v.length : Infinity;
  };
  const order = drawn.map((id, i) => ({ id, i, k: key(id) })).sort((a, b) => a.k - b.k || a.i - b.i);
  const out: Record<EntityId, Point> = {};
  rows(order.length, ACTORS_PER_ROW, 150, 330, 80, 920).forEach((p, i) => (out[order[i].id] = p));
  return out;
}

interface Group {
  nodes: EntityId[];
  local: Map<EntityId, Point>;
  width: number;
  height: number;
  order: number;
}

/**
 * Participants as left-to-right flows: each connected group is layered so lines run from one step to
 * the next (senders before receivers when the data has direction), long flows wrap back, and groups are
 * packed in rows across the stage.
 */
function flowScene(drawn: EntityId[], edges: SceneEdge[]): SceneLayout {
  const inScene = new Set(drawn);
  const lines = edges.filter((e) => e.from !== e.to && inScene.has(e.from) && inScene.has(e.to));
  const groups = components(drawn, lines).map((nodes, order) => layoutGroup(nodes, lines, order));
  return pack(groups);
}

function components(nodes: EntityId[], lines: SceneEdge[]): EntityId[][] {
  const near = new Map<EntityId, EntityId[]>(nodes.map((id) => [id, []]));
  for (const e of lines) {
    near.get(e.from)!.push(e.to);
    near.get(e.to)!.push(e.from);
  }
  const seen = new Set<EntityId>();
  const out: EntityId[][] = [];
  for (const start of nodes) {
    if (seen.has(start)) continue;
    const group: EntityId[] = [];
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const id = queue.shift()!;
      group.push(id);
      for (const n of near.get(id)!) {
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    out.push(group);
  }
  return out;
}

/** Step index for each node: longest path over the lines, with cycles broken where they close. */
function steps(nodes: EntityId[], lines: SceneEdge[]): { step: Map<EntityId, number>; preds: Map<EntityId, EntityId[]>; succs: Map<EntityId, EntityId[]> } {
  // Undirected lines point from the name reached first (nodes are in breadth-first order).
  const rank = new Map(nodes.map((id, i) => [id, i]));
  const out = new Map<EntityId, EntityId[]>(nodes.map((id) => [id, []]));
  for (const e of lines) {
    if (!rank.has(e.from)) continue;
    const [a, b] = e.directed || rank.get(e.from)! < rank.get(e.to)! ? [e.from, e.to] : [e.to, e.from];
    if (!out.get(a)!.includes(b)) out.get(a)!.push(b);
  }
  // Depth-first search in node order; a line back to a node still on the path closes a cycle and is dropped.
  const state = new Map<EntityId, 1 | 2>();
  const post: EntityId[] = [];
  const preds = new Map<EntityId, EntityId[]>(nodes.map((id) => [id, []]));
  const succs = new Map<EntityId, EntityId[]>(nodes.map((id) => [id, []]));
  const visit = (id: EntityId) => {
    state.set(id, 1);
    for (const n of out.get(id)!) {
      if (state.get(n) === 1) continue;
      succs.get(id)!.push(n);
      preds.get(n)!.push(id);
      if (!state.has(n)) visit(n);
    }
    state.set(id, 2);
    post.push(id);
  };
  for (const id of nodes) if (!state.has(id)) visit(id);

  const step = new Map<EntityId, number>();
  for (const id of post.reverse()) step.set(id, Math.max(0, ...preds.get(id)!.map((p) => step.get(p)! + 1)));
  // A name that only sends stands one step before its nearest receiver, not at the far left.
  for (const id of nodes) {
    if (preds.get(id)!.length === 0 && succs.get(id)!.length > 0) {
      step.set(id, Math.max(0, Math.min(...succs.get(id)!.map((s) => step.get(s)!)) - 1));
    }
  }
  return { step, preds, succs };
}

/** Half-axes of the ellipse a radial group uses: wide enough for labels, short enough for the box. */
const RADIAL = { rx: 300, ry: 185 };

/** The name with the most lines at the center and everyone else around it, for a group too tall to stack. */
function radialGroup(nodes: EntityId[], lines: SceneEdge[], order: number): Group {
  const degree = (id: EntityId) => lines.filter((e) => e.from === id || e.to === id).length;
  const hub = nodes.reduce((best, id) => (degree(id) > degree(best) ? id : best), nodes[0]);
  const ring = nodes.filter((id) => id !== hub);
  const local = new Map<EntityId, Point>([[hub, { x: RADIAL.rx, y: RADIAL.ry }]]);
  // Start half a step past the top, so no spoke is straight up or down (the shortest direction).
  const start = -Math.PI / 2 + Math.PI / ring.length;
  ring.forEach((id, i) => {
    const angle = start + (2 * Math.PI * i) / ring.length;
    local.set(id, { x: RADIAL.rx + RADIAL.rx * Math.cos(angle), y: RADIAL.ry + RADIAL.ry * Math.sin(angle) });
  });
  return { nodes, local, width: 2 * RADIAL.rx, height: 2 * RADIAL.ry, order };
}

/**
 * One name in every line of the group (a hub): senders to its left, receivers to its right, and the
 * longer side evened out across both, so a busy name takes half the height of a single stacked column.
 */
function starGroup(hub: EntityId, nodes: EntityId[], lines: SceneEdge[], order: number): Group {
  const left: EntityId[] = [];
  const right: EntityId[] = [];
  for (const id of nodes) {
    if (id !== hub) (lines.some((e) => e.from === id && e.to === hub && e.directed) ? left : right).push(id);
  }
  while (left.length - right.length > 1) right.push(left.pop()!);
  while (right.length - left.length > 1) left.push(right.shift()!);
  const height = (Math.max(left.length, right.length) - 1) * SCENE_ROW;
  const stack = (names: EntityId[], x: number) =>
    names.map((id, i) => [id, { x, y: height / 2 + (i - (names.length - 1) / 2) * SCENE_ROW }] as const);
  const local = new Map<EntityId, Point>([[hub, { x: SCENE_COL, y: height / 2 }], ...stack(left, 0), ...stack(right, 2 * SCENE_COL)]);
  return { nodes, local, width: 2 * SCENE_COL, height, order };
}

/** Taller than this many names in one step, a group is drawn as a star or a ring instead. */
const MAX_STACK = 3;

function layoutGroup(nodes: EntityId[], allLines: SceneEdge[], order: number): Group {
  const inGroup = new Set(nodes);
  const lines = allLines.filter((e) => inGroup.has(e.from));
  const { step, preds, succs } = steps(nodes, lines);
  const count = Math.max(...nodes.map((id) => step.get(id)!)) + 1;
  const columns: EntityId[][] = Array.from({ length: count }, () => []);
  for (const id of nodes) columns[step.get(id)!].push(id);
  if (Math.max(...columns.map((c) => c.length)) > MAX_STACK) {
    const hub = nodes.find((id) => lines.every((e) => e.from === id || e.to === id));
    return hub ? starGroup(hub, nodes, lines, order) : radialGroup(nodes, lines, order);
  }

  // Order each step by the average place of its neighbors in the step before (then after) to reduce crossings.
  const place = new Map<EntityId, number>();
  const measure = () => columns.forEach((col) => col.forEach((id, i) => place.set(id, i - (col.length - 1) / 2)));
  const sortBy = (col: EntityId[], near: Map<EntityId, EntityId[]>) => {
    const key = (id: EntityId) => {
      const n = near.get(id)!;
      return n.length === 0 ? place.get(id)! : n.reduce((a, b) => a + place.get(b)!, 0) / n.length;
    };
    col.sort((a, b) => key(a) - key(b));
  };
  measure();
  for (let pass = 0; pass < 3; pass++) {
    for (let s = 1; s < count; s++) {
      sortBy(columns[s], preds);
      measure();
    }
    for (let s = count - 2; s >= 0; s--) {
      sortBy(columns[s], succs);
      measure();
    }
  }

  // One more step than MAX_COLS still fits across the box with slightly shorter lines; longer flows wrap.
  const boxWidth = SCENE_BOX.right - SCENE_BOX.left;
  const perBand = count === MAX_COLS + 1 ? count : MAX_COLS;
  const col = Math.min(SCENE_COL, boxWidth / (perBand - 1));
  // Bands of `perBand` steps; every other band runs right to left so a wrapped flow continues below its end.
  const bands = Math.ceil(count / perBand);
  const half = Array.from({ length: bands }, (_, b) =>
    (Math.max(...columns.slice(b * perBand, (b + 1) * perBand).map((c) => c.length)) - 1) * (SCENE_ROW / 2),
  );
  const center: number[] = [];
  half.forEach((h, b) => center.push(b === 0 ? h : center[b - 1] + half[b - 1] + BAND_GAP + h));

  const local = new Map<EntityId, Point>();
  columns.forEach((names, s) => {
    const band = Math.floor(s / perBand);
    const inBand = s % perBand;
    const x = (band % 2 === 0 ? inBand : perBand - 1 - inBand) * col;
    names.forEach((id, i) => local.set(id, { x, y: center[band] + (i - (names.length - 1) / 2) * SCENE_ROW }));
  });
  const points = [...local.values()];
  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  for (const [id, p] of local) local.set(id, { x: p.x - minX, y: p.y - minY });
  return {
    nodes,
    local,
    width: Math.max(...points.map((p) => p.x)) - minX,
    height: Math.max(...points.map((p) => p.y)) - minY,
    order,
  };
}

interface Placed {
  group: Group;
  x: number;
  y: number;
  /** Footprint including the gap kept to the right of and below the group. */
  w: number;
  h: number;
}

/**
 * Bottom-left packing: largest groups first, each at the highest then leftmost free spot, so small
 * groups fill the space beside a tall one. The result is centered, and squeezed only if it still overflows.
 */
function pack(groups: Group[]): SceneLayout {
  // Every footprint carries a trailing gap, so the box gets the same allowance.
  const width = SCENE_BOX.right - SCENE_BOX.left + GROUP_GAP;
  const height = SCENE_BOX.bottom - SCENE_BOX.top + SHELF_GAP;
  const sorted = [...groups].sort((a, b) => b.height - a.height || b.width - a.width || a.order - b.order);
  const placed: Placed[] = [];
  const hits = (x: number, y: number, w: number, h: number) =>
    placed.some((p) => x < p.x + p.w && p.x < x + w && y < p.y + p.h && p.y < y + h);
  for (const group of sorted) {
    const w = group.width + GROUP_GAP;
    const h = group.height + SHELF_GAP;
    const xs = [0, ...placed.map((p) => p.x + p.w)];
    const ys = [0, ...placed.map((p) => p.y + p.h)];
    const spots = ys.flatMap((y) => xs.map((x) => ({ x, y }))).sort((a, b) => a.y - b.y || a.x - b.x);
    const fits = (s: { x: number; y: number }) => s.x + w <= Math.max(width, w) && !hits(s.x, s.y, w, h);
    // Inside the box if possible; otherwise the first free spot below, and the whole scene is squeezed.
    const spot = spots.find((s) => fits(s) && s.y + h <= height) ?? spots.find(fits)!;
    placed.push({ group, ...spot, w, h });
  }

  const usedW = Math.max(...placed.map((p) => p.x + p.w)) - GROUP_GAP;
  const usedH = Math.max(...placed.map((p) => p.y + p.h)) - SHELF_GAP;
  const boxW = width - GROUP_GAP;
  const boxH = height - SHELF_GAP;
  const scaleX = usedW > boxW ? boxW / usedW : 1;
  const scaleY = usedH > boxH ? boxH / usedH : 1;
  const left = SCENE_BOX.left + (boxW - usedW * scaleX) / 2;
  const top = SCENE_BOX.top + (boxH - usedH * scaleY) / 2;
  const positions: Record<EntityId, Point> = {};
  for (const { group, x, y } of placed) {
    for (const [id, p] of group.local) positions[id] = { x: round(left + (x + p.x) * scaleX), y: round(top + (y + p.y) * scaleY) };
  }
  return { positions, fits: scaleX === 1 && scaleY === 1 };
}
