// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import {
  nextLapseOf, noPrivateTalks, privateTalksAfter, talksViewOf, type TalkEvent,
} from "../talk/privateTalks";
import type { TalkAction } from "../talk/talkAction";
import { nothingOfTalks, type TalksView } from "../talk/talksView";
import type { Clock } from "./clock";
import { writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";
import type { SeatedPage } from "./roomPresences";

/**
 * Tells each person what they may know of the Private Talks, whenever something has changed about
 * them, also when only time has passed.
 */
export interface RoomTalks {
  /** The Moderator's own. */
  readonly own: Readable<TalksView>;
  /**
   * An action that changes nothing makes no work, so that a changed page cannot cause any without
   * limit.
   */
  readonly act: (by: PersonId, action: TalkAction) => void;
  readonly followGame: (game: Game) => void;
  /** Takes all pages that take part now. One that does so again is told everything anew. */
  readonly followPages: (pages: readonly SeatedPage[]) => void;
  /** Takes everyone to whom the Moderator's page has no direct connection now. */
  readonly followMissingConnections: (people: readonly PersonId[]) => void;
  /** Ends all talks without telling anyone, for the end of the Moderator's session. */
  readonly close: () => void;
}

export function openRoomTalks(clock: Clock): RoomTalks {
  let talks = noPrivateTalks;
  let pages: readonly SeatedPage[] = [];
  /** The last message on each page; a page that got none knows nothing. */
  const told = new WeakMap<SeatedPage, string>();
  const nothingTold = writeMessage({ type: "talks", view: nothingOfTalks });
  const own = writable(talksViewOf(talks, theModerator));
  let cancelLapse = () => {};

  function tellEveryone() {
    pages.forEach(tell);
    const ownView = talksViewOf(talks, theModerator);
    own.set(ownView);
  }

  function tell(page: SeatedPage) {
    const view = talksViewOf(talks, page.seat);
    const message: ModeratorMessage = { type: "talks", view };
    const text = writeMessage(message);
    if (text !== (told.get(page) ?? nothingTold)) {
      told.set(page, text);
      page.send(message);
    }
  }

  function talksAfter(event: TalkEvent) {
    const now = clock.steadyNow();
    const newId = () => crypto.randomUUID();
    return privateTalksAfter(talks, event, { now, newId });
  }

  function change(event: TalkEvent) {
    const next = talksAfter(event);
    if (next === talks) return;
    talks = next;
    awaitLapse();
    tellEveryone();
  }

  function awaitLapse() {
    cancelLapse();
    const time = nextLapseOf(talks);
    if (time === undefined) return;
    const delay = Math.ceil(time - clock.steadyNow());
    cancelLapse = clock.after(delay, lapse);
  }

  /** A timer that fires early lapses nothing and is set anew. */
  function lapse() {
    change({ type: "time" });
    awaitLapse();
  }

  function followPages(next: readonly SeatedPage[]) {
    const gone = pages.filter((page) => !next.includes(page));
    gone.forEach((page) => told.delete(page));
    pages = next;
    change({ type: "pages", pages });
  }

  function close() {
    cancelLapse();
    talks = talksAfter({ type: "pages", pages: [] });
  }

  return {
    own,
    act: (by, action) => change({ type: "action", by, action }),
    followGame: (game) => change({ type: "game", game }),
    followPages,
    followMissingConnections: (people) => change({ type: "unreached", people }),
    close,
  };
}
