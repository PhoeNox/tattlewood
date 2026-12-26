// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game } from "../table/game";
import { theModerator, type PersonId } from "../table/person";
import { isNightAtTable } from "../table/phase";
import { phaseThatCounts } from "../table/stage";

/** Random, because counting up would tell by day that there was a Private Talk by night. */
export type TalkId = string;

/** What others may know of a Private Talk. */
export interface RunningTalk {
  readonly id: TalkId;
  readonly people: readonly PersonId[];
}

/** Two people, in no particular order. */
type Pair = readonly [PersonId, PersonId];

/** A Private Talk; it lasts as long as someone is in it. */
export interface Talk extends RunningTalk {
  /**
   * Those in it whose direct connection was missing at some time since both were in it. They
   * neither hear nor see each other until one of them has left and joined again.
   */
  readonly separated: readonly Pair[];
}

export interface TalkRequest {
  readonly from: PersonId;
  readonly to: PersonId;
  /** By the steady clock of the Moderator. */
  readonly sentAt: number;
}

/** Of a Talk Request: that the asked person declined it. */
interface Refusal {
  readonly from: PersonId;
  readonly to: PersonId;
  /** By the steady clock of the Moderator. */
  readonly at: number;
}

/** Everything about Private Talks in a Room. It is no part of the Game and never stored. */
export interface Talks {
  readonly talks: readonly Talk[];
  readonly requests: readonly TalkRequest[];
  readonly refusals: readonly Refusal[];
}

export const noTalks: Talks = { talks: [], requests: [], refusals: [] };

/** Whether the Cameras at the table are shown decides who may do and know what. */
export type TableCameras = "shown" | "hidden";

export function tableCameras(game: Game): TableCameras {
  const phase = phaseThatCounts(game);
  return isNightAtTable({ phase, winner: game.winner }) ? "hidden" : "shown";
}

/** By day everyone may, by night only the Moderator. */
export function mayStartTalks(person: PersonId, cameras: TableCameras): boolean {
  return cameras === "shown" || person === theModerator;
}

export const TALK_REQUEST_MS = 30_000;
/** How long whoever asked is shown that they were declined. */
const REFUSAL_MS = 5_000;

/** Drops the Talk Requests and refusals whose time is over; the same object if there are none. */
export function withoutLapsed(talks: Talks, now: number): Talks {
  const next = nextLapse(talks);
  if (next === undefined || next > now) return talks;
  return {
    ...talks,
    requests: talks.requests.filter((request) => lapseOfRequest(request) > now),
    refusals: talks.refusals.filter((refusal) => lapseOfRefusal(refusal) > now),
  };
}

/** When the next one lapses, or undefined if nothing is left to lapse. */
export function nextLapse({ requests, refusals }: Talks): number | undefined {
  const lapses = [...requests.map(lapseOfRequest), ...refusals.map(lapseOfRefusal)];
  return lapses.length === 0 ? undefined : Math.min(...lapses);
}

function lapseOfRequest({ sentAt }: TalkRequest): number {
  return sentAt + TALK_REQUEST_MS;
}

function lapseOfRefusal({ at }: Refusal): number {
  return at + REFUSAL_MS;
}

export function talkOf({ talks }: Talks, person: PersonId): Talk | undefined {
  return talks.find(({ people }) => people.includes(person));
}

export function areInSameTalk(talks: Talks, person: PersonId, other: PersonId): boolean {
  return talkOf(talks, person)?.people.includes(other) === true;
}

/** The people in this talk whom this one neither hears nor sees. */
export function separatedFrom({ separated }: Talk, person: PersonId): PersonId[] {
  return separated
    .filter((pair) => pair.includes(person))
    .map(([one, other]) => one === person ? other : one);
}

/** Notes that the direct connection between the two is missing, if they are in the same talk. */
export function withSeparation(talks: Talks, person: PersonId, other: PersonId): Talks {
  const talk = talkOf(talks, person);
  if (talk === undefined || person === other || !talk.people.includes(other)) return talks;
  if (separatedFrom(talk, person).includes(other)) return talks;
  const next: Talk = { ...talk, separated: [...talk.separated, [person, other]] };
  return { ...talks, talks: talks.talks.map((each) => each === talk ? next : each) };
}

/** The others in the talk of this person stay in it. */
export function withoutMember(talks: Talks, person: PersonId): Talks {
  const remaining = talks.talks
    .map((talk) => ({
      ...talk,
      people: talk.people.filter((other) => other !== person),
      separated: talk.separated.filter((pair) => !pair.includes(person)),
    }))
    .filter(({ people }) => people.length > 0);
  return { ...talks, talks: remaining };
}

/** For whoever leaves their talk or joins a running one. Those sent to them stay open. */
export function withoutRequestsFrom(talks: Talks, person: PersonId): Talks {
  const requests = talks.requests.filter(({ from }) => from !== person);
  return { ...talks, requests };
}

/** For a person whose page is gone. */
export function withoutPerson(talks: Talks, person: PersonId): Talks {
  const others = withoutMember(talks, person);
  const requests = others.requests.filter(({ from, to }) => from !== person && to !== person);
  const refusals = others.refusals.filter(({ from, to }) => from !== person && to !== person);
  return { ...others, requests, refusals };
}
