// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { momentOf, type Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import { emptyGame, emptySeat, type Game, type SeatId } from "../table/game";
import { applyModeratorAction, type ModeratorAction } from "../table/moderatorAction";
import {
  abortVoteInTurn, closeVoteInTime, runningTimetable, type StartVote,
} from "../table/nomination";
import { theModerator, type PersonId } from "../table/person";
import { applyPlayerAction, type PlayerAction } from "../table/playerAction";
import { viewFor, type PlayerView } from "../table/playerView";
import type { Random } from "../table/random";
import { giveSeat, seatPlayer } from "../table/seats";
import { resumeTimer, withTimerCaughtUp, type StartTimer } from "../table/timer";
import { isBeforeFirstLock, type Timetable } from "../table/timetable";
import { withoutWishesOf } from "../table/wishToSpeak";
import { atNextStep } from "./atNextStep";
import type { GameStorage } from "./gameStorage";

/** The game itself sets the time at which a vote or a Timer starts, and tells Timers apart. */
export type TableAction =
  | Exclude<ModeratorAction, StartVote | StartTimer>
  | Omit<StartVote, "start">
  | Omit<StartTimer, "id" | "start">;

/** What a Seat may know of the game, and what its Player may do in it. */
export interface SeatedGame {
  /**
   * The same object until the next change, for what else goes by the game. A vote whose time is
   * over may still run in it. No page may be sent it, only the view of its Seat.
   */
  readonly current: () => Game;
  /** Undefined for a Seat that is gone. */
  readonly viewOf: (seat: SeatId) => PlayerView | undefined;
  /**
   * Calls the listener once after each change of the game and at each lock of a vote in turn,
   * which changes what counts. The countdown alone is no change.
   */
  readonly onChange: (listener: () => void) => void;
  /** Makes this Player the Occupant of the Seat, new or not. */
  readonly giveSeat: (seat: SeatId, playerName: string) => void;
  /**
   * Returns whether the action changed the game, which then everyone has been told; otherwise
   * nobody has been.
   */
  readonly act: (seat: SeatId, action: PlayerAction) => boolean;
}

/** The game as the Moderator sees it and acts in it. */
export interface GameControls {
  readonly game: Readable<Game>;
  /** When the game, the countdown or the Pointer last changed, by the steady clock. */
  readonly tableTime: Readable<number>;
  readonly act: (action: TableAction) => void;
}

/**
 * Keeps the game of the Room, with all that time does to it. Every change is stored before anyone
 * is told of it. For every view and every action, a vote whose time is over counts as closed,
 * however late the timer is that closes it, and the Timer has caught up with a sleep.
 */
export interface RoomGame extends SeatedGame {
  /** The Moderator's own. */
  readonly own: GameControls;
  /**
   * Takes everyone who is in a Private Talk now. Their Hands go down, and none of them can ask to
   * speak at the table until they are back.
   */
  readonly followTalkers: (people: readonly PersonId[]) => void;
  /** To be called now and then: moves the Timer for everyone if the computer has slept. */
  readonly catchUp: () => void;
  /**
   * The steady time for a Player's page that asks for it. Whatever a sleep has changed is told
   * ahead of it, because by the new time the last view would be wrong.
   */
  readonly timeToTell: () => number;
  /** Lets time change nothing more by itself, for the end of the Moderator's session. */
  readonly close: () => void;
}

/**
 * Goes on with the stored game, in which a vote in turn that was running is aborted, while a Timer
 * has run on.
 */
export function openRoomGame(
  storage: Pick<GameStorage, "game" | "keepGame">, clock: Clock, random: Random,
): RoomGame {
  let kept = openedGame();
  const game = writable(kept);
  const tableTime = writable(clock.steadyNow());
  let talkers: readonly PersonId[] = [];
  let tellChange = () => {};
  let cancelStep = () => {};

  function openedGame() {
    const stored = { ...emptyGame, ...storage.game() };
    const now = momentOf(clock);
    return resumeTimer(abortVoteInTurn(stored), now);
  }

  function gameByNow() {
    const moment = momentOf(clock);
    const now = moment.steady;
    const due = closeVoteInTime(withTimerCaughtUp(kept, moment), now);
    return { now, due };
  }

  function catchUp() {
    const now = momentOf(clock);
    if (withTimerCaughtUp(kept, now) !== kept) change((current) => current);
  }

  function timeToTell() {
    catchUp();
    return clock.steadyNow();
  }

  function viewOf(seat: SeatId) {
    const { now, due } = gameByNow();
    return hasSeat(due, seat) ? viewFor(due, seat, now) : undefined;
  }

  function mayDo(person: PersonId, { type }: PlayerAction | TableAction) {
    return type !== "wishToSpeak" || !talkers.includes(person);
  }

  function actAsPlayer(seat: SeatId, action: PlayerAction) {
    if (!mayDo(seat, action)) return false;
    const { now, due } = gameByNow();
    const next = applyPlayerAction(due, seat, action, now);
    // against what is stored, so that the closing of a vote whose time is over is a change as well
    const isChanged = next !== kept;
    if (isChanged) takeOver(next, now);
    return isChanged;
  }

  function change(apply: (game: Game, now: number) => Game) {
    const { now, due } = gameByNow();
    const next = apply(due, now);
    takeOver(next, now);
  }

  function takeOver(next: Game, now: number) {
    kept = next;
    storage.keepGame(kept);
    tableTime.set(now);
    game.set(kept);
    tellChange();
    followTimetable(now);
  }

  /** Only shows each step; what counts depends on the time and not on when this happens. */
  function followTimetable(since: number) {
    cancelStep();
    const timetable = runningTimetable(kept);
    if (timetable === undefined) return;
    const step = () => takeStep(timetable);
    cancelStep = atNextStep(timetable, since, clock.steadyNow, clock, step);
  }

  /** The Players' pages count down on their own and need a new view only for the votes. */
  function takeStep(timetable: Timetable) {
    const now = clock.steadyNow();
    if (isBeforeFirstLock(timetable, now)) {
      tableTime.set(now);
      followTimetable(now);
    } else {
      change((current) => current);
    }
  }

  function giveSeatTo(seat: SeatId, playerName: string) {
    change((current) => hasSeat(current, seat)
      ? giveSeat(current, seat, playerName)
      : seatPlayer(current, emptySeat(seat, playerName)));
  }

  function followTalkers(people: readonly PersonId[]) {
    talkers = people;
    const haveWished = kept.wishesToSpeak.some((person) => people.includes(person));
    if (haveWished) change((current) => withoutWishesOf(current, ...people));
  }

  function act(action: TableAction) {
    if (!mayDo(theModerator, action)) return;
    change((current, now) => {
      const timed = startingAt(now, action);
      return applyModeratorAction(current, timed, random);
    });
  }

  function startingAt(now: number, action: TableAction): ModeratorAction {
    if (action.type === "startVote") return { ...action, start: now };
    if (action.type !== "startTimer") return action;
    const start = { steady: now, system: clock.now() };
    return { ...action, id: crypto.randomUUID(), start };
  }

  return {
    own: { game, tableTime, act },
    current: () => kept,
    viewOf,
    onChange: (listener) => {
      tellChange = listener;
    },
    giveSeat: giveSeatTo,
    act: actAsPlayer,
    followTalkers,
    catchUp,
    timeToTell,
    close: () => cancelStep(),
  };
}

function hasSeat({ seats }: Game, seat: SeatId) {
  return seats.some(({ id }) => id === seat);
}
