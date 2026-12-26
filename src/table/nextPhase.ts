// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";
import { recorded } from "./history";
import { cancelNomination } from "./nomination";
import { comingPhase } from "./stage";
import { stopTimer } from "./timer";

export type NextPhase = { type: "nextPhase" };

/** A new night starts with no entry ticked. A vote left open does not count, and a Timer ends. */
export function nextPhase(game: Game): Game {
  const phase = comingPhase(game);
  if (phase === undefined) return game;
  const cancelled = cancelNomination(game);
  const ended = stopTimer(cancelled);
  const next = { ...ended, phase, nightProgress: [] };
  return recorded(next, { type: "phaseChanged", phase });
}
