// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Rulebook, TeamId } from "../content/rulebook";
import type { Game } from "./game";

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

/** None until the Roles are shown. */
export function phaseThatCounts(
  { phase, rolesShown }: Pick<Game, "phase" | "rolesShown">,
): Phase | undefined {
  return rolesShown ? phase : undefined;
}

/**
 * Cameras return even by night once a winner is entered, because the group then talks it through.
 */
export function areCamerasHidden(
  { phase, winner }: { readonly phase?: Phase; readonly winner?: TeamId },
): boolean {
  return phase?.kind === "night" && winner === undefined;
}

export function firstPhase(rulebook: Rulebook): Required<PhaseState> {
  return { phase: { kind: rulebook.startsWith, number: 1 }, nightProgress: [] };
}
