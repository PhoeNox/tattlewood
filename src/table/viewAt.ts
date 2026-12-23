// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { ownHand, type OwnHand } from "./ownHand";
import type { PlayerView } from "./playerView";
import { pointerOf } from "./timetable";

/** The table as the Player's page shows it. */
export interface SeenView extends PlayerView {
  /** Only while a nomination is open. */
  readonly ownHand?: OwnHand;
}

/**
 * The Moderator's view as it stands at that time. Only the count has to come from the Moderator,
 * because the weight of a vote is secret.
 */
export function viewAt(view: PlayerView, now: number): SeenView {
  const { nomination, seats } = view;
  if (nomination === undefined) return view;
  const { timetable } = nomination;
  const pointer = timetable && pointerOf(timetable, seats, now);
  return { ...view, nomination: { ...nomination, pointer }, ownHand: ownHand(view, now) };
}
