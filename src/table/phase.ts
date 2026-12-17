// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Rulebook } from "../content/rulebook";
import type { Game } from "./game";
import { recorded } from "./history";
import { withoutOpen } from "./nomination";

/** Day and night of the same number belong together, in the order the Rulebook starts with. */
export interface Phase {
  readonly kind: "day" | "night";
  readonly number: number;
}

/** Index into the Night Order of the current night. */
export type NightEntryIndex = number;

/** Both are set once a game is chosen. */
export interface PhaseState {
  readonly phase?: Phase;
  /** The ticked entries of the current night. */
  readonly nightProgress?: readonly NightEntryIndex[];
}

export type NextPhase = { type: "nextPhase" };

export function firstPhase(rulebook: Rulebook): Required<PhaseState> {
  return { phase: { kind: rulebook.startsWith, number: 1 }, nightProgress: [] };
}

/** A new night starts with no entry ticked, and a vote left open does not count. */
export function nextPhase(game: Game): Game {
  if (game.phase === undefined || game.rulebook === undefined) return game;
  const kind = game.phase.kind === "day" ? "night" : "day";
  const startsAnew = kind === game.rulebook.startsWith;
  const number = startsAnew ? game.phase.number + 1 : game.phase.number;
  const nominations = withoutOpen(game.nominations ?? []);
  const phase: Phase = { kind, number };
  return recorded({ ...game, phase, nightProgress: [], nominations }, { type: "phaseChanged", phase });
}
