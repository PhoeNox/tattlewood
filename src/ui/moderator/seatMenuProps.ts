// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Readable } from "../../session/readable";
import type { Arrival, ArrivalId } from "../../session/seatLinks";
import type { Game, Seat } from "../../table/game";
import type { ModeratorAction } from "../../table/moderatorAction";

/** For the menu at a Seat as well as for what it shows under "More". */
export interface SeatMenuProps {
  seat: Seat;
  game: Game;
  connected: boolean;
  arrivals: Readable<readonly Arrival[]>;
  onact: (action: ModeratorAction) => void;
  /** Begins a Nomination by this Seat. */
  onnominate: () => void;
  onhandover: (arrival: ArrivalId) => void;
}
