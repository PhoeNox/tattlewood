// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { BrowserStorage } from "../browserStorage";
import type { Chats } from "../chat/chats";
import { parseJson } from "../json";
import type { PrivateNotes } from "../table/privateNotes";
import type { SeatProof } from "./gameStorage";

export interface KeptSeat {
  readonly playerName: string;
  readonly proof: SeatProof;
}

/** The notes and the number of the game they were taken in. */
export interface KeptNotes {
  readonly gameNumber?: number;
  readonly notes: PrivateNotes;
}

/** What a Player's browser keeps for one Room. */
export interface PlayerStorage {
  readonly seat: () => KeptSeat | undefined;
  readonly keepSeat: (seat: KeptSeat) => void;
  readonly forgetSeat: () => void;
  readonly notes: () => KeptNotes | undefined;
  readonly keepNotes: (notes: KeptNotes) => void;
  readonly forgetNotes: () => void;
  /** Tells of notes changed in another tab; the result ends that. */
  readonly onNotesChangedElsewhere: (listener: () => void) => () => void;
  readonly chats: () => Chats | undefined;
  readonly keepChats: (chats: Chats) => void;
  readonly forgetChats: () => void;
}

export function playerStorage(storage: BrowserStorage, roomSecret: string): PlayerStorage {
  const seatKey = `tattlewood.seat.${roomSecret}`;
  const notesKey = `tattlewood.notes.${roomSecret}`;
  const chatsKey = `tattlewood.chats.${roomSecret}`;
  return {
    seat: () => parseJson(storage.read(seatKey) ?? "") as KeptSeat | undefined,
    keepSeat: (seat) => storage.write(seatKey, JSON.stringify(seat)),
    forgetSeat: () => storage.remove(seatKey),
    notes: () => parseJson(storage.read(notesKey) ?? "") as KeptNotes | undefined,
    keepNotes: (notes) => storage.write(notesKey, JSON.stringify(notes)),
    forgetNotes: () => storage.remove(notesKey),
    onNotesChangedElsewhere: (listener) => storage.onChangeElsewhere(notesKey, listener),
    chats: () => parseJson(storage.read(chatsKey) ?? "") as Chats | undefined,
    keepChats: (chats) => storage.write(chatsKey, JSON.stringify(chats)),
    forgetChats: () => storage.remove(chatsKey),
  };
}
