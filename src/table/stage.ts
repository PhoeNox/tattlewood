// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RoleSet } from "../content/roleSet";
import type { Rulebook } from "../content/rulebook";
import type { Game } from "./game";
import type { Phase } from "./phase";

interface ChosenPair {
  readonly rulebook: Rulebook;
  readonly roleSet: RoleSet;
}

/** How far the Room has come with its game. It is derived from the stored fields, never stored. */
export type Stage =
  | { readonly kind: "noGame" }
  | { readonly kind: "preparing" } & ChosenPair
  /** The Phase is missing only in a game stored by a version that knew none. */
  | { readonly kind: "running"; readonly phase?: Phase } & ChosenPair;

export function stageOf(game: Game): Stage {
  const { rulebook, roleSet, rolesShown } = game;
  if (rulebook === undefined || roleSet === undefined) return { kind: "noGame" };
  if (!rolesShown) return { kind: "preparing", rulebook, roleSet };
  return { kind: "running", rulebook, roleSet, phase: phaseThatCounts(game) };
}

/** None until the Roles are shown. It reads the same from a Player's view as from the game. */
export function phaseThatCounts(
  { phase, rolesShown }: Pick<Game, "phase" | "rolesShown">,
): Phase | undefined {
  return rolesShown ? phase : undefined;
}

/** Only in a Phase of the day of a running game, with or without a winner. */
export function mayRecall(game: Pick<Game, "phase" | "rolesShown">): boolean {
  return phaseThatCounts(game)?.kind === "day";
}

/**
 * Whether the table is under the rules of the night, which hide the Cameras. Once a winner is
 * entered those of the day hold even by night, because the group then talks it through.
 */
export function isNightAtTable(game: Pick<Game, "phase" | "rolesShown" | "winner">): boolean {
  return phaseThatCounts(game)?.kind === "night" && game.winner === undefined;
}

/**
 * That of the current day and night, 1 without a Phase. Unlike the Phase it counts before the
 * Roles are shown, because dealing again stays on the same day.
 */
export function dayNumber({ phase }: Game): number {
  return phase?.number ?? 1;
}

/**
 * The one the Moderator can switch to, none without a game. Before the Roles are shown it is the
 * one after that which the game would begin with.
 */
export function comingPhase({ phase, rulebook }: Game): Phase | undefined {
  if (phase === undefined || rulebook === undefined) return undefined;
  const kind = phase.kind === "day" ? "night" : "day";
  const startsAnew = kind === rulebook.startsWith;
  return { kind, number: startsAnew ? phase.number + 1 : phase.number };
}
