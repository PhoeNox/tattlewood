// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { changeSeat, type Game, type Seat, type SeatId } from "./game";
import { withoutOpenVoteOf } from "./nomination";
import { handOversOf } from "./occupant";
import { seatAfter } from "./seatLifetimes";
import { withoutWishesOf } from "./wishToSpeak";

export type MoveSeat = {
  type: "moveSeat";
  seat: SeatId;
  direction: "clockwise" | "counterclockwise";
};

export type DeleteSeat = { type: "deleteSeat"; seat: SeatId };

export function seatPlayer(game: Game, seat: Seat): Game {
  return { ...game, seats: [...game.seats, seat], seatingNumber: game.seatingNumber + 1 };
}

export function giveSeat(game: Game, seat: SeatId, playerName: string): Game {
  const handedOver = changeSeat(game, seat, (other) => {
    const handOvers = handOversOf(other) + 1;
    return { ...seatAfter("newPlayer", other), playerName, handOvers };
  });
  const counted = { ...handedOver, seatingNumber: game.seatingNumber + 1 };
  return withoutWishesOf(counted, seat);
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
  const deleted = game.seats.find((other) => other.id === seat);
  if (deleted === undefined) return game;
  const seats = game.seats.filter((other) => other !== deleted);
  const remaining = { ...game, seats, seatingNumber: game.seatingNumber + 1 };
  const silent = withoutWishesOf(remaining, seat);
  return withoutOpenVoteOf(silent, deleted);
}
