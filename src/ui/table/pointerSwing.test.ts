// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { pointerSwing } from "./pointerSwing";

test("the Pointer rests for two thirds of each pace, and at the end of the last third it is there", () => {
  const route = [{ left: 10, top: 20 }, { left: 40, top: 5 }, { left: 70, top: 5 }];

  const swing = pointerSwing(route)
    .map(({ offset, left, top, easing }) => [offset, left, top, easing]);

  expect(swing).toEqual([
    [0, "10px", "20px", "linear"],
    [expect.closeTo(1 / 3), "10px", "20px", "ease-in-out"],
    [0.5, "40px", "5px", "linear"],
    [expect.closeTo(5 / 6), "40px", "5px", "ease-in-out"],
    [1, "70px", "5px", "linear"],
  ]);
});
