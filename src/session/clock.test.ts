// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { afterEach, expect, test, vi } from "vitest";
import { systemClock } from "./clock";

afterEach(() => {
  vi.useRealTimers();
});

test("a correction of the system clock changes the time of day, but not the steady time", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const before = systemClock.steadyNow();

  vi.setSystemTime(0);

  expect(systemClock.now()).toBe(0);
  const passed = systemClock.steadyNow() - before;
  expect(passed).toBeGreaterThanOrEqual(0);
  expect(passed).toBeLessThan(60_000);
});
