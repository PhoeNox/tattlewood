// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  gapBeforeMiddle, type ArrowEnd, type CircleLayout, type SeatPlace,
} from "./circleLayout";
import type { Box, Point } from "./tableGeometry";

/** Beyond the corners of a Box. */
interface Edges {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * With the clearance that the way keeps, and then with ever less, for where it cannot but begin or
 * end within that.
 */
type Obstacle = readonly [wide: Edges, ...tighter: Edges[]];

/** Where the way can bend. */
interface Waypoint extends Point {
  /** How far the corner there may be cut off, in pixels. */
  readonly deepestCut: number;
}

interface Clearance {
  readonly ofMiddle: number;
  readonly ofSeats: number;
}

/**
 * How far the arrow keeps from what stands at the table, in pixels; the first one that leaves a way
 * counts. The last one always leaves one close around the middle, unless the table is crowded.
 */
const tightest: Clearance = { ofMiddle: gapBeforeMiddle / 2, ofSeats: 2.5 };
const clearances = [{ ofMiddle: 16, ofSeats: 13 }, { ofMiddle: 9, ofSeats: 7 }, tightest];
/** Only for an end just beside the corner of another Seat. */
const closest = 1;
/** At most, so that the arrow meets a Seat head-on where there is room for that. */
const longestApproach = 20;
const largestRadius = 60;
/** Rounding a corner brings the arrow nearer by this share of its clearance at most. */
const cutPerClearance = 0.5;
const shortestHead = 3.5;
const longestHead = 9.5;
const rounding = 1e-6;

export interface ArrowRoute {
  readonly points: readonly Waypoint[];
  /** Where the last one is. */
  readonly tip: ArrowEnd;
  /** Back from the last point, as long as there is room for it straight ahead of the Seat. */
  readonly headLength: number;
}

/** From Seat to Seat on the shortest way that passes nothing which stands at the table. */
export function arrowRoute(
  { seats, middle, moderatorHand }: CircleLayout, from: SeatPlace, to: SeatPlace,
): ArrowRoute {
  const around = (box: Box, wide: number, tight: number): Obstacle =>
    [widened(box, wide), widened(box, tight), widened(box, closest)];
  for (const { ofMiddle, ofSeats } of clearances) {
    const inner = [
      around(middle, ofMiddle, tightest.ofMiddle),
      ...seats.map(({ innerSide }) => around(innerSide, ofSeats, tightest.ofSeats)),
    ];
    const outer = seats.flatMap(({ picture, disc, raisedHand }) => [picture, disc, raisedHand])
      .concat(moderatorHand)
      .map((box) => around(box, ofSeats, tightest.ofSeats));
    const route = shortestRoute(from, to, inner, outer, ofSeats * cutPerClearance);
    if (route !== undefined) return route;
  }
  const deepestCut = tightest.ofSeats * cutPerClearance;
  const aroundMiddle = around(middle, tightest.ofMiddle, tightest.ofMiddle);
  const [tip] = to.arrowTips;
  const straight = [from.arrowStart, tip].map((end) => ({ ...end, deepestCut }));
  return shortestRoute(from, to, [aroundMiddle], [], deepestCut)
    ?? { points: straight, tip, headLength: shortestHead };
}

function shortestRoute(
  from: SeatPlace, to: SeatPlace, inner: readonly Obstacle[], outer: readonly Obstacle[],
  deepestCut: number,
): ArrowRoute | undefined {
  const [route] = to.arrowTips
    .map((tip) => routeBetween(from, to, tip, inner, outer, deepestCut))
    .filter((found) => found !== undefined)
    .toSorted((a, b) => lengthAlong(a.points) - lengthAlong(b.points));
  return route;
}

/** For an SVG path, with its corners rounded. */
export function arrowPath(points: readonly Waypoint[]): string {
  const bends = points.slice(1, -1).map((corner, index) => {
    const [before, after] = [points[index], points[index + 2]];
    const radius = Math.min(
      largestRadius, (2 * corner.deepestCut) / bendOf(before, corner, after),
      lengthOf(before, corner) / 2, lengthOf(corner, after) / 2,
    );
    const [into, outOf] = [towards(corner, before, radius), towards(corner, after, radius)];
    return `L${pair(into)}Q${pair(corner)} ${pair(outOf)}`;
  });
  return `M${pair(points[0])}${bends.join("")}L${pair(points.at(-1)!)}`;
}

/** Not behind the Seats, so what stands there is in the way but no waypoint. */
function routeBetween(
  from: SeatPlace, to: SeatPlace, tip: ArrowEnd, inner: readonly Obstacle[],
  outer: readonly Obstacle[], deepestCut: number,
): ArrowRoute | undefined {
  const obstacles = [...inner, ...outer];
  const least = tightest.ofSeats * cutPerClearance;
  const [start, end] = [from.arrowStart, tip].map((one) => {
    const ahead = aheadOf(one, obstacles);
    return { ...ahead, deepestCut: isRoomy(ahead, obstacles) ? deepestCut : least };
  });
  // where an end has less room, the way first has to get around the inner side of that Seat
  const exits = [{ seat: from, at: start }, { seat: to, at: end }]
    .filter(({ at }) => !isRoomy(at, obstacles))
    .flatMap(({ seat }) => {
      const around = widened(seat.innerSide, tightest.ofSeats);
      return cornersOf(around);
    })
    .filter((point) => isPassable(point, obstacles));
  const corners = inner.flatMap(([wide]) => cornersOf(wide))
    .filter((point) => isRoomy(point, obstacles));
  const way = shortestWay(
    start, end,
    [
      ...corners.map((point) => ({ ...point, deepestCut })),
      ...exits.map((point) => ({ ...point, deepestCut: least })),
    ],
    obstacles,
  );
  if (way === undefined) return undefined;
  const points = [{ ...from.arrowStart, deepestCut }, ...way, { ...tip, deepestCut }]
    .filter((point, index, all) => index === 0 || lengthOf(all[index - 1], point) > rounding);
  const lastLength = lengthOf(way.at(-1)!, tip);
  const headLength = Math.max(shortestHead, Math.min(longestHead, lastLength));
  return { points, tip, headLength };
}

/**
 * Straight ahead of the Seat, as far as there is room. An end that itself lies within the clearance
 * only gets as far as its head needs, with the least one.
 */
function aheadOf(end: ArrowEnd, obstacles: readonly Obstacle[]): Point {
  const { left, top, angle } = end;
  const radians = (angle * Math.PI) / 180;
  const reached = Array.from({ length: longestApproach + 1 }, (_, length) => ({
    length, left: left - Math.cos(radians) * length, top: top - Math.sin(radians) * length,
  })).filter((point) => isOpen(end, point, obstacles));
  const ahead = reached.findLast((point) => isRoomy(point, obstacles))
    ?? reached.findLast((point) =>
      point.length <= Math.ceil(longestHead) && isPassable(point, obstacles));
  return ahead ? { left: ahead.left, top: ahead.top } : { left, top };
}

function isRoomy(point: Point, obstacles: readonly Obstacle[]): boolean {
  return obstacles.every(([wide]) => !isInside(wide, point));
}

function isPassable(point: Point, obstacles: readonly Obstacle[]): boolean {
  return obstacles.every(([, tight]) => !isInside(tight, point));
}

/** From something whose clearance an end lies within, the line only keeps the next smaller one. */
function isOpen(a: Point, b: Point, obstacles: readonly Obstacle[]): boolean {
  return obstacles.every((edges) => {
    const kept = edges.find((one) => !isInside(one, a) && !isInside(one, b));
    return kept !== undefined && !isCrossed(kept, a, b);
  });
}

function isInside(edges: Edges, point: Point): boolean {
  return isCrossed(edges, point, point);
}

/** From corner to corner of what is in the way, by the algorithm of Dijkstra. */
function shortestWay(
  from: Waypoint, to: Waypoint, corners: readonly Waypoint[], obstacles: readonly Obstacle[],
): Waypoint[] | undefined {
  const waiting = new Map<Waypoint, { length: number; way: Waypoint[] }>();
  waiting.set(from, { length: 0, way: [from] });
  const unreached = new Set([...corners, to]);
  while (waiting.size > 0) {
    const [[point, { length, way }]] = [...waiting].toSorted(([, a], [, b]) => a.length - b.length);
    if (point === to) return way;
    waiting.delete(point);
    unreached.delete(point);
    for (const next of unreached) {
      const reached = length + lengthOf(point, next);
      const isShorter = reached < (waiting.get(next)?.length ?? Infinity);
      if (isShorter && isOpen(point, next, obstacles)) {
        waiting.set(next, { length: reached, way: [...way, next] });
      }
    }
  }
  return undefined;
}

function widened({ left, top, width, height }: Box, by: number): Edges {
  return { left: left - by, right: left + width + by, top: top - by, bottom: top + height + by };
}

function cornersOf({ left, right, top, bottom }: Edges): Point[] {
  return [left, right].flatMap((x) => [top, bottom].map((y) => ({ left: x, top: y })));
}

/** Whether the line between the two passes through the inside; along an edge it may go. */
function isCrossed({ left, right, top, bottom }: Edges, a: Point, b: Point): boolean {
  const beside = shareBetween(a.left, b.left, left + rounding, right - rounding);
  const above = shareBetween(a.top, b.top, top + rounding, bottom - rounding);
  return Math.max(beside.from, above.from) < Math.min(beside.to, above.to);
}

/** The part of the way from the one value to the other that lies between the two limits. */
function shareBetween(
  start: number, end: number, low: number, high: number,
): { from: number; to: number } {
  if (start === end) {
    return start > low && start < high ? { from: 0, to: 1 } : { from: 1, to: 0 };
  }
  const [first, second] = [(low - start) / (end - start), (high - start) / (end - start)];
  return { from: Math.max(0, Math.min(first, second)), to: Math.min(1, Math.max(first, second)) };
}

/** Half the turn that the way makes there, by its sine. */
function bendOf(before: Point, corner: Point, after: Point): number {
  const [back, on] = [towards(corner, before, 1), towards(corner, after, 1)];
  const between = towardsMiddle(back, on);
  const sine = lengthOf(corner, between);
  return Math.max(rounding, sine);
}

function towardsMiddle(a: Point, b: Point): Point {
  return { left: (a.left + b.left) / 2, top: (a.top + b.top) / 2 };
}

function lengthAlong(points: readonly Point[]): number {
  return points.slice(1).reduce((sum, point, index) => sum + lengthOf(points[index], point), 0);
}

function lengthOf(from: Point, to: Point): number {
  return Math.hypot(to.left - from.left, to.top - from.top);
}

function towards(from: Point, to: Point, by: number): Point {
  const share = by / lengthOf(from, to);
  return {
    left: from.left + (to.left - from.left) * share, top: from.top + (to.top - from.top) * share,
  };
}

function pair({ left, top }: Point): string {
  return `${left.toFixed(1)} ${top.toFixed(1)}`;
}
