// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { act, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { systemClock } from "../../shared/clock";
import TimerLine from "./TimerLine.svelte";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test("the time runs down by itself each second and is gone with its message once it is over", async () => {
  const end = systemClock.steadyNow() + 61_500;
  render(TimerLine, { timer: { id: "t1", end, message: "Come back" } });
  const shown = () => screen.queryByRole("timer")?.textContent;
  expect(shown()).toBe("1:02");

  await act(() => vi.advanceTimersByTime(500));
  expect(shown()).toBe("1:01");
  await act(() => vi.advanceTimersByTime(2_000));
  expect(shown()).toBe("0:59");
  await act(() => vi.advanceTimersByTime(58_999));
  expect(shown()).toBe("0:01");
  expect(screen.getByText("Come back")).toBeVisible();

  await act(() => vi.advanceTimersByTime(1));
  expect(shown()).toBeUndefined();
  expect(screen.queryByText("Come back")).toBeNull();
});
