// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  ConnectionFailed, type ConnectionFailure, type JoinedRoom, type PeerLink,
} from "../connection/room";
import type { PlayerView } from "../table/playerView";
import { changeNotes, type NoteChange, type PrivateNotes } from "../table/privateNotes";
import { readModeratorMessage, writeMessage } from "./messages";
import type { PlayerStorage } from "./playerStorage";
import { writable, type Readable } from "./readable";

/** After a ConnectionFailure the attempts to connect go on; after "seatDeleted" they end. */
export type PlayerState = "connecting" | "waiting" | "seated" | ConnectionFailure | "seatDeleted";

export interface PlayerSession {
  readonly state: Readable<PlayerState>;
  readonly view: Readable<PlayerView | undefined>;
  readonly notes: Readable<PrivateNotes>;
  readonly note: (change: NoteChange) => void;
  readonly close: () => void;
}

export const ATTEMPT_PAUSE_MS = 3_000;

export function openPlayerSession(
  room: JoinedRoom,
  storage: PlayerStorage,
  playerName: string,
): PlayerSession {
  const state = writable<PlayerState>("connecting");
  const view = writable<PlayerView | undefined>(undefined);
  let currentNotes = storage.notes();
  const notes = writable(currentNotes);
  let link: PeerLink | undefined;
  let open = true;

  function close() {
    open = false;
    room.close();
    link?.close();
  }

  async function stayConnected() {
    while (open) {
      try {
        link = await room.connect();
        await useLink(link);
        if (open) {
          state.set("connecting");
        }
      } catch (error) {
        if (!(error instanceof ConnectionFailed)) {
          throw error;
        }
        state.set(error.reason);
        await pauseBetweenAttempts();
      }
    }
  }

  async function useLink(link: PeerLink) {
    if (!open) {
      link.close();
      return;
    }
    link.onMessage(receive);
    const seatProof = storage.seat()?.proof;
    const hello = writeMessage({ type: "hello", playerName, seatProof });
    link.send(hello);
    if (seatProof === undefined) {
      state.set("waiting");
    }
    await link.closed;
  }

  function receive(text: string) {
    const message = readModeratorMessage(text);
    if (message?.type === "seatProof") {
      storage.keepSeat({ playerName, proof: message.proof });
    } else if (message?.type === "view") {
      view.set(message.view);
      state.set("seated");
    } else if (message?.type === "seatDeleted") {
      storage.forgetSeat();
      state.set("seatDeleted");
      close();
    }
  }

  /** Also the way to clear them all, with noNotes. */
  function keepNotes(next: PrivateNotes) {
    currentNotes = next;
    storage.keepNotes(next);
    notes.set(next);
  }

  function note(change: NoteChange) {
    keepNotes(changeNotes(currentNotes, change));
  }

  void stayConnected();

  return { state, view, notes, note, close };
}

/** Some attempts fail at once, such as in a browser without WebRTC. */
function pauseBetweenAttempts(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ATTEMPT_PAUSE_MS));
}
