// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { recorded } from "./history";
import { cancelNomination } from "./nomination";
import { comingPhase } from "./stage";

export type NextPhase = { type: "nextPhase" };

/** A new night starts with no entry ticked, and a vote left open does not count. */
export function nextPhase(game: Game): Game {
  const phase = comingPhase(game);
  if (phase === undefined) return game;
  const next = { ...cancelNomination(game), phase, nightProgress: [] };
  return recorded(next, { type: "phaseChanged", phase });
}
