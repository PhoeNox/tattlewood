// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync, mount } from "svelte";
import { nothingOfChats } from "../../src/chat/chatsView";
import type { MediaMesh, OtherMedia, OwnMedia } from "../../src/media/mesh";
import type { PlayerSession, PlayerState } from "../../src/session/playerSession";
import { writable } from "../../src/session/readable";
import { emptyGame, emptySeat } from "../../src/table/game";
import { theModerator, type PersonId } from "../../src/table/person";
import { viewFor } from "../../src/table/playerView";
import { noNotes } from "../../src/table/privateNotes";
import { viewAt } from "../../src/table/viewAt";
import type { TalksView } from "../../src/talk/talksView";
import { currentLanguage } from "../../src/ui/currentLanguage.svelte";
import JoinedScreen from "../../src/ui/join/JoinedScreen.svelte";
import "../../src/ui/fonts/fonts.css";
import "../../src/ui/base.css";

const names = [
  "Anna", "Ben", "Clara", "Dora", "Emil", "Frida", "Gustav", "Hannelore-Friederike", "Ida", "Jon",
  "Kira", "Lars",
];
const seats = names.map((name, index) => emptySeat(`seat ${index + 1}`, name));
const ownSeat = seats[0].id;
const everyone: readonly PersonId[] = [...seats.map(({ id }) => id), theModerator];

const talks = writable(talksWith(1));

/**
 * The first ones at the table are in the talk, and all others can be asked. Each size is another
 * talk, because notices about who joined or left would cover the overlay for a while.
 */
function talksWith(size: number): TalksView {
  const talk = { id: `talk of ${size}`, people: everyone.slice(0, size) };
  return {
    ownTalk: { ...talk, separatedFrom: [] },
    running: [talk],
    connected: everyone,
    mayAsk: true,
    askedBy: [],
    asked: [],
    declinedBy: [],
  };
}

function meshOfEveryone(): MediaMesh {
  const picture = new MediaStream();
  const own: OwnMedia = {
    takesPart: true, replaced: false, microphone: "on", camera: "on", speaking: false, picture,
  };
  const status = { microphoneOn: true, sendsPicture: true, speaking: false, camerasHidden: false };
  const others = everyone.filter((person) => person !== ownSeat).map((person): OtherMedia => ({
    presence: { id: `page of ${person}`, seat: person === theModerator ? undefined : person },
    connection: "connected",
    picture,
    status,
  }));
  return {
    own: writable(own),
    others: writable(others),
    camerasHidden: writable(false),
    turnMicrophone: () => {},
    turnCamera: () => {},
  };
}

function sessionInTalk(): PlayerSession {
  const view = viewFor({ ...emptyGame, seats }, ownSeat, 0);
  const seenView = viewAt(view, 0);
  return {
    state: writable<PlayerState>("seated"),
    view: writable(seenView),
    clickCameTooLate: writable(false),
    notes: writable(noNotes),
    mesh: meshOfEveryone(),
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

export async function openTalkScreen(): Promise<void> {
  const fontsLoaded = [...document.fonts].map((font) => font.load());
  await Promise.all(fontsLoaded);
  currentLanguage.choose("de");
  const session = sessionInTalk();
  mount(JoinedScreen, { target: document.body, props: { session } });
}

export function showTalk(size: number, isSmall: boolean): HTMLElement {
  const talk = talksWith(size);
  talks.set(talk);
  flushSync();
  const overlay = document.querySelector<HTMLElement>("main section[aria-labelledby]")!;
  if (overlay.classList.contains("small") !== isSmall) {
    overlay.querySelector<HTMLElement>(".buttons button")!.click();
    flushSync();
  }
  return overlay;
}
