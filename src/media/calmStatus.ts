// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Limit } from "../session/allowance";
import type { Clock } from "../session/clock";
import type { MediaStatus } from "./mediaLink";

/**
 * How often one Presence may change its status, since this page draws the table anew each time.
 * Whoever starts and stops speaking changes it a few times per second.
 */
export const STATUS_LIMIT: Limit = { uses: 10, milliseconds: 2_000 };

export interface CalmStatus {
  readonly hear: (status: MediaStatus) => void;
  readonly stop: () => void;
}

/** Passes on each change at once, but when there are too many only the last one after a pause. */
export function calmStatus(
  clock: Clock, mayChange: () => boolean, passOn: (status: MediaStatus) => void,
): CalmStatus {
  let last: MediaStatus | undefined;
  let held: MediaStatus | undefined;
  let cancelPause = () => {};

  function hear(status: MediaStatus) {
    if (held !== undefined) {
      held = status;
    } else if (!isSame(status, last)) {
      change(status);
    }
  }

  function change(status: MediaStatus) {
    if (mayChange()) {
      last = status;
      passOn(status);
    } else {
      held = status;
      cancelPause = clock.after(STATUS_LIMIT.milliseconds, endPause);
    }
  }

  function endPause() {
    const status = held;
    held = undefined;
    if (status !== undefined) hear(status);
  }

  return { hear, stop: () => cancelPause() };
}

function isSame(one: MediaStatus, other: MediaStatus | undefined): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}
