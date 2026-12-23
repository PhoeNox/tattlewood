// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { gameFacts } from "../media/gameFacts";
import { emptyGame, type Game } from "../table/game";
import { endsTalks } from "../talk/endsTalks";
import { applyTalkAction, type TalkAction } from "../talk/talkAction";
import {
  noTalks, theModerator, withoutPerson, type PersonId, type TableCameras,
} from "../talk/talks";
import { nothingOfTalks, talksViewFor, type TalksView } from "../talk/talksView";
import { writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";
import type { SeatedPage } from "./roomPresences";

/** Holds who is in which Private Talk, and tells each person what they may know of it. */
export interface RoomTalks {
  /** The Moderator's own. */
  readonly own: Readable<TalksView>;
  /** Only whoever takes part can be asked. */
  readonly act: (by: PersonId, action: TalkAction) => void;
  readonly followGame: (game: Game) => void;
  /**
   * Takes all pages that take part now. Whoever has none any more, or another one than before, is
   * out of their talk. A page that takes part again is told everything anew.
   */
  readonly followPages: (pages: readonly SeatedPage[]) => void;
}

export function openRoomTalks(): RoomTalks {
  let talks = noTalks;
  let game = emptyGame;
  let pages: readonly SeatedPage[] = [];
  /** The last message on each page; a page that got none knows nothing. */
  const told = new WeakMap<SeatedPage, string>();
  const nothingTold = writeMessage({ type: "talks", view: nothingOfTalks });
  const own = writable(viewOf(theModerator));

  function camerasNow(): TableCameras {
    return gameFacts(game).camerasHidden ? "hidden" : "shown";
  }

  function connectedNow(): PersonId[] {
    return pages.map(({ seat }) => seat);
  }

  function viewOf(person: PersonId) {
    const cameras = camerasNow();
    const connected = connectedNow();
    return talksViewFor(talks, person, cameras, connected);
  }

  function tellEveryone() {
    pages.forEach(tell);
    const ownView = viewOf(theModerator);
    own.set(ownView);
  }

  function tell(page: SeatedPage) {
    const view = viewOf(page.seat);
    const message: ModeratorMessage = { type: "talks", view };
    const text = writeMessage(message);
    if (text !== (told.get(page) ?? nothingTold)) {
      told.set(page, text);
      page.send(message);
    }
  }

  function act(by: PersonId, action: TalkAction) {
    if (action.type === "ask" && !connectedNow().includes(action.to)) return;
    const cameras = camerasNow();
    const newId = () => crypto.randomUUID();
    talks = applyTalkAction(talks, by, action, { cameras, newId });
    tellEveryone();
  }

  function followGame(next: Game) {
    if (endsTalks(game, next)) talks = noTalks;
    game = next;
    tellEveryone();
  }

  function followPages(next: readonly SeatedPage[]) {
    const gone = pages.filter((page) => !next.includes(page));
    gone.forEach((page) => told.delete(page));
    talks = gone.map(({ seat }) => seat).reduce(withoutPerson, talks);
    pages = next;
    tellEveryone();
  }

  return { own, act, followGame, followPages };
}
