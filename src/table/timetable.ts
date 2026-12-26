// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "./game";

/**
 * Fixed at the start of a vote in turn, so that every browser works out on its own where the
 * Pointer is and which Seats are locked. All times are in milliseconds, by a clock that never
 * jumps: that of the Moderator's page or, in what a Player's session publishes, of the own page.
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
  /** Missing only when every Seat in the order was deleted. */
  readonly at?: SeatId;
  /** Until it reaches the first Seat. Meanwhile it rests on the nominated one, not locking it. */
  readonly countdown?: Countdown;
}

/** The seconds left, and then "go" for the way to the first Seat. */
export type Countdown = number | "go";

const COUNTDOWN_SECONDS = 3;

/** A hand still counts this long after the lock: a click made in time needs a while to arrive. */
export const LATE_VOTE_MS = 250;

/** A Seat admitted during the vote is not in the order and counts as locked all along. */
export function lockTime(timetable: Timetable, seat: SeatId): number {
  const place = timetable.order.indexOf(seat);
  return place < 0 ? -Infinity : lockTimeOfPlace(timetable, place);
}

/** From then on the Players can change nothing in the vote any more. */
export function endTime(timetable: Timetable): number {
  return lockTimeOfPlace(timetable, timetable.order.length - 1) + LATE_VOTE_MS;
}

/** When the Pointer sets out from the nominated Seat, with the full pace for the first one. */
export function goTime({ start }: Timetable): number {
  return start + COUNTDOWN_SECONDS * 1000;
}

/** How long the Pointer then moves until it locks the last Seat, in milliseconds. */
export function travelTime({ order, pace }: Timetable): number {
  return order.length * pace;
}

/** As long as no Seat is locked, time alone changes nothing that counts. */
export function isBeforeFirstLock(timetable: Timetable, now: number): boolean {
  return now < lockTimeOfPlace(timetable, 0);
}

/** When the table looks different again; undefined once the vote is over. */
export function nextStep(timetable: Timetable, now: number): number | undefined {
  const { start, order } = timetable;
  const countdown = Array.from(
    { length: COUNTDOWN_SECONDS }, (_, second) => start + (second + 1) * 1000,
  );
  const locks = order.map((_, place) => lockTimeOfPlace(timetable, place));
  return [...countdown, ...locks, endTime(timetable)].find((time) => time > now);
}

/**
 * Where the Pointer rests from "go" on, one Seat for each pace and at last the one it ends at. The
 * time of a Seat deleted meanwhile passes as well, while it rests on the one before.
 */
export function pointerRoute(
  { order }: Timetable, seats: readonly { readonly id: SeatId }[],
): SeatId[] {
  const present = order.map((seat) => (seats.some(({ id }) => id === seat) ? seat : undefined));
  const startsAt = present.findLast((seat) => seat !== undefined);
  if (startsAt === undefined) return [];
  const route = [startsAt];
  present.forEach((seat, place) => route.push(seat ?? route[place]));
  return route;
}

export function pointerOf(
  timetable: Timetable, seats: readonly { readonly id: SeatId }[], now: number,
): Pointer {
  const reached = timetable.order.filter((seat) => lockTime(timetable, seat) <= now);
  const at = pointerRoute(timetable, seats)[reached.length];
  const hasArrived = reached.some((seat) => seats.some(({ id }) => id === seat));
  return hasArrived ? { at } : { at, countdown: countdownAt(timetable, now) };
}

/** A page whose clock is slightly behind may see a time before the start. */
function countdownAt(timetable: Timetable, now: number): Countdown {
  const secondsLeft = Math.ceil((goTime(timetable) - now) / 1000);
  return secondsLeft > 0 ? Math.min(secondsLeft, COUNTDOWN_SECONDS) : "go";
}

function lockTimeOfPlace(timetable: Timetable, place: number): number {
  return goTime(timetable) + (place + 1) * timetable.pace;
}
