// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { voteOf, withVote } from "./changeVote";
import type { Game, SeatId } from "./game";
import { canVote } from "./lastVote";
import { changeCurrent, currentNomination } from "./nomination";
import { isLocked } from "./pointer";

/** All a Player can do at the table; everything else is the Moderator's. */
export type PlayerAction = RaiseHand;

export type RaiseHand = { type: "raiseHand"; raised: boolean };

/** What a Player can do with their hand in the running vote, or why they can do nothing. */
export type OwnHand =
  | "canRaise" | "canLower"
  /** Locked by the Pointer. */
  | "standsRaised" | "standsLowered"
  | "cannotVote";

/**
 * Undefined while no vote runs. Lowering needs no vote, because a hand raised before the vote was
 * taken away would be stuck otherwise.
 */
export function ownHand(game: Game, seatId: SeatId): OwnHand | undefined {
  const seat = game.seats.find((other) => other.id === seatId);
  const nomination = currentNomination(game);
  if (seat === undefined || nomination?.state !== "voting") return undefined;
  const { raised } = voteOf(nomination, seatId);
  if (!raised && !canVote(game, seat)) return "cannotVote";
  if (isLocked(nomination, seatId)) return raised ? "standsRaised" : "standsLowered";
  return raised ? "canLower" : "canRaise";
}

/** A Player changes only their own vote; the same game when their hand cannot do that now. */
export function applyPlayerAction(game: Game, seatId: SeatId, { raised }: PlayerAction): Game {
  const nomination = currentNomination(game);
  const needed: OwnHand = raised ? "canRaise" : "canLower";
  if (nomination === undefined || ownHand(game, seatId) !== needed) return game;
  const changed = withVote(nomination, seatId, { raised });
  return changeCurrent(game, "voting", changed);
}
