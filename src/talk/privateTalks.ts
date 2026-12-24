// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { gameFacts } from "../media/gameFacts";
import { emptyGame, type Game, type SeatId } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { endsTalks } from "./endsTalks";
import { settled } from "./settled";
import { applyTalkAction, type TalkAction } from "./talkAction";
import {
  nextLapse, noTalks, withoutLapsed, withoutPerson,
  type TableCameras, type TalkId, type Talks,
} from "./talks";
import { talksViewFor, type TalksView } from "./talksView";

/** The same object for as long as this page takes part. */
export interface TalkPage {
  readonly seat: SeatId;
}

/**
 * The Private Talks of a Room with all that decides about them. Every rule holds in it, so callers
 * only pass it on and read it through talksViewOf and nextLapseOf.
 */
export interface PrivateTalks {
  readonly talks: Talks;
  readonly game: Game;
  readonly pages: readonly TalkPage[];
  readonly unreached: readonly PersonId[];
}

export type TalkEvent =
  | { readonly type: "action"; readonly by: PersonId; readonly action: TalkAction }
  | { readonly type: "game"; readonly game: Game }
  /**
   * All pages of Players that take part now. Whoever has none any more, or another one than before,
   * is out of their talk. Without any page left all talks end, that of the Moderator included, as
   * when their browser is offline.
   */
  | { readonly type: "pages"; readonly pages: readonly TalkPage[] }
  /**
   * Everyone to whom the Moderator's page has no direct connection now. They count as separated
   * from the start of a talk, so that one of only the two never comes about: by night its beginning
   * and end would be noticed outside.
   */
  | { readonly type: "unreached"; readonly people: readonly PersonId[] }
  /** Nothing but the passing of time, which counts with every other event as well. */
  | { readonly type: "time" };

export interface TalkMoment {
  /** By the steady clock of the Moderator. */
  readonly now: number;
  readonly newId: () => TalkId;
}

export const noPrivateTalks: PrivateTalks = {
  talks: noTalks, game: emptyGame, pages: [], unreached: [],
};

/**
 * Returns the same object when nothing has changed, as by an action that this person may not do.
 * What has lapsed by then is gone before, because the timer that drops it may be late.
 */
export function privateTalksAfter(
  before: PrivateTalks, event: TalkEvent, moment: TalkMoment,
): PrivateTalks {
  const talks = withoutLapsed(before.talks, moment.now);
  const inTime = withTalks(before, talks);
  const next = takeIn(inTime, event, moment);
  return next === before ? before : withRulesApplied(next);
}

/** When the next Talk Request or refusal lapses, or undefined if nothing is left to lapse. */
export function nextLapseOf({ talks }: PrivateTalks): number | undefined {
  return nextLapse(talks);
}

export function talksViewOf(privateTalks: PrivateTalks, person: PersonId): TalksView {
  const { talks, game, pages } = privateTalks;
  const cameras = tableCameras(game);
  const connected = connectedPeople(pages);
  return talksViewFor(talks, person, cameras, connected);
}

function takeIn(before: PrivateTalks, event: TalkEvent, moment: TalkMoment): PrivateTalks {
  switch (event.type) {
    case "action": return takeAction(before, event.by, event.action, moment);
    case "game": return takeGame(before, event.game);
    case "pages": return takePages(before, event.pages);
    case "unreached": return takeUnreached(before, event.people);
    case "time": return before;
  }
}

function takeAction(
  before: PrivateTalks, by: PersonId, action: TalkAction, { now, newId }: TalkMoment,
): PrivateTalks {
  const cameras = tableCameras(before.game);
  const connected = connectedPeople(before.pages);
  const talks = applyTalkAction(before.talks, by, action, { cameras, connected, now, newId });
  return withTalks(before, talks);
}

function takeGame(before: PrivateTalks, game: Game): PrivateTalks {
  if (game === before.game) return before;
  const talks = endsTalks(before.game, game) ? noTalks : before.talks;
  return { ...before, game, talks };
}

function takePages(before: PrivateTalks, pages: readonly TalkPage[]): PrivateTalks {
  if (isSameList(pages, before.pages)) return before;
  const gone = before.pages.filter((page) => !pages.includes(page)).map(({ seat }) => seat);
  const talks = pages.length === 0 ? noTalks : gone.reduce(withoutPerson, before.talks);
  return { ...before, pages, talks };
}

function takeUnreached(before: PrivateTalks, unreached: readonly PersonId[]): PrivateTalks {
  return isSameList(unreached, before.unreached) ? before : { ...before, unreached };
}

function withRulesApplied(next: PrivateTalks): PrivateTalks {
  const cameras = tableCameras(next.game);
  const talks = settled(next.talks, cameras, next.unreached);
  return withTalks(next, talks);
}

function withTalks(privateTalks: PrivateTalks, talks: Talks): PrivateTalks {
  return talks === privateTalks.talks ? privateTalks : { ...privateTalks, talks };
}

function tableCameras(game: Game): TableCameras {
  return gameFacts(game).camerasHidden ? "hidden" : "shown";
}

/** Only they can be asked, as the Moderator always can. */
function connectedPeople(pages: readonly TalkPage[]): PersonId[] {
  const seats = pages.map(({ seat }) => seat);
  return [theModerator, ...seats];
}

function isSameList<T>(list: readonly T[], other: readonly T[]): boolean {
  return list.length === other.length && list.every((item, index) => item === other[index]);
}
