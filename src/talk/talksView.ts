// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { talkOf, type PersonId, type TableCameras, type Talk, type Talks } from "./talks";

/** Everything one person may know of the Private Talks, as the Moderator's browser sends it. */
export interface TalksView {
  readonly ownTalk?: Talk;
  /** Everyone may know who talks with whom, but only by day. */
  readonly running?: readonly Talk[];
  /**
   * The Players whom a Talk Request would reach, because they have a game connection. Told only by
   * day, when Talk Requests can be sent.
   */
  readonly connected?: readonly PersonId[];
  /** Whether this person may send Talk Requests now. */
  readonly mayAsk: boolean;
  readonly askedBy: readonly PersonId[];
  readonly asked: readonly PersonId[];
  /** Who has just declined a Talk Request of this person. */
  readonly declinedBy: readonly PersonId[];
}

/** What a page knows before it is told anything. */
export const nothingOfTalks: TalksView = {
  mayAsk: false, askedBy: [], asked: [], declinedBy: [],
};

export function talksViewFor(
  talks: Talks, person: PersonId, cameras: TableCameras, connected: readonly PersonId[],
): TalksView {
  const ownTalk = talkOf(talks, person);
  const isDay = cameras === "shown";
  return {
    ownTalk,
    running: isDay ? talks.talks : undefined,
    connected: isDay ? connected : undefined,
    mayAsk: isDay && ownTalk === undefined,
    askedBy: talks.requests.filter(({ to }) => to === person).map(({ from }) => from),
    asked: talks.requests.filter(({ from }) => from === person).map(({ to }) => to),
    declinedBy: talks.refusals.filter(({ from }) => from === person).map(({ to }) => to),
  };
}

/** Whoever is in a Private Talk that this person may know of, their own one included. */
export function awayFromTable({ running = [] }: TalksView): ReadonlySet<PersonId> {
  const people = running.flatMap((talk) => talk.people);
  return new Set(people);
}
