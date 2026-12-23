// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import type { SeatId } from "./game";
import type { Nomination } from "./nomination";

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

/** Undefined until one of the votes is closed. */
export function standing(today: readonly Nomination[]): VoteStanding | undefined {
  const closed = today.filter(({ state }) => state === "closed");
  if (closed.length === 0) return undefined;
  const sufficient = closed.filter(hasEnoughVotes);
  const suffices = sufficient.length > 0;
  const contenders = suffices ? sufficient : closed;
  const votes = Math.max(...contenders.map((nomination) => nomination.votes));
  const leading = contenders.filter((nomination) => nomination.votes === votes);
  const leaders = countOf(leading, "nominee").map(({ playerName }) => playerName);
  const needs = leading.flatMap((nomination) => nomination.needed ?? []);
  const needed = needs.length === 0 ? undefined : Math.max(...needs);
  return { leaders, votes, needed, suffices };
}

function hasEnoughVotes({ votes, needed = 0 }: Nomination): boolean {
  return votes > 0 && votes >= needed;
}

export function nominationsToday(today: readonly Nomination[]): NominationsToday {
  return {
    asNominator: countOf(today, "nominator"),
    asNominee: countOf(today, "nominee"),
  };
}

/** One entry for each Seat, because two Players may have the same name. */
function countOf(
  nominations: readonly Nomination[], part: "nominator" | "nominee",
): NominationCount[] {
  const counts = new Map<SeatId, NominationCount>();
  for (const nomination of nominations) {
    const { seat, playerName } = nomination[part];
    const count = (counts.get(seat)?.count ?? 0) + 1;
    counts.set(seat, { playerName, count });
  }
  return [...counts.values()];
}
