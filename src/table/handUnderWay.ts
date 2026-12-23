// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { RaiseHand } from "./nomination";
import { movesHand } from "./ownHand";
import type { PlayerView } from "./playerView";

/**
 * The view as the Player's click changes it before the Moderator has answered. The count stays,
 * because the weight of a vote is secret. The hand stays also when it is locked meanwhile: the
 * click may still have been in time.
 */
export function withHandUnderWay(view: PlayerView, click: RaiseHand): PlayerView {
  const { nomination, ownSeat } = view;
  if (nomination === undefined || !movesHand(view, click)) return view;
  const others = nomination.hands.filter((seat) => seat !== ownSeat);
  const hands = click.raised ? [...others, ownSeat] : others;
  return { ...view, nomination: { ...nomination, hands } };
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
