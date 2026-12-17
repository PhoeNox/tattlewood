// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import { changeCurrent, closeVote, currentNomination, type Nomination } from "./nomination";

/** Goes around the circle in a vote in turn; the Moderator's session moves it at its pace. */
export interface Pointer {
  /** Milliseconds from one Seat to the next. */
  readonly pace: number;
  /** Fixed at the start, so that a Seat admitted or deleted meanwhile does not send it astray. */
  readonly order: readonly SeatId[];
  /** In the order reached; their votes are locked for the Players. */
  readonly reached: readonly SeatId[];
}

/** Ends the pointer early; the vote does not count, but the nomination stands. */
export type AbortVote = { type: "abortVote" };

export function startPointer(game: Game, { nominee }: Nomination, pace: number): Pointer {
  return { pace, order: turnOrder(game, nominee), reached: [] };
}

/** Reaches the next Seat still at the table, and closes the vote one step after the last one. */
export function movePointer(game: Game): Game {
  const current = currentNomination(game);
  const pointer = current?.pointer;
  if (current?.state !== "voting" || pointer === undefined) return game;
  const next = pointer.order.find(
    (seat) => !pointer.reached.includes(seat) && game.seats.some((other) => other.id === seat),
  );
  if (next === undefined) return closeVote(game);
  const reached = [...pointer.reached, next];
  return changeCurrent(game, "voting", { pointer: { ...pointer, reached } });
}

export function abortVote(game: Game): Game {
  return changeCurrent(game, "voting", { state: "entered", votes: [], pointer: undefined });
}

/** Locked for the Player only; the Moderator still changes it. */
export function isLocked({ pointer }: Nomination, seat: SeatId): boolean {
  return pointer?.reached.includes(seat) ?? false;
}

/** Clockwise from the Seat after the nominated one, ending at it. */
function turnOrder(game: Game, nominee: SeatId): SeatId[] {
  const seats = game.seats.map((seat) => seat.id);
  const after = seats.indexOf(nominee) + 1;
  return [...seats.slice(after), ...seats.slice(0, after)];
}
