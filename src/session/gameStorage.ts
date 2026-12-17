// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { BrowserStorage } from "../browserStorage";
import type { RoomIdentity } from "../connection/invitation";
import { parseJson } from "../json";
import type { Game, SeatId } from "../table/game";

/** Lets the browser that holds a Seat return to it; a Seat given to someone else gets a new one. */
export type SeatProof = string;

export type SeatProofs = Readonly<Record<SeatId, SeatProof>>;

/** What the Moderator's browser keeps, so that a closed tab costs nothing. */
export interface GameStorage {
  readonly room: () => RoomIdentity | undefined;
  /** Forgets the game of an earlier Room. */
  readonly keepRoom: (identity: RoomIdentity) => void;
  readonly forgetRoom: () => void;
  readonly game: () => Game | undefined;
  readonly keepGame: (game: Game) => void;
  readonly seatProofs: () => SeatProofs;
  readonly keepSeatProofs: (proofs: SeatProofs) => void;
}

const ROOM = "tattlewood.room";
const GAME = "tattlewood.game";
const SEAT_PROOFS = "tattlewood.seatProofs";

export function gameStorage(storage: BrowserStorage): GameStorage {
  const read = <T>(key: string) => parseJson(storage.read(key) ?? "") as T | undefined;
  const write = (key: string, value: unknown) => storage.write(key, JSON.stringify(value));
  return {
    room: () => read<RoomIdentity>(ROOM),
    keepRoom: (identity) => {
      storage.remove(GAME);
      storage.remove(SEAT_PROOFS);
      write(ROOM, identity);
    },
    forgetRoom: () => [ROOM, GAME, SEAT_PROOFS].forEach((key) => storage.remove(key)),
    game: () => read<Game>(GAME),
    keepGame: (game) => write(GAME, game),
    seatProofs: () => read<SeatProofs>(SEAT_PROOFS) ?? {},
    keepSeatProofs: (proofs) => write(SEAT_PROOFS, proofs),
  };
}
