// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

/** The Seat of a Player, or the id of the Moderator. */
export type PersonId = string;

export const theModerator: PersonId = "moderator";

/** Random, because counting up would tell by day that there was a Private Talk by night. */
export type TalkId = string;

/** A Private Talk; it lasts as long as someone is in it. */
export interface Talk {
  readonly id: TalkId;
  readonly people: readonly PersonId[];
}

export interface TalkRequest {
  readonly from: PersonId;
  readonly to: PersonId;
}

/** Everything about Private Talks in a Room. It is no part of the Game and never stored. */
export interface Talks {
  readonly talks: readonly Talk[];
  readonly requests: readonly TalkRequest[];
}

export const noTalks: Talks = { talks: [], requests: [] };

/** Whether the Cameras at the table are shown decides who may do and know what. */
export type TableCameras = "shown" | "hidden";

export function talkOf({ talks }: Talks, person: PersonId): Talk | undefined {
  return talks.find(({ people }) => people.includes(person));
}

/** The others in the talk of this person stay in it. */
export function withoutMember({ talks, requests }: Talks, person: PersonId): Talks {
  const remaining = talks
    .map((talk) => ({ ...talk, people: talk.people.filter((other) => other !== person) }))
    .filter(({ people }) => people.length > 0);
  return { talks: remaining, requests };
}

export function withoutRequestsOf({ talks, requests }: Talks, person: PersonId): Talks {
  const remaining = requests.filter(({ from, to }) => from !== person && to !== person);
  return { talks, requests: remaining };
}

/** For a person whose page is gone. */
export function withoutPerson(talks: Talks, person: PersonId): Talks {
  const others = withoutMember(talks, person);
  return withoutRequestsOf(others, person);
}
