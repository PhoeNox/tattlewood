// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { BrowserStorage } from "../browserStorage";
import type { HostedRoom, JoinedRoom } from "../connection/room";
import type { Clock } from "./clock";
import { gameStorage, type GameStorage } from "./gameStorage";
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

/** The in-memory Room delivers in microtasks, all of which run before the next timer. */
export function everythingDelivered(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function moderatorOf(room: HostedRoom, storage = emptyGameStorage(), clock = fakeClock()) {
  return openModeratorSession(room, storage, clock, () => 0);
}

export function playerOf(room: JoinedRoom, playerName: string, storage = emptyPlayerStorage()) {
  return openPlayerSession(room, storage, playerName);
}
