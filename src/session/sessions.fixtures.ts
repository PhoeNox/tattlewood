// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { BrowserStorage } from "../browserStorage";
import type { HostedRoom, JoinedRoom } from "../connection/room";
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

export function moderatorOf(room: HostedRoom, storage = emptyGameStorage()) {
  return openModeratorSession(room, storage, () => 0, () => 0);
}

export function playerOf(room: JoinedRoom, playerName: string, storage = emptyPlayerStorage()) {
  return openPlayerSession(room, storage, playerName);
}
