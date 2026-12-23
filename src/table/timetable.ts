// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "./game";

/**
 * Fixed at the start of a vote in turn, so that every browser works out on its own where the
 * Pointer is and which Seats are locked. All times are in milliseconds, by a clock of the
 * Moderator's page that never jumps.
 */
export interface Timetable {
  readonly start: number;
  /** Milliseconds from one Seat to the next. */
  readonly pace: number;
  /** Clockwise from the Seat after the nominated one, which comes last. */
  readonly order: readonly SeatId[];
}

/** Goes around the circle in a vote in turn. */
export interface Pointer {
  /** Missing until it reaches the first Seat. */
  readonly at?: SeatId;
}

export const COUNTDOWN_MS = 3_000;

/** A hand still counts this long after the lock, because a click in time needs a while to arrive. */
export const LATE_HAND_MS = 250;

/** A Seat admitted during the vote is not in the order and counts as locked all along. */
export function lockTime(timetable: Timetable, seat: SeatId): number {
  const place = timetable.order.indexOf(seat);
  return place < 0 ? -Infinity : lockTimeOfPlace(timetable, place);
}

/** From then on the Players can change nothing in the vote any more. */
export function endTime(timetable: Timetable): number {
  return lockTimeOfPlace(timetable, timetable.order.length - 1) + LATE_HAND_MS;
}

/** When the table looks different again; undefined once the vote is over. */
export function nextStep(timetable: Timetable, now: number): number | undefined {
  const locks = timetable.order.map((_, place) => lockTimeOfPlace(timetable, place));
  return [...locks, endTime(timetable)].find((time) => time > now);
}

/** The time of a Seat deleted meanwhile passes as well, while it rests on the one before. */
export function pointerAt(
  timetable: Timetable, seats: readonly { readonly id: SeatId }[], now: number,
): Pointer {
  const at = timetable.order.findLast(
    (seat) => lockTime(timetable, seat) <= now && seats.some(({ id }) => id === seat),
  );
  return { at };
}

function lockTimeOfPlace({ start, pace }: Timetable, place: number): number {
  return start + COUNTDOWN_MS + (place + 1) * pace;
}
