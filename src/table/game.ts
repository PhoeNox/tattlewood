// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { defaultChatSettings, type ChatSettings } from "../content/chatSettings";
import type { TeamId } from "../content/rulebook";
import type { GameContent } from "./chooseGame";
import type { HistoryRecord } from "./history";
import type { SeatIdentity } from "./identity";
import type { SeatLife } from "./life";
import type { SeatMarkers } from "./markers";
import type { NominationRecord, SeatLastVote } from "./nomination";
import type { PhaseState } from "./phase";
import type { SeatSnapshot } from "./snapshot";

export type SeatId = string;

export interface Seat
  extends SeatIdentity, SeatLife, SeatLastVote, SeatMarkers, SeatSnapshot {
  readonly id: SeatId;
  readonly playerName: string;
  /**
   * How often the Seat went to another person since the Room was opened; missing for never. It
   * never falls, not even with a new game, so that the same number stands for the same person.
   */
  readonly handOvers?: number;
}

/** Also for a Seat that is gone, of which none count. */
export function handOversOf(seat: Pick<Seat, "handOvers"> | undefined): number {
  return seat?.handOvers ?? 0;
}

/** The authoritative state of a Room, held by the Moderator. Seats stand clockwise. */
export interface Game extends GameContent, PhaseState, NominationRecord, HistoryRecord {
  /** Counts the games played in the Room, so that a Player's browser can tell a new one. */
  readonly gameNumber: number;
  readonly seats: readonly Seat[];
  /**
   * Counts how often a Seat was added, deleted or given to another person since the Room was
   * opened. It never falls, not even with a new game, so that it tells which of two views is older.
   */
  readonly seatingNumber: number;
  /** Until then nobody sees a Role. */
  readonly rolesShown: boolean;
  readonly winner?: TeamId;
  /** Every Player then sees the Roles and Teams of every Seat. */
  readonly everythingRevealed: boolean;
  readonly chatSettings: ChatSettings;
}

export const emptyGame: Game = {
  gameNumber: 1,
  seats: [],
  seatingNumber: 0,
  rolesShown: false,
  everythingRevealed: false,
  nightProgress: [],
  nominations: [],
  voteAttempt: 0,
  history: [],
  chatSettings: defaultChatSettings,
};

/** The same game when there is no such Seat. */
export function changeSeat(game: Game, id: SeatId, change: (seat: Seat) => Seat): Game {
  const seats = game.seats.map((seat) => (seat.id === id ? change(seat) : seat));
  return { ...game, seats };
}

/** Undefined for a Seat that is gone. */
export function playerNameAt(
  seats: readonly Pick<Seat, "id" | "playerName">[], seat: SeatId,
): string | undefined {
  return seats.find((other) => other.id === seat)?.playerName;
}

/** A Seat as it is in a game that has just begun. */
export function emptySeat(id: SeatId, playerName: string): Seat {
  return { id, playerName };
}
