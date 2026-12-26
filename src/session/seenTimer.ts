// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { momentOf, type Clock } from "../shared/clock";
import { caughtUp, endsAfter, type KeptTimer, type Timer } from "../table/timer";
import type { CommonTime } from "./commonTime";

/**
 * The Timer of the Moderator's last view by the clocks of the own page. By those alone it runs on
 * after a sleep until the Moderator has answered, and while they are away.
 */
export interface SeenTimer {
  /** Undefined as well until the Moderator has answered on this link about the time. */
  readonly current: () => KeptTimer | undefined;
  /** Takes over that of a new view, by the time as it is known. */
  readonly show: (latest: Timer | undefined) => void;
  /** To be called once an answer has changed the common time. */
  readonly followTime: () => void;
  readonly moderatorLeft: () => void;
  /**
   * If the device seems to have slept, moves the end by the own clocks and measures the time anew.
   * Returns whether it did.
   */
  readonly catchUp: () => boolean;
  /** False while an answer is awaited that may move the end. */
  readonly isCertain: () => boolean;
}

export function openSeenTimer(clock: Clock, commonTime: CommonTime): SeenTimer {
  /** By the Moderator's clock; none while they are away. */
  let latest: Timer | undefined;
  let shown: KeptTimer | undefined;
  /** Whether the Moderator has answered on this link. */
  let isTimeKnown = false;

  function show(next: Timer | undefined) {
    latest = next;
    const isNew = latest?.id !== shown?.id;
    if (isNew || commonTime.isMeasured()) place();
  }

  function place() {
    shown = latest && isTimeKnown ? inOwnTime(latest) : undefined;
  }

  function inOwnTime(timer: Timer): KeptTimer {
    const now = momentOf(clock);
    const left = commonTime.onOwnClock(timer.end) - now.steady;
    return { ...timer, ...endsAfter(left, now) };
  }

  function followTime() {
    isTimeKnown = true;
    // ahead of the first view of a link, what is shown may be from another page of the Moderator
    if (latest !== undefined) show(latest);
  }

  function moderatorLeft() {
    latest = undefined;
    isTimeKnown = false;
  }

  function catchUp() {
    if (shown === undefined) return false;
    const now = momentOf(clock);
    const moved = caughtUp(shown, now);
    if (moved === shown) return false;
    shown = moved;
    if (latest !== undefined) commonTime.measure();
    return true;
  }

  return {
    current: () => shown,
    show,
    followTime,
    moderatorLeft,
    catchUp,
    isCertain: () => latest === undefined || !commonTime.isAnswerAwaited(),
  };
}
