// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { PersonId } from "../table/person";
import {
  mayStartTalks, separatedFrom, talkOf,
  type RunningTalk, type TableCameras, type Talk, type Talks,
} from "./talks";

export interface OwnTalk extends RunningTalk {
  /** Whom this person neither hears nor sees, although both are in the talk. */
  readonly separatedFrom: readonly PersonId[];
}

/** Everything one person may know of the Private Talks, as the Moderator's browser sends it. */
export interface TalksView {
  /**
   * Whether it is night at the table, during which these talks run, as everyone learns from the
   * game too. Told here as well so that a page learns of the end of its talk and of the morning at
   * once. Missing as long as the page is told nothing.
   */
  readonly camerasHidden?: boolean;
  readonly ownTalk?: OwnTalk;
  /** By day everyone may know who talks with whom, by night only the Moderator. */
  readonly running?: readonly RunningTalk[];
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
  const talk = talkOf(talks, person);
  const mayAsk = mayStartTalks(person, cameras);
  return {
    camerasHidden: cameras === "hidden",
    ownTalk: talk && ownTalkOf(talk, person),
    running: mayAsk ? talks.talks.map(({ id, people }) => ({ id, people })) : undefined,
    connected: mayAsk ? connected : undefined,
    mayAsk,
    askedBy: talks.requests.filter(({ to }) => to === person).map(({ from }) => from),
    asked: talks.requests.filter(({ from }) => from === person).map(({ to }) => to),
    declinedBy: talks.refusals.filter(({ from }) => from === person).map(({ to }) => to),
  };
}

function ownTalkOf(talk: Talk, person: PersonId): OwnTalk {
  const { id, people } = talk;
  return { id, people, separatedFrom: separatedFrom(talk, person) };
}

/** Whether this person may send that one a Talk Request now, connected or not. */
export function mayBeAsked({ mayAsk, ownTalk }: TalksView, person: PersonId): boolean {
  return mayAsk && ownTalk?.people.includes(person) !== true;
}

export function isConnected({ connected = [] }: TalksView, person: PersonId): boolean {
  return connected.includes(person);
}

export function runningTalkOf(
  { running = [] }: TalksView, person: PersonId,
): RunningTalk | undefined {
  return running.find(({ people }) => people.includes(person));
}

export type Acceptance = "beginsTalk" | "joinsTheirs" | "joinsOwn";

/**
 * What accepting the Talk Request of this person would do now, as far as this page may know. By
 * night it is "beginsTalk" for a Player also when the Moderator who asks is already in a talk,
 * because the Player must not learn of that one before accepting.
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
export function talkChanges(before?: RunningTalk, after?: RunningTalk): readonly TalkChange[] {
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
