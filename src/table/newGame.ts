// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { emptyGame, emptySeat, type Game } from "./game";

export type NewGame = { type: "newGame" };

/**
 * Starts from an empty game, so that nothing but the Seats and their names is kept. Room and
 * Invitation live outside the Game.
 */
export function newGame(game: Game): Game {
  const seats = game.seats.map(({ id, playerName }) => emptySeat(id, playerName));
  return { ...emptyGame, gameNumber: game.gameNumber + 1, seats };
}
