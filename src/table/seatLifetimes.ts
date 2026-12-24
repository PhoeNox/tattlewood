// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Seat } from "./game";

/** What can happen to a Seat within one game that makes it forget something. */
export type SeatChange = "newRoles" | "newPlayer";

/** Only the hand-overs outlive the game, since a new one starts with empty Seats. */
const endsWith: Record<Exclude<keyof Seat, "id" | "playerName">, readonly SeatChange[]> = {
  trueRole: ["newRoles"],
  team: ["newRoles"],
  believedRole: ["newRoles"],
  believedTeam: ["newRoles"],
  markers: ["newRoles"],
  snapshot: ["newRoles", "newPlayer"],
  life: [],
  lastVoteTaken: [],
  handOvers: [],
};

export function seatAfter(change: SeatChange, seat: Seat): Seat {
  const ended = Object.entries(endsWith).filter(([, changes]) => changes.includes(change));
  const forgotten = Object.fromEntries(ended.map(([field]) => [field, undefined]));
  return { ...seat, ...forgotten };
}
