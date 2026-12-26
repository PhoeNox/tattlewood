// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { TeamId } from "../content/rulebook";
import type { SeatId } from "./game";
import { areHandsVotes } from "./nomination";
import type { PublicNomination } from "./nominationView";
import type { Pointer, Timetable } from "./timetable";

/**
 * What a Seat did in the running Vote so far. Once the Pointer has locked it, a raised hand is told
 * by the running count of the votes up to it, itself included.
 */
export type ShownVote = "undecided" | "raised" | "none" | number;

/** Whether its hand is raised as a vote; in a closed Vote all are down again. */
export function hasRaisedHand(
  table: { readonly winner?: TeamId; readonly nomination?: PublicNomination }, seat: SeatId,
): boolean {
  const isRaised = table.nomination?.hands.includes(seat) ?? false;
  return isRaised && areHandsVotes(table);
}

/** Only the Moderator knows the weight of a vote, so for a Player each hand counts once. */
export function shownVote(
  { state, hands, timetable, pointer }: PublicNomination, seat: SeatId,
  weightOf: (seat: SeatId) => number = () => 1,
): ShownVote | undefined {
  if (state !== "voting") return undefined;
  const isRaised = hands.includes(seat);
  if (timetable === undefined || !isLocked(timetable, pointer, seat)) {
    return isRaised ? "raised" : "undecided";
  }
  if (!isRaised) return "none";
  const { order } = timetable;
  return hands
    .filter((other) => order.indexOf(other) <= order.indexOf(seat))
    .reduce((sum, other) => sum + weightOf(other), 0);
}

/** By where the Pointer is, so that the discs and the Pointer never differ. */
function isLocked({ order }: Timetable, pointer: Pointer | undefined, seat: SeatId): boolean {
  if (!order.includes(seat)) return true;
  if (pointer?.at === undefined || pointer.countdown !== undefined) return false;
  return order.indexOf(seat) <= order.indexOf(pointer.at);
}
