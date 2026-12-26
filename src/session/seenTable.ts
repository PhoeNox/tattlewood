// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { momentOf, type Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import { isHandRefused, withHandUnderWay } from "../table/handUnderWay";
import type { PublicNomination } from "../table/nominationView";
import { ownHand } from "../table/ownHand";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import { caughtUp, type KeptTimer, type Timer } from "../table/timer";
import type { Timetable } from "../table/timetable";
import { viewAt, type SeenView } from "../table/viewAt";
import { atNextStep } from "./atNextStep";
import { openCommonTime } from "./commonTime";
import type { ActionNumber, TimeAnswer } from "./messages";
import { LATEST_MS } from "./timeUp";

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
  /**
   * To be called now and then: if the device seems to have slept, measures the time anew and moves
   * the Timer by the answer, or by the own clocks if none comes.
   */
  readonly catchUp: () => void;
  /** False while such an answer is awaited, by which the Timer may be over or not. */
  readonly isTimerCertain: () => boolean;
  /**
   * Calls back, at once or later, unless what the Moderator sent at that time of theirs has been
   * held up for long, as by a sleep. An answer about the time tells how long; without one in time
   * it calls back as well. Only the last one asked about counts.
   */
  readonly unlessHeldUp: (sentAt: number, tell: () => void) => void;
}

export const LATE_NOTE_MS = 5_000;

/** What arrived from the Moderator and is not yet known to have come in time. */
interface Undated {
  readonly sentAt: number;
  readonly receivedAt: number;
  readonly tell: () => void;
  readonly stopWaiting: () => void;
}

/**
 * So long the Moderator's answer is awaited after a sleep, which may have cut the link without a
 * sign, or about a message that may have been held up. A notice in the meantime is still in time
 * afterwards.
 */
const ANSWER_WAIT_MS = 2_000;

export function openSeenTable(clock: Clock, askTime: (askedAt: number) => void): SeenTable {
  const commonTime = openCommonTime(clock, askTime);
  const view = writable<SeenView | undefined>(undefined);
  const clickCameTooLate = writable(false);
  let told: PlayerView | undefined;
  /** That of the last view, by the clocks of the own page. */
  let timer: KeptTimer | undefined;
  /** Where the Timer stands by the own clocks after a sleep, until the Moderator answers. */
  let guess: { readonly timer: KeptTimer; readonly since: number } | undefined;
  let isModeratorHere = false;
  /** Whether the Moderator has answered on this link. */
  let isTimeKnown = false;
  let lastMoment: MeasuringMoment | undefined;
  let lastNumber: ActionNumber = 0;
  /** Only the last one, because it alone says how the hand shall be. */
  let underWay: { number: ActionNumber; action: PlayerAction } | undefined;
  let stopNoteTimer = () => {};
  let cancelStep = () => {};
  let undated: Undated | undefined;

  function refresh() {
    const now = commonTime.now();
    const clicked = told && underWay ? withHandUnderWay(told, underWay.action) : told;
    const seen = clicked && viewAt(clicked, now);
    const shown = seen && inOwnTime(seen);
    view.set(shown);
    followTimetable(now);
  }

  function inOwnTime(seen: SeenView): SeenView {
    const { nomination } = seen;
    const timetable = nomination?.timetable && timetableInOwnTime(nomination.timetable);
    return {
      ...seen,
      ...(timetable && { nomination: { ...nomination, timetable } }),
      // unknown until the Moderator has answered, but never by the Moderator's clock
      ...(seen.timer && { timer }),
    };
  }

  function timetableInOwnTime(timetable: Timetable): Timetable {
    const start = commonTime.onOwnClock(timetable.start);
    return { ...timetable, start };
  }

  function timerInOwnTime(moderatorsTimer: Timer): KeptTimer {
    const now = momentOf(clock);
    const end = commonTime.onOwnClock(moderatorsTimer.end);
    return { ...moderatorsTimer, end, endBySystemClock: now.system + end - now.steady };
  }

  /** While the time is being measured, the Timer stays where it was. */
  function placeTimer() {
    const latest = told?.timer;
    const isNew = latest?.id !== timer?.id;
    if (!isNew && !commonTime.isMeasured()) return;
    timer = latest && isTimeKnown ? timerInOwnTime(latest) : undefined;
    guess = undefined;
  }

  function catchUp() {
    const last = guess?.timer ?? timer;
    if (last === undefined) return;
    const moved = caughtUp(last, momentOf(clock));
    if (moved !== last) {
      guess = { timer: moved, since: clock.steadyNow() };
      if (isModeratorHere) commonTime.measure();
    }
    const isWaiting = guess && clock.steadyNow() - guess.since < ANSWER_WAIT_MS;
    if (guess === undefined || (isModeratorHere && isWaiting)) return;
    settleForGuess();
    refresh();
  }

  function settleForGuess() {
    if (guess) timer = guess.timer;
    guess = undefined;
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
    catchUp();
    told = next;
    isModeratorHere = true;
    const hand = ownHand(next, moderatorTime);
    const isAheadOfVote = next.nomination?.state === "entered";
    if (isAheadOfVote || hand === "canRaise" || hand === "canLower") clearNote();
    if (underWay !== undefined && underWay.number <= lastAction) {
      if (isHandRefused(next, underWay.action)) noteLateClick();
      underWay = undefined;
    }
    checkTime(next.nomination, moderatorTime);
    placeTimer();
    refresh();
  }

  function checkTime(nomination: PublicNomination | undefined, moderatorTime: number) {
    const moment = measuringMoment(nomination);
    if (moment !== undefined && moment !== lastMoment) commonTime.measure();
    else commonTime.check(moderatorTime);
    lastMoment = moment;
  }

  function unlessHeldUp(sentAt: number, tell: () => void) {
    undated?.stopWaiting();
    const receivedAt = clock.steadyNow();
    const stopWaiting = clock.after(ANSWER_WAIT_MS, takeAsInTime);
    undated = { sentAt, receivedAt, tell, stopWaiting };
    commonTime.measure();
  }

  function takeAsInTime() {
    const waiting = undated;
    dropUndated();
    waiting?.tell();
  }

  function dropUndated() {
    undated?.stopWaiting();
    undated = undefined;
  }

  /**
   * The answer to a question asked since the arrival left the Moderator after that was held up at
   * least from its sending until then, less the time it has been here. The usual delay of the link
   * cancels out, and no system clock counts.
   */
  function date({ askedAt, moderatorTime }: TimeAnswer) {
    if (undated === undefined || askedAt < undated.receivedAt) return;
    const sinceArrival = clock.steadyNow() - undated.receivedAt;
    const heldUp = moderatorTime - undated.sentAt - sinceArrival;
    if (heldUp > LATEST_MS) dropUndated();
    else takeAsInTime();
  }

  /** By a better measured time, the Pointer may stand elsewhere. */
  function takeTime(answer: TimeAnswer) {
    catchUp();
    commonTime.take(answer);
    date(answer);
    isTimeKnown = true;
    // ahead of the first view of a new link, the last one may be from another page of the Moderator
    if (isModeratorHere) placeTimer();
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
    isTimeKnown = false;
    settleForGuess();
    // no answer will come on this link, and the next one may be by another clock
    takeAsInTime();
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
    catchUp,
    isTimerCertain: () => guess === undefined,
    unlessHeldUp,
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
