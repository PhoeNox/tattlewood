// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { withVote } from "./changeVote";
import type { Game, SeatId } from "./game";
import { isAliveForPlayers } from "./life";
import { currentNomination } from "./nomination";
import { isLocked } from "./pointer";

/** All a Player can do at the table; everything else is the Moderator's. */
export type PlayerAction = RaiseHand;

export type RaiseHand = { type: "raiseHand"; raised: boolean };

/** A Player changes only their own vote, and only while it is open and not locked. */
export function applyPlayerAction(game: Game, seatId: SeatId, { raised }: PlayerAction): Game {
  const seat = game.seats.find((other) => other.id === seatId);
  const nomination = currentNomination(game);
  if (
    seat === undefined
    || !isAliveForPlayers(seat)
    || nomination?.state !== "voting"
    || isLocked(nomination, seatId)
  ) {
    return game;
  }
  const changed = withVote(nomination, seatId, { raised });
  const nominations = game.nominations!.map((other) => (other === nomination ? changed : other));
  return { ...game, nominations };
}
