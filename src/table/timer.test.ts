// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { caughtUp } from "./timer";

const timer = { id: "t1", message: "", end: 60_000, endBySystemClock: 90_000 };

test("small corrections of the system clock move no Timer", () => {
  const corrected = [-1_000, 1_000]
    .map((correction) => caughtUp(timer, { steady: 10_000, system: 40_000 + correction }));

  expect(corrected).toEqual([timer, timer]);
});

test.each([
  { change: "a sleep or a correction forward", system: 60_000, left: 30_000 },
  { change: "a correction back", system: 20_000, left: 50_000 },
])("after $change the clock that leaves less time counts", ({ system, left }) => {
  const now = { steady: 10_000, system };

  const moved = caughtUp(timer, now);

  expect(moved).toEqual({ ...timer, end: 10_000 + left, endBySystemClock: system + left });
});
