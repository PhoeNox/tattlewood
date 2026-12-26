// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "../shared/clock";
import type { Timer, TimerId } from "../table/timer";

export interface TimeUp {
  /** Takes the Timer as the page shows it now, whose end may have moved. */
  readonly follow: (timer: Timer | undefined) => void;
  /** Nothing is told of the Timer that the page shows now, also if it is over already. */
  readonly silence: () => void;
  readonly close: () => void;
}

/**
 * A page held up for longer was away when the time was up. Waking right before the end, a page may
 * need as long to catch up.
 */
export const LATEST_MS = 4_000;

/** What a page does about a sleep of its computer. */
export interface CatchingUp {
  /** Moves the end of the Timer after a sleep, at once or a bit later. */
  readonly catchUp: () => void;
  /** False while the end may still be moved. */
  readonly isTimerCertain: () => boolean;
}

/** So soon after a sleep the page catches up with it. */
const LOOK_MS = 1_000;

/**
 * Calls back at the end of each Timer that the page has seen running, once and never much later.
 * While one runs, it lets the page catch up with a sleep now and then, and always right before the
 * end.
 */
export function openTimeUp(
  clock: Clock, { catchUp, isTimerCertain }: CatchingUp, onTimeUp: (timer: Timer) => void,
): TimeUp {
  let timer: Timer | undefined;
  let seenRunning: TimerId | undefined;
  let told: TimerId | undefined;
  let cancel = () => {};

  function look() {
    cancel();
    if (timer === undefined || timer.id === told) return;
    const late = clock.steadyNow() - timer.end;
    if (late < 0) seenRunning = timer.id;
    if (late < 0 || !isTimerCertain()) {
      const wait = late < 0 ? Math.min(LOOK_MS, Math.ceil(-late)) : LOOK_MS;
      cancel = clock.after(wait, lookAgain);
    } else if (timer.id === seenRunning && late <= LATEST_MS) {
      told = timer.id;
      onTimeUp(timer);
    }
  }

  function lookAgain() {
    catchUp();
    look();
  }

  function follow(next: Timer | undefined) {
    // in a tab whose timers are late, the one before may be over without being told yet
    if (next?.id !== timer?.id) look();
    timer = next;
    look();
  }

  function silence() {
    told = timer?.id;
  }

  return { follow, silence, close: () => cancel() };
}
