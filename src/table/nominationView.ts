// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { currentNomination, type NominationState } from "./nomination";
import { pointerAt, type Pointer, type Timetable } from "./timetable";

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
  readonly timetable?: Timetable;
  /** Where the timetable has it by now. */
  readonly pointer?: Pointer;
}

export function publicNomination(game: Game, now: number): PublicNomination | undefined {
  const nomination = currentNomination(game, now);
  if (nomination === undefined) return undefined;
  const { nominator, nominee, state, hands, votes, needed, timetable } = nomination;
  return {
    nominatorName: nominator.playerName,
    nomineeName: nominee.playerName,
    state,
    hands: hands.map(({ seat }) => seat),
    votes,
    needed,
    timetable,
    pointer: timetable && pointerAt(timetable, game.seats, now),
  };
}
