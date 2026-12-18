// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Where everything around the circle stands and how large it may be. Without another unit, a number
 * is a length in percent of the table's width, which equals its height.
 */

/** A little above the middle of the table, because names hang below their Seat. */
export const circleCentre = { left: 50, top: 47 };

/** What is written in the middle of the table keeps this far from each of its edges. */
export const centreInset = 30;

/** From the centre of the circle, short of the discs. */
export const pointerLength = 31;

const radius = 41;

/** Where the Markers of a Seat stand so that they touch neither a neighbour nor the Seat itself. */
export interface MarkerPlace {
  /** From the left edge of the Seat. */
  readonly left: number;
  /** From the top of the disc. */
  readonly top: number;
  /** In pixels, to be added to `left`. */
  readonly gapX: number;
  /** In pixels, to be added to `top`. */
  readonly gapY: number;
  /** In percent of the width of the Markers. */
  readonly shiftX: number;
  /** In percent of the height of the Markers. */
  readonly shiftY: number;
}

/** What the circle leaves to the content of one Seat. */
export interface SeatSpace {
  readonly width: number;
  readonly discSize: number;
  readonly largestHand: number;
  readonly largestVote: number;
  /** Away from the centre, because the Markers take the room towards it or above the disc. */
  readonly outwardSide: "left" | "right";
  readonly markers: MarkerPlace;
}

export interface SeatPlace {
  /** The centre of the disc. */
  readonly left: number;
  readonly top: number;
  /** Seen from the centre of the circle, in degrees clockwise from the right. */
  readonly angle: number;
  readonly space: SeatSpace;
}

/** Seats are counted from 0, clockwise from the top. */
export function seatPlace(index: number, seatCount: number): SeatPlace {
  const angle = -90 + (index * 360) / seatCount;
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    left: circleCentre.left + radius * cos,
    top: circleCentre.top + radius * sin,
    angle,
    space: seatSpace(cos, sin, seatCount),
  };
}

function seatSpace(cos: number, sin: number, seatCount: number): SeatSpace {
  const toNextSeat = 2 * radius * Math.sin(Math.PI / Math.max(seatCount, 2));
  const width = Math.min(17, 0.98 * toNextSeat);
  const discSize = Math.min(13, 0.44 * toNextSeat);
  return {
    width,
    discSize,
    largestHand: 0.19 * toNextSeat,
    largestVote: 0.145 * toNextSeat,
    outwardSide: cos > 0 ? "right" : "left",
    markers: markerPlace(cos, sin, width, discSize),
  };
}

/**
 * At the sides of the circle the neighbours stand above and below, so the room lies towards the
 * centre and grows towards the middle line; at the top and bottom it lies above the disc, leaning
 * away from the nearer neighbour.
 */
function markerPlace(cos: number, sin: number, width: number, discSize: number): MarkerPlace {
  const inward = cos > 0 ? -1 : 1;
  if (Math.abs(sin) < 0.6) {
    return {
      left: width / 2 + (inward * width) / 2,
      top: discSize / 2,
      gapX: inward * 4,
      gapY: 0,
      shiftX: -50 + inward * 50,
      shiftY: Math.abs(sin) < 0.25 ? -50 : sin < 0 ? 0 : -100,
    };
  }
  const lean = Math.abs(cos) <= 0.3 ? 0 : sin > 0 ? inward : -inward;
  return {
    left: width / 2 - (lean * discSize) / 2,
    top: 0,
    gapX: 0,
    gapY: -6,
    shiftX: -50 + lean * 50,
    shiftY: -100,
  };
}
