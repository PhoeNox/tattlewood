// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleSet } from "../content/roleSet";
import type { Rulebook } from "../content/rulebook";
import type { Game } from "./game";
import { newGame } from "./newGame";
import { firstPhase } from "./phase";

/** The pair a game is played with; the Game keeps it, so that a later import changes nothing. */
export interface GameContent {
  readonly rulebook?: Rulebook;
  readonly roleSet?: RoleSet;
}

export type ChooseGame = { type: "chooseGame"; rulebook: Rulebook; roleSet: RoleSet };

/** Starts a new game, because everything in the one before came from its own pair. */
export function chooseGame(game: Game, { rulebook, roleSet }: ChooseGame): Game {
  const content = structuredClone({ rulebook, roleSet });
  const chatSettings = content.rulebook.chats;
  return { ...newGame(game), ...content, ...firstPhase(rulebook), chatSettings };
}
