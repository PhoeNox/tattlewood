// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { votesFor } from "./changeVote";
import type { Game, SeatId } from "./game";
import { closedNominations, livingForPlayers, nameIn, type Nomination } from "./nomination";

/**
 * Who leads among today's closed votes that got enough, or among all of them when none did; more
 * than one leader is a tie.
 */
export interface VoteStanding {
  /** By name. */
  readonly leaders: readonly string[];
  readonly votes: number;
  /** The highest among the leaders; missing when the Rulebook asks for no minimum. */
  readonly needed?: number;
  readonly suffices: boolean;
}

/** For display only; the Rulebook's numbers block nothing. */
export interface NominationsToday {
  readonly asNominator: readonly NominationCount[];
  readonly asNominee: readonly NominationCount[];
}

export interface NominationCount {
  readonly playerName: string;
  readonly count: number;
}

/** Of an open vote by the living now, of a closed one by the living when it closed. */
export function votesNeeded(game: Game, nomination: Nomination): number | undefined {
  const living = nomination.livingAtClose ?? livingForPlayers(game);
  switch (game.rulebook?.voting.needed) {
    case "atLeastHalf":
      return Math.ceil(living / 2);
    case "moreThanHalf":
      return Math.floor(living / 2) + 1;
    default:
      return undefined;
  }
}

/** Undefined until a vote of today is closed. */
export function standing(game: Game): VoteStanding | undefined {
  const nominations = todaysNominations(game);
  const closed = closedNominations({ nominations });
  if (closed.length === 0) return undefined;
  const sufficient = closed.filter((nomination) => hasEnoughVotes(game, nomination));
  const suffices = sufficient.length > 0;
  const contenders = suffices ? sufficient : closed;
  const votes = Math.max(...contenders.map(votesFor));
  const leading = contenders.filter((nomination) => votesFor(nomination) === votes);
  const leaders = countOf(game, leading, "nominee").map(({ playerName }) => playerName);
  const needs = leading.flatMap((nomination) => votesNeeded(game, nomination) ?? []);
  const needed = needs.length === 0 ? undefined : Math.max(...needs);
  return { leaders, votes, needed, suffices };
}

function hasEnoughVotes(game: Game, nomination: Nomination): boolean {
  const votes = votesFor(nomination);
  return votes > 0 && votes >= (votesNeeded(game, nomination) ?? 0);
}

export function nominationsToday(game: Game): NominationsToday {
  const nominations = todaysNominations(game);
  return {
    asNominator: countOf(game, nominations, "nominator"),
    asNominee: countOf(game, nominations, "nominee"),
  };
}

export function todaysNominations(game: Game): Nomination[] {
  if (game.phase?.kind !== "day") return [];
  const day = game.phase.number;
  return game.nominations.filter((nomination) => nomination.day === day);
}

/** One entry for each Seat, because two Players may have the same name. */
function countOf(
  game: Game, nominations: readonly Nomination[], part: "nominator" | "nominee",
): NominationCount[] {
  const counts = new Map<SeatId, NominationCount>();
  for (const nomination of nominations) {
    const seat = nomination[part];
    const playerName = nameIn(game, nomination, seat);
    const count = (counts.get(seat)?.count ?? 0) + 1;
    counts.set(seat, { playerName, count });
  }
  return [...counts.values()];
}
