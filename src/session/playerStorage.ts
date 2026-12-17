// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { BrowserStorage } from "../browserStorage";
import { parseJson } from "../json";
import type { SeatProof } from "./gameStorage";

export interface KeptSeat {
  readonly playerName: string;
  readonly proof: SeatProof;
}

/** What a Player's browser keeps for one Room. */
export interface PlayerStorage {
  readonly seat: () => KeptSeat | undefined;
  readonly keepSeat: (seat: KeptSeat) => void;
  readonly forgetSeat: () => void;
}

export function playerStorage(storage: BrowserStorage, roomSecret: string): PlayerStorage {
  const key = `tattlewood.seat.${roomSecret}`;
  return {
    seat: () => parseJson(storage.read(key) ?? "") as KeptSeat | undefined,
    keepSeat: (seat) => storage.write(key, JSON.stringify(seat)),
    forgetSeat: () => storage.remove(key),
  };
}
