// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { currentNomination, type NominationState, type VoteAttempt } from "./nomination";
import { pointerOf, type Pointer, type Timetable } from "./timetable";

/** The current nomination as everyone at the table sees it. */
export interface PublicNomination {
  /** Seats that may have been deleted since. */
  readonly nominator: SeatId;
  readonly nominee: SeatId;
  readonly nominatorName: string;
  readonly nomineeName: string;
  readonly state: NominationState;
  readonly attempt: VoteAttempt;
  /** The Seats whose hand is raised as a vote; none before the Vote, whatever the Moderator set. */
  readonly hands: readonly SeatId[];
  readonly votes: number;
  /** Missing when the Rulebook asks for no minimum. */
  readonly needed?: number;
  /** Only while a vote in turn runs. */
  readonly timetable?: Timetable;
  /** Where the timetable has it by now. */
  readonly pointer?: Pointer;
}

export function publicNomination(game: Game, now: number): PublicNomination | undefined {
  const nomination = currentNomination(game, now);
  if (nomination === undefined) return undefined;
  const { nominator, nominee, state, hands, votes, needed, timetable } = nomination;
  return {
    nominator: nominator.seat,
    nominee: nominee.seat,
    nominatorName: nominator.playerName,
    nomineeName: nominee.playerName,
    state,
    attempt: game.voteAttempt,
    hands: state === "entered" ? [] : hands.map(({ seat }) => seat),
    votes,
    needed,
    timetable,
    pointer: timetable && pointerOf(timetable, game.seats, now),
  };
}
