// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "./game";

/** Once its time is over nobody sees it any more, though it may still be there. */
export interface Timer {
  /**
   * In milliseconds, by a clock that never jumps: that of the Moderator's page or, in what a
   * Player's session publishes, of the own page.
   */
  readonly end: number;
  /** As typed; empty for none. */
  readonly message: string;
}

/** The same moment by the two clocks of the Moderator's page. */
interface Moment {
  readonly steady: number;
  readonly system: number;
}

export interface TimerRecord {
  /** The end by the system clock is only for the next page, whose steady clock is another one. */
  readonly timer?: Timer & { readonly endBySystemClock: number };
}

/** Takes the place of the Timer before. */
export type StartTimer = {
  type: "startTimer"; minutes: number; message: string; start: Moment;
};
export type StopTimer = { type: "stopTimer" };

export function startTimer(game: Game, { minutes, message, start }: StartTimer): Game {
  const duration = minutes * 60_000;
  const end = start.steady + duration;
  const endBySystemClock = start.system + duration;
  return { ...game, timer: { end, message, endBySystemClock } };
}

export function stopTimer(game: Game): Game {
  return { ...game, timer: undefined };
}

/** For a page opened anew, whose steady clock cannot be compared with the one before. */
export function resumeTimer(game: Game, now: Moment): Game {
  if (game.timer === undefined) return game;
  const left = game.timer.endBySystemClock - now.system;
  return { ...game, timer: { ...game.timer, end: now.steady + left } };
}

export function publicTimer({ timer }: Game): Timer | undefined {
  return timer && { end: timer.end, message: timer.message };
}
