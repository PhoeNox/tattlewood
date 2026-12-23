// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  talkOf, withoutLapsed, withoutMember, withoutRequestsOf,
  type PersonId, type TableCameras, type TalkId, type TalkRequest, type Talks,
} from "./talks";

export type TalkAction =
  | { readonly type: "ask"; readonly to: PersonId }
  | { readonly type: "withdraw"; readonly to: PersonId }
  /** Of the Talk Request that this person has sent. */
  | { readonly type: "answer"; readonly from: PersonId; readonly accepted: boolean }
  | { readonly type: "leave" };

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
    case "leave": return withoutMember(talks, by);
  }
}

function ask(talks: Talks, from: PersonId, to: PersonId, { cameras, now }: TalkMoment): Talks {
  const request = { from, to, sentAt: now };
  const areAtTheTable = [from, to].every((person) => talkOf(talks, person) === undefined);
  const isAllowed = cameras === "shown" && areAtTheTable && from !== to;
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

/** Whoever is in a talk is asked no more, so the other Talk Requests of the two end as well. */
function begin(talks: Talks, { from, to }: Addressed, newId: () => TalkId): Talks {
  const id = newId();
  const people = [from, to];
  const { requests } = people.reduce(withoutRequestsOf, talks);
  return { ...talks, talks: [...talks.talks, { id, people }], requests };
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
