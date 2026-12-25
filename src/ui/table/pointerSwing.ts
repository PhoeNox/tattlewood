// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Point } from "./tableGeometry";

/** Of each pace, before the Pointer swings to the next Seat. */
const RESTING_SHARE = 2 / 3;

/** The way from the first of these places to the last, with one pace from each to the next. */
export function pointerSwing(places: readonly Point[]): Keyframe[] {
  const paces = places.length - 1;
  return places.flatMap(({ left, top }, index) => {
    const stand = { left: `${left}px`, top: `${top}px` };
    const arrival = { ...stand, offset: index / paces, easing: "linear" };
    const departure = {
      ...arrival, offset: (index + RESTING_SHARE) / paces, easing: "ease-in-out",
    };
    return index < paces ? [arrival, departure] : [arrival];
  });
}
