// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { areHandsVotes } from "./nomination";
import { movesHand } from "./ownHand";
import type { PlayerAction } from "./playerAction";
import type { PlayerView } from "./playerView";
import { wishesAfter } from "./wishToSpeak";

/**
 * The view as the Player's click changes it before the Moderator has answered. The count stays,
 * because the weight of a vote is secret. The hand stays also when it is locked meanwhile: the
 * click may still have been in time.
 */
export function withHandUnderWay(view: PlayerView, click: PlayerAction): PlayerView {
  const { nomination, ownSeat } = view;
  if (click.type === "wishToSpeak") {
    if (areHandsVotes(view)) return view;
    const wishesToSpeak = wishesAfter(view.wishesToSpeak, ownSeat, click.raised);
    return { ...view, wishesToSpeak };
  }
  if (nomination === undefined || !movesHand(view, click)) return view;
  const others = nomination.hands.filter((seat) => seat !== ownSeat);
  const hands = click.raised ? [...others, ownSeat] : others;
  return { ...view, nomination: { ...nomination, hands } };
}

/**
 * Whether the Moderator's answer leaves a vote otherwise than the click wanted it, in the same
 * attempt: a new one begins without hands anyway, as all Hands to speak go down with a Vote.
 */
export function isHandRefused(
  { nomination, ownSeat }: PlayerView, click: PlayerAction,
): boolean {
  return click.type === "raiseHand" && nomination?.attempt === click.attempt
    && nomination.hands.includes(ownSeat) !== click.raised;
}
