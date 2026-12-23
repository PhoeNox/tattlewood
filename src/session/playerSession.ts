// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  ConnectionFailed, type ConnectionFailure, type JoinedRoom, type PeerLink,
} from "../connection/room";
import { gameFacts } from "../media/gameFacts";
import type { MediaAdapters } from "../media/mediaLink";
import { openMediaMesh, type MediaMesh, type MeshTransport } from "../media/mesh";
import type { PresenceClaim, PresenceId, Roster } from "../media/presence";
import { takesPart } from "../media/rosterChanges";
import type { PlayerAction } from "../table/playerAction";
import type { PlayerView } from "../table/playerView";
import type { NoteChange, PrivateNotes } from "../table/privateNotes";
import type { SeenView } from "../table/viewAt";
import type { TalkAction } from "../talk/talkAction";
import { nothingOfTalks, type TalksView } from "../talk/talksView";
import type { Clock } from "./clock";
import { readModeratorMessage, writeMessage, type PlayerMessage } from "./messages";
import { openOwnNotes } from "./ownNotes";
import type { PlayerStorage } from "./playerStorage";
import { writable, type Readable } from "./readable";
import { openSeenTable } from "./seenTable";
import { meshTalkOf, reportSeparations, type TalkControls } from "./talkControls";

/**
 * After a ConnectionFailure the attempts to connect go on; after "seatDeleted" and "roomClosed"
 * they end.
 */
export type PlayerState =
  | "connecting" | "waiting" | "seated" | ConnectionFailure | "seatDeleted" | "roomClosed";

export interface PlayerSession extends TalkControls {
  readonly state: Readable<PlayerState>;
  /**
   * Shows the own hand as clicked, before the Moderator has answered. Its timetable goes by the
   * steady clock of the own page.
   */
  readonly view: Readable<SeenView | undefined>;
  /** For a while after the Moderator did not accept a hand, which has gone back. */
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
  const talks = writable(nothingOfTalks);
  let isInTalk = false;
  mesh.onDirectNightChange(endOwnTalk);

  function close() {
    open = false;
    mesh.close();
    ownNotes.close();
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
    table.measureTime();
    say({ type: "hello", playerName, seatProof, presence });
    await link.closed;
    table.moderatorLeft();
    followTalks(nothingOfTalks);
  }

  function receive(text: string) {
    const message = readModeratorMessage(text);
    if (message?.type === "seatProof") {
      storage.keepSeat({ playerName, proof: message.proof });
    } else if (message?.type === "view") {
      ownNotes.followGame(message.view.gameNumber);
      const view = { ...message.view, ...(roleSet && { roleSet }) };
      table.show(view, message.lastAction, message.moderatorTime);
      const facts = gameFacts(message.view);
      mesh.followGame(facts);
      state.set("seated");
    } else if (message?.type === "time") {
      table.takeTime(message);
    } else if (message?.type === "roleSet") {
      roleSet = message.roleSet;
    } else if (message?.type === "roster") {
      followRoster(message.roster);
    } else if (message?.type === "signal") {
      takeSignal(message.from, message.signal);
    } else if (message?.type === "talks") {
      followTalks(message.view);
    } else if (message?.type === "seatDeleted" || message?.type === "roomClosed") {
      storage.forgetSeat();
      ownNotes.forget();
      state.set(message.type);
      close();
    }
  }

  /** A page that a later one of its Seat has replaced is told nothing more of the talks. */
  function followRoster(next: Roster) {
    roster.set(next);
    if (!takesPart(presence.id, next)) followTalks(nothingOfTalks);
  }

  function followTalks(view: TalksView) {
    // a Player may ask by day only, so a talk that is over for one who may ask ended with the night
    const endsNight = isInTalk && view.ownTalk === undefined && view.mayAsk;
    isInTalk = view.ownTalk !== undefined;
    talks.set(view);
    const ownTalk = meshTalkOf(view);
    mesh.followTalk(ownTalk);
    // after the talk, so that those outside are told of this page once, as without a talk
    if (endsNight) mesh.followDay();
  }

  /** For an end of the talk that the Moderator's browser has not told of yet. */
  function endOwnTalk() {
    if (isInTalk) followTalks(nothingOfTalks);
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
    act,
    note: ownNotes.note,
    close,
  };
}

/** Some attempts fail at once, such as in a browser without WebRTC. */
function pause(clock: Clock, milliseconds: number): Promise<void> {
  return new Promise((resolve) => clock.after(milliseconds, resolve));
}
