// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { expect, test } from "vitest";
import { fakeClock } from "../shared/fakeClock.fixtures";
import { openCommonTime } from "./commonTime";
import { openSeenTimer } from "./seenTimer";

const timer = { id: "t1", end: 60_000, message: "" };

/** The Moderator answers only when the test says so, with the time of their page. */
function openedLink() {
  const clock = fakeClock();
  const commonTime = openCommonTime(clock, () => {});
  const seen = openSeenTimer(clock, commonTime);
  const answer = (moderatorTime: number) => {
    const time = { askedAt: clock.steadyNow(), moderatorTime };
    commonTime.take(time);
    seen.followTime();
  };
  commonTime.measure();
  return { commonTime, seen, answer };
}

test("on a new link a new Timer is shown only once the time of that page of the Moderator is known", () => {
  const { commonTime, seen, answer } = openedLink();
  answer(1_000);
  seen.moderatorLeft();
  commonTime.measure();

  seen.show(timer);
  expect(seen.current()).toBeUndefined();
  answer(20_000);

  expect(seen.current()?.end).toBe(40_000);
});

test("while the time is measured anew, a Timer stays where it is and a new one is shown at once", () => {
  const { commonTime, seen, answer } = openedLink();
  const moved = { ...timer, end: 80_000 };
  const newOne = { ...moved, id: "t2" };
  answer(0);
  seen.show(timer);
  commonTime.measure();

  seen.show(moved);
  expect(seen.current()?.end).toBe(60_000);
  seen.show(newOne);
  expect(seen.current()?.end).toBe(80_000);
  answer(20_000);

  expect(seen.current()?.end).toBe(60_000);
});
