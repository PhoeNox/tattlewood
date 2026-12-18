// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { raisedVotes, votesFor } from "./changeVote";
import type { Game, SeatId } from "./game";
import { currentNomination, nameIn, type Nomination, type NominationState } from "./nomination";
import { votesNeeded } from "./voteStanding";

/** The current nomination as everyone at the table sees it. */
export interface PublicNomination {
  readonly nominatorName: string;
  readonly nomineeName: string;
  readonly state: NominationState;
  /** The Seats whose hand is raised. */
  readonly hands: readonly SeatId[];
  readonly votes: number;
  /** Missing when the Rulebook asks for no minimum. */
  readonly needed?: number;
  /** Only while a vote in turn runs. */
  readonly pointer?: PublicPointer;
}

export interface PublicPointer {
  /** Missing until it reaches the first Seat. */
  readonly at?: SeatId;
  readonly locked: readonly SeatId[];
}

export function publicNomination(game: Game): PublicNomination | undefined {
  const nomination = currentNomination(game);
  if (nomination === undefined) return undefined;
  return {
    nominatorName: nameIn(game, nomination, nomination.nominator),
    nomineeName: nameIn(game, nomination, nomination.nominee),
    state: nomination.state,
    hands: raisedVotes(nomination).map((vote) => vote.seat),
    votes: votesFor(nomination),
    needed: votesNeeded(game, nomination),
    pointer: publicPointer(nomination),
  };
}

function publicPointer({ state, pointer }: Nomination): PublicPointer | undefined {
  if (state !== "voting" || pointer === undefined) return undefined;
  const at = pointer.reached.at(-1);
  return at === undefined ? { locked: pointer.reached } : { at, locked: pointer.reached };
}
