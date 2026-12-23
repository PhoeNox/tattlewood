// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { isHandRefused, withHandUnderWay } from "../table/handUnderWay";
import { ownHand } from "../table/ownHand";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import { viewAt, type SeenView } from "../table/viewAt";
import { atNextStep } from "./atNextStep";
import type { Clock } from "./clock";
import type { CommonTime } from "./commonTime";
import type { ActionNumber } from "./messages";
import { writable, type Readable } from "./readable";

/**
 * The table as the Player sees it: the Moderator's last view, carried on by the timetable of a vote
 * in turn and changed by a click under way.
 */
export interface SeenTable {
  readonly view: Readable<SeenView | undefined>;
  /**
   * For a while after the Moderator did not accept the hand, at most until the next click or until
   * the hand can be raised or lowered again.
   */
  readonly clickCameTooLate: Readable<boolean>;
  /**
   * Takes over a view of the Moderator, which contains the actions up to that number and was sent
   * at that time of the Moderator.
   */
  readonly show: (view: PlayerView, lastAction: ActionNumber, moderatorTime: number) => void;
  /**
   * Shows the action at once and returns the number to send it with, or does nothing and returns
   * undefined while the Moderator is away.
   */
  readonly act: (action: PlayerAction) => ActionNumber | undefined;
  /** Drops the click under way, whose answer will never come. Lasts until the next view. */
  readonly moderatorLeft: () => void;
  /** Has to be told, because the Pointer may stand elsewhere by a better measured time. */
  readonly commonTimeChanged: () => void;
}

export const LATE_NOTE_MS = 5_000;

export function openSeenTable(clock: Clock, commonTime: Pick<CommonTime, "now">): SeenTable {
  const view = writable<SeenView | undefined>(undefined);
  const clickCameTooLate = writable(false);
  let told: PlayerView | undefined;
  let isModeratorHere = false;
  let lastNumber: ActionNumber = 0;
  /** Only the last one, because it alone says how the hand shall be. */
  let underWay: { number: ActionNumber; action: PlayerAction } | undefined;
  let stopNoteTimer = () => {};
  let cancelStep = () => {};

  function refresh() {
    const now = commonTime.now();
    const clicked = told && underWay ? withHandUnderWay(told, underWay.action) : told;
    const seen = clicked && viewAt(clicked, now);
    view.set(seen);
    followTimetable(now);
  }

  function followTimetable(since: number) {
    cancelStep();
    const timetable = told?.nomination?.timetable;
    if (timetable === undefined) return;
    cancelStep = atNextStep(timetable, since, commonTime.now, clock, refresh);
  }

  function clearNote() {
    stopNoteTimer();
    clickCameTooLate.set(false);
  }

  function noteLateClick() {
    stopNoteTimer();
    clickCameTooLate.set(true);
    stopNoteTimer = clock.after(LATE_NOTE_MS, clearNote);
  }

  function show(next: PlayerView, lastAction: ActionNumber, moderatorTime: number) {
    told = next;
    isModeratorHere = true;
    const hand = ownHand(next, moderatorTime);
    if (hand === "canRaise" || hand === "canLower") clearNote();
    if (underWay !== undefined && underWay.number <= lastAction) {
      if (isHandRefused(next, underWay.action)) noteLateClick();
      underWay = undefined;
    }
    refresh();
  }

  function act(action: PlayerAction) {
    if (!isModeratorHere) return undefined;
    clearNote();
    lastNumber += 1;
    underWay = { number: lastNumber, action };
    refresh();
    return lastNumber;
  }

  function moderatorLeft() {
    isModeratorHere = false;
    underWay = undefined;
    refresh();
  }

  return { view, clickCameTooLate, show, act, moderatorLeft, commonTimeChanged: refresh };
}
