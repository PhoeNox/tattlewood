// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { circleLayout } from "./circleLayout";
import { controls, everyTable, layoutOf } from "./circleLayout.fixtures";
import { arrowPath, arrowRoute } from "./nominationArrow";
import type { Box, Point } from "./tableGeometry";

/** Every fourth pixel of the way. */
function pointsAlong(route: readonly Point[]): Point[] {
  return route.slice(1).flatMap((to, index) => {
    const from = route[index];
    const steps = Math.ceil(Math.hypot(to.left - from.left, to.top - from.top) / 4);
    return Array.from({ length: steps + 1 }, (_, step) => ({
      left: from.left + ((to.left - from.left) * step) / steps,
      top: from.top + ((to.top - from.top) * step) / steps,
    }));
  });
}

function distanceTo({ left, top, width, height }: Box, point: Point): number {
  const beside = Math.max(left - point.left, 0, point.left - left - width);
  const above = Math.max(top - point.top, 0, point.top - top - height);
  return Math.hypot(beside, above);
}

test.each(everyTable)("$seatCount Seats in $window: an arrow between any two of them passes nothing that is written or shown", ({ seatCount, window }) => {
  const layout = layoutOf(seatCount, window);
  const { seats, middle } = layout;

  const pairs = seats.flatMap((from, index) => seats.slice(index + 1)
    .map((to, further) => ({ from, to, name: `${index + 1} to ${index + further + 2}` })));
  const touched = pairs.filter(({ from, to }) => {
    const route = arrowRoute(layout, from, to);
    const points = pointsAlong(route.points);
    const atSeats = seats.flatMap(({ picture, innerSide }) => [picture, innerSide]);
    return points.some((point) => distanceTo(middle, point) < 2.5
      || atSeats.some((box) => distanceTo(box, point) < 0.5));
  });
  expect(touched.map(({ name }) => name)).toEqual([]);
});

test("the arrow begins and ends at its two Seats and takes the shorter way around the middle", () => {
  const layout = layoutOf(12, "1920x1080");
  const [first, , , , fifth] = layout.seats;

  const { points, tip } = arrowRoute(layout, first, fifth);

  expect(points[0]).toMatchObject(first.arrowStart);
  expect(fifth.arrowTips).toContain(tip);
  expect(points.at(-1)).toMatchObject(tip);
  const { left, width } = layout.middle;
  expect(Math.min(...points.map((point) => point.left))).toBeGreaterThan(left + width / 2 - 1);
});

test("where the middle leaves no room straight ahead, the arrow to the Seat opposite takes one side and does not turn back", () => {
  const layout = circleLayout(6, { width: 1196, height: 640 }, controls);
  const [first, , , fourth] = layout.seats;

  const { points } = arrowRoute(layout, first, fourth);

  const sides = points.map(({ left }) => Math.sign(Math.round(left - first.arrowStart.left)));
  expect(new Set(sides.filter((side) => side !== 0)).size).toBe(1);
  const [beforeTip, tip] = points.slice(-2).map(({ left }) => Math.abs(left - first.arrowStart.left));
  expect(beforeTip).toBeGreaterThan(tip);
});

test("a start with little room does not bring the rest of the arrow close to the middle", () => {
  const layout = layoutOf(4, "1280x720");
  const { seats: [first, second], middle } = layout;
  expect(distanceTo(middle, first.arrowStart)).toBeLessThan(4);

  const { points, tip } = arrowRoute(layout, first, second);

  const between = pointsAlong(points).filter(({ left, top }) =>
    left > first.arrowStart.left + 200 && top < tip.top - 40);
  expect(Math.min(...between.map((point) => distanceTo(middle, point)))).toBeGreaterThan(10);
});

test("an end nearer to the middle than the rest of the arrow still has a whole head", () => {
  const layout = layoutOf(4, "1280x720");
  const { seats: [first, second], middle } = layout;

  const { tip, headLength } = arrowRoute(layout, first, second);

  expect(distanceTo(middle, tip)).toBeLessThan(16);
  expect(headLength).toBeGreaterThan(9);
});

test("at a table crowded with Seats there is an arrow as well", () => {
  const layout = circleLayout(20, { width: 400, height: 260 }, controls);
  const [first, second] = layout.seats;

  const { points, tip } = arrowRoute(layout, first, second);

  expect(points[0]).toMatchObject(first.arrowStart);
  expect(second.arrowTips).toContain(tip);
  expect(points.at(-1)).toMatchObject(tip);
});

test("the corners of the way are rounded, and cut off by no more than there is room for", () => {
  const right = { left: 200, top: 0 };
  const points = [{ left: 0, top: 0 }, right, { left: 200, top: 200 }]
    .map((point) => ({ ...point, deepestCut: 2 }));

  const path = arrowPath(points);

  const [, into, outOf] = /^M0\.0 0\.0L(\S+) 0\.0Q200\.0 0\.0 200\.0 (\S+)L200\.0 200\.0$/.exec(path)!;
  const radius = 200 - Number(into);
  expect(Number(outOf)).toBeCloseTo(radius, 0);
  // the middle of the bend lies this far from the corner
  expect((radius * Math.SQRT2) / 4).toBeCloseTo(2, 0);
});
