// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleSet } from "../content/roleSet";
import type { Rulebook } from "../content/rulebook";
import type { Game } from "./game";
import { noHistory } from "./history";
import { noIdentity } from "./identity";
import { noLastVoteTaken } from "./lastVote";
import { noMarkers } from "./markers";
import { noSnapshot } from "./snapshot";
import { firstPhase } from "./phase";

/** The pair a game is played with; the Game keeps it, so that a later import changes nothing. */
export interface GameContent {
  readonly rulebook?: Rulebook;
  readonly roleSet?: RoleSet;
}

export type ChooseGame = { type: "chooseGame"; rulebook: Rulebook; roleSet: RoleSet };

/**
 * Clears every Role, Team, nomination and the History, because the Role Set they came from may be
 * gone.
 */
export function chooseGame(game: Game, { rulebook, roleSet }: ChooseGame): Game {
  const cleared = { ...noIdentity, ...noLastVoteTaken, ...noMarkers, ...noSnapshot };
  const seats = game.seats.map((seat) => ({ ...seat, ...cleared }));
  const content = structuredClone({ rulebook, roleSet });
  const phase = firstPhase(rulebook);
  const fresh = { rolesShown: false, everythingRevealed: false, nominations: [] };
  return { ...game, ...content, ...phase, seats, ...fresh, ...noHistory };
}
