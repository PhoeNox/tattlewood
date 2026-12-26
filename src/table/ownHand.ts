// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { areHandsVotes, type RaiseHand } from "./nomination";
import type { PlayerView } from "./playerView";
import { LATE_HAND_MS, lockTime } from "./timetable";

/** What a Player can do with their hand in the running Vote, or why they can do nothing. */
export type OwnHand =
  | "canRaise" | "canLower"
  /** Locked by the Pointer. */
  | "standsRaised" | "standsLowered"
  | "cannotVote";

/** Undefined while hands are no votes. */
export function ownHand(view: PlayerView, now: number): OwnHand | undefined {
  const isLocked = ownLockTime(view) <= now;
  return ownHandWhen(view, isLocked);
}

/** Leaves out the Pointer, because the click may have been in time before it locked the Seat. */
export function movesHand(view: PlayerView, { raised, attempt }: RaiseHand): boolean {
  const needed: OwnHand = raised ? "canRaise" : "canLower";
  return view.nomination?.attempt === attempt && ownHandWhen(view, false) === needed;
}

/** Whether the click counts when it reaches the Moderator now. */
export function isHandAccepted(view: PlayerView, click: RaiseHand, now: number): boolean {
  const isTooLate = now > ownLockTime(view) + LATE_HAND_MS;
  return !isTooLate && movesHand(view, click);
}

/**
 * Lowering needs no vote, because a hand raised before the vote was taken away would be stuck
 * otherwise.
 */
function ownHandWhen(view: PlayerView, isLocked: boolean): OwnHand | undefined {
  const { nomination, ownSeat } = view;
  if (nomination === undefined || !areHandsVotes(view)) return undefined;
  if (nomination.hands.includes(ownSeat)) return isLocked ? "standsRaised" : "canLower";
  if (!mayVote(view)) return "cannotVote";
  return isLocked ? "standsLowered" : "canRaise";
}

/** A Seat admitted during the vote in turn gets a vote only from the Moderator. */
function mayVote({ nomination, ownSeat, seats }: PlayerView): boolean {
  const isLeftOut = nomination?.timetable?.order.includes(ownSeat) === false;
  const seat = seats.find(({ id }) => id === ownSeat);
  return !isLeftOut && seat?.canVote === true;
}

function ownLockTime({ nomination, ownSeat }: PlayerView): number {
  const timetable = nomination?.timetable;
  return timetable === undefined ? Infinity : lockTime(timetable, ownSeat);
}
