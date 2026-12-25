// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { nothingOfChats } from "../../src/chat/chatsView";
import type { LinkState } from "../../src/media/mediaLink";
import type { MediaMesh, OtherMedia, OwnMedia } from "../../src/media/mesh";
import type { PlayerSession, PlayerState } from "../../src/session/playerSession";
import { writable, type Readable } from "../../src/session/readable";
import type { SeatId } from "../../src/table/game";
import { theModerator, type PersonId } from "../../src/table/person";
import type { PrivateNotes } from "../../src/table/privateNotes";
import type { SeenView } from "../../src/table/viewAt";
import type { TalksView } from "../../src/talk/talksView";

export interface MeshState {
  readonly microphoneOn: boolean;
  readonly camerasHidden?: boolean;
  /** Of the own page with every other one. */
  readonly connection?: LinkState;
}

/** With a picture of each of them. */
export function meshOf(
  people: readonly PersonId[], ownSeat: SeatId,
  { microphoneOn, camerasHidden = false, connection = "connected" }: MeshState,
): MediaMesh {
  const picture = new MediaStream();
  const own: OwnMedia = {
    takesPart: true, replaced: false, microphone: microphoneOn ? "on" : "off", camera: "on",
    speaking: false, picture,
  };
  const status = { microphoneOn, sendsPicture: true, speaking: false, camerasHidden: false };
  const others = people.filter((person) => person !== ownSeat).map((person): OtherMedia => ({
    presence: { id: `page of ${person}`, seat: person === theModerator ? undefined : person },
    connection,
    picture,
    status,
  }));
  return {
    own: writable(own),
    others: writable(others),
    camerasHidden: writable(camerasHidden),
    turnMicrophone: () => {},
    turnCamera: () => {},
  };
}

/** Of a seated Player, whose page shows this and sends nothing. */
export function playerSession(
  view: SeenView, notes: PrivateNotes, talks: Readable<TalksView>, mesh: MediaMesh,
): PlayerSession {
  return {
    state: writable<PlayerState>("seated"),
    view: writable(view),
    clickCameTooLate: writable(true),
    notes: writable(notes),
    mesh,
    talks,
    talk: () => {},
    chats: writable(nothingOfChats),
    write: () => {},
    writeAgain: () => {},
    markRead: () => {},
    onEnvelope: () => () => {},
    act: () => {},
    note: () => {},
    close: () => {},
  };
}
