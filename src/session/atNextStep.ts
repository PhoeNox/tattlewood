// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "../shared/clock";
import { nextStep, type Timetable } from "../table/timetable";

/**
 * Calls back once at the first step of the timetable after the given time, and never before it.
 * The returned function cancels it.
 */
export function atNextStep(
  timetable: Timetable,
  since: number,
  /** The Moderator's steady time, which the timetable goes by. */
  now: () => number,
  clock: Pick<Clock, "after">,
  callback: () => void,
): () => void {
  const step = nextStep(timetable, since);
  let cancel = () => {};

  function waitFor(time: number) {
    // a browser cuts fractions, and its timers may still fire slightly early
    const delay = Math.ceil(time - now());
    cancel = clock.after(delay, () => (now() < time ? waitFor(time) : callback()));
  }

  if (step !== undefined) waitFor(step);
  return () => cancel();
}
