// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Where each point's label goes, so it covers no other
// label, marker or path line — shared by the 2-D plan and the 3-D view. Lines keep a clearance.

/**
 * POINT LABELS THAT DO NOT SIT ON THINGS (2026-12-05, the owner: "labels must
 * not physically overlap the rest of the visual in ways that are unclear").
 *
 * Until then a point's label was drawn in one fixed place — right of the dot
 * in 2-D, centred over the sphere in 3-D — so the path to the next point ran
 * through "P1 · 0.40 m", the drone's D sat on "P3 · 0.60 m · END", and from
 * above the 3-D label covered its own point.
 *
 * Now each label is tried in eight places round its point (right first, then
 * the diagonals, above and below, then the left side) and goes where it
 * covers least: other labels and fixed text (worst), markers — points, the
 * start, the drone, the stations (next), path lines (least: a label on a
 * --surface halo or box still reads, a line under it still shows either
 * side). Off the drawing counts as worst of all. Labels are placed in order,
 * most important first, and each one placed becomes something the next must
 * avoid. A label keeps its last place when that is no worse, so it does not
 * hop about while the 3-D view turns.
 *
 * Pure geometry in any frame whose y points UP (room metres for the plan,
 * screen pixels flipped for the 3-D view). No rule here is a guess about the
 * drone: only about where text fits.
 */

export type Pt = readonly [number, number];
/** x0 < x1, y0 < y1, y up. */
export type Rect = { x0: number; y0: number; x1: number; y1: number };
export type Disc = { x: number; y: number; r: number };
export type Segment = readonly [Pt, Pt];

export type Side =
  | "right" | "above-right" | "below-right" | "above" | "below" | "left" | "above-left" | "below-left";

/** In order of preference: reading on from the point first. */
export const SIDES: readonly Side[] = [
  "right", "above-right", "below-right", "above", "below", "left", "above-left", "below-left",
];

export type LabelItem = {
  id: string;
  /** The point the label belongs to. */
  at: Pt;
  w: number;
  h: number;
  /** Clear space between the point (its marker's edge) and the label. */
  gap: number;
};

export type Avoid = {
  /** Text and boxes that must stay readable: other labels, station names. */
  rects?: Rect[];
  /** Markers: points, the start, the drone, a station's head. */
  discs?: Disc[];
  /** Path legs, the flown trail, outlines. */
  segments?: Segment[];
  /** How close a label may come to a line before it counts as on it (2026-12-05:
   *  "Ch 1" rested on the room map's outline without crossing it). */
  lineClearance?: number;
  /** The drawing: a label must stay inside it. */
  bounds?: Rect;
};

export type Placed = { side: Side; rect: Rect };

/** The label's box on one side of its point. */
export function rectFor(item: LabelItem, side: Side): Rect {
  const { at: [x, y], w, h, gap } = item;
  const d = gap * Math.SQRT1_2;                     // a diagonal keeps the same clearance
  switch (side) {
    case "right": return { x0: x + gap, x1: x + gap + w, y0: y - h / 2, y1: y + h / 2 };
    case "left": return { x0: x - gap - w, x1: x - gap, y0: y - h / 2, y1: y + h / 2 };
    case "above": return { x0: x - w / 2, x1: x + w / 2, y0: y + gap, y1: y + gap + h };
    case "below": return { x0: x - w / 2, x1: x + w / 2, y0: y - gap - h, y1: y - gap };
    case "above-right": return { x0: x + d, x1: x + d + w, y0: y + d, y1: y + d + h };
    case "below-right": return { x0: x + d, x1: x + d + w, y0: y - d - h, y1: y - d };
    case "above-left": return { x0: x - d - w, x1: x - d, y0: y + d, y1: y + d + h };
    case "below-left": return { x0: x - d - w, x1: x - d, y0: y - d - h, y1: y - d };
  }
}

const area = (r: Rect) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);

function overlap(a: Rect, b: Rect): number {
  return area({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0),
                x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
}

/** How far a disc reaches into a box, 0–1 of the disc's own size. */
function discIn(r: Rect, d: Disc): number {
  const nx = Math.min(Math.max(d.x, r.x0), r.x1);
  const ny = Math.min(Math.max(d.y, r.y0), r.y1);
  const dist = Math.hypot(d.x - nx, d.y - ny);
  return dist >= d.r ? 0 : 1 - dist / Math.max(d.r, 1e-9);
}

/** Whether a segment crosses a box (Liang–Barsky). */
export function crosses(r: Rect, [[ax, ay], [bx, by]]: Segment): boolean {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  const edges: [number, number][] = [[-dx, ax - r.x0], [dx, r.x1 - ax], [-dy, ay - r.y0], [dy, r.y1 - ay]];
  for (const [p, q] of edges) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t0 <= t1;
}

/** Weights: covering text is worst, then a marker, then a line; off the drawing worst of all. */
const W_TEXT = 12, W_MARKER = 6, W_LINE = 1.5, W_OUTSIDE = 40;
/** A small nudge toward the preferred sides, and toward staying put. */
const W_ORDER = 0.02, W_STAY = 0.1;

/** How badly a label on this side covers what it must avoid. 0 is clear. */
export function cost(rect: Rect, avoid: Avoid, placed: readonly Rect[] = []): number {
  const own = Math.max(area(rect), 1e-9);
  let c = 0;
  for (const r of [...(avoid.rects ?? []), ...placed]) c += W_TEXT * overlap(rect, r) / own + (overlap(rect, r) > 0 ? W_TEXT / 4 : 0);
  for (const d of avoid.discs ?? []) c += W_MARKER * discIn(rect, d);
  const m = avoid.lineClearance ?? 0;
  const near = { x0: rect.x0 - m, y0: rect.y0 - m, x1: rect.x1 + m, y1: rect.y1 + m };
  for (const s of avoid.segments ?? []) if (crosses(near, s)) c += W_LINE;
  if (avoid.bounds) c += W_OUTSIDE * (1 - overlap(rect, avoid.bounds) / own);
  return c;
}

/**
 * Every label's side, in the order given (most important first). `previous`
 * keeps a label where it was when that is no worse — no hopping as a view turns.
 */
export function placeLabels(items: readonly LabelItem[], avoid: Avoid,
                            previous?: ReadonlyMap<string, Side>): Map<string, Placed> {
  const out = new Map<string, Placed>();
  const placed: Rect[] = [];
  for (const item of items) {
    let best: Placed = { side: SIDES[0], rect: rectFor(item, SIDES[0]) };
    let bestCost = Infinity;
    for (let i = 0; i < SIDES.length; i++) {
      const rect = rectFor(item, SIDES[i]);
      const c = cost(rect, avoid, placed) + i * W_ORDER - (previous?.get(item.id) === SIDES[i] ? W_STAY : 0);
      if (c < bestCost) { bestCost = c; best = { side: SIDES[i], rect }; }
    }
    out.set(item.id, best);
    placed.push(best.rect);
  }
  return out;
}
