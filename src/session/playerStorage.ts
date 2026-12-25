// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { BrowserStorage } from "../browserStorage";
import type { Chats } from "../chat/chats";
import { parseJson } from "../json";
import { withShortNotes, type PrivateNotes, type StoredNotes } from "../table/privateNotes";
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

/** Where the tabs with the same Seat keep their Chats. */
export interface StoredChats {
  /** Cheap, and the same object, as long as nothing else has been stored. */
  readonly read: () => Chats | undefined;
  readonly keep: (chats: Chats) => void;
  readonly forget: () => void;
  /** Like onNotesChangedElsewhere. */
  readonly onChangedElsewhere: (listener: () => void) => () => void;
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
  /**
   * Two tabs may have different Seats, so each Seat has its own Chats. The proof stands for the
   * Seat, because a page knows it before it is told anything else, also if the Seat is gone.
   */
  readonly chatsOf: (seat: SeatProof) => StoredChats;
  readonly forgetAllChats: () => void;
}

export function playerStorage(storage: BrowserStorage, roomSecret: string): PlayerStorage {
  const seatKey = `tattlewood.seat.${roomSecret}`;
  const notesKey = `tattlewood.notes.${roomSecret}`;
  const chatsPrefix = `tattlewood.chats.${roomSecret}.`;
  return {
    seat: () => parseJson(storage.read(seatKey) ?? "") as KeptSeat | undefined,
    keepSeat: (seat) => storage.write(seatKey, JSON.stringify(seat)),
    forgetSeat: () => storage.remove(seatKey),
    notes: () => {
      const stored = parseJson(storage.read(notesKey) ?? "") as
        (Omit<KeptNotes, "notes"> & { readonly notes: StoredNotes }) | undefined;
      return stored && { ...stored, notes: withShortNotes(stored.notes) };
    },
    keepNotes: (notes) => storage.write(notesKey, JSON.stringify(notes)),
    forgetNotes: () => storage.remove(notesKey),
    onNotesChangedElsewhere: (listener) => storage.onChangeElsewhere(notesKey, listener),
    chatsOf: (seat) => {
      const key = `${chatsPrefix}${seat}`;
      let lastText = "";
      let lastChats: Chats | undefined;
      const read = () => {
        const text = storage.read(key) ?? "";
        if (text !== lastText) lastChats = parseJson(text) as Chats | undefined;
        lastText = text;
        return lastChats;
      };
      return {
        read,
        keep: (chats) => storage.write(key, JSON.stringify(chats)),
        forget: () => storage.remove(key),
        onChangedElsewhere: (listener) => storage.onChangeElsewhere(key, listener),
      };
    },
    forgetAllChats: () => storage.keys()
      .filter((key) => key.startsWith(chatsPrefix))
      .forEach((key) => storage.remove(key)),
  };
}
