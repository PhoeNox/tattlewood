// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Rulebook } from "../content/rulebook";
import type { Game } from "./game";
import { recorded } from "./history";
import { closedNominations } from "./nomination";

/** Day and night of the same number belong together, in the order the Rulebook starts with. */
export interface Phase {
  readonly kind: "day" | "night";
  readonly number: number;
}

/** Index into the Night Order of the current night. */
export type NightEntryIndex = number;

export interface PhaseState {
  /** Set once a game is chosen, but `phaseThatCounts` tells whether it counts yet. */
  readonly phase?: Phase;
  /** The ticked entries of the current night. */
  readonly nightProgress: readonly NightEntryIndex[];
}

export type NextPhase = { type: "nextPhase" };

/** None until the Roles are shown. */
export function phaseThatCounts({ phase, rolesShown }: Game): Phase | undefined {
  return rolesShown ? phase : undefined;
}

export function firstPhase(rulebook: Rulebook): Required<PhaseState> {
  return { phase: { kind: rulebook.startsWith, number: 1 }, nightProgress: [] };
}

/** A new night starts with no entry ticked, and a vote left open does not count. */
export function nextPhase(game: Game): Game {
  if (game.phase === undefined || game.rulebook === undefined) return game;
  const kind = game.phase.kind === "day" ? "night" : "day";
  const startsAnew = kind === game.rulebook.startsWith;
  const number = startsAnew ? game.phase.number + 1 : game.phase.number;
  const nominations = closedNominations(game);
  const phase: Phase = { kind, number };
  const next = { ...game, phase, nightProgress: [], nominations };
  return recorded(next, { type: "phaseChanged", phase });
}
