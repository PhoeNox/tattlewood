// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "./clock";

export interface Limit {
  readonly uses: number;
  readonly milliseconds: number;
}

/**
 * Allows each key so many uses within any period of that length, and refuses the rest. Judges by
 * the steady clock and needs no timer, which a browser holds back in a hidden tab.
 */
export function allowance<Key = string>(
  clock: Clock, { uses, milliseconds }: Limit,
): (key: Key) => boolean {
  /** When each use that may still count was made; the key used longest ago comes first. */
  const used = new Map<Key, readonly number[]>();

  function forgetKeysUnusedSince(time: number) {
    for (const [key, times] of used) {
      if (times[times.length - 1] > time) return;
      used.delete(key);
    }
  }

  return (key) => {
    const now = clock.steadyNow();
    const periodStart = now - milliseconds;
    forgetKeysUnusedSince(periodStart);
    const counting = used.get(key)?.filter((time) => time > periodStart) ?? [];
    if (counting.length >= uses) return false;
    // inserted anew, so that the keys stay in the order of their last use
    used.delete(key);
    used.set(key, [...counting, now]);
    return true;
  };
}
