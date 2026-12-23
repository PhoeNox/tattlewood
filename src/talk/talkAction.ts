// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  talkOf, withoutMember, withoutRequestsOf,
  type PersonId, type TableCameras, type TalkId, type TalkRequest, type Talks,
} from "./talks";

export type TalkAction =
  | { readonly type: "ask"; readonly to: PersonId }
  /** Of the Talk Request that this person has sent. */
  | { readonly type: "answer"; readonly from: PersonId; readonly accepted: boolean }
  | { readonly type: "leave" };

export interface TalkMoment {
  readonly cameras: TableCameras;
  readonly newId: () => TalkId;
}

/** What this person may not do changes nothing. */
export function applyTalkAction(
  talks: Talks, by: PersonId, action: TalkAction, moment: TalkMoment,
): Talks {
  switch (action.type) {
    case "ask": return ask(talks, { from: by, to: action.to }, moment.cameras);
    case "answer": return answer(talks, { from: action.from, to: by }, action.accepted, moment);
    case "leave": return withoutMember(talks, by);
  }
}

function ask(talks: Talks, request: TalkRequest, cameras: TableCameras): Talks {
  const { from, to } = request;
  const areAtTheTable = [from, to].every((person) => talkOf(talks, person) === undefined);
  const isAllowed = cameras === "shown" && areAtTheTable && from !== to;
  if (!isAllowed || isOpen(talks, request)) return talks;
  return { ...talks, requests: [...talks.requests, request] };
}

function answer(
  talks: Talks, request: TalkRequest, accepted: boolean, { newId }: TalkMoment,
): Talks {
  if (!isOpen(talks, request)) return talks;
  return accepted ? begin(talks, request, newId) : withoutRequest(talks, request);
}

/** Whoever is in a talk is asked no more, so the other Talk Requests of the two end as well. */
function begin(talks: Talks, { from, to }: TalkRequest, newId: () => TalkId): Talks {
  const id = newId();
  const people = [from, to];
  const { requests } = people.reduce(withoutRequestsOf, talks);
  return { talks: [...talks.talks, { id, people }], requests };
}

function withoutRequest(talks: Talks, request: TalkRequest): Talks {
  const requests = talks.requests.filter((other) => !isSameRequest(other, request));
  return { ...talks, requests };
}

function isOpen({ requests }: Talks, request: TalkRequest): boolean {
  return requests.some((other) => isSameRequest(other, request));
}

function isSameRequest(request: TalkRequest, other: TalkRequest): boolean {
  return request.from === other.from && request.to === other.to;
}
