// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  areInSameTalk, mayStartTalks, separatedFrom, talkOf, theModerator, withoutLapsed, withoutMember,
  withoutRequestsFrom,
  type PersonId, type TableCameras, type Talk, type TalkId, type TalkRequest, type Talks,
} from "./talks";

export type TalkAction =
  | { readonly type: "ask"; readonly to: PersonId }
  | { readonly type: "withdraw"; readonly to: PersonId }
  /** Of the Talk Request that this person has sent. */
  | { readonly type: "answer"; readonly from: PersonId; readonly accepted: boolean }
  /** A running talk, without asking anyone. */
  | { readonly type: "join"; readonly talk: TalkId }
  | { readonly type: "leave" }
  /** Of this person from another one in the same talk, because no direct connection is there. */
  | { readonly type: "reportSeparation"; readonly talk: TalkId; readonly from: PersonId };

export interface TalkMoment {
  readonly cameras: TableCameras;
  /** By the steady clock of the Moderator. */
  readonly now: number;
  readonly newId: () => TalkId;
}

/**
 * What this person may not do changes nothing. What has lapsed by then is gone before, because the
 * timer that drops it may be late.
 */
export function applyTalkAction(
  before: Talks, by: PersonId, action: TalkAction, moment: TalkMoment,
): Talks {
  const talks = withoutLapsed(before, moment.now);
  switch (action.type) {
    case "ask": return ask(talks, by, action.to, moment);
    case "withdraw": return withoutRequest(talks, { from: by, to: action.to });
    case "answer": return answer(talks, { from: action.from, to: by }, action.accepted, moment);
    case "join": return join(talks, by, action.talk, moment);
    case "leave": return leave(talks, by);
    case "reportSeparation": return separate(talks, by, action.from, action.talk);
  }
}

function ask(talks: Talks, from: PersonId, to: PersonId, { cameras, now }: TalkMoment): Talks {
  const request = { from, to, sentAt: now };
  const isAllowed = mayStartTalks(from, cameras) && from !== to
    && !areInSameTalk(talks, from, to);
  if (!isAllowed) return talks;
  const requests = withRequest(talks, request);
  const refusals = talks.refusals.filter((refusal) => !isSameRequest(refusal, request));
  return { ...talks, requests, refusals };
}

/** Which of the Talk Requests is meant: a person has at most one open to each other one. */
type Addressed = Pick<TalkRequest, "from" | "to">;

function answer(
  talks: Talks, request: Addressed, accepted: boolean, { now, newId }: TalkMoment,
): Talks {
  if (!isOpen(talks, request)) return talks;
  return accepted ? begin(talks, request, newId) : decline(talks, request, now);
}

function decline(talks: Talks, { from, to }: Addressed, now: number): Talks {
  const unasked = withoutRequest(talks, { from, to });
  return { ...unasked, refusals: [...talks.refusals, { from, to, at: now }] };
}

function begin(talks: Talks, request: Addressed, newId: () => TalkId): Talks {
  const answered = withoutRequest(talks, request);
  const together = bringTogether(answered, request, newId);
  return withoutRequestsWithinTalks(together);
}

/** Accepting pulls nobody out of their talk: of two talks, whoever asked leaves theirs. */
function bringTogether(talks: Talks, { from, to }: Addressed, newId: () => TalkId): Talks {
  const talkOfAsked = talkOf(talks, to);
  if (talkOfAsked !== undefined) return moveInto(talks, from, talkOfAsked);
  const talkOfAsking = talkOf(talks, from);
  if (talkOfAsking !== undefined) return moveInto(talks, to, talkOfAsking);
  const talk = { id: newId(), people: [from, to], separated: [] };
  return { ...talks, talks: [...talks.talks, talk] };
}

/** Only the Moderator joins without asking, and only by day. */
function join(talks: Talks, by: PersonId, id: TalkId, { cameras }: TalkMoment): Talks {
  const talk = talks.talks.find((other) => other.id === id);
  const isAllowed = by === theModerator && cameras === "shown";
  if (!isAllowed || talk === undefined || talk.people.includes(by)) return talks;
  const joined = moveInto(talks, by, talk);
  return withoutRequestsWithinTalks(joined);
}

function moveInto(talks: Talks, person: PersonId, { id }: Talk): Talks {
  const left = withoutMember(talks, person);
  const joined = left.talks.map((talk) =>
    talk.id === id ? { ...talk, people: [...talk.people, person] } : talk);
  return withoutRequestsFrom({ ...left, talks: joined }, person);
}

function leave(talks: Talks, person: PersonId): Talks {
  if (talkOf(talks, person) === undefined) return talks;
  const left = withoutMember(talks, person);
  return withoutRequestsFrom(left, person);
}

/** A report may be late and be about a talk that is over, or about someone who has left. */
function separate(talks: Talks, by: PersonId, from: PersonId, id: TalkId): Talks {
  const talk = talkOf(talks, by);
  if (talk?.id !== id || !talk.people.includes(from) || by === from) return talks;
  if (separatedFrom(talk, by).includes(from)) return talks;
  const next: Talk = { ...talk, separated: [...talk.separated, [by, from]] };
  return { ...talks, talks: talks.talks.map((other) => other === talk ? next : other) };
}

function withoutRequestsWithinTalks(talks: Talks): Talks {
  const requests = talks.requests.filter(({ from, to }) => !areInSameTalk(talks, from, to));
  return { ...talks, requests };
}

/** One that is open already keeps its place among the others and only starts anew. */
function withRequest(talks: Talks, request: TalkRequest): readonly TalkRequest[] {
  const { requests } = talks;
  return isOpen(talks, request)
    ? requests.map((other) => isSameRequest(other, request) ? request : other)
    : [...requests, request];
}

function withoutRequest(talks: Talks, request: Addressed): Talks {
  const requests = talks.requests.filter((other) => !isSameRequest(other, request));
  return { ...talks, requests };
}

function isOpen({ requests }: Talks, request: Addressed): boolean {
  return requests.some((other) => isSameRequest(other, request));
}

function isSameRequest(request: Addressed, other: Addressed): boolean {
  return request.from === other.from && request.to === other.to;
}
