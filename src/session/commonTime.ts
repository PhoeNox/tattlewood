// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Limit } from "./allowance";
import type { Clock } from "./clock";
import type { TimeAnswer } from "./messages";
import { writable, type Readable } from "./readable";

/** The Moderator's steady time as a Player's page knows it, however wrong its own clock is. */
export interface CommonTime {
  /** Taken from the own clock until the Moderator has answered for the first time. */
  readonly now: () => number;
  /** How far the Moderator's clock is ahead of the own one, in milliseconds. */
  readonly ahead: Readable<number>;
  /** Starts anew with a few questions, each sent once the one before is answered. */
  readonly measure: () => void;
  readonly take: (answer: TimeAnswer) => void;
}

const QUESTIONS = 5;

/**
 * How many questions about the time the Moderator answers on one link in a period. An honest page
 * asks one round after connecting, with a Nomination and with a vote, so that even a Moderator who
 * changes their mind in quick succession stays below it.
 */
export const QUESTION_LIMIT: Limit = { uses: 10 * QUESTIONS, milliseconds: 10_000 };

export function openCommonTime(clock: Clock, ask: (askedAt: number) => void): CommonTime {
  let known = 0;
  const ahead = writable(known);
  let fastest = Infinity;
  let asked = 0;

  function askNext() {
    asked += 1;
    const askedAt = clock.steadyNow();
    ask(askedAt);
  }

  function measure() {
    fastest = Infinity;
    asked = 0;
    askNext();
  }

  /** The faster it returned, the less it matters that one way may take longer than the other. */
  function take({ askedAt, moderatorTime }: TimeAnswer) {
    const receivedAt = clock.steadyNow();
    const roundTrip = receivedAt - askedAt;
    if (roundTrip < fastest) {
      fastest = roundTrip;
      known = moderatorTime - (askedAt + receivedAt) / 2;
      ahead.set(known);
    }
    if (asked < QUESTIONS) askNext();
  }

  return { now: () => clock.steadyNow() + known, ahead, measure, take };
}
