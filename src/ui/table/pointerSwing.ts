// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PointerPlace } from "./circleLayout";

/** Of each pace, before the Pointer swings to the next Seat. */
const RESTING_SHARE = 2 / 3;

/** The way from the first of these places to the last, with one pace from each to the next. */
export function pointerSwing(places: readonly PointerPlace[]): Keyframe[] {
  const paces = places.length - 1;
  return turningTheShortWay(places).flatMap((place, index) => {
    const arrival = { ...styleAt(place), offset: index / paces, easing: "linear" };
    const departure = {
      ...arrival, offset: (index + RESTING_SHARE) / paces, easing: "ease-in-out",
    };
    return index < paces ? [arrival, departure] : [arrival];
  });
}

/** Clockwise when both ways are as long. */
function turningTheShortWay(places: readonly PointerPlace[]): PointerPlace[] {
  let turned = places[0]?.angle ?? 0;
  return places.map((place) => {
    const turn = place.angle - turned;
    turned += turn - 360 * Math.ceil(turn / 360 - 1 / 2);
    return { ...place, angle: turned };
  });
}

function styleAt({ left, top, length, angle }: PointerPlace) {
  return { left: `${left}%`, top: `${top}%`, width: `${length}%`, rotate: `${angle}deg` };
}
