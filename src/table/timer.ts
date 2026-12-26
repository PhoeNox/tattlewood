// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Moment } from "../shared/clock";
import type { Game } from "./game";

export type TimerId = string;

/** Once its time is over nobody sees it any more, though it may still be there. */
export interface Timer {
  /** Tells it from the one before, which its end cannot: that changes with each measured time. */
  readonly id: TimerId;
  /**
   * In milliseconds, by a clock that never jumps: that of the Moderator's page or, in what a
   * Player's session publishes, of the own page.
   */
  readonly end: number;
  /** As typed; empty for none. */
  readonly message: string;
}

/** By both clocks of one page. */
interface KeptEnd {
  readonly end: number;
  /** For when the steady clock has stood still, or is that of the next page. */
  readonly endBySystemClock: number;
}

/** As a page keeps it for itself. */
export type KeptTimer = Timer & KeptEnd;

export interface TimerRecord {
  readonly timer?: KeptTimer;
}

/** Takes the place of the Timer before. */
export type StartTimer = {
  type: "startTimer"; id: TimerId; minutes: number; message: string; start: Moment;
};
export type StopTimer = { type: "stopTimer" };

export function startTimer(game: Game, { id, minutes, message, start }: StartTimer): Game {
  const duration = minutes * 60_000;
  const timer = { id, message, ...endsAfter(duration, start) };
  return { ...game, timer };
}

export function endsAfter(milliseconds: number, { steady, system }: Moment): KeptEnd {
  return { end: steady + milliseconds, endBySystemClock: system + milliseconds };
}

export function stopTimer(game: Game): Game {
  return { ...game, timer: undefined };
}

/** For a page opened anew, whose steady clock cannot be compared with the one before. */
export function resumeTimer(game: Game, now: Moment): Game {
  if (game.timer === undefined) return game;
  const left = game.timer.endBySystemClock - now.system;
  const timer = { ...game.timer, ...endsAfter(left, now) };
  return { ...game, timer };
}

/** Up to so much the two clocks may disagree, after small corrections of the system clock. */
const LARGEST_DISAGREEMENT_MS = 1_000;

/**
 * Moves the end after a sleep, during which outside Windows the steady clock stands still. The
 * clock that leaves less time counts, so a correction of the system clock forward, which cannot be
 * told from a sleep, shortens the time as well. Returns the same Timer if nothing is to be moved.
 */
export function caughtUp(timer: KeptTimer, now: Moment): KeptTimer {
  const leftBySteady = timer.end - now.steady;
  const leftBySystem = timer.endBySystemClock - now.system;
  if (Math.abs(leftBySteady - leftBySystem) <= LARGEST_DISAGREEMENT_MS) return timer;
  const left = Math.min(leftBySteady, leftBySystem);
  return { ...timer, ...endsAfter(left, now) };
}

/** Returns the same game if its Timer needs no moving. */
export function withTimerCaughtUp(game: Game, now: Moment): Game {
  if (game.timer === undefined) return game;
  const timer = caughtUp(game.timer, now);
  return timer === game.timer ? game : { ...game, timer };
}

export function publicTimer({ timer }: Game): Timer | undefined {
  return timer && { id: timer.id, end: timer.end, message: timer.message };
}
