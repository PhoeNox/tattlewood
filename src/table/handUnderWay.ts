// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { OwnHand, RaiseHand } from "./nomination";
import type { PlayerView } from "./playerView";

/**
 * The view as the Player's click changes it before the Moderator has answered. The count stays,
 * because the weight of a vote is secret. The hand stays also when it is locked meanwhile: the
 * click may still have been in time.
 */
export function withHandUnderWay(view: PlayerView, { raised, attempt }: RaiseHand): PlayerView {
  const { nomination, ownSeat } = view;
  const ownHand = ownHandAfter(view, raised);
  if (nomination?.attempt !== attempt || ownHand === undefined) return view;
  const others = nomination.hands.filter((seat) => seat !== ownSeat);
  const hands = raised ? [...others, ownSeat] : others;
  return { ...view, ownHand, nomination: { ...nomination, hands } };
}

/**
 * Whether the Moderator's answer leaves the hand otherwise than the click wanted it, in the same
 * attempt at the vote: a new one begins without hands anyway.
 */
export function isHandRefused(
  { nomination, ownSeat }: PlayerView, { raised, attempt }: RaiseHand,
): boolean {
  return nomination?.attempt === attempt && nomination.hands.includes(ownSeat) !== raised;
}

/** Undefined when the click changes nothing. */
function ownHandAfter(view: PlayerView, raised: boolean): OwnHand | undefined {
  switch (view.ownHand) {
    case "canRaise": return raised ? "canLower" : undefined;
    case "standsLowered": return raised ? "standsRaised" : undefined;
    case "canLower": return raised ? undefined : loweredHand(view, "canRaise");
    case "standsRaised": return raised ? undefined : loweredHand(view, "standsLowered");
    default: return undefined;
  }
}

/** A hand raised before its Seat lost the vote can only go down. */
function loweredHand({ seats, ownSeat }: PlayerView, otherwise: OwnHand): OwnHand {
  const mayVote = seats.find((seat) => seat.id === ownSeat)?.canVote;
  return mayVote ? otherwise : "cannotVote";
}
