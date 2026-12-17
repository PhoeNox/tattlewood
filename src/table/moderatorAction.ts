// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { deleteSeat, moveSeat, type DeleteSeat, type MoveSeat } from "./seats";

export type ModeratorAction = MoveSeat | DeleteSeat;

type Apply<Action extends ModeratorAction> = (game: Game, action: Action) => Game;
type ActionOf<Type> = Extract<ModeratorAction, { type: Type }>;

const appliers: { [Type in ModeratorAction["type"]]: Apply<ActionOf<Type>> } = {
  moveSeat,
  deleteSeat,
};

export function applyModeratorAction(game: Game, action: ModeratorAction): Game {
  const apply = appliers[action.type] as Apply<ModeratorAction>;
  return apply(game, action);
}
