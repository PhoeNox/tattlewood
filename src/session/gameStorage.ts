// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { BrowserStorage } from "../browserStorage";
import type { Chats } from "../chat/chats";
import type { RoomIdentity } from "../connection/invitation";
import { parseJson } from "../json";
import type { Game, SeatId } from "../table/game";
import type { KeptPresences } from "./seatPresences";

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
  /** Lets the direct connections between Players outlive a reload of the Moderator's page. */
  readonly presences: () => KeptPresences;
  readonly keepPresences: (presences: KeptPresences) => void;
  readonly chats: () => Chats | undefined;
  readonly keepChats: (chats: Chats) => void;
}

const ROOM = "tattlewood.room";
const GAME = "tattlewood.game";
const SEAT_PROOFS = "tattlewood.seatProofs";
const PRESENCES = "tattlewood.presences";
const CHATS = "tattlewood.chats";
/** All that belongs to one Room. */
const OF_ROOM = [GAME, SEAT_PROOFS, PRESENCES, CHATS];

export function gameStorage(storage: BrowserStorage): GameStorage {
  const read = <T>(key: string) => parseJson(storage.read(key) ?? "") as T | undefined;
  const write = (key: string, value: unknown) => storage.write(key, JSON.stringify(value));
  return {
    room: () => read<RoomIdentity>(ROOM),
    keepRoom: (identity) => {
      OF_ROOM.forEach((key) => storage.remove(key));
      write(ROOM, identity);
    },
    forgetRoom: () => [ROOM, ...OF_ROOM].forEach((key) => storage.remove(key)),
    game: () => read<Game>(GAME),
    keepGame: (game) => write(GAME, game),
    seatProofs: () => read<SeatProofs>(SEAT_PROOFS) ?? {},
    keepSeatProofs: (proofs) => write(SEAT_PROOFS, proofs),
    presences: () => read<KeptPresences>(PRESENCES) ?? { current: [], known: [] },
    keepPresences: (presences) => write(PRESENCES, presences),
    chats: () => read<Chats>(CHATS),
    keepChats: (chats) => write(CHATS, chats),
  };
}
