// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { seatPlace, type SeatPlace } from "./circleLayout";

function circleOf(seatCount: number): SeatPlace[] {
  return Array.from({ length: seatCount }, (_, index) => seatPlace(index, seatCount));
}

test("Seats stand clockwise from the top, a little above the middle of the table", () => {
  const places = circleOf(4);

  const [top, right, bottom, left] = places;
  expect(top?.left).toBeCloseTo(50);
  expect(top?.top).toBeCloseTo(6);
  expect(right?.left).toBeCloseTo(91);
  expect(right?.top).toBeCloseTo(47);
  expect(bottom?.left).toBeCloseTo(50);
  expect(bottom?.top).toBeCloseTo(88);
  expect(left?.left).toBeCloseTo(9);
  expect(left?.top).toBeCloseTo(47);
  expect(places.map(({ angle }) => angle)).toEqual([-90, 0, 90, 180]);
});

test.each([
  { seatCount: 1, width: 17, discSize: 13, largestHand: 15.58, largestVote: 11.89 },
  { seatCount: 5, width: 17, discSize: 13, largestHand: 9.158, largestVote: 6.989 },
  { seatCount: 15, width: 16.708, discSize: 7.501, largestHand: 3.239, largestVote: 2.472 },
  { seatCount: 20, width: 12.571, discSize: 5.644, largestHand: 2.437, largestVote: 1.86 },
])("the $seatCount Seats get a size that fits their number", ({ seatCount, ...sizes }) => {
  const { space } = seatPlace(0, seatCount);

  expect(space.width).toBeCloseTo(sizes.width, 2);
  expect(space.discSize).toBeCloseTo(sizes.discSize, 2);
  expect(space.largestHand).toBeCloseTo(sizes.largestHand, 2);
  expect(space.largestVote).toBeCloseTo(sizes.largestVote, 2);
});

test.each([2, 5, 8, 15, 20])("none of %i Seats is wider than the way to the next one", (seatCount) => {
  const places = circleOf(seatCount);

  places.forEach(({ left, top, space }, index) => {
    const next = seatPlace((index + 1) % seatCount, seatCount);
    const distance = Math.hypot(next.left - left, next.top - top);
    expect(space.width).toBeLessThan(distance);
  });
});

test("signs on the disc hang on the side away from the centre", () => {
  const sides = circleOf(5).map(({ space }) => space.outwardSide);

  expect(sides).toEqual(["right", "right", "right", "left", "left"]);
});

test("Markers of a few Seats stand towards the centre at the sides, above the disc otherwise", () => {
  const [top, right, bottom, left] = circleOf(4).map(({ space }) => space.markers);

  expect(top).toEqual({ left: 8.5, top: 0, gapX: 0, gapY: -6, shiftX: -50, shiftY: -100 });
  expect(right).toEqual({ left: 0, top: 6.5, gapX: -4, gapY: 0, shiftX: -100, shiftY: -50 });
  expect(bottom).toEqual({ left: 8.5, top: 0, gapX: 0, gapY: -6, shiftX: -50, shiftY: -100 });
  expect(left).toEqual({ left: 17, top: 6.5, gapX: 4, gapY: 0, shiftX: 0, shiftY: -50 });
});

test("Markers above the disc lean away from the nearer neighbour", () => {
  const places = [2, 8, 12, 18].map((index) => seatPlace(index, 20));

  const [upperRight, lowerRight, lowerLeft, upperLeft] = places.map(({ space }) => space.markers);
  expect(upperRight?.shiftX).toBe(0);
  expect(upperRight?.left).toBeCloseTo(3.464, 2);
  expect(lowerRight?.shiftX).toBe(-100);
  expect(lowerRight?.left).toBeCloseTo(9.108, 2);
  expect(lowerLeft?.shiftX).toBe(0);
  expect(lowerLeft?.left).toBeCloseTo(3.464, 2);
  expect(upperLeft?.shiftX).toBe(-100);
  expect(upperLeft?.left).toBeCloseTo(9.108, 2);
});

test("Markers at the sides grow towards the middle line", () => {
  const places = [3, 5, 7].map((index) => seatPlace(index, 20));

  const growths = places.map(({ space }) => space.markers.shiftY);
  expect(growths).toEqual([0, -50, -100]);
});
