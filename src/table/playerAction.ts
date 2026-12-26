// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { raiseHand, type RaiseHand } from "./nomination";
import { isHandAccepted } from "./ownHand";
import { viewFor } from "./playerView";
import { wishToSpeak, type WishToSpeak } from "./wishToSpeak";

/** All a Player can do at the table; everything else is the Moderator's. */
export type PlayerAction = RaiseHand | WishToSpeak;

/** Arriving now; the same game when it is too late or the hand cannot do that. */
export function applyPlayerAction(
  game: Game, seat: SeatId, action: PlayerAction, now: number,
): Game {
  if (action.type === "wishToSpeak") return wishToSpeak(game, seat, action);
  const view = viewFor(game, seat, now);
  return isHandAccepted(view, action, now) ? raiseHand(game, seat, action) : game;
}
