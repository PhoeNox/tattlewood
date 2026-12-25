// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "../../table/game";
import type { PublicNomination } from "../../table/nominationView";

/** What a Seat is in an open Nomination. */
export type NominationPart = "nominator" | "nominee" | "both";

/** Until its Vote is closed; neither for most Seats. */
export function nominationPart(
  { state, nominator, nominee }: PublicNomination, seat: SeatId,
): NominationPart | undefined {
  if (state === "closed") return undefined;
  if (seat === nominator) return seat === nominee ? "both" : "nominator";
  return seat === nominee ? "nominee" : undefined;
}
