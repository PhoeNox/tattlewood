// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { Game, SeatId } from "./game";
import type { Nomination, NominationIndex, Vote } from "./nomination";

/** Before and after closing, for any day, because Abilities and mistakes need it. */
export type ChangeVote = {
  type: "changeVote";
  nomination: NominationIndex;
  seat: SeatId;
  raised?: boolean;
  weight?: number;
};

export function changeVote(game: Game, { nomination, seat, raised, weight }: ChangeVote): Game {
  const nominations = game.nominations?.map((other, index) =>
    index === nomination ? withVote(other, seat, { raised, weight }) : other,
  );
  return { ...game, nominations };
}

export function voteOf({ votes }: Nomination, seat: SeatId): Vote {
  return votes.find((vote) => vote.seat === seat) ?? { seat, raised: false, weight: 1 };
}

export function withVote(
  nomination: Nomination,
  seat: SeatId,
  change: Partial<Pick<Vote, "raised" | "weight">>,
): Nomination {
  const before = voteOf(nomination, seat);
  const vote: Vote = {
    seat,
    raised: change.raised ?? before.raised,
    weight: change.weight ?? before.weight,
  };
  const isKnown = nomination.votes.some((other) => other.seat === seat);
  const votes = isKnown
    ? nomination.votes.map((other) => (other.seat === seat ? vote : other))
    : [...nomination.votes, vote];
  return { ...nomination, votes };
}

/** Only of Seats still at the table. */
export function raisedVotes(game: Game, { votes }: Nomination): Vote[] {
  return votes.filter((vote) => vote.raised && game.seats.some((seat) => seat.id === vote.seat));
}

/** Each raised hand counts as its weight. */
export function votesFor(game: Game, nomination: Nomination): number {
  return raisedVotes(game, nomination).reduce((sum, vote) => sum + vote.weight, 0);
}
