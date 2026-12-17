// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { raisedVotes, votesFor } from "./changeVote";
import type { Game, SeatId } from "./game";
import type { Nomination, Vote } from "./nomination";
import { firstPhase, type Phase } from "./phase";

/** Keeps the name as it was, so that a Seat handed to someone else does not rewrite it. */
export type HistoryEvent =
  | { readonly type: "died"; readonly playerName: string }
  | { readonly type: "returned"; readonly playerName: string }
  | { readonly type: "snapshotSent"; readonly playerName: string };

export type PhaseChanged = { readonly type: "phaseChanged"; readonly phase: Phase };

/**
 * What the Moderator did besides nominations, which stay in `Game.nominations` so that a corrected
 * vote reads corrected here too.
 */
export interface HistoryEntry {
  readonly event: HistoryEvent | PhaseChanged;
  /** How many votes were closed before it, which places it among the nominations. */
  readonly closedVotes: number;
}

export interface HistoryRecord {
  /** Oldest first. */
  readonly history?: readonly HistoryEntry[];
}

export interface NominationEvent {
  readonly type: "nominated";
  readonly nominator: SeatId;
  readonly nominee: SeatId;
  /** The raised hands of Seats still at the table. */
  readonly votes: readonly Vote[];
  readonly total: number;
}

/** One day or night, its newest event first. */
export interface HistoryPhase {
  readonly phase: Phase;
  readonly events: readonly (HistoryEvent | NominationEvent)[];
}

export const noHistory = { history: [] } satisfies HistoryRecord;

export function recorded(game: Game, event: HistoryEvent | PhaseChanged): Game {
  const entry: HistoryEntry = { event, closedVotes: closedNominations(game).length };
  return { ...game, history: [...(game.history ?? []), entry] };
}

/** Newest first; empty until a game is chosen. */
export function historyOf(game: Game): HistoryPhase[] {
  if (game.rulebook === undefined) return [];
  const phases: { phase: Phase; events: (HistoryEvent | NominationEvent)[] }[] = [
    { phase: firstPhase(game.rulebook).phase, events: [] },
  ];
  for (const event of chronicle(game)) {
    if (event.type === "phaseChanged") phases.push({ phase: event.phase, events: [] });
    else phases.at(-1)!.events.unshift(event);
  }
  return phases.reverse();
}

/** Oldest first, each closed vote before every entry made after it closed. */
function chronicle(game: Game): (HistoryEvent | PhaseChanged | NominationEvent)[] {
  const nominations = closedNominations(game).map((nomination) => nominationEvent(game, nomination));
  const events: (HistoryEvent | PhaseChanged | NominationEvent)[] = [];
  let listed = 0;
  for (const { event, closedVotes } of game.history ?? []) {
    const due = nominations.slice(listed, closedVotes);
    events.push(...due, event);
    listed += due.length;
  }
  return [...events, ...nominations.slice(listed)];
}

function nominationEvent(game: Game, nomination: Nomination): NominationEvent {
  const { nominator, nominee } = nomination;
  const votes = raisedVotes(game, nomination);
  return { type: "nominated", nominator, nominee, votes, total: votesFor(game, nomination) };
}

function closedNominations(game: Game): Nomination[] {
  return (game.nominations ?? []).filter((nomination) => nomination.state === "closed");
}
