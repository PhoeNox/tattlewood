// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { recorded } from "./history";
import { cancelNomination } from "./nomination";
import type { Phase } from "./phase";

export type NextPhase = { type: "nextPhase" };

/** A new night starts with no entry ticked, and a vote left open does not count. */
export function nextPhase(game: Game): Game {
  if (game.phase === undefined || game.rulebook === undefined) return game;
  const kind = game.phase.kind === "day" ? "night" : "day";
  const startsAnew = kind === game.rulebook.startsWith;
  const number = startsAnew ? game.phase.number + 1 : game.phase.number;
  const phase: Phase = { kind, number };
  const next = { ...cancelNomination(game), phase, nightProgress: [] };
  return recorded(next, { type: "phaseChanged", phase });
}
