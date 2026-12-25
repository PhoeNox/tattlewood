// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { flushSync, mount } from "svelte";
import { writable } from "../../src/session/readable";
import { emptyGame, emptySeat } from "../../src/table/game";
import { theModerator, type PersonId } from "../../src/table/person";
import { viewFor } from "../../src/table/playerView";
import { noNotes } from "../../src/table/privateNotes";
import { viewAt } from "../../src/table/viewAt";
import type { TalksView } from "../../src/talk/talksView";
import JoinedScreen from "../../src/ui/join/JoinedScreen.svelte";
import { prepareScreen } from "./openScreen";
import { meshOf, playerSession } from "./playerSession";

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

export async function openTalkScreen(): Promise<void> {
  await prepareScreen();
  const view = viewFor({ ...emptyGame, seats }, ownSeat, 0);
  const seenView = viewAt(view, 0);
  const mesh = meshOf(everyone, ownSeat, { microphoneOn: true });
  const session = playerSession(seenView, noNotes, talks, mesh);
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
