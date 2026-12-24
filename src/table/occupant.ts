// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Seat, SeatId } from "./game";

/** The person on a Seat until it goes to someone else; no new game makes them another one. */
export interface Occupant extends Pick<Seat, "handOvers"> {
  readonly seat: SeatId;
}

/** Who has each Seat of a table, as the hand-overs of the Seat. One that is gone is left out. */
export type Occupants = Readonly<Record<SeatId, number>>;

export function occupantsOf(seats: readonly Pick<Seat, "id" | "handOvers">[]): Occupants {
  const occupants = seats.map((seat) => [seat.id, handOversOf(seat)] as const);
  return Object.fromEntries(occupants);
}

export function handOversOf({ handOvers = 0 }: Pick<Seat, "handOvers">): number {
  return handOvers;
}

/** Whether the Seat is still there and nobody else has it by now. */
export function isStillSeated(occupants: Occupants, occupant: Occupant): boolean {
  return occupants[occupant.seat] === handOversOf(occupant);
}

/** The same text as long as the Seat has the same Occupant, for a list with something for each. */
export function occupantKey(occupants: Occupants, seat: SeatId): string {
  return `${seat} ${occupants[seat]}`;
}
