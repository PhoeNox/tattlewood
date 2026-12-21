// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  ConnectionFailed, type ConnectionFailure, type JoinedRoom, type PeerLink,
} from "../connection/room";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import type { SeatId } from "../table/game";
import { areCamerasHidden } from "../table/phase";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import { changeNotes, noNotes, type NoteChange, type PrivateNotes } from "../table/privateNotes";
import type { Clock } from "./clock";
import { readModeratorMessage, writeMessage, type PlayerMessage } from "./messages";
import type { KeptNotes, PlayerStorage } from "./playerStorage";
import { writable, type Readable } from "./readable";

/**
 * After a ConnectionFailure the attempts to connect go on; after "seatDeleted" and "roomClosed"
 * they end.
 */
export type PlayerState =
  | "connecting" | "waiting" | "seated" | ConnectionFailure | "seatDeleted" | "roomClosed";

export interface PlayerSession {
  readonly state: Readable<PlayerState>;
  readonly view: Readable<PlayerView | undefined>;
  readonly notes: Readable<PrivateNotes>;
  readonly mesh: MediaMesh;
  /** Lost while no link is open, because a hand raised later could no longer be right. */
  readonly act: (action: PlayerAction) => void;
  readonly note: (change: NoteChange) => void;
  readonly close: () => void;
}

export const ATTEMPT_PAUSE_MS = 3_000;

export function openPlayerSession(
  room: JoinedRoom,
  storage: PlayerStorage,
  playerName: string,
  clock: Clock,
  media: MediaAdapters,
): PlayerSession {
  const state = writable<PlayerState>("connecting");
  const view = writable<PlayerView | undefined>(undefined);
  let kept: KeptNotes = storage.notes() ?? { notes: noNotes };
  const notes = writable(kept.notes);
  const stopFollowingNotes = storage.onNotesChangedElsewhere(takeOverNotes);
  let link: PeerLink | undefined;
  let open = true;
  const presence: PresenceClaim = { id: crypto.randomUUID(), openedAt: clock.now() };
  /** The last one stays in place while the Moderator is offline, so that connections go on. */
  const roster = writable<Roster>({ presences: [] });
  let takeSignal: (from: PresenceId, signal: string) => void = () => {};
  const camerasHidden = writable(false);
  const seatCount = writable(0);
  const ownSeat = writable<SeatId | undefined>(undefined);
  const table = {
    roster,
    camerasHidden,
    seatCount,
    ownSeat,
    sendSignal: (to: PresenceId, signal: string) => say({ type: "signal", to, signal }),
    onSignal: (listener: typeof takeSignal) => (takeSignal = listener),
  };
  const mesh = openMediaMesh(presence.id, table, media, clock);

  function close() {
    open = false;
    mesh.close();
    stopFollowingNotes();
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
        await pause(clock, ATTEMPT_PAUSE_MS);
      }
    }
  }

  async function useLink(link: PeerLink) {
    if (!open) {
      link.close();
      return;
    }
    const seatProof = storage.seat()?.proof;
    if (seatProof === undefined) {
      state.set("waiting");
    }
    link.onMessage(receive);
    say({ type: "hello", playerName, seatProof, presence });
    await link.closed;
  }

  function receive(text: string) {
    const message = readModeratorMessage(text);
    if (message?.type === "seatProof") {
      storage.keepSeat({ playerName, proof: message.proof });
    } else if (message?.type === "view") {
      takeOverNotes();
      if (message.view.gameNumber !== kept.gameNumber) {
        keepNotes({ gameNumber: message.view.gameNumber, notes: noNotes });
      }
      view.set(message.view);
      camerasHidden.set(areCamerasHidden(message.view));
      seatCount.set(message.view.seats.length);
      ownSeat.set(message.view.ownSeat);
      state.set("seated");
    } else if (message?.type === "roster") {
      roster.set(message.roster);
    } else if (message?.type === "signal") {
      takeSignal(message.from, message.signal);
    } else if (message?.type === "seatDeleted") {
      storage.forgetSeat();
      storage.forgetNotes();
      notes.set(noNotes);
      state.set("seatDeleted");
      close();
    } else if (message?.type === "roomClosed") {
      storage.forgetRoom();
      notes.set(noNotes);
      state.set("roomClosed");
      close();
    }
  }

  /**
   * Notes of an earlier game are cleared with the first view of a new one, and all notes when
   * the Seat is deleted or handed to someone else; both also after a return.
   */
  function keepNotes(next: KeptNotes) {
    kept = next;
    storage.keepNotes(next);
    notes.set(next.notes);
  }

  /**
   * Another tab forgets the notes when its own Seat is deleted; this one may have another Seat, and
   * otherwise hears of it itself.
   */
  function takeOverNotes() {
    kept = storage.notes() ?? kept;
    notes.set(kept.notes);
  }

  /** Starts from the stored notes, because another tab may have changed them. */
  function note(change: NoteChange) {
    takeOverNotes();
    keepNotes({ ...kept, notes: changeNotes(kept.notes, change) });
  }

  function act(action: PlayerAction) {
    say({ type: "act", action });
  }

  function say(message: PlayerMessage) {
    const text = writeMessage(message);
    link?.send(text);
  }

  void stayConnected();

  return { state, view, notes, mesh, act, note, close };
}

/** Some attempts fail at once, such as in a browser without WebRTC. */
function pause(clock: Clock, milliseconds: number): Promise<void> {
  return new Promise((resolve) => clock.after(milliseconds, resolve));
}
