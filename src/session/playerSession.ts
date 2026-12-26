// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  ConnectionFailed, type ConnectionFailure, type JoinedRoom, type PeerLink,
} from "../connection/room";
import { gameFacts } from "../media/gameFacts";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh, type MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import type { Clock } from "../shared/clock";
import { writable, type Readable } from "../shared/readable";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { NoteChange, PrivateNotes } from "../table/privateNotes";
import type { SeenView } from "../table/viewAt";
import type { TalkAction } from "../talk/talkAction";
import { nothingOfTalks } from "../talk/talksView";
import type { ChatControls } from "./chatControls";
import {
  isChatModeratorMessage, readModeratorMessage, writeMessage, type PlayerMessage,
} from "./messages";
import { openOwnNotes } from "./ownNotes";
import { openPagePlace } from "./pagePlace";
import { openPlayerChats } from "./playerChats";
import type { PlayerStorage } from "./playerStorage";
import { openSeenTable } from "./seenTable";
import { openTableNotice, type NoticeControls } from "./tableNotice";
import { reportSeparations, type TalkControls } from "./talkControls";

/**
 * After a ConnectionFailure the attempts to connect go on; after "seatDeleted" and "roomClosed"
 * they end.
 */
export type PlayerState =
  | "connecting" | "waiting" | "seated" | ConnectionFailure | "seatDeleted" | "roomClosed";

export interface PlayerSession extends TalkControls, ChatControls, NoticeControls {
  readonly state: Readable<PlayerState>;
  /**
   * Shows the own hand as clicked, before the Moderator has answered. Its timetable and its Timer
   * go by the steady clock of the own page.
   */
  readonly view: Readable<SeenView | undefined>;
  /** For a while after the Moderator did not accept a vote, whose hand has gone back. */
  readonly clickCameTooLate: Readable<boolean>;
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
  const table = openSeenTable(clock, (askedAt) => say({ type: "askTime", askedAt }));
  /** Shown with the next view, so that the page never has a Role without its text. */
  let roleSet: PlayerView["roleSet"];
  const ownNotes = openOwnNotes(storage);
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
  const place = openPagePlace(mesh);
  const chats = openPlayerChats(storage, clock, mesh, say);
  const tableNotice = openTableNotice(clock, table);
  const { talks } = place;

  function close() {
    open = false;
    mesh.close();
    ownNotes.close();
    chats.close();
    tableNotice.close();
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
    if (seatProof === undefined) state.set("waiting");
    chats.linkOpened(seatProof);
    // a new link is told nothing while there is no Role Set, so none may be left from before
    roleSet = undefined;
    link.onMessage(receive);
    table.measureTime();
    say({ type: "hello", playerName, seatProof, presence });
    await link.closed;
    table.moderatorLeft();
    place.followTalks(nothingOfTalks);
    chats.linkLost();
  }

  function receive(text: string) {
    const message = readModeratorMessage(text);
    if (message?.type === "seatProof") {
      storage.keepSeat({ playerName, proof: message.proof });
      chats.takeSeat(message.proof);
    } else if (message?.type === "view") {
      ownNotes.followGame(message.view.gameNumber);
      const view = { ...message.view, ...(roleSet && { roleSet }) };
      table.show(view, message.lastAction, message.moderatorTime);
      const facts = gameFacts(message.view);
      place.followGame(facts);
      chats.followTable(message.view);
      state.set("seated");
    } else if (message?.type === "time") {
      table.takeTime(message);
    } else if (message?.type === "roleSet") {
      roleSet = message.roleSet;
    } else if (message?.type === "roster") {
      roster.set(message.roster);
    } else if (message?.type === "signal") {
      takeSignal(message.from, message.signal);
    } else if (message?.type === "talks") {
      place.followTalks(message.view);
    } else if (message?.type === "recall") {
      tableNotice.silenceTimer();
      table.unlessHeldUp(message.moderatorTime, showRecall);
    } else if (message !== undefined && isChatModeratorMessage(message)) {
      chats.take(message);
    } else if (message?.type === "seatDeleted" || message?.type === "roomClosed") {
      storage.forgetSeat();
      ownNotes.forget();
      chats.forget();
      if (message.type === "roomClosed") storage.forgetAllChats();
      state.set(message.type);
      close();
    }
  }

  function showRecall() {
    if (open) tableNotice.showRecall();
  }

  function talk(action: TalkAction) {
    say({ type: "talk", action });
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

  table.view.subscribe((view) => tableNotice.followTimer(view?.timer));
  reportSeparations({ talks, talk }, mesh);
  void stayConnected();

  return {
    state,
    view: table.view,
    clickCameTooLate: table.clickCameTooLate,
    notes: ownNotes.notes,
    mesh,
    talks,
    talk,
    chats: chats.chats,
    write: chats.write,
    writeAgain: chats.writeAgain,
    markRead: chats.markRead,
    onEnvelope: chats.onEnvelope,
    ...tableNotice.controls,
    act,
    note: ownNotes.note,
    close,
  };
}

/** Some attempts fail at once, such as in a browser without WebRTC. */
function pause(clock: Clock, milliseconds: number): Promise<void> {
  return new Promise((resolve) => clock.after(milliseconds, resolve));
}
