// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import { isHandRefused, withHandUnderWay } from "../table/handUnderWay";
import type { PublicNomination } from "../table/nominationView";
import { ownHand } from "../table/ownHand";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { Timer } from "../table/timer";
import type { Timetable } from "../table/timetable";
import { viewAt, type SeenView } from "../table/viewAt";
import { atNextStep } from "./atNextStep";
import { openCommonTime } from "./commonTime";
import type { ActionNumber, TimeAnswer } from "./messages";

/**
 * The table as the Player sees it: the Moderator's last view, carried on by the timetable of a vote
 * in turn and changed by a click under way.
 */
export interface SeenTable {
  /** Its timetable and its Timer go by the steady clock of the Player's own page. */
  readonly view: Readable<SeenView | undefined>;
  /**
   * For a while after the Moderator did not accept a vote, at most until the next click or until
   * the hand can be raised or lowered again as a vote, or another Vote is to come.
   */
  readonly clickCameTooLate: Readable<boolean>;
  /**
   * To be called on each new link ahead of the hello, so that the first answer about the time is
   * there before a view of a running vote.
   */
  readonly measureTime: () => void;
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
  /** Takes the Moderator's answer to a question about the time. */
  readonly takeTime: (answer: TimeAnswer) => void;
}

export const LATE_NOTE_MS = 5_000;

export function openSeenTable(clock: Clock, askTime: (askedAt: number) => void): SeenTable {
  const commonTime = openCommonTime(clock, askTime);
  const view = writable<SeenView | undefined>(undefined);
  const clickCameTooLate = writable(false);
  let told: PlayerView | undefined;
  let isModeratorHere = false;
  let lastMoment: MeasuringMoment | undefined;
  let lastNumber: ActionNumber = 0;
  /** Only the last one, because it alone says how the hand shall be. */
  let underWay: { number: ActionNumber; action: PlayerAction } | undefined;
  let stopNoteTimer = () => {};
  let cancelStep = () => {};

  function refresh() {
    const now = commonTime.now();
    const clicked = told && underWay ? withHandUnderWay(told, underWay.action) : told;
    const seen = clicked && viewAt(clicked, now);
    const shown = seen && inOwnTime(seen);
    view.set(shown);
    followTimetable(now);
  }

  function inOwnTime(seen: SeenView): SeenView {
    const { nomination, timer } = seen;
    const timetable = nomination?.timetable && timetableInOwnTime(nomination.timetable);
    return {
      ...seen,
      ...(timetable && { nomination: { ...nomination, timetable } }),
      ...(timer && { timer: timerInOwnTime(timer) }),
    };
  }

  function timetableInOwnTime(timetable: Timetable): Timetable {
    const start = commonTime.onOwnClock(timetable.start);
    return { ...timetable, start };
  }

  function timerInOwnTime(timer: Timer): Timer {
    const end = commonTime.onOwnClock(timer.end);
    return { ...timer, end };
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
    const isAheadOfVote = next.nomination?.state === "entered";
    if (isAheadOfVote || hand === "canRaise" || hand === "canLower") clearNote();
    if (underWay !== undefined && underWay.number <= lastAction) {
      if (isHandRefused(next, underWay.action)) noteLateClick();
      underWay = undefined;
    }
    refresh();
    checkTime(next.nomination, moderatorTime);
  }

  function checkTime(nomination: PublicNomination | undefined, moderatorTime: number) {
    const moment = measuringMoment(nomination);
    if (moment !== undefined && moment !== lastMoment) commonTime.measure();
    else commonTime.check(moderatorTime);
    lastMoment = moment;
  }

  /** By a better measured time, the Pointer may stand elsewhere. */
  function takeTime(answer: TimeAnswer) {
    commonTime.take(answer);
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

  return {
    view,
    clickCameTooLate,
    measureTime: commonTime.measure,
    show,
    act,
    moderatorLeft,
    takeTime,
  };
}

/**
 * Clocks drift during a long evening, and the one of a sleeping phone may stand still until just
 * before the vote. The countdown leaves time to measure.
 */
type MeasuringMoment = "nominationEntered" | "voteInTurnStarted";

function measuringMoment(nomination: PublicNomination | undefined): MeasuringMoment | undefined {
  if (nomination?.timetable !== undefined) return "voteInTurnStarted";
  return nomination?.state === "entered" ? "nominationEntered" : undefined;
}
