// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { raisedVotes, votesFor } from "./changeVote";
import type { Game, SeatId } from "./game";
import { currentNomination, type NominationState } from "./nomination";
import { votesNeeded } from "./voteStanding";

/** The current nomination as everyone at the table sees it. */
export interface PublicNomination {
  readonly nominator: SeatId;
  readonly nominee: SeatId;
  readonly state: NominationState;
  /** The Seats whose hand is raised. */
  readonly hands: readonly SeatId[];
  readonly votes: number;
  /** Missing when the Rulebook asks for no minimum. */
  readonly needed?: number;
}

export function publicNomination(game: Game): PublicNomination | undefined {
  const nomination = currentNomination(game);
  if (nomination === undefined) return undefined;
  return {
    nominator: nomination.nominator,
    nominee: nomination.nominee,
    state: nomination.state,
    hands: raisedVotes(game, nomination).map((vote) => vote.seat),
    votes: votesFor(game, nomination),
    needed: votesNeeded(game, nomination),
  };
}
