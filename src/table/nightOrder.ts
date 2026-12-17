// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { NightEntry } from "../content/roleSet";
import type { Game, Seat, SeatId } from "./game";
import type { NightEntryIndex } from "./phase";

export type TickNightEntry = { type: "tickNightEntry"; entry: NightEntryIndex; ticked: boolean };

/** One entry of tonight's Night Order as the Moderator works through it. */
export interface NightStep {
  readonly entry: NightEntry;
  /** The Seats the Moderator wakes for it. */
  readonly seats: readonly SeatId[];
  readonly ticked: boolean;
}

/** In any order, so that the Moderator may skip an entry and come back to it. */
export function tickNightEntry(game: Game, { entry, ticked }: TickNightEntry): Game {
  const others = (game.nightProgress ?? []).filter((other) => other !== entry);
  const nightProgress = ticked ? [...others, entry] : others;
  return { ...game, nightProgress };
}

/** Empty by day. */
export function tonightsOrder(game: Game): NightStep[] {
  if (game.phase?.kind !== "night" || game.roleSet === undefined) return [];
  const { firstNight, laterNights } = game.roleSet;
  const entries = game.phase.number === 1 ? firstNight : laterNights;
  return entries.map((entry, index) => ({
    entry,
    seats: game.seats.filter((seat) => isWokenFor(entry, seat)).map((seat) => seat.id),
    ticked: game.nightProgress?.includes(index) ?? false,
  }));
}

/** By what a Seat believes, because the Moderator wakes it for that. */
function isWokenFor({ wakes }: NightEntry, seat: Seat): boolean {
  if (wakes === undefined) return false;
  if ("role" in wakes) return seat.believedRole === wakes.role;
  return seat.believedTeam === wakes.team;
}
