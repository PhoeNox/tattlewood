// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { allowance, type Limit } from "../shared/allowance";
import type { Clock } from "../shared/clock";
import { writable } from "../shared/readable";
import type { Game, SeatId } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import {
  nextLapseOf, noPrivateTalks, privateTalksAfter, talksViewOf, type TalkEvent, type TalkPage,
} from "../talk/privateTalks";
import type { TalkAction } from "../talk/talkAction";
import type { TalksView } from "../talk/talksView";
import type { TalkControls } from "./talkControls";

/** What a Seat may know of the Private Talks, and what its Player may do in them. */
export interface SeatedTalks {
  readonly viewOf: (seat: SeatId) => TalksView;
  /** Calls the listener after each change of the talks, also when only time has passed. */
  readonly onChange: (listener: () => void) => void;
  /**
   * An action that changes nothing makes no work, so that a changed page cannot cause any without
   * limit.
   */
  readonly act: (seat: SeatId, action: TalkAction) => void;
  /**
   * Tells what a change of the game makes of the talks. They go by the new game before that as
   * well, so that what comes in between can tell nobody of the old one again.
   */
  readonly followGame: () => void;
  /** Takes all pages that take part now. */
  readonly followPages: (pages: readonly TalkPage[]) => void;
  /** Ends all talks without telling anyone, for the end of the Moderator's session. */
  readonly close: () => void;
}

export interface RoomTalks extends SeatedTalks {
  /** The Moderator's own. */
  readonly own: TalkControls;
  /** Takes everyone to whom the Moderator's page has no direct connection now. */
  readonly followMissingConnections: (people: readonly PersonId[]) => void;
}

/** How many Talk Requests a Seat may send, so that a changed page cannot flood the others. */
const TALK_REQUEST_LIMIT: Limit = { uses: 10, milliseconds: 10_000 };

export function openRoomTalks(clock: Clock, currentGame: () => Game): RoomTalks {
  let talks = noPrivateTalks;
  const ownView = writable(viewOf(theModerator));
  const maySendRequest = allowance<SeatId>(clock, TALK_REQUEST_LIMIT);
  let tellSeats = () => {};
  let cancelLapse = () => {};

  function viewOf(person: PersonId) {
    return talksViewOf(talks, person);
  }

  function tellEveryone() {
    tellSeats();
    const view = viewOf(theModerator);
    ownView.set(view);
  }

  function talksAfter(event: TalkEvent) {
    const now = clock.steadyNow();
    const moment = { now, newId: () => crypto.randomUUID() };
    const game = currentGame();
    const inGame = privateTalksAfter(talks, { type: "game", game }, moment);
    return privateTalksAfter(inGame, event, moment);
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

  function act(seat: SeatId, action: TalkAction) {
    if (action.type === "ask" && !maySendRequest(seat)) return;
    change({ type: "action", by: seat, action });
  }

  function close() {
    cancelLapse();
    talks = talksAfter({ type: "pages", pages: [] });
  }

  return {
    own: {
      talks: ownView,
      talk: (action) => change({ type: "action", by: theModerator, action }),
    },
    viewOf,
    onChange: (listener) => {
      tellSeats = listener;
    },
    act,
    followGame: () => change({ type: "time" }),
    followPages: (pages) => change({ type: "pages", pages }),
    followMissingConnections: (people) => change({ type: "unreached", people }),
    close,
  };
}
