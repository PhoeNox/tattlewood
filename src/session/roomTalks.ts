// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { gameFacts } from "../media/gameFacts";
import { emptyGame, type Game } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { endsTalks } from "../talk/endsTalks";
import { settled } from "../talk/settled";
import { applyTalkAction, type TalkAction } from "../talk/talkAction";
import {
  nextLapse, noTalks, withoutLapsed, withoutPerson, withSeparation,
  type TableCameras, type Talks,
} from "../talk/talks";
import { nothingOfTalks, talksViewFor, type TalksView } from "../talk/talksView";
import type { Clock } from "./clock";
import { writeMessage, type ModeratorMessage } from "./messages";
import { writable, type Readable } from "./readable";
import type { SeatedPage } from "./roomPresences";

/** Holds who is in which Private Talk, and tells each person what they may know of it. */
export interface RoomTalks {
  /** The Moderator's own. */
  readonly own: Readable<TalksView>;
  /**
   * Only whoever takes part can be asked, as the Moderator always does. An action that changes
   * nothing makes no work, so that a changed page cannot cause any without limit.
   */
  readonly act: (by: PersonId, action: TalkAction) => void;
  readonly followGame: (game: Game) => void;
  /**
   * Takes all pages that take part now. Whoever has none any more, or another one than before, is
   * out of their talk. Without any page left all talks end, that of the Moderator included, as when
   * their browser is offline. A page that takes part again is told everything anew.
   */
  readonly followPages: (pages: readonly SeatedPage[]) => void;
  /**
   * Takes everyone to whom the Moderator's page has no direct connection now. They count as
   * separated before anyone is told of a talk, so that one of only the two never reaches a page:
   * by night its beginning and end would be noticed outside.
   */
  readonly followMissingConnections: (people: readonly PersonId[]) => void;
  /** Ends all talks without telling anyone, for the end of the Moderator's session. */
  readonly close: () => void;
}

export function openRoomTalks(clock: Clock): RoomTalks {
  let talks = noTalks;
  let game = emptyGame;
  let pages: readonly SeatedPage[] = [];
  let unreached: readonly PersonId[] = [];
  /** The last message on each page; a page that got none knows nothing. */
  const told = new WeakMap<SeatedPage, string>();
  const nothingTold = writeMessage({ type: "talks", view: nothingOfTalks });
  const own = writable(viewOf(theModerator));
  let cancelLapse = () => {};

  function camerasNow(): TableCameras {
    return gameFacts(game).camerasHidden ? "hidden" : "shown";
  }

  function connectedNow(): PersonId[] {
    const seats = pages.map(({ seat }) => seat);
    return [theModerator, ...seats];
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

  function change(next: Talks) {
    const cameras = camerasNow();
    const separated = separatedFromModerator(next);
    talks = settled(separated, cameras);
    awaitLapse();
    tellEveryone();
  }

  function separatedFromModerator(next: Talks) {
    return unreached.reduce((all, person) => withSeparation(all, theModerator, person), next);
  }

  /** A timer that fires early lapses nothing and is set anew. */
  function awaitLapse() {
    cancelLapse();
    const time = nextLapse(talks);
    if (time === undefined) return;
    const delay = Math.ceil(time - clock.steadyNow());
    cancelLapse = clock.after(delay, lapse);
  }

  function lapse() {
    const next = withoutLapsed(talks, clock.steadyNow());
    change(next);
  }

  function act(by: PersonId, action: TalkAction) {
    if (action.type === "ask" && !connectedNow().includes(action.to)) return;
    const cameras = camerasNow();
    const now = clock.steadyNow();
    const newId = () => crypto.randomUUID();
    const next = applyTalkAction(talks, by, action, { cameras, now, newId });
    if (next !== talks) change(next);
  }

  function followGame(next: Game) {
    const kept = endsTalks(game, next) ? noTalks : talks;
    game = next;
    change(kept);
  }

  function followPages(next: readonly SeatedPage[]) {
    const gone = pages.filter((page) => !next.includes(page));
    gone.forEach((page) => told.delete(page));
    pages = next;
    const remaining = gone.map(({ seat }) => seat).reduce(withoutPerson, talks);
    change(next.length === 0 ? noTalks : remaining);
  }

  function followMissingConnections(people: readonly PersonId[]) {
    unreached = people;
    const next = separatedFromModerator(talks);
    if (next !== talks) change(next);
  }

  function close() {
    cancelLapse();
    talks = noTalks;
  }

  return { own, act, followGame, followPages, followMissingConnections, close };
}
