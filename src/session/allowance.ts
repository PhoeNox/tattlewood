// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "./clock";

export interface Limit {
  readonly uses: number;
  readonly milliseconds: number;
}

/** Allows each key so many uses within any period of that length, and refuses the rest. */
export function allowance(clock: Clock, { uses, milliseconds }: Limit): (key: string) => boolean {
  const used = new Map<string, number>();

  function giveBack(key: string) {
    const remaining = (used.get(key) ?? 0) - 1;
    if (remaining > 0) {
      used.set(key, remaining);
    } else {
      used.delete(key);
    }
  }

  return (key) => {
    const soFar = used.get(key) ?? 0;
    if (soFar >= uses) return false;
    used.set(key, soFar + 1);
    clock.after(milliseconds, () => giveBack(key));
    return true;
  };
}
