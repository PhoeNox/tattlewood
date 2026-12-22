// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { NightEntry } from "../content/roleSet";
import type { Game, Seat, SeatId } from "./game";
import type { NightEntryIndex } from "./phase";
import { stageOf } from "./stage";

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
  const others = game.nightProgress.filter((other) => other !== entry);
  const nightProgress = ticked ? [...others, entry] : others;
  return { ...game, nightProgress };
}

export function tonightsOrder(game: Game): NightStep[] {
  const stage = stageOf(game);
  if (stage.kind !== "running" || stage.phase?.kind !== "night") return [];
  const { firstNight, laterNights } = stage.roleSet;
  const entries = stage.phase.number === 1 ? firstNight : laterNights;
  return entries.map((entry, index) => ({
    entry,
    seats: game.seats.filter((seat) => isWokenFor(entry, seat)).map((seat) => seat.id),
    ticked: game.nightProgress.includes(index),
  }));
}

/** By what a Seat believes, because the Moderator wakes it for that. */
function isWokenFor({ wakes }: NightEntry, seat: Seat): boolean {
  if (wakes === undefined) return false;
  if ("role" in wakes) return seat.believedRole === wakes.role;
  return seat.believedTeam === wakes.team;
}
