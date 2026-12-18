// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { playerNameAt, type Game, type SeatId } from "./game";
import { isAliveForPlayers } from "./life";
import { startPointer, type Pointer } from "./pointer";

/** Players raise and lower their hands only while it is "voting". */
export type NominationState = "entered" | "voting" | "closed";

/** A Seat without a Vote has not raised its hand and would count once. */
export interface Vote {
  readonly seat: SeatId;
  readonly raised: boolean;
  /** How many votes the raised hand counts as. */
  readonly weight: number;
}

export interface Nomination {
  /** The number of the day it was made on. */
  readonly day: number;
  readonly nominator: SeatId;
  readonly nominee: SeatId;
  readonly state: NominationState;
  readonly votes: readonly Vote[];
  /** Who sat on each Seat, as of entering the nomination and then of closing its vote. */
  readonly names: Readonly<Record<SeatId, string>>;
  /** Only in a vote in turn. */
  readonly pointer?: Pointer;
  /** Set when the vote closes, so that a later death does not change its votes needed. */
  readonly livingAtClose?: number;
  /** Set when the vote closes: the dead Seats whose raised hand in it spends their last vote. */
  readonly lastVotesOf?: readonly SeatId[];
}

/** Index into the nominations of the whole game, oldest first. */
export type NominationIndex = number;

export interface NominationRecord {
  /** Earlier days stay, because their votes can still be corrected. */
  readonly nominations: readonly Nomination[];
}

export type Nominate = { type: "nominate"; nominator: SeatId; nominee: SeatId };
export type CancelNomination = { type: "cancelNomination" };
/** The pace is the Moderator's setting; only a vote in turn uses it. */
export type StartVote = { type: "startVote"; pace: number };
export type CloseVote = { type: "closeVote" };

/** The latest nomination of the current day, whatever its state. */
export function currentNomination(game: Game): Nomination | undefined {
  const latest = game.nominations.at(-1);
  const isToday = game.phase?.kind === "day" && latest?.day === game.phase.number;
  return isToday ? latest : undefined;
}

/** Replaces a closed nomination in the centre, and an open one as well. */
export function nominate(game: Game, { nominator, nominee }: Nominate): Game {
  const day = game.phase?.number ?? 1;
  const names = namesOf(game);
  const nomination: Nomination = { day, nominator, nominee, state: "entered", votes: [], names };
  const earlier = closedNominations(game);
  return { ...game, nominations: [...earlier, nomination] };
}

export function cancelNomination(game: Game): Game {
  return { ...game, nominations: closedNominations(game) };
}

export function startVote(game: Game, { pace }: StartVote): Game {
  const current = currentNomination(game);
  const isInTurn = current !== undefined && game.rulebook?.voting.order === "inTurn";
  const pointer = isInTurn ? startPointer(game, current, pace) : undefined;
  return changeCurrent(game, "entered", { state: "voting", pointer });
}

/**
 * Nobody dies by it; the Moderator enters every execution. From here on a Seat deleted or handed
 * over changes nothing in it.
 */
export function closeVote(game: Game): Game {
  const livingAtClose = livingForPlayers(game);
  const lastVotesOf = game.seats.filter((seat) => !isAliveForPlayers(seat)).map(({ id }) => id);
  const names = { ...currentNomination(game)?.names, ...namesOf(game) };
  return changeCurrent(game, "voting", { state: "closed", livingAtClose, lastVotesOf, names });
}

/** Call it while the Seat is still at the table, so that its last name is kept. */
export function withoutOpenVoteOf(game: Game, seat: SeatId): Game {
  const namesNow = namesOf(game);
  const nominations = game.nominations.map((nomination) => {
    if (nomination.state === "closed") return nomination;
    const votes = nomination.votes.filter((vote) => vote.seat !== seat);
    const names = { ...nomination.names, ...namesNow };
    return { ...nomination, votes, names };
  });
  return { ...game, nominations };
}

/** While the nomination is open, the one who sits there now; in a closed one, who sat there. */
export function nameIn(game: Game, { state, names }: Nomination, seat: SeatId): string {
  const nameNow = state === "closed" ? undefined : playerNameAt(game.seats, seat);
  return nameNow ?? names[seat];
}

export function namesOf({ seats }: Game): Record<SeatId, string> {
  return Object.fromEntries(seats.map(({ id, playerName }) => [id, playerName]));
}

/** Counts a Pending Death as alive, because the number would give the death away otherwise. */
export function livingForPlayers(game: Game): number {
  return game.seats.filter(isAliveForPlayers).length;
}

/** A vote not closed does not count, so it ends with the day. */
export function closedNominations({ nominations }: Pick<Game, "nominations">): Nomination[] {
  return nominations.filter((nomination) => nomination.state === "closed");
}

/** The same game when the current nomination is not in that state. */
export function changeCurrent(
  game: Game, from: NominationState, change: Partial<Nomination>,
): Game {
  const current = currentNomination(game);
  if (current?.state !== from) return game;
  const nominations = game.nominations.map((nomination) =>
    nomination === current ? { ...nomination, ...change } : nomination,
  );
  return { ...game, nominations };
}
