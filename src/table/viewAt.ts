// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { OwnHand } from "./nomination";
import type { PlayerView } from "./playerView";
import { lockTime, pointerAt } from "./timetable";

/**
 * The view as it stands at another time of the same vote in turn. Only the count has to come from
 * the Moderator, because the weight of a vote is secret.
 */
export function viewAt(view: PlayerView, now: number): PlayerView {
  const { nomination, ownHand, ownSeat, seats } = view;
  if (nomination?.timetable === undefined) return view;
  const { timetable } = nomination;
  const pointer = pointerAt(timetable, seats, now);
  const isLocked = lockTime(timetable, ownSeat) <= now;
  return {
    ...view,
    nomination: { ...nomination, pointer },
    ownHand: ownHand && (isLocked ? locked[ownHand] : unlocked[ownHand]),
  };
}

const locked: Record<OwnHand, OwnHand> = {
  canRaise: "standsLowered",
  standsLowered: "standsLowered",
  canLower: "standsRaised",
  standsRaised: "standsRaised",
  cannotVote: "cannotVote",
};

const unlocked: Record<OwnHand, OwnHand> = {
  canRaise: "canRaise",
  standsLowered: "canRaise",
  canLower: "canLower",
  standsRaised: "canLower",
  cannotVote: "cannotVote",
};
