// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TeamId } from "../content/rulebook";
import type { Game } from "./game";

/** No winning Team means the game goes on. */
export type ChooseWinner = { type: "chooseWinner"; team: TeamId | undefined };

export function chooseWinner(game: Game, { team }: ChooseWinner): Game {
  return { ...game, winner: team };
}
