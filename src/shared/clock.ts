// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export interface Clock {
  /** Milliseconds since 1970. Jumps when the system clock is corrected. */
  readonly now: () => number;
  /**
   * Milliseconds that never jump. They start near those since 1970, but only times of the same page
   * can be compared. Outside Windows they stand still while the computer sleeps.
   */
  readonly steadyNow: () => number;
  /** Calls back once after the given milliseconds; the returned function cancels it. */
  readonly after: (milliseconds: number, callback: () => void) => () => void;
}

/** The same moment by the two clocks of one page. */
export interface Moment {
  readonly steady: number;
  readonly system: number;
}

export function momentOf(clock: Clock): Moment {
  return { steady: clock.steadyNow(), system: clock.now() };
}

/** The same moment as the animations of this page count it, for a time by its own steady clock. */
export function onPageTimeline(steadyTime: number): number {
  return steadyTime - performance.timeOrigin;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  steadyNow: () => performance.timeOrigin + performance.now(),
  after: (milliseconds, callback) => {
    const timer = setTimeout(callback, milliseconds);
    return () => clearTimeout(timer);
  },
};
