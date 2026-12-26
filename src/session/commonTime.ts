// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Limit } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import type { TimeAnswer } from "./messages";

/** The Moderator's steady time as a Player's page knows it, however wrong its own clock is. */
export interface CommonTime {
  /** Taken from the own clock until the Moderator has answered for the first time. */
  readonly now: () => number;
  /** The same moment by the own steady clock, for a time of the Moderator. */
  readonly onOwnClock: (moderatorTime: number) => number;
  /** Starts anew with a few questions, each sent once the one before is answered. */
  readonly measure: () => void;
  readonly take: (answer: TimeAnswer) => void;
  /** False from the first question of a round until its answer. */
  readonly isMeasured: () => boolean;
  /** Until it is measured or the answer is overdue, as after a sleep that cut the link. */
  readonly isAnswerAwaited: () => boolean;
  /**
   * Compares with the time at which the Moderator sent something, and asks anew when they are far
   * apart: one of the two computers may have slept, or the message was only held up. It also does
   * so when an answer seems to be lost, but leaves one that is still to come its time.
   */
  readonly check: (moderatorTime: number) => void;
}

const QUESTIONS = 5;

/** The Moderator may answer again by then, after leaving questions beyond the limit unanswered. */
const ANSWER_LIMIT_MS = 10_000;

/** What is told once this is over is still told in time. */
const ANSWER_WAIT_MS = 2_000;

/** More than a message usually takes. */
const SUSPICIOUS_GAP_MS = 1_000;

/** More than two clocks drift apart during a vote, which begins with a measurement. */
const LARGEST_DRIFT_MS = 50;

/**
 * How many questions about the time the Moderator answers on one link in a period. An honest page
 * asks one round after connecting, with a Nomination, with a vote and with a view that shows
 * another time, so that even a Moderator who changes their mind in quick succession stays below it.
 */
export const QUESTION_LIMIT: Limit = { uses: 10 * QUESTIONS, milliseconds: 10_000 };

export function openCommonTime(clock: Clock, ask: (askedAt: number) => void): CommonTime {
  /** How far the Moderator's clock is ahead of the own one, in milliseconds. */
  let known = 0;
  let fastest = Infinity;
  let asked = 0;
  let roundStart = 0;
  let isMeasured = false;

  function askNext() {
    asked += 1;
    const askedAt = clock.steadyNow();
    ask(askedAt);
  }

  function askRound() {
    asked = 0;
    roundStart = clock.steadyNow();
    isMeasured = false;
    askNext();
  }

  function measure() {
    fastest = Infinity;
    askRound();
  }

  function now() {
    return clock.steadyNow() + known;
  }

  function onOwnClock(moderatorTime: number) {
    return moderatorTime - known;
  }

  function check(moderatorTime: number) {
    if (!isMeasured) {
      const isLost = clock.steadyNow() - roundStart >= ANSWER_LIMIT_MS;
      if (isLost) askRound();
      return;
    }
    const gap = Math.abs(now() - moderatorTime);
    if (gap > SUSPICIOUS_GAP_MS) askRound();
  }

  /**
   * The Moderator answered between question and arrival. By the known time it may have been outside
   * of that by up to half the fastest round trip, if one way took longer than the other.
   */
  function hasClockChanged({ askedAt, moderatorTime }: TimeAnswer, receivedAt: number) {
    const tooEarly = askedAt + known - moderatorTime;
    const tooLate = moderatorTime - (receivedAt + known);
    return Math.max(tooEarly, tooLate) > fastest / 2 + LARGEST_DRIFT_MS;
  }

  /** The faster it returned, the less it matters that one way may take longer than the other. */
  function take(answer: TimeAnswer) {
    const { askedAt, moderatorTime } = answer;
    const receivedAt = clock.steadyNow();
    const roundTrip = receivedAt - askedAt;
    if (roundTrip < fastest || hasClockChanged(answer, receivedAt)) {
      fastest = roundTrip;
      known = moderatorTime - (askedAt + receivedAt) / 2;
    }
    if (askedAt >= roundStart) isMeasured = true;
    if (asked < QUESTIONS) askNext();
  }

  function isAnswerAwaited() {
    return !isMeasured && clock.steadyNow() - roundStart < ANSWER_WAIT_MS;
  }

  return {
    now, onOwnClock, measure, take, check, isMeasured: () => isMeasured, isAnswerAwaited,
  };
}
