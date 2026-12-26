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

/** So soon after a sleep the page catches up with it. */
const LOOK_MS = 1_000;

/**
 * Calls back at the end of each Timer that the page has seen running, once and never much later.
 * While one runs, it lets the page catch up with a sleep now and then, and always at the end.
 */
export function openTimeUp(
  clock: Clock,
  /** Moves the end after a sleep, which `follow` is told, and returns whether it is certain. */
  catchUp: () => boolean,
  onTimeUp: (timer: Timer) => void,
): TimeUp {
  let timer: Timer | undefined;
  let seenRunning: TimerId | undefined;
  let told: TimerId | undefined;
  let cancel = () => {};

  function look() {
    // ahead of all else, because it may have looked again within `follow`
    const isCertain = catchUp();
    cancel();
    if (timer === undefined || timer.id === told) return;
    const late = clock.steadyNow() - timer.end;
    if (late < 0) seenRunning = timer.id;
    if (late < 0 || !isCertain) {
      const wait = late < 0 ? Math.min(LOOK_MS, Math.ceil(-late)) : LOOK_MS;
      cancel = clock.after(wait, look);
    } else if (timer.id === seenRunning && late <= LATEST_MS) {
      told = timer.id;
      onTimeUp(timer);
    }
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
