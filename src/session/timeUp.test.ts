// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { clockWithLateTimers, fakeClock } from "../shared/fakeClock.fixtures";
import type { TimerId } from "../table/timer";
import { openTimeUp } from "./timeUp";

const timer = { id: "t1", end: 60_000, message: "" };

/** A page that has slept as soon as the test names another end, and whose timers may be late. */
function openedPage({ lateness = 0 } = {}) {
  const clock = fakeClock();
  const told: TimerId[] = [];
  const page = { isCertain: true, endAfterSleep: undefined as number | undefined };
  const lateClock = clockWithLateTimers(clock, lateness);
  const catchUp = () => {
    const end = page.endAfterSleep;
    page.endAfterSleep = undefined;
    if (end !== undefined) {
      const moved = { ...timer, end };
      timeUp.follow(moved);
    }
    return page.isCertain;
  };
  const timeUp = openTimeUp(lateClock, catchUp, ({ id }) => told.push(id));
  return { clock, told, page, timeUp };
}

test.each([
  { lateness: 1_000, times: ["t1"] }, { lateness: 50_000, times: [] },
])("with timers late by $lateness ms the page tells $times", ({ lateness, times }) => {
  const { clock, told, timeUp } = openedPage({ lateness });

  timeUp.follow(timer);
  clock.advance(120_000);

  expect(told).toEqual(times);
});

test("a Timer that is over when the page opens is not told", () => {
  const { clock, told, timeUp } = openedPage();
  clock.advance(60_001);

  timeUp.follow(timer);

  expect(told).toEqual([]);
});

test("a Timer is told once, also when its end is moved later afterwards", () => {
  const { clock, told, timeUp } = openedPage();
  const movedLater = { ...timer, end: 60_050 };
  timeUp.follow(timer);
  clock.advance(60_000);

  timeUp.follow(movedLater);
  clock.advance(60_000);

  expect(told).toEqual(["t1"]);
});

test("a Timer replaced, stopped or silenced ahead of its end is not told, but one stopped after it is", () => {
  const { clock, told, timeUp } = openedPage({ lateness: 1_000 });
  const stopped = { ...timer, id: "t2" };
  const silenced = { ...timer, id: "t3" };
  const stoppedAfterItsEnd = { ...timer, id: "t4", end: 119_000 };
  timeUp.follow(timer);
  timeUp.follow(stopped);
  timeUp.follow(undefined);
  timeUp.follow(silenced);
  timeUp.silence();
  clock.advance(60_000);
  timeUp.follow(stoppedAfterItsEnd);
  clock.advance(59_500);

  timeUp.follow(undefined);

  expect(told).toEqual(["t4"]);
});

test("the page looks for a sleep before it tells, and waits until the end is certain", () => {
  const { clock, told, page, timeUp } = openedPage();
  timeUp.follow(timer);
  clock.advance(10_000);
  Object.assign(page, { isCertain: false, endAfterSleep: 12_000 });
  clock.advance(3_000);
  expect(told).toEqual([]);

  page.isCertain = true;
  clock.advance(1_000);

  expect(told).toEqual(["t1"]);
});

test("a Timer whose end was slept over is not told", () => {
  const { clock, told, page, timeUp } = openedPage();
  timeUp.follow(timer);
  clock.advance(59_500);

  page.endAfterSleep = -60_000;
  clock.advance(60_000);

  expect(told).toEqual([]);
});
