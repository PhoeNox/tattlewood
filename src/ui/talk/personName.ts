// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { playerNameAt } from "../../table/game";
import type { PublicSeat } from "../../table/playerView";
import type { PersonId } from "../../talk/talks";

/** What it takes of a Seat to name its Player. */
export type NamedSeat = Pick<PublicSeat, "id" | "playerName">;

/** Empty for whoever has no Seat. */
export function personName(seats: readonly NamedSeat[], person: PersonId): string {
  return playerNameAt(seats, person) ?? "";
}
