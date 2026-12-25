// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { circleLayout, type SeatPlace } from "./circleLayout";

/** Where the Seats of a rendered table stand, which has the size that testSetup.ts gives it. */
export function renderedPlaces(seatCount: number): readonly SeatPlace[] {
  const { clientWidth: width, clientHeight: height } = document.body;
  return circleLayout(seatCount, { width, height }, { width: 0, height: 0 }).seats;
}
