import type { DatasetType, Entity, EntityId, Point } from "../model/types";

/** The stage coordinate system. The SVG scales this box; positions never depend on screen size. */
export const STAGE = { width: 1000, height: 600 } as const;

const round = (n: number) => Math.round(n * 10) / 10;

function rows(count: number, perRow: number, top: number, bottom: number, left: number, right: number): Point[] {
  const rowCount = Math.max(1, Math.ceil(count / perRow));
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / perRow);
    const inRow = Math.min(perRow, count - r * perRow);
    const col = i - r * perRow;
    const x = left + ((right - left) * (col + 0.5)) / inRow;
    const y = rowCount === 1 ? (top + bottom) / 2 : top + ((bottom - top) * r) / (rowCount - 1);
    points.push({ x: round(x), y: round(y) });
  }
  return points;
}

function ring(count: number): Point[] {
  const cx = STAGE.width / 2;
  const cy = 300;
  const rx = 340;
  const ry = 190;
  if (count === 1) return [{ x: cx, y: cy }];
  // Two figures face each other left and right; otherwise start at the top and go clockwise.
  const start = count === 2 ? Math.PI : -Math.PI / 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = start + (2 * Math.PI * i) / count;
    return { x: round(cx + rx * Math.cos(angle)), y: round(cy + ry * Math.sin(angle)) };
  });
}

/**
 * Deterministic positions, computed once per model from first-appearance order.
 * Events: actors in rows across the upper stage, context areas along the bottom.
 * Relationships and transactions: participants on an ellipse.
 */
export function computeLayout(type: DatasetType, entities: Entity[], contexts: Entity[]): Record<EntityId, Point> {
  const layout: Record<EntityId, Point> = {};
  if (type === "event") {
    rows(entities.length, 8, 150, 330, 80, 920).forEach((p, i) => (layout[entities[i].id] = p));
    rows(contexts.length, 6, 500, 560, 60, 940).forEach((p, i) => (layout[contexts[i].id] = p));
  } else {
    ring(entities.length).forEach((p, i) => (layout[entities[i].id] = p));
  }
  return layout;
}
