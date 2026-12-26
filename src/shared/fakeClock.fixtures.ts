// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "./clock";

/** Time passes only when the test says so. */
export interface FakeClock extends Clock {
  readonly advance: (milliseconds: number) => void;
}

export function fakeClock(): FakeClock {
  let now = 0;
  let waiting: { at: number; callback: () => void }[] = [];
  return {
    now: () => now,
    steadyNow: () => now,
    after: (milliseconds, callback) => {
      const entry = { at: now + milliseconds, callback };
      waiting.push(entry);
      return () => {
        waiting = waiting.filter((other) => other !== entry);
      };
    },
    advance: (milliseconds) => {
      const until = now + milliseconds;
      for (;;) {
        const due = waiting.filter((entry) => entry.at <= until).sort((a, b) => a.at - b.at)[0];
        if (due === undefined) break;
        waiting = waiting.filter((entry) => entry !== due);
        now = due.at;
        due.callback();
      }
      now = until;
    },
  };
}

/** The clock of another page, which runs alongside but shows another time. */
export function clockOffBy(clock: Clock, milliseconds: () => number): Clock {
  return {
    ...clock,
    now: () => clock.now() + milliseconds(),
    steadyNow: () => clock.steadyNow() + milliseconds(),
  };
}

/** The clock of a page whose system clock is corrected by so much. */
export function clockCorrectedBy(clock: Clock, milliseconds: () => number): Clock {
  return { ...clock, now: () => clock.now() + milliseconds() };
}

/**
 * The clock of a page outside Windows whose computer can sleep: meanwhile only its system clock
 * goes on, and what is due by the steady one comes after it wakes.
 */
export function clockThatSleeps(clock: Clock) {
  let slept = 0;
  let asleepSince: number | undefined;
  let held: (() => void)[] = [];
  const steadyNow = () => (asleepSince ?? clock.steadyNow()) - slept;

  function after(milliseconds: number, callback: () => void) {
    const due = steadyNow() + milliseconds;
    let cancel = () => {};
    let isCancelled = false;
    function wait() {
      if (isCancelled) return;
      cancel = clock.after(due - steadyNow(), () => {
        if (asleepSince !== undefined) held.push(wait);
        else if (steadyNow() < due) wait();
        else callback();
      });
    }
    wait();
    return () => {
      isCancelled = true;
      cancel();
    };
  }

  function sleep() {
    asleepSince = clock.steadyNow();
  }

  function wake() {
    slept += clock.steadyNow() - asleepSince!;
    asleepSince = undefined;
    const waiting = held;
    held = [];
    waiting.forEach((wait) => wait());
  }

  return { clock: { now: clock.now, steadyNow, after }, sleep, wake };
}

/** The clock of a page in a hidden tab, whose timers the browser holds back. */
export function clockWithLateTimers(clock: Clock, lateness: number): Clock {
  return {
    ...clock, after: (delay, callback) => clock.after(delay + lateness, callback),
  };
}

/** The in-memory Room delivers in microtasks, all of which run before the next timer. */
export function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** The clock of a page whose timers cut fractions and fire 1 ms early on top, as in a browser. */
export function clockWithEarlyTimers(clock: Clock): Clock {
  return {
    ...clock,
    after: (delay, callback) => clock.after(Math.max(1, Math.floor(delay) - 1), callback),
  };
}

/** Lets time pass, and delivers what is under way before and after it. */
export function passing(clock: FakeClock) {
  return async (milliseconds: number) => {
    await everythingDelivered();
    clock.advance(milliseconds);
    await everythingDelivered();
  };
}
