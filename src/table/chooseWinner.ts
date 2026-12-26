// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TeamId } from "../content/rulebook";
import type { Game } from "./game";
import { areHandsVotesIn } from "./nomination";

export type ChooseWinner = { type: "chooseWinner"; team: TeamId | undefined };

/**
 * A Vote still open goes on once the winner is taken back, and as at its start all Hands go down.
 */
export function chooseWinner(game: Game, { team }: ChooseWinner): Game {
  const chosen = { ...game, winner: team };
  return areHandsVotesIn(chosen) ? { ...chosen, wishesToSpeak: [] } : chosen;
}
