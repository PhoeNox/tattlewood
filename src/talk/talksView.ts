// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  mayStartTalks, talkOf, type PersonId, type TableCameras, type Talk, type Talks,
} from "./talks";

/** Everything one person may know of the Private Talks, as the Moderator's browser sends it. */
export interface TalksView {
  readonly ownTalk?: Talk;
  /** By day everyone may know who talks with whom, by night only the Moderator. */
  readonly running?: readonly Talk[];
  /**
   * The people whom a Talk Request would reach, because they have a game connection. Told only to
   * whoever can send one now.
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
  const mayAsk = mayStartTalks(person, cameras);
  return {
    ownTalk,
    running: mayAsk ? talks.talks : undefined,
    connected: mayAsk ? connected : undefined,
    mayAsk,
    askedBy: talks.requests.filter(({ to }) => to === person).map(({ from }) => from),
    asked: talks.requests.filter(({ from }) => from === person).map(({ to }) => to),
    declinedBy: talks.refusals.filter(({ from }) => from === person).map(({ to }) => to),
  };
}

/** Whether this person may send that one a Talk Request now, connected or not. */
export function mayBeAsked({ mayAsk, ownTalk }: TalksView, person: PersonId): boolean {
  return mayAsk && ownTalk?.people.includes(person) !== true;
}

export function isConnected({ connected = [] }: TalksView, person: PersonId): boolean {
  return connected.includes(person);
}

export function runningTalkOf({ running = [] }: TalksView, person: PersonId): Talk | undefined {
  return running.find(({ people }) => people.includes(person));
}

export type Acceptance = "beginsTalk" | "joinsTheirs" | "joinsOwn";

/**
 * What accepting the Talk Request of this person would do now, by the rule that the Moderator's
 * browser follows.
 */
export function acceptanceOf(view: TalksView, from: PersonId): Acceptance {
  if (view.ownTalk !== undefined) return "joinsOwn";
  return runningTalkOf(view, from) === undefined ? "beginsTalk" : "joinsTheirs";
}

export interface TalkChange {
  readonly person: PersonId;
  readonly change: "joined" | "left";
}

/** Who came into the own talk or went from it; nothing when the own talk is another one. */
export function talkChanges(before?: Talk, after?: Talk): readonly TalkChange[] {
  if (before === undefined || after === undefined || before.id !== after.id) return [];
  const joined = after.people.filter((person) => !before.people.includes(person));
  const left = before.people.filter((person) => !after.people.includes(person));
  return [
    ...joined.map((person) => ({ person, change: "joined" as const })),
    ...left.map((person) => ({ person, change: "left" as const })),
  ];
}

/** Whoever is in a Private Talk that this person may know of, their own one included. */
export function awayFromTable({ running = [] }: TalksView): ReadonlySet<PersonId> {
  const people = running.flatMap((talk) => talk.people);
  return new Set(people);
}
