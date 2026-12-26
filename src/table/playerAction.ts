// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { moveHand, type MoveHand } from "./hand";
import { castVote, type CastVote } from "./nomination";
import { isVoteAccepted } from "./ownVote";
import { viewFor } from "./playerView";

/** All a Player can do at the table; everything else is the Moderator's. */
export type PlayerAction = CastVote | MoveHand;

/** Arriving now; the same game when it is too late or the hand cannot do that. */
export function applyPlayerAction(
  game: Game, seat: SeatId, action: PlayerAction, now: number,
): Game {
  if (action.type === "moveHand") return moveHand(game, seat, action);
  const view = viewFor(game, seat, now);
  return isVoteAccepted(view, action, now) ? castVote(game, seat, action) : game;
}
