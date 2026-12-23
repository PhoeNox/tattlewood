// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import type { PointerPlace } from "./circleLayout";
import { pointerSwing } from "./pointerSwing";

function place(angle: number, left = 0): PointerPlace {
  return { left, top: 20, angle, length: 5 };
}

test("the Pointer rests for two thirds of each pace, and at the end of the last third it is there", () => {
  const route = [place(0, 10), place(90, 40), place(90, 70)];

  const swing = pointerSwing(route)
    .map(({ offset, left, rotate, easing }) => [offset, left, rotate, easing]);

  expect(swing).toEqual([
    [0, "10%", "0deg", "linear"],
    [expect.closeTo(1 / 3), "10%", "0deg", "ease-in-out"],
    [0.5, "40%", "90deg", "linear"],
    [expect.closeTo(5 / 6), "40%", "90deg", "ease-in-out"],
    [1, "70%", "90deg", "linear"],
  ]);
});

test.each([
  { way: "forwards across the full turn", angles: [245, 0], turned: [245, 360] },
  { way: "backwards across the full turn", angles: [0, 245], turned: [0, -115] },
  { way: "on from a full turn", angles: [245, 0, 65, 180], turned: [245, 360, 425, 540] },
  { way: "clockwise when both are as long", angles: [180, 0, 180], turned: [180, 360, 540] },
])("the Pointer turns the short way: $way", ({ angles, turned }) => {
  const route = angles.map((angle) => place(angle));

  const swing = pointerSwing(route);

  const arrivals = swing.filter((_, index) => index % 2 === 0).map(({ rotate }) => rotate);
  expect(arrivals).toEqual(turned.map((angle) => `${angle}deg`));
});
