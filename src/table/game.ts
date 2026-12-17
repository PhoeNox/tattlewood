// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

export type SeatId = string;

export interface Seat {
  readonly id: SeatId;
  readonly playerName: string;
}

/** The authoritative state of a Room, held by the Moderator. Seats stand clockwise. */
export interface Game {
  readonly seats: readonly Seat[];
}

export const emptyGame: Game = { seats: [] };
