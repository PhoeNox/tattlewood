// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { voteOf } from "./changeVote";
import type { Game, Seat, SeatId } from "./game";
import { isAliveForPlayers } from "./life";
import type { Nomination } from "./nomination";

export interface SeatLastVote {
  /** By the Moderator's hand; a vote spent by voting is read from the nominations. */
  readonly lastVoteTaken?: boolean;
}

export type ChangeLastVote = { type: "changeLastVote"; seat: SeatId; spent: boolean };

export const noLastVoteTaken = { lastVoteTaken: undefined } satisfies SeatLastVote;

/** Whether the Rulebook gives the dead a vote that can be used up. */
export function deadHaveLastVote(game: Game): boolean {
  const deadVotes = game.rulebook?.voting.deadVotes;
  return deadVotes === "onePerDeath" || deadVotes === "onePerGame";
}

/** Read from the closed votes, so that correcting one gives the last vote back or spends it. */
export function isLastVoteSpent(game: Game, { id, lastVoteTaken }: Seat): boolean {
  const isSpentByVoting = game.nominations?.some((nomination) => spendsLastVote(nomination, id));
  return lastVoteTaken === true || isSpentByVoting === true;
}

export function canVote(game: Game, seat: Seat): boolean {
  if (isAliveForPlayers(seat) || game.rulebook?.voting.deadVotes === "unlimited") return true;
  return deadHaveLastVote(game) && !isLastVoteSpent(game, seat);
}

/** Giving it back settles only the votes that spent it; a hand raised later in others counts. */
export function changeLastVote(game: Game, { seat: id, spent }: ChangeLastVote): Game {
  const seat = game.seats.find((other) => other.id === id);
  if (seat === undefined || isLastVoteSpent(game, seat) === spent) return game;
  if (spent) return withTaken(game, id, { lastVoteTaken: true });
  return withoutClaims(game, id, (nomination) => spendsLastVote(nomination, id));
}

/** For a Player returning to life: no earlier vote touches the last vote of their next death. */
export function renewLastVote(game: Game, seat: SeatId): Game {
  if (game.rulebook?.voting.deadVotes !== "onePerDeath") return game;
  return withoutClaims(game, seat, () => true);
}

function spendsLastVote(nomination: Nomination, seat: SeatId): boolean {
  return claims(nomination, seat) && voteOf(nomination, seat).raised;
}

function claims({ lastVotesOf }: Nomination, seat: SeatId): boolean {
  return lastVotesOf?.includes(seat) ?? false;
}

function withoutClaims(
  game: Game,
  seat: SeatId,
  isSettled: (nomination: Nomination) => boolean,
): Game {
  const nominations = game.nominations?.map((nomination) =>
    claims(nomination, seat) && isSettled(nomination)
      ? { ...nomination, lastVotesOf: nomination.lastVotesOf?.filter((other) => other !== seat) }
      : nomination,
  );
  return withTaken({ ...game, nominations }, seat, noLastVoteTaken);
}

function withTaken(game: Game, id: SeatId, taken: SeatLastVote): Game {
  const seats = game.seats.map((seat) => (seat.id === id ? { ...seat, ...taken } : seat));
  return { ...game, seats };
}
