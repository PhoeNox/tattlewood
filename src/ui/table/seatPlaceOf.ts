// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "../../table/game";
import type { CircleLayout, SeatPlace } from "./circleLayout";

/** Undefined without a Seat, as after deleting it. The layout has the Seats in the same order. */
export function seatPlaceOf(
  seat: SeatId | undefined, seats: readonly { readonly id: SeatId }[],
  layout: Pick<CircleLayout, "seats">,
): SeatPlace | undefined {
  const index = seats.findIndex(({ id }) => id === seat);
  return layout.seats[index];
}
