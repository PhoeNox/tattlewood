// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, Seat, SeatId } from "./game";
import { withoutOpenVoteOf } from "./nomination";
import { noSnapshot } from "./snapshot";

export type MoveSeat = {
  type: "moveSeat";
  seat: SeatId;
  direction: "clockwise" | "counterclockwise";
};

export type DeleteSeat = { type: "deleteSeat"; seat: SeatId };

export function seatPlayer(game: Game, seat: Seat): Game {
  return { ...game, seats: [...game.seats, seat] };
}

/** Everything but the name and the Snapshot belongs to the Seat and stays with it. */
export function giveSeat(game: Game, seat: SeatId, playerName: string): Game {
  const seats = game.seats.map((other) =>
    other.id === seat ? { ...other, ...noSnapshot, playerName } : other,
  );
  return { ...game, seats };
}

/** Swaps the Seat with its neighbour, across the start of the circle as well. */
export function moveSeat(game: Game, { seat, direction }: MoveSeat): Game {
  const from = game.seats.findIndex((other) => other.id === seat);
  if (from === -1) {
    return game;
  }
  const count = game.seats.length;
  const step = direction === "clockwise" ? 1 : -1;
  const to = (from + step + count) % count;
  const seats = [...game.seats];
  [seats[from], seats[to]] = [seats[to], seats[from]];
  return { ...game, seats };
}

export function deleteSeat(game: Game, { seat }: DeleteSeat): Game {
  const seats = game.seats.filter((other) => other.id !== seat);
  if (seats.length === game.seats.length) return game;
  return withoutOpenVoteOf({ ...game, seats }, seat);
}
