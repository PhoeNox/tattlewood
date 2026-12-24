// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Rulebook, TeamId } from "../content/rulebook";

/** Day and night of the same number belong together, in the order the Rulebook starts with. */
export interface Phase {
  readonly kind: "day" | "night";
  readonly number: number;
}

/** Index into the Night Order of the current night. */
export type NightEntryIndex = number;

export interface PhaseState {
  /** Set once a game is chosen, before it counts, so it is read only through `stage.ts`. */
  readonly phase?: Phase;
  /** The ticked entries of the current night. */
  readonly nightProgress: readonly NightEntryIndex[];
}

/**
 * Whether the table is under the rules of the night, which hide the Cameras. Once a winner is
 * entered those of the day hold even by night, because the group then talks it through.
 */
export function isNightAtTable(
  { phase, winner }: { readonly phase?: Phase; readonly winner?: TeamId },
): boolean {
  return phase?.kind === "night" && winner === undefined;
}

export function firstPhase(rulebook: Rulebook): Required<PhaseState> {
  return { phase: { kind: rulebook.startsWith, number: 1 }, nightProgress: [] };
}
