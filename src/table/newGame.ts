// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { emptyGame, emptySeat, type Game } from "./game";

export type NewGame = { type: "newGame" };

/**
 * Starts from an empty game, so that nothing but the Seats, their names and the counters of
 * the Room and its Seats is kept. Room and Invitation live outside the Game.
 */
export function newGame(game: Game): Game {
  const seats = game.seats.map(({ id, playerName, handOvers }) =>
    ({ ...emptySeat(id, playerName), handOvers }));
  const { gameNumber, seatingNumber, voteAttempt } = game;
  return { ...emptyGame, gameNumber: gameNumber + 1, seatingNumber, voteAttempt, seats };
}
