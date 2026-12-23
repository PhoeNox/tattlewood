// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  ConnectionFailed, type ConnectionFailure, type JoinedRoom, type PeerLink,
} from "../connection/room";
import { gameFacts } from "../media/gameFacts";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh, type MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import type { PublicNomination } from "../table/nominationView";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import { changeNotes, noNotes, type NoteChange, type PrivateNotes } from "../table/privateNotes";
import type { SeenView } from "../table/viewAt";
import type { Clock } from "./clock";
import { openCommonTime } from "./commonTime";
import { readModeratorMessage, writeMessage, type PlayerMessage } from "./messages";
import type { KeptNotes, PlayerStorage } from "./playerStorage";
import { writable, type Readable } from "./readable";
import { openSeenTable } from "./seenTable";

/**
 * After a ConnectionFailure the attempts to connect go on; after "seatDeleted" and "roomClosed"
 * they end.
 */
export type PlayerState =
  | "connecting" | "waiting" | "seated" | ConnectionFailure | "seatDeleted" | "roomClosed";

export interface PlayerSession {
  readonly state: Readable<PlayerState>;
  /** Shows the own hand as clicked, before the Moderator has answered. */
  readonly view: Readable<SeenView | undefined>;
  /** For a while after the Moderator did not accept a hand, which has gone back. */
  readonly clickCameTooLate: Readable<boolean>;
  /** How far the Moderator's steady clock is ahead of the own one, in milliseconds. */
  readonly moderatorAhead: Readable<number>;
  readonly notes: Readable<PrivateNotes>;
  readonly mesh: MediaMesh;
  /** Lost while the Moderator is away, because a hand raised later could no longer be right. */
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
  const commonTime = openCommonTime(clock, (askedAt) => say({ type: "askTime", askedAt }));
  const table = openSeenTable(clock, commonTime);
  let lastMoment: MeasuringMoment | undefined;
  /** Shown with the next view, so that the page never has a Role without its text. */
  let roleSet: PlayerView["roleSet"];
  let kept: KeptNotes = storage.notes() ?? { notes: noNotes };
  const notes = writable(kept.notes);
  const stopFollowingNotes = storage.onNotesChangedElsewhere(takeOverNotes);
  let link: PeerLink | undefined;
  let open = true;
  const presence: PresenceClaim = { id: crypto.randomUUID(), openedAt: clock.now() };
  /** The last one stays in place while the Moderator is offline, so that connections go on. */
  const roster = writable<Roster>({ presences: [] });
  let takeSignal: (from: PresenceId, signal: string) => void = () => {};
  const transport: MeshTransport = {
    roster,
    sendSignal: (to, signal) => say({ type: "signal", to, signal }),
    onSignal: (listener) => (takeSignal = listener),
  };
  const mesh = openMediaMesh(presence.id, transport, media, clock);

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
    // a new link is told nothing while there is no Role Set, so none may be left from before
    roleSet = undefined;
    link.onMessage(receive);
    // ahead of the hello, so that the first answer is there before a view of a running vote
    commonTime.measure();
    say({ type: "hello", playerName, seatProof, presence });
    await link.closed;
    table.moderatorLeft();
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
      const view = { ...message.view, ...(roleSet && { roleSet }) };
      table.show(view, message.lastAction, message.moderatorTime);
      const facts = gameFacts(message.view);
      mesh.followGame(facts);
      state.set("seated");
      checkTime(message.view.nomination, message.moderatorTime);
    } else if (message?.type === "time") {
      commonTime.take(message);
      table.commonTimeChanged();
    } else if (message?.type === "roleSet") {
      roleSet = message.roleSet;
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

  function checkTime(nomination: PublicNomination | undefined, moderatorTime: number) {
    const moment = measuringMoment(nomination);
    if (moment !== undefined && moment !== lastMoment) commonTime.measure();
    else commonTime.check(moderatorTime);
    lastMoment = moment;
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
    const number = table.act(action);
    if (number !== undefined) {
      say({ type: "act", number, action });
    }
  }

  function say(message: PlayerMessage) {
    const text = writeMessage(message);
    link?.send(text);
  }

  void stayConnected();

  return {
    state,
    view: table.view,
    clickCameTooLate: table.clickCameTooLate,
    moderatorAhead: commonTime.ahead,
    notes,
    mesh,
    act,
    note,
    close,
  };
}

/**
 * Clocks drift during a long evening, and the one of a sleeping phone may stand still until just
 * before the vote. The countdown leaves time to measure.
 */
type MeasuringMoment = "nominationEntered" | "voteInTurnStarted";

function measuringMoment(nomination: PublicNomination | undefined): MeasuringMoment | undefined {
  if (nomination?.timetable !== undefined) return "voteInTurnStarted";
  return nomination?.state === "entered" ? "nominationEntered" : undefined;
}

/** Some attempts fail at once, such as in a browser without WebRTC. */
function pause(clock: Clock, milliseconds: number): Promise<void> {
  return new Promise((resolve) => clock.after(milliseconds, resolve));
}
