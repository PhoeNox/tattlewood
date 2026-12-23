// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { raiseHand, type RaiseHand } from "./nomination";

/** All a Player can do at the table; everything else is the Moderator's. */
export type PlayerAction = RaiseHand;

/** Whether it came in time depends on when it arrives, which is now. */
export function applyPlayerAction(
  game: Game, seat: SeatId, action: PlayerAction, now: number,
): Game {
  return raiseHand(game, seat, action, now);
}
