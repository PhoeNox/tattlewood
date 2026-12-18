// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { currentNomination, type NominationState, type Pointer } from "./nomination";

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
  const { nominator, nominee, state, hands, votes, needed, pointer } = nomination;
  return {
    nominatorName: nominator.playerName,
    nomineeName: nominee.playerName,
    state,
    hands: hands.map(({ seat }) => seat),
    votes,
    needed,
    pointer: pointer && publicPointer(pointer),
  };
}

function publicPointer({ reached }: Pointer): PublicPointer {
  const at = reached.at(-1);
  return at === undefined ? { locked: reached } : { at, locked: reached };
}
