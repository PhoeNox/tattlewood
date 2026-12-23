// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { BrowserStorage } from "../browserStorage";
import type { HostedRoom, JoinedRoom } from "../connection/room";
import type { TurnRelay } from "../connection/turnRelay";
import { inMemoryMedia } from "../media/inMemoryMedia.fixtures";
import type { PresenceClaim } from "../media/presence";
import type { Clock } from "./clock";
import { gameStorage, type GameStorage } from "./gameStorage";
import { writeMessage } from "./messages";
import { openModeratorSession } from "./moderatorSession";
import { openPlayerSession } from "./playerSession";
import { playerStorage, type PlayerStorage } from "./playerStorage";

export function memoryStorage(): BrowserStorage {
  return new BrowserStorage(() => {
    throw new Error("Only the memory is used");
  });
}

export function emptyGameStorage(): GameStorage {
  const storage = memoryStorage();
  return gameStorage(storage);
}

export function emptyPlayerStorage(): PlayerStorage {
  const storage = memoryStorage();
  return playerStorage(storage, "in-memory");
}

/** Time passes only when the test says so. */
export interface FakeClock extends Clock {
  readonly advance: (milliseconds: number) => void;
}

export function fakeClock(): FakeClock {
  let now = 0;
  let waiting: { at: number; callback: () => void }[] = [];
  return {
    now: () => now,
    steadyNow: () => now,
    after: (milliseconds, callback) => {
      const entry = { at: now + milliseconds, callback };
      waiting.push(entry);
      return () => {
        waiting = waiting.filter((other) => other !== entry);
      };
    },
    advance: (milliseconds) => {
      const until = now + milliseconds;
      for (;;) {
        const due = waiting.filter((entry) => entry.at <= until).sort((a, b) => a.at - b.at)[0];
        if (due === undefined) break;
        waiting = waiting.filter((entry) => entry !== due);
        now = due.at;
        due.callback();
      }
      now = until;
    },
  };
}

/** The clock of another page, which runs alongside but shows another time. */
export function clockOffBy(clock: Clock, milliseconds: () => number): Clock {
  return {
    ...clock,
    now: () => clock.now() + milliseconds(),
    steadyNow: () => clock.steadyNow() + milliseconds(),
  };
}

/** The clock of a page whose system clock is corrected by so much. */
export function clockCorrectedBy(clock: Clock, milliseconds: () => number): Clock {
  return { ...clock, now: () => clock.now() + milliseconds() };
}

/** The clock of a page in a hidden tab, whose timers the browser holds back. */
export function clockWithLateTimers(clock: Clock, lateness: number): Clock {
  return {
    ...clock, after: (delay, callback) => clock.after(delay + lateness, callback),
  };
}

/** The in-memory Room delivers in microtasks, all of which run before the next timer. */
export function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Shared, so that everyone finds each other unless a test sets up its own. */
export const sharedMedia = inMemoryMedia();

export function moderatorOf(
  room: HostedRoom,
  storage = emptyGameStorage(),
  clock: Clock = fakeClock(),
  media = sharedMedia,
  currentTurnRelay: () => TurnRelay | undefined = () => undefined,
) {
  return openModeratorSession(room, storage, clock, () => 0, media, currentTurnRelay);
}

export function playerOf(
  room: JoinedRoom,
  playerName: string,
  storage = emptyPlayerStorage(),
  clock: Clock = fakeClock(),
  media = sharedMedia,
) {
  return openPlayerSession(room, storage, playerName, clock, media);
}

/** For tests that speak for the browser of a Player. By default nobody waits for its signals. */
export function helloOf(
  playerName: string, presence: PresenceClaim = { id: `!${playerName}`, openedAt: 0 },
) {
  return writeMessage({ type: "hello", playerName, presence });
}
