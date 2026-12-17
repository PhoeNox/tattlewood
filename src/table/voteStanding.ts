// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { votesFor } from "./changeVote";
import type { Game, SeatId } from "./game";
import { livingForPlayers, type Nomination } from "./nomination";

/** Who leads among today's closed votes; more than one leader is a tie. */
export interface VoteStanding {
  readonly leaders: readonly SeatId[];
  readonly votes: number;
  /** Missing when the Rulebook asks for no minimum. */
  readonly needed?: number;
  readonly suffices: boolean;
}

/** For display only; the Rulebook's numbers block nothing. */
export interface NominationsToday {
  readonly asNominator: Readonly<Record<SeatId, number>>;
  readonly asNominee: Readonly<Record<SeatId, number>>;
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
  const closed = todaysNominations(game).filter((nomination) => nomination.state === "closed");
  if (closed.length === 0) return undefined;
  const votes = Math.max(...closed.map((nomination) => votesFor(game, nomination)));
  const leading = closed.filter((nomination) => votesFor(game, nomination) === votes);
  const leaders = [...new Set(leading.map((nomination) => nomination.nominee))];
  const needed = votesNeeded(game, leading.at(-1)!);
  const suffices = votes > 0 && votes >= (needed ?? 0);
  return { leaders, votes, needed, suffices };
}

export function nominationsToday(game: Game): NominationsToday {
  const nominations = todaysNominations(game);
  return {
    asNominator: countOf(nominations.map((nomination) => nomination.nominator)),
    asNominee: countOf(nominations.map((nomination) => nomination.nominee)),
  };
}

export function todaysNominations(game: Game): Nomination[] {
  if (game.phase?.kind !== "day") return [];
  const day = game.phase.number;
  return (game.nominations ?? []).filter((nomination) => nomination.day === day);
}

function countOf(seats: SeatId[]): Record<SeatId, number> {
  const counts: Record<SeatId, number> = {};
  for (const seat of seats) counts[seat] = (counts[seat] ?? 0) + 1;
  return counts;
}
